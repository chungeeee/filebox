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

  // Verify the destination is a directory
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

    const baseName = path.basename(srcResolved);
    const newPath = path.join(destResolved, baseName);

    // Prevent moving an item into itself
    if (newPath.startsWith(srcResolved + path.sep)) {
      results.push({ source: src, newPath: "", success: false, error: "Cannot move an item into itself." });
      continue;
    }

    const newCheck = resolveDrivePath(toRelativePath(newPath));
    if (!newCheck) {
      results.push({ source: src, newPath: "", success: false, error: "Invalid target" });
      continue;
    }

    try {
      await fs.rename(srcResolved, newPath);
      results.push({ source: src, newPath: toRelativePath(newPath), success: true });
    } catch {
      // Cross-device move: fall back to copy + delete
      try {
        await fs.cp(srcResolved, newPath, { recursive: true });
        await fs.rm(srcResolved, { recursive: true, force: true });
        results.push({ source: src, newPath: toRelativePath(newPath), success: true });
      } catch {
        results.push({ source: src, newPath: "", success: false, error: "Move failed" });
      }
    }
  }

  return NextResponse.json({ results });
}
