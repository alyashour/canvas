"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BottomNav, type NavUser } from "./BottomNav";

interface ProfileClientProps {
  user: NavUser;
}

export function ProfileClient({ user }: ProfileClientProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<NavUser>(user);
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const isDirty = trimmedName !== currentUser.name;
  const canSave = !saving && trimmedName.length > 0 && isDirty;

  const saveProfile = useCallback(async () => {
    if (!canSave) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });

      const data = (await res.json()) as { user?: NavUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Could not update profile.");
        return;
      }

      setCurrentUser(data.user);
      setName(data.user.name);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Could not update profile.");
    } finally {
      setSaving(false);
    }
  }, [canSave, trimmedName, router]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveProfile();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saveProfile]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void saveProfile();
  }

  return (
    <div className="mx-auto max-w-xl px-6 pt-14 pb-32">
      <h1 className="font-serif-editorial mb-10 text-[38px] font-normal tracking-[-0.02em] text-[var(--ink)]">
        Profile
      </h1>

      <form
        onSubmit={handleSubmit}
        className="vector-frame space-y-6 p-6 shadow-[0_2px_10px_rgba(27,36,30,0.04)]"
      >
        <div className="flex items-center gap-4 border-b border-[var(--hairline)] pb-5">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-[15px] font-medium text-white"
            style={{ backgroundColor: currentUser.avatarColor }}
          >
            {currentUser.avatarInitials}
          </span>
          <div className="min-w-0">
            <div className="font-serif-editorial truncate text-[21px] font-normal text-[var(--ink)]">
              {currentUser.name}
            </div>
            <div className="font-mono-quiet truncate text-[12.5px] text-[var(--slate)]">
              {currentUser.email}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-name"
            className="block text-[13.5px] font-medium text-[var(--ink)]"
          >
            Name
          </label>
          <input
            id="profile-name"
            type="text"
            value={name}
            maxLength={100}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
              setError(null);
            }}
            placeholder="Your name"
            className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[15px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="profile-email"
            className="block text-[13.5px] font-medium text-[var(--ink)]"
          >
            Email
          </label>
          <input
            id="profile-email"
            type="email"
            value={currentUser.email}
            readOnly
            disabled
            aria-readonly="true"
            className="font-mono-quiet w-full cursor-not-allowed rounded-[6px] border border-[var(--hairline)] bg-[var(--linen-elevated)] px-3 py-2 text-[13.5px] text-[var(--slate)] outline-none"
          />
        </div>

        {error && (
          <p role="alert" className="text-[13px] text-[var(--rust)]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between pt-2">
          <div className="text-[13px] text-[var(--emerald)]">
            {saved && !isDirty ? "Saved" : ""}
          </div>

          <button
            type="submit"
            disabled={!canSave}
            className="flex items-center gap-2 rounded-[6px] bg-[var(--emerald)] px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--emerald-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>{saving ? "Saving…" : "Save"}</span>
            <span className="font-mono-quiet text-[11px] opacity-80">⌘S</span>
          </button>
        </div>
      </form>

      <BottomNav
        user={currentUser}
        contextualLinks={
          <>
            <Link href="/ideas" className="transition-colors hover:text-[var(--ink)]">
              Ideas
            </Link>
            <span className="text-[var(--hairline-strong)]">·</span>
            <Link
              href="/criteria"
              className="transition-colors hover:text-[var(--ink)]"
            >
              Criteria
            </Link>
          </>
        }
      />
    </div>
  );
}
