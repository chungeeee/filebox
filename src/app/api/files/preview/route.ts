import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath } from "@/lib/path-check";
import { statSync, createReadStream } from "fs";
import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { execFile } from "child_process";
import { promisify } from "util";
import { tmpdir } from "os";

const execFileAsync = promisify(execFile);
const HEIC_EXTS = new Set([".heic", ".heif"]);

async function convertHeicToJpeg(filePath: string): Promise<string> {
  const jpegPath = path.join(tmpdir(), `drive_heic_${Date.now()}.jpg`);
  await execFileAsync("heif-convert", ["-q", "90", filePath, jpegPath]);
  return jpegPath;
}

function isValidUtf8(buf: Buffer): boolean {
  const text = buf.toString("utf-8");
  const replaced = (text.match(/�/g) || []).length;
  return replaced < text.length * 0.01;
}

function decodeText(buf: Buffer): string {
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    return buf.toString("utf-8");
  }
  if (isValidUtf8(buf)) {
    return buf.toString("utf-8");
  }
  const decoder = new TextDecoder("euc-kr");
  return decoder.decode(buf);
}

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".mp4": "video/mp4",
  ".mkv": "video/x-matroska",
  ".avi": "video/x-msvideo",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".log": "text/plain",
  ".md": "text/plain",
  ".json": "application/json",
  ".xml": "application/xml",
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".srt": "text/plain",
  ".ass": "text/plain",
  ".smi": "text/plain",
};

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".heic", ".heif"]);
const VIDEO_THUMB_EXTS = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov"]);
const VIDEO_EXTS = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov"]);
const AUDIO_EXTS = new Set([".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a"]);
const TEXT_EXTS = new Set([".txt", ".log", ".md", ".json", ".xml", ".html", ".css", ".js", ".srt", ".ass", ".smi"]);

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_TEXT_SIZE = 5 * 1024 * 1024; // 5MB

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const userPath = searchParams.get("path") || "";

  const resolved = resolveDrivePath(userPath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  let stat;
  try {
    stat = statSync(resolved);
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  if (stat.isDirectory()) {
    return NextResponse.json({ error: "Cannot preview a directory." }, { status: 400 });
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  // Text: read in full (small files)
  if (TEXT_EXTS.has(ext)) {
    if (stat.size > MAX_TEXT_SIZE) {
      return NextResponse.json({ error: "File is too large. (5MB max)" }, { status: 400 });
    }
    const buf = await readFile(resolved);
    const content = decodeText(buf);
    return new NextResponse(content, {
      headers: {
        "Content-Type": `${contentType}; charset=utf-8`,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  // Image thumbnail
  if (IMAGE_EXTS.has(ext)) {
    const thumb = searchParams.get("thumb");
    if (thumb === "1") {
      try {
        // Convert HEIC to JPEG before passing to Sharp
        let sharpInput = resolved;
        let tempPath: string | null = null;
        if (HEIC_EXTS.has(ext)) {
          tempPath = await convertHeicToJpeg(resolved);
          sharpInput = tempPath;
        }
        const buffer = await sharp(sharpInput)
          .resize(200, 200, { fit: "cover", withoutEnlargement: true })
          .jpeg({ quality: 70 })
          .toBuffer();
        if (tempPath) import("fs/promises").then((fs) => fs.unlink(tempPath!).catch(() => {}));

        return new NextResponse(new Uint8Array(buffer), {
          headers: {
            "Content-Type": "image/jpeg",
            "Content-Length": String(buffer.length),
            "Cache-Control": "public, max-age=86400",
          },
        });
      } catch {
        // Fallback to full image if Sharp fails
      }
    }
  }

  // Video thumbnail
  if (VIDEO_THUMB_EXTS.has(ext)) {
    const thumb = searchParams.get("thumb");
    if (thumb === "1") {
      try {
        const tmpPath = path.join(require("os").tmpdir(), `drive_vthumb_${Date.now()}.jpg`);
        const { execFileSync } = require("child_process");
        execFileSync("ffmpeg", [
          "-i", resolved,
          "-ss", "3",
          "-vframes", "1",
          "-vf", "scale=200:200:force_original_aspect_ratio=increase,crop=200:200",
          "-y",
          tmpPath,
        ], { timeout: 10000 });

        const thumbBuf = await readFile(tmpPath);
        import("fs/promises").then((fs) => fs.unlink(tmpPath).catch(() => {}));

        return new NextResponse(new Uint8Array(thumbBuf), {
          headers: {
            "Content-Type": "image/jpeg",
            "Content-Length": String(thumbBuf.length),
            "Cache-Control": "public, max-age=86400",
          },
        });
      } catch {
        // Fallback: no thumbnail
      }
    }
  }

  // HEIC -> stream as JPEG after conversion
  if (HEIC_EXTS.has(ext)) {
    try {
      const jpegPath = await convertHeicToJpeg(resolved);
      const jpegStat = statSync(jpegPath);
      const stream = createReadStream(jpegPath);
      const readable = new ReadableStream({
        start(controller) {
          stream.on("data", (chunk) => controller.enqueue(chunk));
          stream.on("end", () => {
            controller.close();
            // Clean up temp file
            import("fs/promises").then((fs) => fs.unlink(jpegPath).catch(() => {}));
          });
          stream.on("error", (err) => controller.error(err));
        },
        cancel() { stream.destroy(); },
      });
      return new NextResponse(readable, {
        headers: {
          "Content-Type": "image/jpeg",
          "Content-Length": String(jpegStat.size),
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch {
      return NextResponse.json({ error: "HEIC conversion failed." }, { status: 500 });
    }
  }

  // Image / PDF: stream
  if (IMAGE_EXTS.has(ext) || ext === ".pdf") {
    const stream = createReadStream(resolved);
    const readable = new ReadableStream({
      start(controller) {
        stream.on("data", (chunk) => controller.enqueue(chunk));
        stream.on("end", () => controller.close());
        stream.on("error", (err) => controller.error(err));
      },
      cancel() {
        stream.destroy();
      },
    });

    return new NextResponse(readable, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(stat.size),
        ...(ext === ".pdf" && { "Content-Disposition": "inline" }),
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  // Video / Audio: range streaming
  if (VIDEO_EXTS.has(ext) || AUDIO_EXTS.has(ext)) {
    const fileSize = stat.size;
    const range = req.headers.get("range");

    const start = range
      ? parseInt(range.replace(/bytes=/, "").split("-")[0], 10)
      : 0;
    const end = range && range.split("-")[1]
      ? parseInt(range.split("-")[1], 10)
      : Math.min(start + CHUNK_SIZE, fileSize - 1);
    const chunkSize = end - start + 1;

    const stream = createReadStream(resolved, { start, end });
    const readable = new ReadableStream({
      start(controller) {
        stream.on("data", (chunk) => controller.enqueue(chunk));
        stream.on("end", () => controller.close());
        stream.on("error", (err) => controller.error(err));
      },
      cancel() {
        stream.destroy();
      },
    });

    return new NextResponse(readable, {
      status: range ? 206 : 200,
      headers: {
        ...(range && {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        }),
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": contentType,
      },
    });
  }

  // Otherwise: not supported
  return NextResponse.json(
    { error: "Preview is not supported for this file type." },
    { status: 415 }
  );
}
