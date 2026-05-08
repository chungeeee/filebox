import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { getDriveRoot } from "@/lib/path-check";
import { execFileSync } from "child_process";

export async function GET() {
  const session = await getServerSession(createAuthOptions());
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const root = getDriveRoot();
    // Use df to get filesystem stats for the drive root
    // execFileSync (not shell) to prevent command injection
    const dfOutput = execFileSync("df", ["-B1", root]).toString().trim();
    const lines = dfOutput.split("\n");
    const parts = lines[lines.length - 1].split(/\s+/);
    // parts: [filesystem, total, used, available, use%, mountpoint]
    const total = parseInt(parts[1], 10);
    const used = parseInt(parts[2], 10);
    const available = parseInt(parts[3], 10);

    return NextResponse.json({ total, used, available });
  } catch {
    return NextResponse.json({ error: "Failed to read storage usage." }, { status: 500 });
  }
}
