"use client";

import React, { useEffect, useRef } from "react";

export interface ContextMenuItem {
  label: string;
  danger?: boolean;
  onClick: () => void;
}

interface VectorContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function VectorContextMenu({
  x,
  y,
  items,
  onClose,
}: VectorContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      onContextMenu={(e) => e.preventDefault()}
      style={{ top: y, left: x }}
      className="vector-frame fixed z-50 min-w-[172px] p-1.5 shadow-[0_8px_24px_rgba(27,36,30,0.12)]"
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => {
            item.onClick();
            onClose();
          }}
          className={`flex w-full items-center rounded-[6px] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
            item.danger
              ? "text-[var(--rust)] hover:bg-[var(--rust-bg)]"
              : "text-[var(--ink)] hover:bg-[var(--mint)]"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
