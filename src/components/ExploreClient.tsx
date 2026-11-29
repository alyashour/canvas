"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, Unlink } from "lucide-react";
import type { CriteriaResult, NodeStatus } from "@/db/schema";
import type {
  AnnotationItem,
  IdeaWorkspaceData,
  CriterionScoreItem,
} from "@/lib/domain/idea-loader";
import type { PillarTreeNode, TopicTreeNode } from "@/lib/domain/progress";
import { BottomNav, type NavUser } from "./BottomNav";
import { SegmentedProgressBar } from "./SegmentedProgressBar";
import { StatusSelector } from "./StatusSelector";
import { CanvasEditor } from "./CanvasEditor";
import { InkThreadScroller } from "./InkThreadScroller";
import { UndoToast, useUndoStack } from "./UndoToast";

type SelectedNode =
  | { kind: "details" }
  | { kind: "criteria" }
  | { kind: "pillar"; pillarId: string }
  | { kind: "topic"; topicId: string; breadcrumb: string[] };

function findTopicInTree(
  topics: TopicTreeNode[],
  topicId: string,
  trail: string[]
): { node: TopicTreeNode; breadcrumb: string[] } | null {
  for (const t of topics) {
    if (t.topicId === topicId) {
      return { node: t, breadcrumb: trail };
    }
    const found = findTopicInTree(t.children, topicId, [...trail, t.title]);
    if (found) return found;
  }
  return null;
}

function findTopicAnywhere(
  pillars: PillarTreeNode[],
  topicId: string
): { node: TopicTreeNode; breadcrumb: string[] } | null {
  for (const p of pillars) {
    const found = findTopicInTree(p.topics, topicId, [p.title]);
    if (found) return found;
  }
  return null;
}

export function ExploreClient({
  user,
  initialIdea,
  initialWikiTopics,
  initialNode,
}: {
  user: NavUser;
  initialIdea: IdeaWorkspaceData;
  initialWikiTopics: Array<{ id: string; title: string }>;
  initialNode?: string;
}) {
  const router = useRouter();
  const [idea, setIdea] = useState<IdeaWorkspaceData>(initialIdea);
  const [wikiTopics, setWikiTopics] = useState(initialWikiTopics);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [sidebarWidth, setSidebarWidth] = useState(272);

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    function onMove(ev: MouseEvent) {
      const next = Math.min(480, Math.max(200, startWidth + (ev.clientX - startX)));
      setSidebarWidth(next);
    }
    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  const [selected, setSelected] = useState<SelectedNode>(() => {
    if (initialNode?.startsWith("pillar:")) {
      return { kind: "pillar", pillarId: initialNode.slice(7) };
    }
    if (initialNode?.startsWith("topic:")) {
      const tid = initialNode.slice(6);
      const found = findTopicAnywhere(initialIdea.pillars, tid);
      if (found) {
        return { kind: "topic", topicId: tid, breadcrumb: found.breadcrumb };
      }
    }
    if (initialNode === "criteria") return { kind: "criteria" };
    return { kind: "details" };
  });

  const [addTarget, setAddTarget] = useState<
    { pillarId?: string; parentTopicId?: string } | null
  >(null);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [selectedExistingId, setSelectedExistingId] = useState("");

  const [showFork, setShowFork] = useState(false);
  const [forkDesc, setForkDesc] = useState("");
  const [forking, setForking] = useState(false);
  const {
    pushUndo,
    triggerUndo,
    dismissToast,
    activeEntry,
    undoing,
    setPaused,
  } = useUndoStack();

  const reloadIdea = useCallback(async () => {
    const res = await fetch(`/api/ideas/${idea.id}`);
    if (!res.ok) return;
    const data = (await res.json()) as { idea: IdeaWorkspaceData };
    setIdea(data.idea);
  }, [idea.id]);

  function toggleCollapse(key: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function saveDetails(html: string) {
    await fetch(`/api/ideas/${idea.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ detailsContent: html }),
    });
    setIdea((prev) => ({ ...prev, detailsContent: html }));
  }

  async function savePillar(
    pillarId: string,
    payload: { content?: string; status?: NodeStatus }
  ) {
    await fetch(`/api/ideas/${idea.id}/pillars/${pillarId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await reloadIdea();
  }

  async function saveTopic(
    topicId: string,
    payload: { title?: string; content?: string; status?: NodeStatus }
  ) {
    await fetch(`/api/ideas/${idea.id}/topics/${topicId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await reloadIdea();
  }

  async function unlinkTopic(topicId: string) {
    const res = await fetch(`/api/ideas/${idea.id}/topics/${topicId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    const { deletedPlacements } = (await res.json()) as {
      deletedPlacements?: Array<{
        pillarId: string;
        topicId: string;
        sortOrder: number;
      }>;
    };
    setSelected({ kind: "details" });
    await reloadIdea();

    if (deletedPlacements && deletedPlacements.length > 0) {
      pushUndo({
        label: "Topic unlinked",
        undo: async () => {
          for (const placement of deletedPlacements) {
            await fetch(`/api/ideas/${idea.id}/topics`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                pillarId: placement.pillarId,
                existingTopicId: placement.topicId,
                sortOrder: placement.sortOrder,
              }),
            });
          }
          await reloadIdea();
        },
      });
    }
  }

  async function handleAttachTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!addTarget) return;
    const payload = selectedExistingId
      ? { ...addTarget, existingTopicId: selectedExistingId }
      : { ...addTarget, title: newTopicTitle.trim() };
    if (!selectedExistingId && !newTopicTitle.trim()) return;

    const res = await fetch(`/api/ideas/${idea.id}/topics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const { topicId } = (await res.json()) as { topicId: string };

    if (!selectedExistingId && newTopicTitle.trim()) {
      setWikiTopics((prev) => [
        { id: topicId, title: newTopicTitle.trim() },
        ...prev,
      ]);
    }
    setAddTarget(null);
    setNewTopicTitle("");
    setSelectedExistingId("");
    await reloadIdea();
  }

  async function updateCriterionScore(
    criterionId: string,
    result: CriteriaResult
  ) {
    setIdea((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) =>
        c.criterionId === criterionId ? { ...c, result } : c
      ),
    }));
    await fetch(`/api/ideas/${idea.id}/criteria/${criterionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result }),
    });
  }

  async function submitFork(e: React.FormEvent) {
    e.preventDefault();
    if (!forkDesc.trim() || forking) return;
    setForking(true);
    try {
      const res = await fetch(`/api/ideas/${idea.id}/fork`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: forkDesc.trim() }),
      });
      if (!res.ok) return;
      const { id: newId } = (await res.json()) as { id: string };
      setShowFork(false);
      router.push(`/ideas/${newId}/explore`);
    } finally {
      setForking(false);
    }
  }

  function handleAnnotationCreated(ann: AnnotationItem) {
    setIdea((prev) => ({ ...prev, annotations: [...prev.annotations, ann] }));
  }

  async function handleAnnotationResolved(id: string, resolved: boolean) {
    await fetch("/api/annotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, resolved }),
    });
    setIdea((prev) => ({
      ...prev,
      annotations: prev.annotations.map((a) =>
        a.id === id ? { ...a, resolvedAt: resolved ? Date.now() : null } : a
      ),
    }));
  }

  async function handleAnnotationDeleted(id: string) {
    const removed = idea.annotations.find((a) => a.id === id);
    const res = await fetch(`/api/annotations?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      throw new Error("Failed to delete annotation");
    }
    setIdea((prev) => ({
      ...prev,
      annotations: prev.annotations.filter((a) => a.id !== id),
    }));

    if (removed) {
      pushUndo({
        label: "Note deleted",
        undo: async () => {
          const restoreRes = await fetch("/api/annotations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: removed.id,
              targetType: removed.targetType,
              targetId: removed.targetId,
              quote: removed.quote,
              anchorFrom: removed.anchorFrom,
              anchorTo: removed.anchorTo,
              note: removed.note,
              resolvedAt: removed.resolvedAt,
            }),
          });
          if (!restoreRes.ok) return;
          const { annotation } = (await restoreRes.json()) as {
            annotation: AnnotationItem;
          };
          setIdea((prev) => ({
            ...prev,
            annotations: prev.annotations.some((a) => a.id === annotation.id)
              ? prev.annotations
              : [...prev.annotations, annotation],
          }));
        },
      });
    }
  }

  const passedCount = idea.criteria.filter((c) => c.result === "pass").length;

  function renderTopicBranch(
    topic: TopicTreeNode,
    trail: string[],
    depth: number
  ) {
    const isSelected =
      selected.kind === "topic" && selected.topicId === topic.topicId;
    const isCollapsed = collapsed.has(topic.topicId);

    return (
      <div key={topic.topicId} style={{ paddingLeft: `${depth * 12}px` }}>
        <div
          className={`group flex items-center justify-between rounded-[6px] px-2 py-1 text-[13px] transition-colors ${
            isSelected
              ? "bg-[var(--mint)] font-medium text-[var(--ink)]"
              : "text-[var(--prose)] hover:bg-[rgba(27,36,30,0.04)]"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {topic.children.length > 0 ? (
              <button
                type="button"
                onClick={() => toggleCollapse(topic.topicId)}
                className="shrink-0 text-[var(--muted)] hover:text-[var(--ink)]"
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            <button
              type="button"
              onClick={() =>
                setSelected({
                  kind: "topic",
                  topicId: topic.topicId,
                  breadcrumb: trail,
                })
              }
              className="truncate text-left"
            >
              {topic.title}
            </button>
          </div>
          <button
            type="button"
            title="Add sub-topic"
            onClick={() => setAddTarget({ parentTopicId: topic.topicId })}
            className="opacity-40 transition-opacity group-hover:opacity-100 text-[var(--slate)] hover:text-[var(--emerald)]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {!isCollapsed &&
          topic.children.map((child) =>
            renderTopicBranch(child, [...trail, topic.title], depth + 1)
          )}
      </div>
    );
  }

  const activePillar =
    selected.kind === "pillar"
      ? idea.pillars.find((p) => p.pillarId === selected.pillarId)
      : null;

  const activeTopicMatch =
    selected.kind === "topic"
      ? findTopicAnywhere(idea.pillars, selected.topicId)
      : null;

  return (
    <div className="flex min-h-screen">
      <InkThreadScroller />
      {/* Slim Left Tree Sidebar (Resizable) */}
      <aside
        style={{ width: `${sidebarWidth}px` }}
        className="relative sticky top-0 flex h-screen shrink-0 flex-col border-r border-[var(--hairline)] bg-[var(--sidebar)] px-4 pt-8 pb-24 overflow-y-auto select-none"
      >
        <div
          onMouseDown={startResize}
          aria-label="Resize sidebar"
          className="absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize transition-colors hover:bg-[var(--emerald)]/30"
        />

        <h2 className="font-serif-editorial mb-4 text-[22px] font-normal tracking-[-0.01em] text-[var(--ink)]">
          Editing
        </h2>

        <div className="mb-5">
          <div className="flex items-center justify-between text-[12px] text-[var(--slate)]">
            <span className="font-mono-quiet">
              {idea.progress.overallPercent}% explored
            </span>
          </div>
          <div className="mt-2">
            <SegmentedProgressBar
              segments={idea.progress.pillarSegments}
              height={3}
            />
          </div>
        </div>

        <nav className="space-y-1">
          <button
            type="button"
            onClick={() => setSelected({ kind: "details" })}
            className={`w-full rounded-[6px] px-2.5 py-1.5 text-left text-[13.5px] transition-colors ${
              selected.kind === "details"
                ? "bg-[var(--mint)] font-medium text-[var(--ink)]"
                : "text-[var(--ink)] hover:bg-[rgba(27,36,30,0.04)]"
            }`}
          >
            Idea Details
          </button>

          <div className="pt-2 space-y-1">
            {idea.pillars.map((pillar) => {
              const isSelected =
                selected.kind === "pillar" &&
                selected.pillarId === pillar.pillarId;
              const isCollapsed = collapsed.has(pillar.pillarId);
              const pct =
                pillar.progress === null
                  ? "—"
                  : `${Math.round(pillar.progress * 100)}%`;

              return (
                <div key={pillar.pillarId} className="space-y-0.5">
                  <div
                    className={`group flex items-center justify-between rounded-[6px] px-2 py-1.5 text-[13.5px] transition-colors ${
                      isSelected
                        ? "bg-[var(--mint)] font-medium text-[var(--ink)]"
                        : "text-[var(--ink)] hover:bg-[rgba(27,36,30,0.04)]"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleCollapse(pillar.pillarId)}
                        className="shrink-0 text-[var(--muted)] hover:text-[var(--ink)]"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelected({
                            kind: "pillar",
                            pillarId: pillar.pillarId,
                          })
                        }
                        className="truncate text-left"
                      >
                        {pillar.order}. {pillar.title}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 pl-1">
                      <span className="font-mono-quiet text-[11px] text-[var(--muted)]">
                        {pct}
                      </span>
                      <button
                        type="button"
                        title="Add sub-topic"
                        onClick={() =>
                          setAddTarget({ pillarId: pillar.pillarId })
                        }
                        className="opacity-40 transition-opacity group-hover:opacity-100 text-[var(--slate)] hover:text-[var(--emerald)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && pillar.topics.length > 0 && (
                    <div className="pl-3 space-y-0.5">
                      {pillar.topics.map((t) =>
                        renderTopicBranch(t, [pillar.title], 0)
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--hairline)]">
            <button
              type="button"
              onClick={() => setSelected({ kind: "criteria" })}
              className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[13.5px] transition-colors ${
                selected.kind === "criteria"
                  ? "bg-[var(--mint)] font-medium text-[var(--ink)]"
                  : "text-[var(--ink)] hover:bg-[rgba(27,36,30,0.04)]"
              }`}
            >
              <span>Founder Criteria</span>
              {idea.criteria.length > 0 && (
                <span className="font-mono-quiet text-[11px] text-[var(--muted)]">
                  {passedCount}/{idea.criteria.length}
                </span>
              )}
            </button>
          </div>
        </nav>
      </aside>

      {/* Spacious Right Page-Native Editor Canvas */}
      <main className="flex-1 px-10 pt-12 pb-36 md:px-16">
        <div className="mx-auto max-w-4xl">
          {selected.kind === "details" && (
            <div>
              <h1 className="font-serif-editorial text-[34px] font-normal leading-[1.2] tracking-[-0.02em] text-[var(--ink)]">
                {idea.description}
              </h1>
              {idea.forkedFromDescription && (
                <p className="mt-2 text-[13px] text-[var(--slate)]">
                  Forked from:{" "}
                  <Link
                    href={`/ideas/${idea.forkedFromIdeaId}`}
                    className="underline decoration-[var(--hairline-strong)] hover:text-[var(--emerald)]"
                  >
                    {idea.forkedFromDescription}
                  </Link>
                </p>
              )}

              <div className="mt-10">
                <CanvasEditor
                  key={`details-${idea.id}`}
                  content={idea.detailsContent}
                  placeholder="Target buyer, key product decisions, diagrams, and core notes..."
                  targetType="idea_details"
                  targetId={idea.id}
                  annotations={idea.annotations}
                  onSave={saveDetails}
                  onAnnotationCreated={handleAnnotationCreated}
                  onAnnotationResolved={handleAnnotationResolved}
                  onAnnotationDeleted={handleAnnotationDeleted}
                />
              </div>
            </div>
          )}

          {selected.kind === "pillar" && activePillar && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-serif-editorial text-[32px] font-normal tracking-[-0.02em] text-[var(--ink)]">
                  {activePillar.title}
                </h1>
                <StatusSelector
                  value={activePillar.status}
                  onChange={(status) =>
                    void savePillar(activePillar.pillarId, { status })
                  }
                />
              </div>

              <ul className="mb-8 space-y-1 border-l-2 border-[var(--hairline-strong)] pl-4 text-[14px] text-[var(--slate)]">
                {activePillar.guidingPrompts.map((prompt) => (
                  <li key={prompt}>{prompt}</li>
                ))}
              </ul>

              <CanvasEditor
                key={`pillar-${activePillar.pillarId}`}
                content={activePillar.content}
                placeholder="Write research notes for this pillar..."
                targetType="idea_pillar"
                targetId={`${idea.id}:${activePillar.pillarId}`}
                annotations={idea.annotations}
                onSave={(html) =>
                  savePillar(activePillar.pillarId, { content: html })
                }
                onAnnotationCreated={handleAnnotationCreated}
                onAnnotationResolved={handleAnnotationResolved}
                onAnnotationDeleted={handleAnnotationDeleted}
              />
            </div>
          )}

          {selected.kind === "topic" && activeTopicMatch && (
            <div>
              <div className="mb-2 text-[13px] text-[var(--slate)]">
                {activeTopicMatch.breadcrumb.join(" / ")}
              </div>

              <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-serif-editorial text-[32px] font-normal tracking-[-0.02em] text-[var(--ink)]">
                  {activeTopicMatch.node.title}
                </h1>
                <div className="flex items-center gap-3">
                  <StatusSelector
                    value={activeTopicMatch.node.status}
                    onChange={(status) =>
                      void saveTopic(activeTopicMatch.node.topicId, { status })
                    }
                  />
                  <button
                    type="button"
                    title="Unlink from this idea"
                    onClick={() => void unlinkTopic(activeTopicMatch.node.topicId)}
                    className="rounded-[6px] p-1.5 text-[var(--slate)] transition-colors hover:bg-[var(--rust-bg)] hover:text-[var(--rust)]"
                  >
                    <Unlink className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {activeTopicMatch.node.linkedIdeaCount > 1 && (
                <div className="mb-6 rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--mint)] px-3.5 py-2 text-[13px] text-[var(--emerald)]">
                  Shared topic — edits sync to{" "}
                  {activeTopicMatch.node.linkedIdeaCount} ideas
                </div>
              )}

              <CanvasEditor
                key={`topic-${activeTopicMatch.node.topicId}`}
                content={activeTopicMatch.node.content}
                placeholder="Write shared wiki research..."
                targetType="research_topic"
                targetId={activeTopicMatch.node.topicId}
                annotations={idea.annotations}
                onSave={(html) =>
                  saveTopic(activeTopicMatch.node.topicId, { content: html })
                }
                onAnnotationCreated={handleAnnotationCreated}
                onAnnotationResolved={handleAnnotationResolved}
                onAnnotationDeleted={handleAnnotationDeleted}
              />
            </div>
          )}

          {selected.kind === "criteria" && (
            <div>
              <h1 className="font-serif-editorial mb-8 text-[32px] font-normal tracking-[-0.02em] text-[var(--ink)]">
                Founder Criteria
              </h1>

              {idea.criteria.length === 0 ? (
                <p className="font-serif-editorial text-[18px] italic text-[var(--slate)]">
                  No criteria configured yet.{" "}
                  <Link
                    href="/criteria"
                    className="text-[var(--emerald)] underline"
                  >
                    Add criteria
                  </Link>
                </p>
              ) : (
                <div className="divide-y divide-[var(--hairline)] border-t border-[var(--hairline)]">
                  {idea.criteria.map((c: CriterionScoreItem) => (
                    <div
                      key={c.criterionId}
                      className="flex flex-wrap items-center justify-between gap-4 py-4"
                    >
                      <div>
                        <div className="font-serif-editorial text-[19px] text-[var(--ink)]">
                          {c.title}
                        </div>
                        {c.description && (
                          <div className="mt-0.5 text-[13.5px] text-[var(--slate)]">
                            {c.description}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[13px]">
                        {(["pass", "unsure", "fail"] as CriteriaResult[]).map(
                          (val) => {
                            const active = c.result === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  void updateCriterionScore(c.criterionId, val)
                                }
                                className={`rounded-[6px] border px-3 py-1 capitalize transition-colors ${
                                  active
                                    ? val === "pass"
                                      ? "border-[var(--emerald)] bg-[var(--mint)] font-medium text-[var(--emerald)]"
                                      : val === "fail"
                                        ? "border-[var(--rust)] bg-[var(--rust-bg)] font-medium text-[var(--rust)]"
                                        : "border-[var(--ink)] bg-[var(--sidebar)] font-medium text-[var(--ink)]"
                                    : "border-[var(--hairline-strong)] text-[var(--slate)] hover:text-[var(--ink)]"
                                }`}
                              >
                                {val}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Add Sub-topic Dialog */}
      {addTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(27,36,30,0.22)] px-4">
          <form
            onSubmit={handleAttachTopic}
            className="vector-frame w-full max-w-md p-6 shadow-[0_16px_48px_rgba(27,36,30,0.16)]"
          >
            <h2 className="font-serif-editorial text-[24px] font-normal text-[var(--ink)]">
              Add Sub-topic
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-[12.5px] text-[var(--slate)]">
                  Create new topic
                </label>
                <input
                  autoFocus
                  value={newTopicTitle}
                  onChange={(e) => {
                    setNewTopicTitle(e.target.value);
                    setSelectedExistingId("");
                  }}
                  placeholder="Topic title..."
                  className="font-serif-editorial mt-1 w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] px-3 py-2 text-[17px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
                />
              </div>

              {wikiTopics.length > 0 && (
                <div>
                  <label className="block text-[12.5px] text-[var(--slate)]">
                    Or link existing shared topic
                  </label>
                  <select
                    value={selectedExistingId}
                    onChange={(e) => {
                      setSelectedExistingId(e.target.value);
                      setNewTopicTitle("");
                    }}
                    className="mt-1 w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
                  >
                    <option value="">Select a wiki topic…</option>
                    {wikiTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-3 text-[13.5px]">
              <button
                type="button"
                onClick={() => setAddTarget(null)}
                className="px-3 py-1.5 text-[var(--slate)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTopicTitle.trim() && !selectedExistingId}
                className="rounded-[6px] bg-[var(--emerald)] px-4 py-1.5 font-medium text-white hover:bg-[var(--emerald-hover)] disabled:opacity-50"
              >
                Attach Topic
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fork Idea Dialog */}
      {showFork && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(27,36,30,0.22)] px-4">
          <form
            onSubmit={submitFork}
            className="vector-frame w-full max-w-lg p-6 shadow-[0_16px_48px_rgba(27,36,30,0.16)]"
          >
            <h2 className="font-serif-editorial text-[24px] font-normal text-[var(--ink)]">
              Fork Idea
            </h2>
            <p className="mt-2 border-l-2 border-[var(--hairline-strong)] pl-3 text-[13.5px] text-[var(--slate)]">
              Forking from: {idea.description}
            </p>
            <textarea
              autoFocus
              rows={3}
              value={forkDesc}
              onChange={(e) => setForkDesc(e.target.value)}
              placeholder="Updated single-sentence description for this revision..."
              className="font-serif-editorial mt-4 w-full resize-none rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] p-3 text-[18px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
            />
            <div className="mt-5 flex justify-end gap-3 text-[13.5px]">
              <button
                type="button"
                onClick={() => setShowFork(false)}
                className="px-3 py-1.5 text-[var(--slate)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={forking || !forkDesc.trim()}
                className="rounded-[6px] bg-[var(--emerald)] px-4 py-1.5 font-medium text-white hover:bg-[var(--emerald-hover)] disabled:opacity-50"
              >
                {forking ? "Forking…" : "Create Fork"}
              </button>
            </div>
          </form>
        </div>
      )}

      <BottomNav
        user={user}
        contextualLinks={
          <>
            <Link
              href="/ideas"
              className="transition-colors hover:text-[var(--ink)]"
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
            <span className="text-[var(--hairline-strong)]">·</span>
            <Link
              href={`/ideas/${idea.id}`}
              className="transition-colors hover:text-[var(--ink)]"
            >
              Read
            </Link>
            <span className="text-[var(--hairline-strong)]">·</span>
            <button
              type="button"
              onClick={() => setShowFork(true)}
              className="transition-colors hover:text-[var(--ink)]"
            >
              Fork
            </button>
          </>
        }
      />
      <UndoToast
        entry={activeEntry}
        undoing={undoing}
        onUndo={() => void triggerUndo()}
        onDismiss={dismissToast}
        onPauseChange={setPaused}
      />
    </div>
  );
}
