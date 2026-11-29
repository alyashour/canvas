"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

interface DevLoginFormProps {
  defaultEmail: string;
  nextPath: string;
}

export function DevLoginForm({ defaultEmail, nextPath }: DevLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next: nextPath }),
      });

      const data = (await res.json()) as {
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not sign in.");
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
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-[var(--hairline)] pt-5">
      <div className="space-y-1.5">
        <label
          htmlFor="dev-login-email"
          className="block text-[13px] font-medium text-[var(--slate)]"
        >
          Local email
        </label>
        <input
          id="dev-login-email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          placeholder="alya@example.com"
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
        disabled={submitting || !email.trim()}
        className="w-full rounded-[6px] bg-[var(--emerald)] px-4 py-2 text-[14px] font-medium text-white transition-colors hover:bg-[var(--emerald-hover)] disabled:cursor-not-allowed disabled:opacity-45"
      >
        {submitting ? "Signing in…" : "Sign in with email"}
      </button>
    </form>
  );
}
