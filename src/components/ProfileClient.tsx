"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AuthenticatedUser } from "@/lib/auth";
import { BottomNav } from "./BottomNav";

interface ProfileClientProps {
  user: AuthenticatedUser;
}

const AVATAR_COLOR_SWATCHES = [
  "#1F6E58",
  "#2B362F",
  "#5E6B62",
  "#8A5A3B",
  "#3B5B78",
  "#7A4248",
];

const HEX_COLOR_RE = /^#[0-9A-F]{6}$/;

function formatCreatedAt(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return "—";
  return `${new Date(timestampMs).toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export function ProfileClient({ user }: ProfileClientProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser>(user);
  const [name, setName] = useState(user.name);
  const [avatarInitials, setAvatarInitials] = useState(user.avatarInitials);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor.toUpperCase());
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = name.trim();
  const normalizedInitials = avatarInitials.trim().replace(/\s+/g, "").toUpperCase();
  const normalizedColor = avatarColor.trim().toUpperCase();
  const isValidColor = HEX_COLOR_RE.test(normalizedColor);
  const isValidInitials = normalizedInitials.length >= 1 && normalizedInitials.length <= 2;

  const isDirty =
    trimmedName !== currentUser.name ||
    normalizedInitials !== currentUser.avatarInitials ||
    normalizedColor !== currentUser.avatarColor.toUpperCase();
  const canSave =
    !saving && trimmedName.length > 0 && isValidInitials && isValidColor && isDirty;

  const saveProfile = useCallback(async () => {
    if (!canSave) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          avatarInitials: normalizedInitials,
          avatarColor: normalizedColor,
        }),
      });

      const data = (await res.json()) as {
        user?: AuthenticatedUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Could not update profile.");
        return;
      }

      setCurrentUser(data.user);
      setName(data.user.name);
      setAvatarInitials(data.user.avatarInitials);
      setAvatarColor(data.user.avatarColor.toUpperCase());
      setSaved(true);
      router.refresh();
    } catch {
      setError("Could not update profile.");
    } finally {
      setSaving(false);
    }
  }, [canSave, trimmedName, normalizedInitials, normalizedColor, router]);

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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] text-[15px] font-medium text-white transition-colors"
            style={{
              backgroundColor: isValidColor
                ? normalizedColor
                : currentUser.avatarColor,
            }}
          >
            {normalizedInitials || currentUser.avatarInitials}
          </span>
          <div className="min-w-0">
            <div className="font-serif-editorial truncate text-[21px] font-normal text-[var(--ink)]">
              {trimmedName || currentUser.name}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-avatar-initials"
              className="block text-[13.5px] font-medium text-[var(--ink)]"
            >
              Avatar initials
            </label>
            <input
              id="profile-avatar-initials"
              type="text"
              value={avatarInitials}
              maxLength={2}
              onChange={(e) => {
                setAvatarInitials(e.target.value.toUpperCase());
                setSaved(false);
                setError(null);
              }}
              placeholder="AB"
              className="font-mono-quiet w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-avatar-color"
              className="block text-[13.5px] font-medium text-[var(--ink)]"
            >
              Avatar color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick avatar color"
                value={isValidColor ? normalizedColor : currentUser.avatarColor}
                onChange={(e) => {
                  setAvatarColor(e.target.value.toUpperCase());
                  setSaved(false);
                  setError(null);
                }}
                className="h-[38px] w-10 shrink-0 cursor-pointer rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] p-1"
              />
              <input
                id="profile-avatar-color"
                type="text"
                value={avatarColor}
                maxLength={7}
                onChange={(e) => {
                  setAvatarColor(e.target.value.toUpperCase());
                  setSaved(false);
                  setError(null);
                }}
                placeholder="#1F6E58"
                className="font-mono-quiet w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[13.5px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
              />
            </div>
            <div className="flex items-center gap-1.5 pt-1">
              {AVATAR_COLOR_SWATCHES.map((swatch) => {
                const selected = normalizedColor === swatch;
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Select color ${swatch}`}
                    onClick={() => {
                      setAvatarColor(swatch);
                      setSaved(false);
                      setError(null);
                    }}
                    className={`h-5 w-5 rounded-[4px] border transition-transform ${
                      selected
                        ? "scale-110 border-[var(--ink)] ring-1 ring-[var(--ink)]"
                        : "border-[var(--hairline-strong)] hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
          </div>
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

        <div className="space-y-1.5">
          <label
            htmlFor="profile-created-at"
            className="block text-[13.5px] font-medium text-[var(--ink)]"
          >
            Created
          </label>
          <input
            id="profile-created-at"
            type="text"
            value={formatCreatedAt(currentUser.createdAt)}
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

      <div className="mt-8 border-t border-[var(--hairline)] pt-6">
        <button
          type="button"
          disabled={signingOut}
          onClick={async () => {
            setSigningOut(true);
            try {
              await fetch("/api/auth/logout", { method: "POST" });
              router.push("/login");
              router.refresh();
            } finally {
              setSigningOut(false);
            }
          }}
          className="rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3.5 py-2 text-[13.5px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] disabled:opacity-50"
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>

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
