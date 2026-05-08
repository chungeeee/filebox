"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const checkRes = await fetch("/api/auth/login-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, password }),
    });

    if (!checkRes.ok) {
      const data = await checkRes.json();
      setError(data.error);
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", {
      redirect: false,
      nickname,
      password,
    });

    setLoading(false);

    if (result?.error) {
      const msg = result.error === "CredentialsSignin"
        ? "Invalid nickname or password."
        : result.error;
      setError(msg);
    } else {
      router.push("/");
      router.refresh();
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname, password }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error);
    } else {
      setIsRegister(false);
      setSuccess("Registration complete.\nYou can sign in once an administrator approves your account.");
      setNickname("");
      setPassword("");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-center mb-8">Drive</h1>

        <form
          onSubmit={isRegister ? handleRegister : handleLogin}
          className="bg-[var(--bg-secondary)] rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-center">
            {isRegister ? "Sign up" : "Sign in"}
          </h2>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg p-3 whitespace-pre-line">
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-500/10 border border-green-500/20 text-green-400 text-sm rounded-lg p-3 whitespace-pre-line">
              {success}
            </div>
          )}

          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">
              Nickname
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none transition-colors"
              required
              minLength={2}
              maxLength={50}
            />
          </div>

          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none transition-colors"
              required
              minLength={8}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            {loading
              ? "Working..."
              : isRegister
                ? "Sign up"
                : "Sign in"}
          </button>

          <p className="text-center text-sm text-[var(--text-secondary)]">
            {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError("");
                setSuccess("");
              }}
              className="text-[var(--accent)] hover:underline"
            >
              {isRegister ? "Sign in" : "Sign up"}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
