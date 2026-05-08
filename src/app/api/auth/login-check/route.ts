import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query, queryOne } from "@/lib/db";

const MAX_LOGIN_FAILURES = 5;
const LOGIN_ERROR = "Invalid nickname or password.";

interface UserRow {
  id: number;
  nickname: string;
  password_hash: string;
  is_approved: string;
  login_failures: number;
}

export async function POST(req: NextRequest) {
  const { nickname, password } = await req.json();

  if (!nickname || !password) {
    return NextResponse.json(
      { error: "Please enter your nickname and password." },
      { status: 400 }
    );
  }

  const user = await queryOne<UserRow>(
    "SELECT id, nickname, password_hash, is_approved, login_failures FROM users WHERE nickname = $1",
    [nickname]
  );

  if (!user) {
    return NextResponse.json({ error: LOGIN_ERROR }, { status: 401 });
  }

  if (user.login_failures >= MAX_LOGIN_FAILURES) {
    return NextResponse.json(
      { error: "Too many failed login attempts. The account is locked.\nPlease contact the administrator." },
      { status: 403 }
    );
  }

  if (user.is_approved !== "Y") {
    return NextResponse.json(
      { error: "Awaiting administrator approval.\nYou can sign in once your account is approved." },
      { status: 403 }
    );
  }

  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    const newCount = user.login_failures + 1;
    await query(
      "UPDATE users SET login_failures = $1, updated_at = NOW() WHERE id = $2",
      [newCount, user.id]
    );

    if (newCount >= MAX_LOGIN_FAILURES) {
      return NextResponse.json(
        { error: "Too many failed login attempts. The account is locked.\nPlease contact the administrator." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: `${LOGIN_ERROR} (${newCount}/${MAX_LOGIN_FAILURES})` },
      { status: 401 }
    );
  }

  if (user.login_failures > 0) {
    await query(
      "UPDATE users SET login_failures = 0, updated_at = NOW() WHERE id = $1",
      [user.id]
    );
  }

  return NextResponse.json({ ok: true });
}
