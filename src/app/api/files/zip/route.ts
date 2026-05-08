import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";
import archiver from "archiver";
import { createWriteStream } from "fs";

/** POST: Compress files into a ZIP, or extract a ZIP */
export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { action, paths } = (await req.json()) as {
    action: "compress" | "decompress";
    paths: string[];
  };

  if (action === "compress") {
    if (!paths || paths.length === 0) {
      return NextResponse.json({ error: "Please select files to compress." }, { status: 400 });
    }

    // Determine output path (same directory as first file)
    const firstResolved = resolveDrivePath(paths[0]);
    if (!firstResolved) {
      return NextResponse.json({ error: "Invalid path." }, { status: 400 });
    }
    const parentDir = path.dirname(firstResolved);

    let zipName = paths.length === 1
      ? path.basename(firstResolved, path.extname(firstResolved)) + ".zip"
      : `archive_${Date.now()}.zip`;
    let zipPath = path.join(parentDir, zipName);

    // Avoid collision
    try {
      await fs.access(zipPath);
      zipName = `archive_${Date.now()}.zip`;
      zipPath = path.join(parentDir, zipName);
    } catch { /* path is free */ }

    const archive = archiver("zip", { zlib: { level: 5 } });
    const output = createWriteStream(zipPath);

    archive.pipe(output);

    for (const p of paths) {
      const resolved = resolveDrivePath(p);
      if (!resolved) continue;

      try {
        const stat = await fs.stat(resolved);
        if (stat.isDirectory()) {
          archive.directory(resolved, path.basename(resolved));
        } else {
          archive.file(resolved, { name: path.basename(resolved) });
        }
      } catch { /* skip */ }
    }

    await archive.finalize();
    await new Promise<void>((resolve, reject) => {
      output.on("close", resolve);
      output.on("error", reject);
    });

    return NextResponse.json({
      success: true,
      path: toRelativePath(zipPath),
      name: zipName,
    });
  }

  if (action === "decompress") {
    if (!paths || paths.length !== 1) {
      return NextResponse.json({ error: "Please select a single ZIP file." }, { status: 400 });
    }

    const zipResolved = resolveDrivePath(paths[0]);
    if (!zipResolved) {
      return NextResponse.json({ error: "Invalid path." }, { status: 400 });
    }

    const ext = path.extname(zipResolved).toLowerCase();
    if (ext !== ".zip") {
      return NextResponse.json({ error: "Only ZIP files can be extracted." }, { status: 400 });
    }

    // Extract to a folder with same name as zip
    const baseName = path.basename(zipResolved, ".zip");
    const parentDir = path.dirname(zipResolved);
    let extractDir = path.join(parentDir, baseName);

    try {
      await fs.access(extractDir);
      extractDir = path.join(parentDir, `${baseName}_${Date.now()}`);
    } catch { /* path is free */ }

    await fs.mkdir(extractDir, { recursive: true });

    // execFile (not execSync with shell) to prevent command injection
    const { execFileSync } = await import("child_process");
    try {
      execFileSync("unzip", ["-o", zipResolved, "-d", extractDir], { timeout: 300000 });
    } catch {
      return NextResponse.json({ error: "Extraction failed." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      path: toRelativePath(extractDir),
      name: path.basename(extractDir),
    });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
