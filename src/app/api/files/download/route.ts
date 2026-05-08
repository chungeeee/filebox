import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath } from "@/lib/path-check";
import { statSync, createReadStream } from "fs";
import path from "path";
import archiver from "archiver";
import { PassThrough } from "stream";
import fs from "fs";

const MIME_TYPES: Record<string, string> = {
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
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".rar": "application/x-rar-compressed",
  ".7z": "application/x-7z-compressed",
  ".tar": "application/x-tar",
  ".gz": "application/gzip",
  ".txt": "text/plain",
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".xml": "application/xml",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_BULK_FILES = 200;
const MAX_BULK_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

/** GET: Download a single file */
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
    return NextResponse.json({ error: "Cannot download a directory." }, { status: 400 });
  }

  const fileSize = stat.size;
  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const fileName = path.basename(resolved);
  const range = req.headers.get("range");

  // Range request: send in chunks (used for video streaming, etc.)
  if (range) {
    const start = parseInt(range.replace(/bytes=/, "").split("-")[0], 10);
    const end = range.split("-")[1]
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
      cancel() { stream.destroy(); },
    });

    return new NextResponse(readable, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      },
    });
  }

  // Plain download: stream the entire file with a larger buffer
  const stream = createReadStream(resolved, { highWaterMark: 1024 * 1024 });
  const readable = new ReadableStream({
    start(controller) {
      stream.on("data", (chunk) => controller.enqueue(chunk));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() { stream.destroy(); },
  });

  return new NextResponse(readable, {
    status: 200,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Length": String(fileSize),
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    },
  });
}

/** POST: Download multiple files as a ZIP */
export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { paths } = (await req.json()) as { paths: string[] };

  if (!paths || paths.length === 0) {
    return NextResponse.json({ error: "Please select files." }, { status: 400 });
  }

  if (paths.length > MAX_BULK_FILES) {
    return NextResponse.json(
      { error: `You can download at most ${MAX_BULK_FILES} items at a time.` },
      { status: 400 }
    );
  }

  // Validate paths and sum sizes
  const validItems: { resolved: string; name: string; isDirectory: boolean }[] = [];
  let totalSize = 0;

  for (const p of paths) {
    const resolved = resolveDrivePath(p);
    if (!resolved) continue;
    try {
      const stat = statSync(resolved);
      validItems.push({ resolved, name: path.basename(resolved), isDirectory: stat.isDirectory() });
      if (!stat.isDirectory()) totalSize += stat.size;
    } catch {
      // Skip
    }
  }

  if (validItems.length === 0) {
    return NextResponse.json({ error: "No valid items." }, { status: 404 });
  }

  if (totalSize > MAX_BULK_SIZE) {
    const sizeGB = (totalSize / 1024 / 1024 / 1024).toFixed(1);
    return NextResponse.json(
      { error: `The combined size must be 2GB or less. (${sizeGB}GB selected)` },
      { status: 400 }
    );
  }

  const passthrough = new PassThrough();
  const archive = archiver("zip", { zlib: { level: 1 } });

  archive.pipe(passthrough);

  // Handle duplicate names
  const nameCount = new Map<string, number>();
  for (const item of validItems) {
    let name = item.name;
    const count = nameCount.get(name) || 0;
    if (count > 0) {
      const ext = path.extname(name);
      const base = path.basename(name, ext);
      name = `${base}_${count}${ext}`;
    }
    nameCount.set(item.name, count + 1);

    try {
      fs.accessSync(item.resolved);
      if (item.isDirectory) {
        archive.directory(item.resolved, name);
      } else {
        archive.file(item.resolved, { name });
      }
    } catch {
      // Skip
    }
  }

  archive.finalize();

  const readableStream = new ReadableStream({
    start(controller) {
      passthrough.on("data", (chunk) => controller.enqueue(chunk));
      passthrough.on("end", () => controller.close());
      passthrough.on("error", (err) => controller.error(err));
    },
  });

  return new NextResponse(readableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="drive_${validItems.length}.zip"`,
    },
  });
}
