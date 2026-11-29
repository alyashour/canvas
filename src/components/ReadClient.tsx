"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import type { CriteriaResult } from "@/db/schema";
import type { AnnotationItem, IdeaWorkspaceData } from "@/lib/domain/idea-loader";
import type { TopicTreeNode } from "@/lib/domain/progress";
import { stripOrphanedAnnotationSpans } from "@/lib/domain/annotations";
import { hasVisibleContent } from "@/lib/domain/content";
import { ideaToMarkdown } from "@/lib/domain/markdown";
import { BottomNav, type NavUser } from "./BottomNav";
import { SegmentedProgressBar } from "./SegmentedProgressBar";
import { InkThreadScroller } from "./InkThreadScroller";
import { ShareActions } from "./ShareActions";

function SectionNotes({
  notes,
  activeNoteId,
  onSelectNote,
}: {
  notes: AnnotationItem[];
  activeNoteId: string | null;
  onSelectNote: (id: string) => void;
}) {
  const visible = notes.filter((n) => !n.resolvedAt);
  if (visible.length === 0) return null;

  return (
    <div className="mt-4 space-y-2 border-l-2 border-[var(--emerald)]/40 pl-3">
      {visible.map((ann) => (
        <div
          key={ann.id}
          onClick={() => onSelectNote(ann.id)}
          className={`cursor-pointer rounded-[6px] border px-3 py-2 text-[13px] transition-colors ${
            activeNoteId === ann.id
              ? "border-[var(--emerald)] bg-[var(--mint)]"
              : "border-[var(--hairline)] bg-[var(--linen-elevated)] hover:border-[var(--hairline-strong)]"
          }`}
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--slate)]">
            <span className="font-medium text-[var(--ink)]">
              {ann.authorName}
            </span>
          </div>
          {ann.quote && (
            <div className="font-serif-editorial mt-0.5 text-[12px] italic text-[var(--slate)] line-clamp-1">
              “{ann.quote}”
            </div>
          )}
          <p className="mt-1 text-[var(--prose)] leading-snug">{ann.note}</p>
        </div>
      ))}
    </div>
  );
}

function isUnfinishedTopic(topic: TopicTreeNode): boolean {
  if (topic.children.length === 0) {
    return topic.status === "not_started" || topic.status === "skipped";
  }
  return topic.children.every(isUnfinishedTopic);
}

const NEXT_CRITERIA_RESULT: Record<CriteriaResult, CriteriaResult> = {
  unsure: "pass",
  pass: "fail",
  fail: "unsure",
};

const CRITERIA_RESULT_STYLE: Record<CriteriaResult, string> = {
  pass: "border-b-[1.5px] border-[var(--emerald)] bg-[var(--mint)]/70 text-[var(--emerald)] hover:bg-[var(--mint)]",
  fail: "border-b-[1.5px] border-[var(--rust)] bg-[var(--rust-bg)]/80 text-[var(--rust)] hover:bg-[var(--rust-bg)]",
  unsure:
    "border-b-[1.5px] border-[var(--hairline-strong)] bg-[var(--sidebar)]/70 text-[var(--slate)] hover:bg-[var(--sidebar)] hover:text-[var(--ink)]",
};

export function ReadClient({
  user,
  idea: initialIdea,
}: {
  user: NavUser;
  idea: IdeaWorkspaceData;
}) {
  const [idea, setIdea] = useState(initialIdea);
  const [hideUnfinished, setHideUnfinished] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const validAnnotationIds = new Set(idea.annotations.map((a) => a.id));
  const unresolvedAnnotations = idea.annotations.filter((a) => !a.resolvedAt);

  function hasUnresolvedNotes(
    targetType: AnnotationItem["targetType"],
    targetId: string
  ): boolean {
    return unresolvedAnnotations.some(
      (a) => a.targetType === targetType && a.targetId === targetId
    );
  }

  function isTopicVisible(topic: TopicTreeNode): boolean {
    if (hideUnfinished && isUnfinishedTopic(topic)) return false;
    if (hasVisibleContent(topic.content)) return true;
    if (hasUnresolvedNotes("research_topic", topic.topicId)) return true;
    return topic.children.some(isTopicVisible);
  }

  function handleProseClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = (e.target as HTMLElement).closest("[data-annotation-id]");
    const id = target?.getAttribute("data-annotation-id") ?? null;
    setActiveNoteId(id && validAnnotationIds.has(id) ? id : null);
  }

  async function cycleCriterionScore(
    criterionId: string,
    currentResult: CriteriaResult
  ) {
    const nextResult = NEXT_CRITERIA_RESULT[currentResult];
    setIdea((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) =>
        c.criterionId === criterionId ? { ...c, result: nextResult } : c
      ),
    }));

    try {
      const res = await fetch(`/api/ideas/${idea.id}/criteria/${criterionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result: nextResult }),
      });
      if (!res.ok) {
        throw new Error("Failed to update criterion score");
      }
    } catch {
      setIdea((prev) => ({
        ...prev,
        criteria: prev.criteria.map((c) =>
          c.criterionId === criterionId ? { ...c, result: currentResult } : c
        ),
      }));
    }
  }

  const hasDetails =
    hasVisibleContent(idea.detailsContent) ||
    hasUnresolvedNotes("idea_details", idea.id);

  const visiblePillars = idea.pillars.filter((p) => {
    if (hideUnfinished) {
      const hasActiveTopics = p.topics.some((t) => !isUnfinishedTopic(t));
      const pillarStarted =
        p.status === "in_progress" || p.status === "done";
      if (!pillarStarted && !hasActiveTopics) return false;
    }
    return (
      hasVisibleContent(p.content) ||
      hasUnresolvedNotes("idea_pillar", `${idea.id}:${p.pillarId}`) ||
      p.topics.some(isTopicVisible)
    );
  });

  const hasCriteria = idea.criteria.length > 0;

  function renderTopicOutline(topic: TopicTreeNode, depth: number) {
    if (!isTopicVisible(topic)) return null;
    return (
      <div key={topic.topicId} style={{ paddingLeft: `${depth * 10}px` }}>
        <a
          href={`#topic-${topic.topicId}`}
          className="block truncate py-0.5 text-[12.5px] text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
        >
          {topic.title}
        </a>
        {topic.children.map((c) => renderTopicOutline(c, depth + 1))}
      </div>
    );
  }

  function renderTopicSection(topic: TopicTreeNode, depth: number) {
    if (!isTopicVisible(topic)) return null;
    const HeadingTag = depth === 0 ? "h3" : "h4";
    const visibleChildren = topic.children.filter(isTopicVisible);

    return (
      <section
        key={topic.topicId}
        id={`topic-${topic.topicId}`}
        className="mt-8 scroll-mt-10"
      >
        <div className="flex items-baseline justify-between gap-4">
          <HeadingTag
            className={`font-serif-editorial font-normal text-[var(--ink)] ${
              depth === 0 ? "text-[21px]" : "text-[18px]"
            }`}
          >
            {topic.title}
          </HeadingTag>
          <Link
            href={`/ideas/${idea.id}/explore?node=topic:${topic.topicId}`}
            className="shrink-0 text-[12.5px] text-[var(--muted)] transition-colors hover:text-[var(--emerald)]"
          >
            Edit
          </Link>
        </div>

        {hasVisibleContent(topic.content) && (
          <div
            onClick={handleProseClick}
            className="tiptap mt-2"
            dangerouslySetInnerHTML={{
              __html: stripOrphanedAnnotationSpans(
                topic.content,
                validAnnotationIds
              ),
            }}
          />
        )}

        <SectionNotes
          notes={idea.annotations.filter(
            (a) =>
              a.targetType === "research_topic" && a.targetId === topic.topicId
          )}
          activeNoteId={activeNoteId}
          onSelectNote={setActiveNoteId}
        />

        {visibleChildren.length > 0 && (
          <div className="pl-4 border-l border-[var(--hairline)]">
            {visibleChildren.map((c) => renderTopicSection(c, depth + 1))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 pt-12 pb-36">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[210px_minmax(0,1fr)]">
        {/* Plain Sticky Outline */}
        <aside className="hidden lg:block">
          <nav className="sticky top-12 space-y-1.5 text-[13px]">
            {hasDetails && (
              <a
                href="#idea-details"
                className="block py-0.5 text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
              >
                Idea Details
              </a>
            )}
            {visiblePillars.map((p) => (
              <div key={p.pillarId} className="space-y-0.5">
                <a
                  href={`#pillar-${p.pillarId}`}
                  className="block truncate py-0.5 text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
                >
                  {p.order}. {p.title}
                </a>
                <div className="pl-2.5">
                  {p.topics.map((t) => renderTopicOutline(t, 0))}
                </div>
              </div>
            ))}
            {hasCriteria && (
              <a
                href="#founder-criteria"
                className="block pt-1 text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
              >
                Founder Criteria
              </a>
            )}
          </nav>
        </aside>

        {/* Centered Reading Column */}
        <div ref={scrollRef} className="relative max-w-3xl">
          <InkThreadScroller containerRef={scrollRef} />

          <header className="mb-10 border-b border-[var(--hairline)] pb-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <h1 className="font-serif-editorial min-w-0 flex-1 text-[36px] font-normal leading-[1.2] tracking-[-0.02em] text-[var(--ink)]">
                {idea.description}
              </h1>

              <ShareActions getMarkdown={() => ideaToMarkdown(idea)} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-[var(--slate)]">
              <span className="font-mono-quiet text-[12px]">
                {idea.progress.overallPercent}% complete
              </span>
              {idea.forkedFromDescription && (
                <>
                  <span className="text-[var(--hairline-strong)]">·</span>
                  <span>
                    Forked from:{" "}
                    <Link
                      href={`/ideas/${idea.forkedFromIdeaId}`}
                      className="underline decoration-[var(--hairline-strong)] hover:text-[var(--emerald)]"
                    >
                      {idea.forkedFromDescription}
                    </Link>
                  </span>
                </>
              )}
            </div>

            <div className="mt-4">
              <SegmentedProgressBar
                segments={idea.progress.pillarSegments}
                height={3}
              />
            </div>
          </header>

          {/* Idea Details (Shown First) */}
          {hasDetails && (
            <section id="idea-details" className="mb-12 scroll-mt-10">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="font-serif-editorial text-[26px] font-normal text-[var(--ink)]">
                  Idea Details
                </h2>
                <Link
                  href={`/ideas/${idea.id}/explore`}
                  className="text-[12.5px] text-[var(--muted)] transition-colors hover:text-[var(--emerald)]"
                >
                  Edit
                </Link>
              </div>
              {hasVisibleContent(idea.detailsContent) && (
                <div
                  onClick={handleProseClick}
                  className="tiptap"
                  dangerouslySetInnerHTML={{
                    __html: stripOrphanedAnnotationSpans(
                      idea.detailsContent,
                      validAnnotationIds
                    ),
                  }}
                />
              )}
              <SectionNotes
                notes={idea.annotations.filter(
                  (a) => a.targetType === "idea_details" && a.targetId === idea.id
                )}
                activeNoteId={activeNoteId}
                onSelectNote={setActiveNoteId}
              />
            </section>
          )}

          {/* Research Tree */}
          {visiblePillars.length > 0 && (
            <div className="space-y-12">
              {visiblePillars.map((pillar) => (
                <section
                  key={pillar.pillarId}
                  id={`pillar-${pillar.pillarId}`}
                  className="scroll-mt-10 border-t border-[var(--hairline)] pt-8 first:border-t-0 first:pt-0"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-4">
                    <h2 className="font-serif-editorial text-[26px] font-normal text-[var(--ink)]">
                      {pillar.title}
                    </h2>
                    <Link
                      href={`/ideas/${idea.id}/explore?node=pillar:${pillar.pillarId}`}
                      className="text-[12.5px] text-[var(--muted)] transition-colors hover:text-[var(--emerald)]"
                    >
                      Edit
                    </Link>
                  </div>

                  {hasVisibleContent(pillar.content) && (
                    <div
                      onClick={handleProseClick}
                      className="tiptap"
                      dangerouslySetInnerHTML={{
                        __html: stripOrphanedAnnotationSpans(
                          pillar.content,
                          validAnnotationIds
                        ),
                      }}
                    />
                  )}
                  <SectionNotes
                    notes={idea.annotations.filter(
                      (a) =>
                        a.targetType === "idea_pillar" &&
                        a.targetId === `${idea.id}:${pillar.pillarId}`
                    )}
                    activeNoteId={activeNoteId}
                    onSelectNote={setActiveNoteId}
                  />

                  {pillar.topics.map((t) => renderTopicSection(t, 0))}
                </section>
              ))}
            </div>
          )}

          {/* Founder Criteria Summary */}
          {hasCriteria && (
            <section
              id="founder-criteria"
              className="mt-12 scroll-mt-10 border-t border-[var(--hairline)] pt-8"
            >
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="font-serif-editorial text-[26px] font-normal text-[var(--ink)]">
                  Founder Criteria
                </h2>
                <Link
                  href={`/ideas/${idea.id}/explore?node=criteria`}
                  className="text-[12.5px] text-[var(--muted)] transition-colors hover:text-[var(--emerald)]"
                >
                  Edit
                </Link>
              </div>

              <div className="divide-y divide-[var(--hairline)]">
                {idea.criteria.map((c) => (
                  <div
                    key={c.criterionId}
                    className="flex items-center justify-between py-2.5 text-[15px]"
                  >
                    <span className="font-serif-editorial text-[18px] text-[var(--ink)]">
                      {c.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void cycleCriterionScore(c.criterionId, c.result)
                      }
                      aria-label={`${c.title}: ${c.result}. Click to change.`}
                      className={`font-mono-quiet cursor-pointer rounded-t-[3px] px-2 py-0.5 text-[12px] font-medium capitalize transition-colors ${CRITERIA_RESULT_STYLE[c.result]}`}
                    >
                      {c.result}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!hasDetails && visiblePillars.length === 0 && !hasCriteria && (
            <p className="font-serif-editorial text-[17px] italic text-[var(--muted)]">
              No research notes yet.
            </p>
          )}
        </div>
      </div>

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
              href={`/ideas/${idea.id}/explore`}
              className="transition-colors hover:text-[var(--ink)]"
            >
              Edit
            </Link>
            <span className="text-[var(--hairline-strong)]">·</span>
            <button
              type="button"
              onClick={() => setHideUnfinished((h) => !h)}
              className={`transition-colors ${
                hideUnfinished
                  ? "font-medium text-[var(--emerald)]"
                  : "hover:text-[var(--ink)]"
              }`}
            >
              {hideUnfinished ? "Show all" : "Hide unfinished"}
            </button>
          </>
        }
      />
    </div>
  );
}
