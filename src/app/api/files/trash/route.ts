import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { getTrashDir } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export interface TrashEntry {
  id: string;
  name: string;
  originalPath: string;
  deletedAt: string;
  size: number;
  isDirectory: boolean;
}

/** GET: List trash items */
export async function GET() {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const trashDir = getTrashDir();

  try {
    await fs.access(trashDir);
  } catch {
    return NextResponse.json({ entries: [] });
  }

  const dirents = await fs.readdir(trashDir);
  const entries: TrashEntry[] = [];

  for (const name of dirents) {
    if (!name.endsWith(".meta.json")) continue;

    const metaPath = path.join(trashDir, name);
    try {
      const metaContent = await fs.readFile(metaPath, "utf-8");
      const meta = JSON.parse(metaContent);
      const dataName = name.replace(".meta.json", "");

      entries.push({
        id: dataName,
        name: meta.originalName,
        originalPath: meta.originalPath,
        deletedAt: meta.deletedAt,
        size: meta.size,
        isDirectory: meta.isDirectory,
      });
    } catch {
      // Skip corrupted meta files
    }
  }

  // Auto-cleanup: delete items older than 30 days
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const expired: string[] = [];
  const active: TrashEntry[] = [];

  for (const entry of entries) {
    if (new Date(entry.deletedAt) < thirtyDaysAgo) {
      expired.push(entry.id);
    } else {
      active.push(entry);
    }
  }

  // Clean up expired items in background
  if (expired.length > 0) {
    (async () => {
      for (const id of expired) {
        try {
          await fs.rm(path.join(trashDir, id), { recursive: true, force: true });
          await fs.unlink(path.join(trashDir, id + ".meta.json")).catch(() => {});
        } catch { /* ignore */ }
      }
    })();
  }

  // Sort by deletedAt descending (newest first)
  active.sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());

  return NextResponse.json({ entries: active });
}

/** POST: Restore items from trash */
export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { ids } = (await req.json()) as { ids: string[] };
  if (!ids || ids.length === 0) {
    return NextResponse.json({ error: "Please select items to restore." }, { status: 400 });
  }

  const trashDir = getTrashDir();
  const results: { id: string; success: boolean; error?: string }[] = [];

  for (const id of ids) {
    const trashPath = path.join(trashDir, id);
    const metaPath = trashPath + ".meta.json";

    try {
      const metaContent = await fs.readFile(metaPath, "utf-8");
      const meta = JSON.parse(metaContent);

      // Resolve original path
      const { resolveDrivePath } = await import("@/lib/path-check");
      const originalResolved = resolveDrivePath(meta.originalPath);
      if (!originalResolved) {
        results.push({ id, success: false, error: "Original path not found." });
        continue;
      }

      // Ensure parent directory exists
      const parentDir = path.dirname(originalResolved);
      await fs.mkdir(parentDir, { recursive: true });

      // Handle name collision
      let destPath = originalResolved;
      try {
        await fs.access(destPath);
        // File exists at original location, add suffix
        const ext = path.extname(meta.originalName);
        const base = path.basename(meta.originalName, ext);
        destPath = path.join(parentDir, `${base}_restored${ext}`);
      } catch {
        // Original path is free
      }

      await fs.rename(trashPath, destPath);
      await fs.unlink(metaPath);
      results.push({ id, success: true });
    } catch {
      results.push({ id, success: false, error: "Restore failed" });
    }
  }

  return NextResponse.json({ results });
}

/** DELETE: Empty trash (permanent delete all) */
export async function DELETE() {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const trashDir = getTrashDir();

  try {
    await fs.rm(trashDir, { recursive: true, force: true });
    await fs.mkdir(trashDir, { recursive: true });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to empty the trash." }, { status: 500 });
  }
}
