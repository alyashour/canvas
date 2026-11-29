"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import pkg from "../../package.json";
import { ProfileMenu } from "./ProfileMenu";
import { IdeaPickerModal, type IdeaPickerMode } from "./IdeaPickerModal";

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
  extraLinks?: React.ReactNode;
  rightAction?: React.ReactNode;
  bottomClassName?: string;
}

export function BottomNav({
  user,
  contextualLinks,
  extraLinks,
  rightAction,
  bottomClassName = "bottom-5",
}: BottomNavProps) {
  const pathname = usePathname();
  const [pickerMode, setPickerMode] = useState<IdeaPickerMode | null>(null);

  const isEditRoute = /^\/ideas\/[^/]+\/explore\/?$/.test(pathname);
  const isViewRoute = /^\/ideas\/[^/]+\/?$/.test(pathname);

  return (
    <>
      {/* Top-Right Page Profile */}
      <div className="absolute top-5 right-6 z-40">
        <ProfileMenu user={user} />
      </div>

      <div
        className={`pointer-events-none fixed inset-x-0 ${bottomClassName} z-40 mx-auto flex max-w-6xl items-end px-6 ${
          rightAction ? "justify-between" : "justify-center"
        }`}
      >
        {/* Bottom Floating Header */}
        <div className="pointer-events-auto relative flex h-[50px] items-center gap-3 rounded-[8px] border-[1.2px] border-[var(--ink)] bg-[var(--surface-white)] px-4 shadow-[0_2px_10px_rgba(27,36,30,0.06)]">
          <Link
            href="/"
            className="font-serif-editorial text-[17px] font-normal tracking-[-0.01em] text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
          >
            Canvas
          </Link>

          <span className="h-4 w-[1px] bg-[var(--hairline-strong)]" />
          <div className="flex items-center gap-3 text-[13.5px] text-[var(--slate)]">
            {contextualLinks && (
              <>
                {contextualLinks}
                <span className="text-[var(--hairline-strong)]">·</span>
              </>
            )}

            <button
              type="button"
              onClick={() => setPickerMode("edit")}
              className={`whitespace-nowrap transition-colors ${
                isEditRoute
                  ? "font-medium text-[var(--ink)] hover:text-[var(--emerald)]"
                  : "hover:text-[var(--ink)]"
              }`}
            >
              Edit
            </button>
            <span className="text-[var(--hairline-strong)]">·</span>
            <button
              type="button"
              onClick={() => setPickerMode("view")}
              className={`whitespace-nowrap transition-colors ${
                isViewRoute
                  ? "font-medium text-[var(--ink)] hover:text-[var(--emerald)]"
                  : "hover:text-[var(--ink)]"
              }`}
            >
              View
            </button>

            {extraLinks && (
              <>
                <span className="text-[var(--hairline-strong)]">·</span>
                {extraLinks}
              </>
            )}
          </div>
        </div>

        {/* Bottom-Right Floating Primary Action */}
        {rightAction && (
          <div className="pointer-events-auto">{rightAction}</div>
        )}
      </div>

      {/* Quiet Version Tag */}
      <div className="pointer-events-none fixed right-6 bottom-1.5 z-30 font-mono-quiet text-[11px] leading-none text-[var(--muted)]">
        v{pkg.version}
      </div>

      <IdeaPickerModal
        mode={pickerMode}
        onClose={() => setPickerMode(null)}
      />
    </>
  );
}
