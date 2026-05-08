import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fs from "fs/promises";
import path from "path";

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: filePath, newName } = (await req.json()) as {
    path: string;
    newName: string;
  };

  if (!filePath || !newName) {
    return NextResponse.json({ error: "Path and new name are required." }, { status: 400 });
  }

  // Reject path separators or .. in the name
  if (newName.includes("/") || newName.includes("\\") || newName.includes("..")) {
    return NextResponse.json({ error: "Invalid name." }, { status: 400 });
  }

  const resolved = resolveDrivePath(filePath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  const newPath = path.join(path.dirname(resolved), newName);
  const newCheck = resolveDrivePath(toRelativePath(newPath));
  if (!newCheck) {
    return NextResponse.json({ error: "Invalid target path." }, { status: 400 });
  }

  try {
    await fs.access(resolved);
  } catch {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  // Check destination doesn't already exist
  try {
    await fs.access(newPath);
    return NextResponse.json({ error: "A file with this name already exists." }, { status: 409 });
  } catch {
    // Free
  }

  await fs.rename(resolved, newPath);

  return NextResponse.json({
    oldPath: filePath,
    newPath: toRelativePath(newPath),
    newName,
  });
}
