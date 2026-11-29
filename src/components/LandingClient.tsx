import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, MousePointer2 } from "lucide-react";
import styles from "./Landing.module.css";

const wordmark = "Canvas";
const flourish = "M55 72 C112 47 245 15 266 34 C285 52 190 89 176 72 C160 51 302 38 360 49";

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

export function LandingClient() {
  return (
    <main className={styles.page} style={{ "--letters": wordmark.length } as CSSProperties}>
      <h1 className={styles.title} aria-label={wordmark}>
        <InkStudy />
        <MousePointer2 aria-hidden="true" className={styles.pointer} size={21} fill="var(--ink)" stroke="var(--linen)" strokeWidth={1.4} />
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
      <Link href="/ideas" className={styles.open}>
        Open workspace <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </main>
  );
}
