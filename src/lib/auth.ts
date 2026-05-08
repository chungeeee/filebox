import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { query, queryOne } from "./db";

const MAX_LOGIN_FAILURES = 5;
const LOGIN_ERROR = "Invalid nickname or password.";

interface UserRow {
  id: number;
  nickname: string;
  password_hash: string;
  is_approved: string;
  login_failures: number;
}

export function createAuthOptions(): NextAuthOptions {
  return {
    providers: [
      CredentialsProvider({
        name: "Credentials",
        credentials: {
          nickname: { label: "Nickname", type: "text" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials) {
          if (!credentials?.nickname || !credentials?.password) {
            throw new Error("Please enter your nickname and password.");
          }

          const user = await queryOne<UserRow>(
            "SELECT id, nickname, password_hash, is_approved, login_failures FROM users WHERE nickname = $1",
            [credentials.nickname]
          );

          if (!user) {
            throw new Error(LOGIN_ERROR);
          }

          if (user.login_failures >= MAX_LOGIN_FAILURES) {
            throw new Error("Account is locked. Please contact the administrator.");
          }

          if (user.is_approved !== "Y") {
            throw new Error("Your account has not been approved yet.");
          }

          const isValid = await bcrypt.compare(
            credentials.password,
            user.password_hash
          );

          if (!isValid) {
            await query(
              "UPDATE users SET login_failures = login_failures + 1, updated_at = NOW() WHERE id = $1",
              [user.id]
            );
            throw new Error(LOGIN_ERROR);
          }

          // Reset failure count on success
          if (user.login_failures > 0) {
            await query(
              "UPDATE users SET login_failures = 0, updated_at = NOW() WHERE id = $1",
              [user.id]
            );
          }

          return {
            id: String(user.id),
            name: user.nickname,
          } as { id: string; name: string };
        },
      }),
    ],
    session: {
      strategy: "jwt",
      maxAge: 24 * 60 * 60, // 1 day (no renewal)
      updateAge: 24 * 60 * 60,
    },
    cookies: {
      sessionToken: {
        name: "drive_session",
        options: {
          httpOnly: true,
          sameSite: process.env.COOKIE_SECURE === "false" ? "lax" : "strict",
          path: "/",
          secure: process.env.COOKIE_SECURE !== "false",
        },
      },
    },
    pages: {
      signIn: "/login",
    },
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.userId = user.id;
          token.nickname = user.name;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          (session.user as { id?: string }).id = token.userId as string;
          session.user.name = token.nickname as string;
        }
        return session;
      },
    },
  };
}

export async function registerUser(
  nickname: string,
  password: string
): Promise<{ success: boolean; error?: string }> {
  const existing = await queryOne(
    "SELECT id FROM users WHERE nickname = $1",
    [nickname]
  );

  if (existing) {
    return { success: false, error: "This nickname is already in use." };
  }

  const hash = await bcrypt.hash(password, 12);

  await queryOne(
    "INSERT INTO users (nickname, password_hash) VALUES ($1, $2) RETURNING id",
    [nickname, hash]
  );

  return { success: true };
}
