"use client";

import React from "react";
import type { NodeStatus } from "@/db/schema";

const STATUS_OPTIONS: Array<{ value: NodeStatus; label: string }> = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
  { value: "skipped", label: "Skipped" },
];

interface StatusSelectorProps {
  value: NodeStatus;
  onChange: (next: NodeStatus) => void;
}

export function StatusSelector({ value, onChange }: StatusSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-[13px]">
      {STATUS_OPTIONS.map((opt, idx) => {
        const active = value === opt.value;
        return (
          <React.Fragment key={opt.value}>
            {idx > 0 && (
              <span className="text-[var(--hairline-strong)]">·</span>
            )}
            <button
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rounded-[6px] px-2 py-0.5 transition-colors ${
                active
                  ? opt.value === "done"
                    ? "bg-[var(--mint)] font-medium text-[var(--emerald)]"
                    : "bg-[var(--sidebar)] font-medium text-[var(--ink)]"
                  : "text-[var(--slate)] hover:text-[var(--ink)]"
              }`}
            >
              {opt.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}
