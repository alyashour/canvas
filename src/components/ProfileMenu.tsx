"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, User } from "lucide-react";
import type { NavUser } from "./BottomNav";

interface ProfileMenuProps {
  user: NavUser;
}

export function ProfileMenu({ user }: ProfileMenuProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        onClick={() => setMenuOpen((o) => !o)}
        className="flex items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13.5px] text-[var(--ink)] transition-colors hover:bg-[var(--linen-elevated)] hover:text-[var(--emerald)]"
      >
        <span
          className="flex h-5 w-5 items-center justify-center rounded-[4px] text-[10px] font-medium text-white"
          style={{ backgroundColor: user.avatarColor }}
        >
          {user.avatarInitials}
        </span>
        <span>{user.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--slate)]" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="vector-frame absolute right-0 top-full mt-2 w-52 p-2 shadow-[0_6px_20px_rgba(27,36,30,0.1)]"
        >
          <div className="border-b border-[var(--hairline)] px-2.5 py-2">
            <div className="text-[13px] font-medium text-[var(--ink)]">
              {user.name}
            </div>
            <div className="font-mono-quiet truncate text-[11px] text-[var(--slate)]">
              {user.email}
            </div>
          </div>
          <Link
            href="/profile"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[var(--ink)] transition-colors hover:bg-[var(--linen-elevated)]"
          >
            <User className="h-3.5 w-3.5 text-[var(--slate)]" />
            <span>Profile</span>
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true);
              try {
                await fetch("/api/auth/logout", { method: "POST" });
                setMenuOpen(false);
                router.push("/login");
                router.refresh();
              } finally {
                setSigningOut(false);
              }
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[var(--rust)] transition-colors hover:bg-[var(--rust-bg)] disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signingOut ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
