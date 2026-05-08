import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { getDriveRoot, toRelativePath } from "@/lib/path-check";
import { execFileSync } from "child_process";
import { statSync } from "fs";
import path from "path";

const TYPE_EXTS: Record<string, string[]> = {
  image: [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".heic", ".raw", ".tiff"],
  video: [".mp4", ".mkv", ".avi", ".webm", ".mov", ".wmv", ".flv", ".m4v"],
  audio: [".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a", ".wma", ".opus"],
  document: [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".md", ".csv", ".rtf"],
};

const MAX_RESULTS = 1000;

export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "";

  const exts = TYPE_EXTS[type];
  if (!exts) {
    return NextResponse.json({ error: "Invalid type. (image, video, audio, document)" }, { status: 400 });
  }

  const root = getDriveRoot();

  // Build a find command that matches any of the given extensions (case-insensitive)
  const nameArgs: string[] = [];
  exts.forEach((ext, i) => {
    if (i > 0) nameArgs.push("-o");
    nameArgs.push("-iname", `*${ext}`);
  });

  try {
    const output = execFileSync("find", [
      root,
      "-not", "-path", "*/.drive-trash/*",
      "-not", "-path", "*/.*",
      "(", ...nameArgs, ")",
      "-type", "f",
    ], { timeout: 120000, maxBuffer: 50 * 1024 * 1024 }).toString().trim();

    if (!output) {
      return NextResponse.json({ results: [], total: 0 });
    }

    const files = output.split("\n").slice(0, MAX_RESULTS);
    const results = [];

    for (const filePath of files) {
      try {
        const stat = statSync(filePath);
        results.push({
          name: path.basename(filePath),
          path: toRelativePath(filePath),
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          extension: path.extname(filePath).toLowerCase(),
          isDirectory: false as const,
        });
      } catch { /* skip */ }
    }

    // Newest first
    results.sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());

    return NextResponse.json({ results, total: results.length });
  } catch {
    return NextResponse.json({ error: "File scan failed." }, { status: 500 });
  }
}
