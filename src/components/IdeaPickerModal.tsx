"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pin, Search, X } from "lucide-react";

export type IdeaPickerMode = "edit" | "view";

interface PickerIdeaItem {
  id: string;
  description: string;
  isPinned: boolean;
  overallPercent: number;
  updatedAt: number;
}

interface IdeaPickerModalProps {
  mode: IdeaPickerMode | null;
  onClose: () => void;
}

export function IdeaPickerModal({ mode, onClose }: IdeaPickerModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [ideas, setIdeas] = useState<PickerIdeaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!mode) {
      setQuery("");
      setActiveIndex(0);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch("/api/ideas")
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Failed to load ideas");
        }
        return (await res.json()) as { ideas?: PickerIdeaItem[] };
      })
      .then((data) => {
        if (cancelled) return;
        setIdeas(data.ideas ?? []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load ideas");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Focus search input once modal mounts
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [mode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ideas;
    return ideas.filter((idea) => idea.description.toLowerCase().includes(q));
  }, [ideas, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, mode]);

  useEffect(() => {
    if (!mode) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  function selectIdea(id: string) {
    const target = mode === "edit" ? `/ideas/${id}/explore` : `/ideas/${id}`;
    onClose();
    router.push(target);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (filtered.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filtered[activeIndex] ?? filtered[0];
      if (chosen) selectIdea(chosen.id);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[rgba(27,36,30,0.22)] px-4 pt-[14vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="idea-picker-title"
    >
      <div
        className="vector-frame w-full max-w-lg overflow-hidden shadow-[0_16px_48px_rgba(27,36,30,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2
            id="idea-picker-title"
            className="font-serif-editorial text-[24px] font-normal text-[var(--ink)]"
          >
            {mode === "edit" ? "Edit an idea" : "View an idea"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-[6px] p-1 text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pb-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search for an idea and select it…"
              className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] py-2 pr-8 pl-9 text-[14px] text-[var(--ink)] outline-none transition-colors placeholder:text-[var(--muted)] focus:border-[var(--emerald)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[340px] overflow-y-auto border-t border-[var(--hairline)]">
          {loading ? (
            <div className="px-6 py-8 text-center text-[13.5px] text-[var(--muted)]">
              Loading ideas…
            </div>
          ) : error ? (
            <div className="px-6 py-8 text-center text-[13.5px] text-[var(--rust)]">
              {error}
            </div>
          ) : ideas.length === 0 ? (
            <div className="px-6 py-8 text-center font-serif-editorial text-[16px] italic text-[var(--muted)]">
              No ideas yet.
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-8 text-center font-serif-editorial text-[16px] italic text-[var(--muted)]">
              No matching ideas.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--hairline)]">
              {filtered.map((idea, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li key={idea.id}>
                    <button
                      type="button"
                      onClick={() => selectIdea(idea.id)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full items-center justify-between gap-4 px-6 py-3.5 text-left transition-colors ${
                        isSelected
                          ? "bg-[var(--linen-elevated)]"
                          : "bg-[var(--surface-white)] hover:bg-[var(--linen-elevated)]"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {idea.isPinned && (
                          <Pin
                            className="h-3.5 w-3.5 shrink-0 text-[var(--emerald)]"
                            aria-label="Pinned"
                          />
                        )}
                        <span className="font-serif-editorial line-clamp-2 text-[16.5px] leading-[1.35] text-[var(--ink)]">
                          {idea.description}
                        </span>
                      </div>
                      <span className="font-mono-quiet shrink-0 text-[12px] text-[var(--muted)]">
                        {idea.overallPercent}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
