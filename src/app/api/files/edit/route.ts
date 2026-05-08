import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { resolveDrivePath } from "@/lib/path-check";
import { readFile, writeFile } from "fs/promises";
import { statSync } from "fs";
import path from "path";

function isValidUtf8(buf: Buffer): boolean {
  const text = buf.toString("utf-8");
  const replaced = (text.match(/�/g) || []).length;
  return replaced < text.length * 0.01;
}

function decodeText(buf: Buffer): string {
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
    return buf.toString("utf-8");
  }
  if (isValidUtf8(buf)) {
    return buf.toString("utf-8");
  }
  const decoder = new TextDecoder("euc-kr");
  return decoder.decode(buf);
}

const EDITABLE_EXTS = new Set([
  ".txt", ".log", ".md", ".json", ".xml", ".html", ".css", ".js", ".ts",
  ".tsx", ".jsx", ".py", ".sh", ".yml", ".yaml", ".toml", ".ini", ".cfg",
  ".env", ".conf", ".srt", ".ass", ".smi", ".csv", ".sql", ".bat", ".ps1",
  ".dockerfile", ".gitignore", ".htaccess",
]);

const MAX_EDIT_SIZE = 5 * 1024 * 1024; // 5MB

/** GET: Read file content for editing */
export async function GET(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const userPath = searchParams.get("path") || "";

  const resolved = resolveDrivePath(userPath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  let stat;
  try {
    stat = statSync(resolved);
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  if (stat.isDirectory()) {
    return NextResponse.json({ error: "Cannot edit a directory." }, { status: 400 });
  }

  if (stat.size > MAX_EDIT_SIZE) {
    return NextResponse.json({ error: "File is too large. (5MB max)" }, { status: 400 });
  }

  const ext = path.extname(resolved).toLowerCase();
  // Allow files with no extension or editable extensions
  if (ext && !EDITABLE_EXTS.has(ext)) {
    return NextResponse.json({ error: "This file type cannot be edited." }, { status: 400 });
  }

  try {
    const buf = await readFile(resolved);
    const content = decodeText(buf);
    return NextResponse.json({ content, size: stat.size });
  } catch {
    return NextResponse.json({ error: "Failed to read the file." }, { status: 500 });
  }
}

/** PUT: Save edited file content */
export async function PUT(req: NextRequest) {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: filePath, content } = (await req.json()) as { path: string; content: string };

  if (!filePath) {
    return NextResponse.json({ error: "File path is required." }, { status: 400 });
  }

  if (typeof content !== "string") {
    return NextResponse.json({ error: "Content is required." }, { status: 400 });
  }

  const resolved = resolveDrivePath(filePath);
  if (!resolved) {
    return NextResponse.json({ error: "Invalid path." }, { status: 400 });
  }

  const ext = path.extname(resolved).toLowerCase();
  if (ext && !EDITABLE_EXTS.has(ext)) {
    return NextResponse.json({ error: "This file type cannot be edited." }, { status: 400 });
  }

  try {
    await writeFile(resolved, content, "utf-8");
    const stat = statSync(resolved);
    return NextResponse.json({ success: true, size: stat.size });
  } catch {
    return NextResponse.json({ error: "Failed to save the file." }, { status: 500 });
  }
}
