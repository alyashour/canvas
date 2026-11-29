"use client";

import React from "react";
import Link from "next/link";
import { ProfileMenu } from "./ProfileMenu";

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
  return (
    <>
      {/* Top-Right Page Profile */}
      <div className="absolute top-5 right-6 z-40">
        <ProfileMenu user={user} />
      </div>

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
