import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fsPromises from "fs/promises";
import { createWriteStream } from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";

// Lift the Next.js API route body size limit
export const runtime = "nodejs";
export const maxDuration = 600; // 10 minute timeout
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const targetPath = searchParams.get("path") || "/";

  const resolved = resolveDrivePath(targetPath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  // Verify it's a directory
  try {
    const stat = await fsPromises.stat(resolved);
    if (!stat.isDirectory()) {
      return NextResponse.json({ error: "Target is not a directory." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Target directory not found." }, { status: 404 });
  }

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];
  const relativePaths = formData.getAll("relativePaths") as string[];

  if (files.length === 0) {
    return NextResponse.json({ error: "Please select a file." }, { status: 400 });
  }

  const results: { name: string; path: string; size: number }[] = [];
  const errors: { name: string; error: string }[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const relativePath = relativePaths[i] || "";

    if (file.size > MAX_FILE_SIZE) {
      errors.push({ name: file.name, error: "File exceeds the 2GB limit." });
      continue;
    }

    // Folder upload: create subdirectories from the relative path
    let destDir = resolved;
    if (relativePath && relativePath.includes("/")) {
      const subDir = path.dirname(relativePath);
      // Block traversal (../ etc.)
      if (subDir.includes("..")) {
        errors.push({ name: file.name, error: "Invalid path." });
        continue;
      }
      destDir = path.join(resolved, subDir);
      await fsPromises.mkdir(destDir, { recursive: true });
    }

    // Avoid filename collisions
    const ext = path.extname(file.name);
    const base = path.basename(file.name, ext);
    let destPath = path.join(destDir, file.name);

    try {
      await fsPromises.access(destPath);
      destPath = path.join(destDir, `${base}_${Date.now()}${ext}`);
    } catch {
      // Path is free
    }

    // Re-verify the final path stays inside DRIVE_ROOT
    const destCheck = resolveDrivePath(toRelativePath(destPath));
    if (!destCheck) {
      errors.push({ name: file.name, error: "Invalid file name." });
      continue;
    }

    try {
      // Stream the file to disk to keep memory usage low
      const webStream = file.stream();
      const nodeStream = Readable.fromWeb(webStream as Parameters<typeof Readable.fromWeb>[0]);
      const writeStream = createWriteStream(destPath);
      await pipeline(nodeStream, writeStream);

      results.push({
        name: path.basename(destPath),
        path: toRelativePath(destPath),
        size: file.size,
      });
    } catch {
      // Clean up a partial file if it failed
      try { await fsPromises.unlink(destPath); } catch { /* ignore */ }
      errors.push({ name: file.name, error: "Failed to save the file." });
    }
  }

  return NextResponse.json({ uploaded: results, errors });
}
