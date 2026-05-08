import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
  extension: string;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const userPath = searchParams.get("path") || "/";

  const resolved = resolveDrivePath(userPath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  let stat;
  try {
    stat = await fs.stat(resolved);
  } catch {
    return NextResponse.json({ error: "Path not found." }, { status: 404 });
  }

  if (!stat.isDirectory()) {
    return NextResponse.json({ error: "Not a directory." }, { status: 400 });
  }

  const dirents = await fs.readdir(resolved, { withFileTypes: true });
  const entries: FileEntry[] = [];

  for (const dirent of dirents) {
    // Skip hidden files
    if (dirent.name.startsWith(".")) continue;

    const fullPath = path.join(resolved, dirent.name);
    try {
      const s = await fs.stat(fullPath);
      entries.push({
        name: dirent.name,
        path: toRelativePath(fullPath),
        isDirectory: s.isDirectory(),
        size: s.isDirectory() ? 0 : s.size,
        modifiedAt: s.mtime.toISOString(),
        extension: s.isDirectory() ? "" : path.extname(dirent.name).toLowerCase(),
      });
    } catch {
      // Skip on stat failure
    }
  }

  // Folders first, then alphabetical by name
  entries.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return NextResponse.json({
    currentPath: toRelativePath(resolved),
    entries,
    total: entries.length,
  });
}
