import { NextRequest, NextResponse } from "next/server";
import { registerUser } from "@/lib/auth";

const NICKNAME_REGEX = /^[a-zA-Z0-9_-]{2,50}$/;
const PASSWORD_MIN_LENGTH = 8;

export async function POST(req: NextRequest) {
  const { nickname, password } = await req.json();

  if (!nickname || !password) {
    return NextResponse.json(
      { error: "Please enter your nickname and password." },
      { status: 400 }
    );
  }

  if (!NICKNAME_REGEX.test(nickname)) {
    return NextResponse.json(
      { error: "Nickname must be 2-50 characters: letters, numbers, underscore or hyphen." },
      { status: 400 }
    );
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    return NextResponse.json(
      { error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.` },
      { status: 400 }
    );
  }

  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  if (!hasLetter || !hasNumber || !hasSpecial) {
    return NextResponse.json(
      { error: "Password must contain letters, numbers, and a special character." },
      { status: 400 }
    );
  }

  const result = await registerUser(nickname, password);

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  return NextResponse.json({
    message: "Registration complete. You can sign in once an administrator approves your account.",
  });
}
