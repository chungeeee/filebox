import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath, toRelativePath } from "@/lib/path-check";
import fs from "fs/promises";

export async function POST(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: dirPath } = (await req.json()) as { path: string };

  if (!dirPath) {
    return NextResponse.json({ error: "Path is required." }, { status: 400 });
  }

  const resolved = resolveDrivePath(dirPath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  // Check the path doesn't already exist
  try {
    await fs.access(resolved);
    return NextResponse.json({ error: "Path already exists." }, { status: 409 });
  } catch {
    // Free
  }

  await fs.mkdir(resolved, { recursive: true });

  return NextResponse.json({
    path: toRelativePath(resolved),
    message: "Folder created.",
  });
}
