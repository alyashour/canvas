"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import Link from "next/link";
import { MousePointer2, Pin } from "lucide-react";
import type { ServerInfo } from "@/lib/server-info";
import { BottomNav, type NavUser } from "./BottomNav";
import { SegmentedProgressBar } from "./SegmentedProgressBar";
import styles from "./Landing.module.css";

export interface RecentIdeaSummary {
  id: string;
  description: string;
  isPinned: boolean;
  updatedAt: number;
  pillarSegments: Array<{
    pillarId: string;
    title: string;
    progress: number | null;
  }>;
}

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

const wordmark = "Canvas";
const flourish = "M55 72 C112 47 245 15 266 34 C285 52 190 89 176 72 C160 51 302 38 360 49";
const LANDING_SEEN_KEY = "canvas:landing-animated";
const ANIMATION_FALLBACK_MS = 3300;

type LandingPhase = "pending" | "animating" | "done";

function formatBytesClient(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / 1024 ** idx;
  if (idx === 0) return `${Math.round(value)} B`;
  if (idx === 1) return `${value.toFixed(1)} KB`;
  return `${value.toFixed(2)} MB`;
}

function formatLastUpdated(ts: number | null): string {
  if (ts === null) return "Never";
  const date = new Date(ts);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, {
    ...(sameYear ? {} : { year: "numeric" }),
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function markLandingSeen() {
  try {
    window.localStorage.setItem(LANDING_SEEN_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

function InkStudy() {
  return (
    <svg className={styles.study} viewBox="0 0 420 112" aria-hidden="true">
      <path d={flourish} className={styles.stroke} pathLength="1" />
      <g className={styles.controls}>
        <path d="M302 38 L360 49 L398 56" fill="none" stroke="var(--emerald)" strokeWidth=".9" />
        {[ [302, 38], [398, 56] ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2.6" fill="var(--linen)" stroke="var(--emerald)" />
        ))}
        <rect x="357" y="46" width="6" height="6" fill="var(--emerald)" />
        <rect x="52" y="69" width="6" height="6" fill="var(--linen)" stroke="var(--emerald)" />
      </g>
      <g className={styles.pen} style={{ offsetPath: `path('${flourish}')` }}>
        <path d="M0 0 L5 -15 L13 -7 Z M5 -15 L10 -20 L18 -12 L13 -7" fill="var(--linen-elevated)" stroke="var(--ink)" strokeWidth="1.45" strokeLinejoin="round" />
        <path d="M1 -1 L8 -9" stroke="var(--ink)" />
        <circle cx="8" cy="-9" r="1.5" fill="var(--ink)" />
      </g>
    </svg>
  );
}

export function LandingClient({
  user,
  serverInfo,
  recentIdeas,
  totalIdeasCount,
}: {
  user: NavUser;
  serverInfo: ServerInfo;
  recentIdeas: RecentIdeaSummary[];
  totalIdeasCount: number;
}) {
  const [phase, setPhase] = useState<LandingPhase>("pending");
  const [replayKey, setReplayKey] = useState(0);
  const fallbackTimerRef = useRef<number | null>(null);

  function scheduleCompletionFallback() {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
    }
    fallbackTimerRef.current = window.setTimeout(() => {
      markLandingSeen();
      setPhase("done");
    }, ANIMATION_FALLBACK_MS);
  }

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(LANDING_SEEN_KEY) === "1";
    } catch {
      seen = false;
    }

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (seen || prefersReducedMotion) {
      if (prefersReducedMotion && !seen) {
        markLandingSeen();
      }
      setPhase("done");
      return;
    }

    setPhase("animating");
    scheduleCompletionFallback();

    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
    };
  }, []);

  function completeAnimation() {
    if (phase !== "animating") return;
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    markLandingSeen();
    setPhase("done");
  }

  function handlePageClick(e: MouseEvent<HTMLElement>) {
    if (!e.metaKey && !e.ctrlKey) return;
    e.preventDefault();
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    setReplayKey((k) => k + 1);
    setPhase("animating");
    scheduleCompletionFallback();
  }

  const lastUpdatedLabel =
    phase === "pending" ? "—" : formatLastUpdated(serverInfo.lastUpdatedAt);
  const lastUpdatedTitle =
    serverInfo.lastUpdatedAt !== null && phase !== "pending"
      ? new Date(serverInfo.lastUpdatedAt).toLocaleString()
      : undefined;

  return (
    <main
      key={replayKey}
      className={styles.page}
      onClick={handlePageClick}
      data-state={phase}
      style={{ "--letters": wordmark.length } as CSSProperties}
    >
      <h1
        className={styles.title}
        aria-label={wordmark}
      >
        <InkStudy />
        <MousePointer2
          aria-hidden="true"
          className={styles.pointer}
          size={21}
          fill="var(--ink)"
          stroke="var(--linen)"
          strokeWidth={1.4}
        />
        {Array.from(wordmark, (letter, index) => (
          <span
            key={index}
            aria-hidden="true"
            className={styles.letter}
            style={{ "--index": index } as CSSProperties}
          >
            {letter}
          </span>
        ))}
      </h1>

      <section className={styles.recent} aria-label="Recently touched ideas">
        <div className="mb-3 flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
          <span className="text-[13px] text-[var(--slate)]">
            Recently touched
          </span>
          <Link
            href="/ideas"
            className="font-mono-quiet text-[11.5px] text-[var(--muted)] transition-colors hover:text-[var(--emerald)]"
          >
            {totalIdeasCount} {totalIdeasCount === 1 ? "idea" : "ideas"}
          </Link>
        </div>

        {recentIdeas.length === 0 ? (
          <p className="font-serif-editorial py-3 text-[17px] italic text-[var(--slate)]">
            No ideas yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--hairline)]">
            {recentIdeas.map((idea) => (
              <article key={idea.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/ideas/${idea.id}`}
                    className="font-serif-editorial text-[18px] font-normal leading-[1.35] text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
                  >
                    {idea.description}
                  </Link>
                  {idea.isPinned && (
                    <Pin
                      aria-label="Pinned"
                      className="mt-1.5 h-3.5 w-3.5 shrink-0 fill-current text-[var(--emerald)]"
                    />
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2.5 text-[12px] text-[var(--slate)]">
                  <span className="font-mono-quiet text-[11px] text-[var(--muted)]">
                    {formatRelativeTime(idea.updatedAt)}
                  </span>
                  <span className="text-[var(--hairline-strong)]">·</span>
                  <Link
                    href={`/ideas/${idea.id}/explore`}
                    className="transition-colors hover:text-[var(--emerald)]"
                  >
                    Explore
                  </Link>
                </div>

                <div className="mt-2.5">
                  <SegmentedProgressBar
                    segments={idea.pillarSegments}
                    height={2}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer
        className={styles.info}
        aria-label="Server and database information"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) {
            completeAnimation();
          }
        }}
      >
        <span>
          Server{" "}
          <span className={styles.infoValue}>
            v{serverInfo.version} ({serverInfo.buildHash})
          </span>
        </span>
        <span className={styles.dot} aria-hidden="true">
          ·
        </span>
        <span title={lastUpdatedTitle}>
          Updated <span className={styles.infoValue}>{lastUpdatedLabel}</span>
        </span>
        <span className={styles.dot} aria-hidden="true">
          ·
        </span>
        <span>
          Database{" "}
          <span className={styles.infoValue}>
            {formatBytesClient(serverInfo.dbSizeBytes)}
          </span>
        </span>
      </footer>

      <BottomNav
        user={user}
        bottomClassName="bottom-14"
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
          </>
        }
      />
    </main>
  );
}
