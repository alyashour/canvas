"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, User } from "lucide-react";

export interface NavUser {
  id: string;
  name: string;
  email: string;
  avatarInitials: string;
  avatarColor: string;
}

interface BottomNavProps {
  user: NavUser;
  contextualLinks?: React.ReactNode;
  rightAction?: React.ReactNode;
}

export function BottomNav({
  user,
  contextualLinks,
  rightAction,
}: BottomNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 mx-auto flex max-w-6xl items-end justify-between px-6">
        {/* Bottom-Left Floating Frame */}
        <div className="pointer-events-auto relative flex h-[50px] items-center gap-3 rounded-[8px] border-[1.2px] border-[var(--ink)] bg-[var(--surface-white)] px-4 shadow-[0_2px_10px_rgba(27,36,30,0.06)]">
          <Link
            href="/"
            className="font-serif-editorial text-[17px] font-normal tracking-[-0.01em] text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
          >
            Canvas
          </Link>

          {contextualLinks && (
            <>
              <span className="h-4 w-[1px] bg-[var(--hairline-strong)]" />
              <div className="flex items-center gap-3 text-[13.5px] text-[var(--slate)]">
                {contextualLinks}
              </div>
            </>
          )}

          <span className="h-4 w-[1px] bg-[var(--hairline-strong)]" />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 text-[13.5px] text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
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
              <div className="vector-frame absolute bottom-12 left-0 w-52 p-2 shadow-[0_6px_20px_rgba(27,36,30,0.1)]">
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
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[var(--ink)] transition-colors hover:bg-[var(--linen-elevated)]"
                >
                  <User className="h-3.5 w-3.5 text-[var(--slate)]" />
                  <span>Profile</span>
                </Link>
                <a
                  href="/cdn-cgi/access/logout"
                  className="mt-1 flex items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[var(--rust)] transition-colors hover:bg-[var(--rust-bg)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Right Floating Primary Action */}
        {rightAction && (
          <div className="pointer-events-auto">{rightAction}</div>
        )}
      </div>

      {/* Quiet Version Tag */}
      <div className="pointer-events-none fixed bottom-2 left-1/2 z-30 -translate-x-1/2 font-mono-quiet text-[11px] text-[var(--muted)]">
        v0.1.0
      </div>
    </>
  );
}
