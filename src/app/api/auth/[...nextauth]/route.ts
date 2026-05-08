import NextAuth from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { NextRequest } from "next/server";

type RouteContext = { params: Promise<{ nextauth: string[] }> };

async function handleAuth(req: NextRequest, context: RouteContext) {
  const host = req.headers.get("host") || "localhost:8080";
  const proto = process.env.COOKIE_SECURE === "false" ? "http" : "https";

  const saved = process.env.NEXTAUTH_URL;
  process.env.NEXTAUTH_URL = `${proto}://${host}`;

  const handler = NextAuth(createAuthOptions());
  const res = await handler(req, context);

  process.env.NEXTAUTH_URL = saved;
  return res;
}

export { handleAuth as GET, handleAuth as POST };
