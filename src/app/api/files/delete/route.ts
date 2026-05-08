import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, getTrashDir } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { paths, permanent } = (await req.json()) as { paths: string[]; permanent?: boolean };

  if (!paths || paths.length === 0) {
    return NextResponse.json({ error: "Please select items to delete." }, { status: 400 });
  }

  const results: { path: string; success: boolean; error?: string }[] = [];
  const trashDir = getTrashDir();

  // Ensure trash directory exists
  if (!permanent) {
    await fs.mkdir(trashDir, { recursive: true });
  }

  for (const p of paths) {
    const resolved = resolveDrivePath(p);
    if (!resolved) {
      results.push({ path: p, success: false, error: "Invalid path" });
      continue;
    }

    try {
      if (permanent) {
        // Permanent delete (for emptying trash)
        const stat = await fs.stat(resolved);
        if (stat.isDirectory()) {
          await fs.rm(resolved, { recursive: true, force: true });
        } else {
          await fs.unlink(resolved);
        }
      } else {
        // Move to trash
        const baseName = path.basename(resolved);
        const trashName = `${Date.now()}_${baseName}`;
        const trashPath = path.join(trashDir, trashName);

        // Store metadata
        const stat = await fs.stat(resolved);
        const meta = {
          originalPath: p,
          originalName: baseName,
          deletedAt: new Date().toISOString(),
          size: stat.size,
          isDirectory: stat.isDirectory(),
        };

        await fs.rename(resolved, trashPath);
        await fs.writeFile(trashPath + ".meta.json", JSON.stringify(meta));
      }
      results.push({ path: p, success: true });
    } catch {
      results.push({ path: p, success: false, error: "Delete failed" });
    }
  }

  return NextResponse.json({ results });
}
