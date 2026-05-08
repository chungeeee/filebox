import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { getDriveRoot, toRelativePath } from "@/lib/path-check";
import { execFileSync } from "child_process";
import { statSync } from "fs";
import path from "path";

const MAX_RESULTS = 200;

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();

  if (!query || query.length < 2) {
    return NextResponse.json({ error: "Search query must be at least 2 characters." }, { status: 400 });
  }

  const root = getDriveRoot();

  try {
    // Search by file name (case-insensitive)
    const output = execFileSync("find", [
      root,
      "-not", "-path", "*/.drive-trash/*",
      "-not", "-path", "*/.*",
      "-iname", `*${query}*`,
    ], { timeout: 120000, maxBuffer: 50 * 1024 * 1024 }).toString().trim();

    if (!output) {
      return NextResponse.json({ results: [], total: 0 });
    }

    const lines = output.split("\n").slice(0, MAX_RESULTS);
    const results = [];

    for (const filePath of lines) {
      try {
        const stat = statSync(filePath);
        results.push({
          name: path.basename(filePath),
          path: toRelativePath(filePath),
          isDirectory: stat.isDirectory(),
          size: stat.isDirectory() ? 0 : stat.size,
          modifiedAt: stat.mtime.toISOString(),
          extension: stat.isDirectory() ? "" : path.extname(filePath).toLowerCase(),
        });
      } catch { /* skip */ }
    }

    // Folders first, then alphabetical
    results.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json({ results, total: results.length });
  } catch {
    return NextResponse.json({ error: "Search failed." }, { status: 500 });
  }
}
