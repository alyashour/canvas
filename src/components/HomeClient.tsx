"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pin, Plus, Search, X } from "lucide-react";
import { BottomNav, type NavUser } from "./BottomNav";
import { SegmentedProgressBar } from "./SegmentedProgressBar";
import {
  VectorContextMenu,
  type ContextMenuItem,
} from "./VectorContextMenu";
import { UndoToast, useUndoStack } from "./UndoToast";

export interface HomeIdeaItem {
  id: string;
  description: string;
  isNew: boolean;
  isPinned: boolean;
  overallPercent: number;
  pillarSegments: Array<{
    pillarId: string;
    title: string;
    progress: number | null;
  }>;
  criteriaPassed: number;
  criteriaTotal: number;
  recentUsers: Array<{
    id: string;
    name: string;
    initials: string;
    color: string;
  }>;
  updatedAt: number;
}

type FilterKey = "all" | "pinned" | "exploring" | "new";

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function HomeClient({
  user,
  initialIdeas,
}: {
  user: NavUser;
  initialIdeas: HomeIdeaItem[];
}) {
  const router = useRouter();
  const [ideas, setIdeas] = useState(initialIdeas);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{
    x: number;
    y: number;
    idea: HomeIdeaItem;
  } | null>(null);
  const {
    pushUndo,
    triggerUndo,
    dismissToast,
    activeEntry,
    undoing,
    setPaused,
  } = useUndoStack();

  const counts = {
    all: ideas.length,
    pinned: ideas.filter((i) => i.isPinned).length,
    exploring: ideas.filter((i) => !i.isNew).length,
    new: ideas.filter((i) => i.isNew).length,
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = ideas
    .filter((idea) => {
      if (filter === "pinned" && !idea.isPinned) return false;
      if (filter === "exploring" && idea.isNew) return false;
      if (filter === "new" && !idea.isNew) return false;
      if (normalizedQuery) {
        return idea.description.toLowerCase().includes(normalizedQuery);
      }
      return true;
    })
    .sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt
    );

  async function togglePin(ideaId: string) {
    const res = await fetch(`/api/ideas/${ideaId}/pin`, { method: "POST" });
    if (!res.ok) return;
    const { isPinned } = (await res.json()) as { isPinned: boolean };
    setIdeas((prev) =>
      prev.map((i) => (i.id === ideaId ? { ...i, isPinned } : i))
    );
    pushUndo({
      label: isPinned ? "Idea pinned" : "Idea unpinned",
      undo: async () => {
        const undoRes = await fetch(`/api/ideas/${ideaId}/pin`, {
          method: "POST",
        });
        if (!undoRes.ok) return;
        const { isPinned: reverted } = (await undoRes.json()) as {
          isPinned: boolean;
        };
        setIdeas((prev) =>
          prev.map((i) => (i.id === ideaId ? { ...i, isPinned: reverted } : i))
        );
      },
    });
  }

  async function deleteIdea(ideaId: string) {
    const index = ideas.findIndex((i) => i.id === ideaId);
    const deletedIdea = index >= 0 ? ideas[index] : undefined;
    const res = await fetch(`/api/ideas/${ideaId}`, { method: "DELETE" });
    if (!res.ok) return;
    setIdeas((prev) => prev.filter((i) => i.id !== ideaId));

    if (deletedIdea) {
      pushUndo({
        label: "Idea deleted",
        undo: async () => {
          const restoreRes = await fetch(`/api/ideas/${ideaId}/restore`, {
            method: "POST",
          });
          if (!restoreRes.ok) return;
          setIdeas((prev) => {
            if (prev.some((i) => i.id === deletedIdea.id)) return prev;
            const next = [...prev];
            next.splice(Math.min(index, next.length), 0, deletedIdea);
            return next;
          });
        },
      });
    }
  }

  async function createIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!newDescription.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: newDescription.trim() }),
      });
      if (!res.ok) return;
      const { idea } = (await res.json()) as { id: string; idea: HomeIdeaItem };
      setIdeas((prev) => [idea, ...prev]);
      if (filter === "pinned" || filter === "exploring") {
        setFilter("all");
      }
      setShowNewDialog(false);
      setNewDescription("");
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  const spineItems: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "all", label: "All Ideas", count: counts.all },
    { key: "pinned", label: "Pinned", count: counts.pinned },
    { key: "exploring", label: "Exploring", count: counts.exploring },
    { key: "new", label: "New", count: counts.new },
  ];

  const menuItems: ContextMenuItem[] = ctxMenu
    ? [
        {
          label: "Read brief",
          onClick: () => router.push(`/ideas/${ctxMenu.idea.id}`),
        },
        {
          label: "Explore",
          onClick: () => router.push(`/ideas/${ctxMenu.idea.id}/explore`),
        },
        {
          label: ctxMenu.idea.isPinned ? "Unpin" : "Pin",
          onClick: () => void togglePin(ctxMenu.idea.id),
        },
        {
          label: "Delete",
          danger: true,
          onClick: () => void deleteIdea(ctxMenu.idea.id),
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl px-6 pt-14 pb-32">
      <div className="grid grid-cols-1 gap-12 md:grid-cols-[156px_minmax(0,1fr)]">
        {/* Slim Left Editorial Spine */}
        <aside className="md:sticky md:top-14 md:self-start">
          <nav className="flex flex-row flex-wrap gap-1 md:flex-col">
            {spineItems.map((item) => {
              const active = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  className={`flex items-center justify-between rounded-[6px] border-l-2 px-3 py-1.5 text-left text-[13.5px] transition-colors ${
                    active
                      ? "border-[var(--emerald)] bg-[var(--mint)] font-medium text-[var(--ink)]"
                      : "border-transparent text-[var(--slate)] hover:text-[var(--ink)]"
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="font-mono-quiet text-[11.5px] text-[var(--muted)]">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Ideas Notebook Column */}
        <main>
          <h1 className="font-serif-editorial mb-6 text-[38px] font-normal tracking-[-0.02em] text-[var(--ink)]">
            Ideas
          </h1>

          {/* Search Bar */}
          <div className="relative mb-8">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ideas..."
              aria-label="Search ideas"
              className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] py-2 pr-9 pl-10 text-[14.5px] text-[var(--ink)] placeholder:text-[var(--muted)] outline-none transition-colors focus:border-[var(--emerald)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[4px] p-1 text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-wrap items-baseline gap-3">
              <p className="font-serif-editorial text-[19px] italic text-[var(--slate)]">
                {normalizedQuery
                  ? `No ideas match “${searchQuery.trim()}”.`
                  : "No ideas here yet."}
              </p>
              {normalizedQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-[13px] text-[var(--emerald)] transition-colors hover:text-[var(--emerald-hover)]"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div>
              {filtered.map((idea) => (
                <article
                  key={idea.id}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setCtxMenu({ x: e.clientX, y: e.clientY, idea });
                  }}
                  className="group py-4"
                >
                  <div className="flex items-start justify-between gap-6">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2.5">
                        <Link
                          href={`/ideas/${idea.id}`}
                          className="font-serif-editorial text-[22px] font-normal leading-[1.35] text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
                        >
                          {idea.description}
                        </Link>
                        {idea.isPinned && (
                          <button
                            type="button"
                            onClick={() => void togglePin(idea.id)}
                            title="Pinned"
                            className="mt-1.5 shrink-0 text-[var(--emerald)]"
                          >
                            <Pin className="h-4 w-4 fill-current" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[12.5px] text-[var(--slate)]">
                        <span className="font-mono-quiet text-[11.5px] text-[var(--muted)]">
                          {formatRelativeTime(idea.updatedAt)}
                        </span>
                        {idea.criteriaTotal > 0 && (
                          <>
                            <span className="text-[var(--hairline-strong)]">
                              ·
                            </span>
                            <span className="font-mono-quiet text-[11.5px]">
                              {idea.criteriaPassed}/{idea.criteriaTotal} criteria
                            </span>
                          </>
                        )}
                        <span className="text-[var(--hairline-strong)]">·</span>
                        <Link
                          href={`/ideas/${idea.id}/explore`}
                          className="text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
                        >
                          Explore
                        </Link>
                      </div>
                    </div>

                    {/* Recent Active User Avatars */}
                    {idea.recentUsers.length > 0 && (
                      <div className="flex shrink-0 -space-x-1.5 pt-1">
                        {idea.recentUsers.map((u) => (
                          <div key={u.id} className="group/avatar relative">
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-[5px] border border-[var(--linen)] text-[10px] font-medium text-white"
                              style={{ backgroundColor: u.color }}
                            >
                              {u.initials}
                            </span>
                            <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-[4px] border border-[var(--ink)] bg-[var(--surface-white)] px-2 py-0.5 text-[11.5px] text-[var(--ink)] opacity-0 shadow-sm transition-opacity group-hover/avatar:opacity-100">
                              {u.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Subtle Research Progress Bar doubling as row divider */}
                  <div className="mt-4">
                    <SegmentedProgressBar
                      segments={idea.pillarSegments}
                      height={2}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* New Idea Dialog */}
      {showNewDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(27,36,30,0.22)] px-4">
          <form
            onSubmit={createIdea}
            className="vector-frame w-full max-w-lg p-6 shadow-[0_16px_48px_rgba(27,36,30,0.16)]"
          >
            <h2 className="font-serif-editorial text-[24px] font-normal text-[var(--ink)]">
              New Idea
            </h2>
            <textarea
              autoFocus
              rows={3}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="A single-sentence description of the idea..."
              className="font-serif-editorial mt-4 w-full resize-none rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] p-3 text-[18px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
            />
            <div className="mt-5 flex justify-end gap-3 text-[13.5px]">
              <button
                type="button"
                onClick={() => setShowNewDialog(false)}
                className="rounded-[6px] px-3 py-1.5 text-[var(--slate)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newDescription.trim()}
                className="rounded-[6px] bg-[var(--emerald)] px-4 py-1.5 font-medium text-white transition-colors hover:bg-[var(--emerald-hover)] disabled:opacity-50"
              >
                {creating ? "Creating…" : "Create Idea"}
              </button>
            </div>
          </form>
        </div>
      )}

      {ctxMenu && (
        <VectorContextMenu
          x={ctxMenu.x}
          y={ctxMenu.y}
          items={menuItems}
          onClose={() => setCtxMenu(null)}
        />
      )}

      <UndoToast
        entry={activeEntry}
        undoing={undoing}
        onUndo={() => void triggerUndo()}
        onDismiss={dismissToast}
        onPauseChange={setPaused}
      />

      <BottomNav
        user={user}
        contextualLinks={
          <>
            <Link
              href="/"
              className="transition-colors hover:text-[var(--ink)]"
            >
              Overview
            </Link>
            <span className="text-[var(--hairline-strong)]">·</span>
            <Link
              href="/ideas"
              className="font-medium text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
            >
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
        rightAction={
          <button
            type="button"
            onClick={() => setShowNewDialog(true)}
            className="flex h-[50px] items-center gap-2 rounded-[8px] border-[1.2px] border-[var(--ink)] bg-[var(--emerald)] px-5 text-[14px] font-medium text-white shadow-[0_2px_10px_rgba(27,36,30,0.08)] transition-colors hover:bg-[var(--emerald-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>New Idea</span>
          </button>
        }
      />
    </div>
  );
}
