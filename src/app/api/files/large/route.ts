import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { getDriveRoot, toRelativePath } from "@/lib/path-check";
import { execFileSync } from "child_process";
import { statSync } from "fs";
import path from "path";

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get("limit") || "100", 10), 500);

  const root = getDriveRoot();

  try {
    // List every file with its size in one find call (printf size + path)
    const output = execFileSync("find", [
      root,
      "-not", "-path", "*/.drive-trash/*",
      "-not", "-path", "*/.*",
      "-type", "f",
      "-printf", "%s\\t%p\\n",
    ], { timeout: 60000, maxBuffer: 50 * 1024 * 1024 }).toString().trim();

    if (!output) {
      return NextResponse.json({ files: [], totalScanned: 0 });
    }

    const lines = output.split("\n");
    // Parse and sort by size descending
    const parsed = lines.map((line) => {
      const tab = line.indexOf("\t");
      return { size: parseInt(line.substring(0, tab), 10), filePath: line.substring(tab + 1) };
    });
    parsed.sort((a, b) => b.size - a.size);

    const files = parsed.slice(0, limit).map(({ size, filePath }) => ({
      name: path.basename(filePath),
      path: toRelativePath(filePath),
      size,
      modifiedAt: "",
      extension: path.extname(filePath).toLowerCase(),
    }));

    // Stat only the top N (avoid statting every file)
    for (const f of files) {
      try {
        const resolved = path.join(root, f.path.slice(1)); // toRelativePath result begins with '/'
        const stat = statSync(resolved);
        f.modifiedAt = stat.mtime.toISOString();
      } catch { /* skip */ }
    }

    return NextResponse.json({ files, totalScanned: lines.length });
  } catch {
    return NextResponse.json({ error: "File scan failed." }, { status: 500 });
  }
}
