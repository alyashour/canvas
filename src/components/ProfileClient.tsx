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

function formatJoinedDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return "—";
  return new Date(timestampMs).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function previewInitials(name: string, fallback: string): string {
  const letters = name.trim().replace(/\s+/g, "");
  if (!letters) return fallback;
  return letters.slice(0, 2).toUpperCase();
}

export function ProfileClient({ user }: ProfileClientProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser>(user);
  const [name, setName] = useState(user.name);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor.toUpperCase());
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(user.hasPassword);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const trimmedName = name.trim();
  const normalizedColor = avatarColor.trim().toUpperCase();
  const isValidColor = HEX_COLOR_RE.test(normalizedColor);
  const isValidName = trimmedName.length > 2;
  const displayInitials = previewInitials(name, currentUser.avatarInitials);

  const isProfileDirty =
    trimmedName !== currentUser.name ||
    normalizedColor !== currentUser.avatarColor.toUpperCase();
  const isPasswordDirty = newPassword.length > 0;
  const isPasswordValid =
    !isPasswordDirty ||
    (newPassword.length >= 8 && (!hasPassword || currentPassword.length > 0));
  const isDirty = isProfileDirty || isPasswordDirty;
  const canSave =
    !saving && isValidName && isValidColor && isPasswordValid && isDirty;

  const saveProfile = useCallback(async () => {
    if (!canSave) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      if (isProfileDirty) {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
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
        setAvatarColor(data.user.avatarColor.toUpperCase());
      }

      if (isPasswordDirty) {
        const res = await fetch("/api/profile/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword: hasPassword ? currentPassword : undefined,
            newPassword,
          }),
        });
        const data = (await res.json()) as {
          hasPassword?: boolean;
          error?: string;
        };
        if (!res.ok) {
          setError(data.error ?? "Could not update password.");
          return;
        }
        setHasPassword(Boolean(data.hasPassword));
        setCurrentPassword("");
        setNewPassword("");
      }

      setSaved(true);
      router.refresh();
    } catch {
      setError("Could not update profile.");
    } finally {
      setSaving(false);
    }
  }, [
    canSave,
    isProfileDirty,
    isPasswordDirty,
    trimmedName,
    normalizedColor,
    hasPassword,
    currentPassword,
    newPassword,
    router,
  ]);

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
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] text-[15px] font-medium text-white transition-colors"
            style={{
              backgroundColor: isValidColor
                ? normalizedColor
                : currentUser.avatarColor,
            }}
          >
            {displayInitials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-serif-editorial truncate text-[21px] font-normal text-[var(--ink)]">
              {trimmedName || currentUser.name}
            </div>
            <div className="font-mono-quiet flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--slate)]">
              <span className="truncate">{currentUser.email}</span>
              <span className="text-[var(--hairline-strong)]">·</span>
              <span>Joined {formatJoinedDate(currentUser.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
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
              minLength={3}
              maxLength={100}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
                setError(null);
              }}
              placeholder="At least 3 characters"
              className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[15px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-avatar-color"
              className="block text-[13.5px] font-medium text-[var(--ink)]"
            >
              Avatar color
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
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
                      className={`h-7 w-7 rounded-[5px] border transition-transform ${
                        selected
                          ? "scale-105 border-[var(--ink)] ring-1 ring-[var(--ink)]"
                          : "border-[var(--hairline-strong)] hover:scale-105"
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  );
                })}
              </div>

              <div className="flex min-w-[140px] flex-1 items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick avatar color"
                  value={isValidColor ? normalizedColor : currentUser.avatarColor}
                  onChange={(e) => {
                    setAvatarColor(e.target.value.toUpperCase());
                    setSaved(false);
                    setError(null);
                  }}
                  className="h-[34px] w-9 shrink-0 cursor-pointer rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] p-0.5"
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
                  className="font-mono-quiet w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-1.5 text-[13px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[var(--hairline)] pt-5">
          {hasPassword ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-current-password"
                  className="block text-[13.5px] font-medium text-[var(--ink)]"
                >
                  Current password
                </label>
                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setSaved(false);
                    setError(null);
                  }}
                  className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-new-password"
                  className="block text-[13.5px] font-medium text-[var(--ink)]"
                >
                  New password
                </label>
                <input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setSaved(false);
                    setError(null);
                  }}
                  placeholder="At least 8 characters"
                  className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="profile-new-password"
                className="block text-[13.5px] font-medium text-[var(--ink)]"
              >
                Password
              </label>
              <input
                id="profile-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setSaved(false);
                  setError(null);
                }}
                placeholder="Optional · at least 8 characters"
                className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none transition-colors focus:border-[var(--emerald)]"
              />
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="text-[13px] text-[var(--rust)]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between border-t border-[var(--hairline)] pt-5">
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

          <div className="flex items-center gap-3">
            {saved && !isDirty && (
              <span className="text-[13px] text-[var(--emerald)]">Saved</span>
            )}
            <button
              type="submit"
              disabled={!canSave}
              className="flex items-center gap-2 rounded-[6px] bg-[var(--emerald)] px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-[var(--emerald-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span>{saving ? "Saving…" : "Save"}</span>
              <span className="font-mono-quiet text-[11px] opacity-80">⌘S</span>
            </button>
          </div>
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
