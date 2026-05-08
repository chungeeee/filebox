import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, getDriveRoot } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const SHARES_DIR = ".drive-shares";

interface ShareEntry {
  token: string;
  filePath: string;
  fileName: string;
  createdAt: string;
  expiresAt: string;
}

function getSharesDir(): string {
  return path.join(getDriveRoot(), SHARES_DIR);
}

async function loadShares(): Promise<ShareEntry[]> {
  const sharesFile = path.join(getSharesDir(), "shares.json");
  try {
    const data = await fs.readFile(sharesFile, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function saveShares(shares: ShareEntry[]): Promise<void> {
  const dir = getSharesDir();
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "shares.json"), JSON.stringify(shares, null, 2));
}

/** GET: Get shared file by token (public - no auth required) */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.json({ error: "Token is required." }, { status: 400 });
  }

  const shares = await loadShares();
  const share = shares.find((s) => s.token === token);

  if (!share) {
    return NextResponse.json({ error: "Invalid share link." }, { status: 404 });
  }

  // Check expiry
  if (new Date(share.expiresAt) < new Date()) {
    return NextResponse.json({ error: "This share link has expired." }, { status: 410 });
  }

  const resolved = resolveDrivePath(share.filePath);
  if (!resolved) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  try {
    const { createReadStream, statSync } = await import("fs");
    const stat = statSync(resolved);
    const ext = path.extname(resolved).toLowerCase();

    const MIME_TYPES: Record<string, string> = {
      ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
      ".gif": "image/gif", ".webp": "image/webp", ".svg": "image/svg+xml",
      ".mp4": "video/mp4", ".mkv": "video/x-matroska", ".webm": "video/webm",
      ".mp3": "audio/mpeg", ".flac": "audio/flac", ".ogg": "audio/ogg",
      ".pdf": "application/pdf", ".txt": "text/plain", ".json": "application/json",
    };
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    const stream = createReadStream(resolved);
    const readable = new ReadableStream({
      start(controller) {
        stream.on("data", (chunk) => controller.enqueue(chunk));
        stream.on("end", () => controller.close());
        stream.on("error", (err) => controller.error(err));
      },
      cancel() { stream.destroy(); },
    });

    return new NextResponse(readable, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(stat.size),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(share.fileName)}`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}

/** POST: Create a share link (auth required) */
export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { filePath, hours } = (await req.json()) as { filePath: string; hours?: number };

  if (!filePath) {
    return NextResponse.json({ error: "File path is required." }, { status: 400 });
  }

  const resolved = resolveDrivePath(filePath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  try {
    const stat = await fs.stat(resolved);
    if (stat.isDirectory()) {
      return NextResponse.json({ error: "Folders cannot be shared." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiryHours = hours || 24; // default 24 hours
  const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000).toISOString();

  const shares = await loadShares();

  // Clean expired shares
  const now = new Date();
  const validShares = shares.filter((s) => new Date(s.expiresAt) > now);

  validShares.push({
    token,
    filePath,
    fileName: path.basename(resolved),
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  await saveShares(validShares);

  return NextResponse.json({ token, expiresAt });
}

/** DELETE: Remove a share link */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token } = (await req.json()) as { token: string };
  const shares = await loadShares();
  const filtered = shares.filter((s) => s.token !== token);
  await saveShares(filtered);

  return NextResponse.json({ success: true });
}
