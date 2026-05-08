import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { paths } = (await req.json()) as { paths: string[] };
  if (!paths || paths.length === 0) {
    return NextResponse.json({ entries: [] });
  }

  const entries = [];
  for (const p of paths) {
    const resolved = resolveDrivePath(p);
    if (!resolved) continue;
    try {
      const stat = await fs.stat(resolved);
      entries.push({
        name: path.basename(resolved),
        path: p,
        isDirectory: stat.isDirectory(),
        size: stat.isDirectory() ? 0 : stat.size,
        modifiedAt: stat.mtime.toISOString(),
        extension: stat.isDirectory() ? "" : path.extname(resolved).toLowerCase(),
      });
    } catch {
      // File no longer exists, skip
    }
  }

  return NextResponse.json({ entries });
}
