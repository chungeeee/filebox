import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sources, destination } = (await req.json()) as {
    sources: string[];
    destination: string;
  };

  if (!sources || sources.length === 0 || !destination) {
    return NextResponse.json({ error: "Source and destination paths are required." }, { status: 400 });
  }

  const destResolved = resolveDrivePath(destination);
  if (!destResolved) {
    return NextResponse.json({ error: "Invalid destination path." }, { status: 400 });
  }

  try {
    const stat = await fs.stat(destResolved);
    if (!stat.isDirectory()) {
      return NextResponse.json({ error: "Destination is not a directory." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Destination directory not found." }, { status: 404 });
  }

  const results: { source: string; newPath: string; success: boolean; error?: string }[] = [];

  for (const src of sources) {
    const srcResolved = resolveDrivePath(src);
    if (!srcResolved) {
      results.push({ source: src, newPath: "", success: false, error: "Invalid path" });
      continue;
    }

    let baseName = path.basename(srcResolved);
    let newPath = path.join(destResolved, baseName);

    // Avoid name collisions when copying into the same folder
    try {
      await fs.access(newPath);
      const ext = path.extname(baseName);
      const base = path.basename(baseName, ext);
      baseName = `${base}_copy${ext}`;
      newPath = path.join(destResolved, baseName);
      // Still colliding? Add a timestamp
      try {
        await fs.access(newPath);
        baseName = `${base}_copy_${Date.now()}${ext}`;
        newPath = path.join(destResolved, baseName);
      } catch { /* OK */ }
    } catch { /* OK — no collision */ }

    const newCheck = resolveDrivePath(toRelativePath(newPath));
    if (!newCheck) {
      results.push({ source: src, newPath: "", success: false, error: "Invalid target" });
      continue;
    }

    try {
      await fs.cp(srcResolved, newPath, { recursive: true });
      results.push({ source: src, newPath: toRelativePath(newPath), success: true });
    } catch {
      results.push({ source: src, newPath: "", success: false, error: "Copy failed" });
    }
  }

  return NextResponse.json({ results });
}
