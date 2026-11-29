"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

interface PasswordLoginFormProps {
  nextPath: string;
}

export function PasswordLoginForm({ nextPath }: PasswordLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/password-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          next: nextPath,
        }),
      });

      const data = (await res.json()) as {
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Invalid email or password.");
        return;
      }

      router.push(data.redirectTo ?? nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="block text-[13px] font-medium text-[var(--ink)]"
        >
          Email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          placeholder="you@example.com"
          required
          className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="login-password"
          className="block text-[13px] font-medium text-[var(--ink)]"
        >
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          required
          className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
        />
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-[var(--rust)]">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !email.trim() || !password}
        className="w-full rounded-[6px] bg-[var(--ink)] px-4 py-2.5 text-[14px] font-medium text-[var(--linen-elevated)] transition-colors hover:bg-[var(--emerald-hover)] disabled:cursor-not-allowed disabled:opacity-45"
      >
        {submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
