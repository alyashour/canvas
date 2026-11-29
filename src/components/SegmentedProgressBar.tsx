import React from "react";

interface SegmentedProgressBarProps {
  segments: Array<{
    pillarId: string;
    title: string;
    progress: number | null;
  }>;
  height?: number;
}

export function SegmentedProgressBar({
  segments,
  height = 2,
}: SegmentedProgressBarProps) {
  const activeSegments = segments.filter((s) => s.progress !== null);

  if (activeSegments.length === 0) {
    return (
      <div
        className="w-full bg-[var(--hairline)]"
        style={{ height: `${height}px` }}
      />
    );
  }

  return (
    <div
      className="flex w-full gap-[3px]"
      style={{ height: `${height}px` }}
      aria-label="Research progress"
    >
      {activeSegments.map((seg) => {
        const pct = Math.round((seg.progress ?? 0) * 100);
        return (
          <div
            key={seg.pillarId}
            title={`${seg.title}: ${pct}%`}
            className="relative flex-1 overflow-hidden bg-[var(--hairline)]"
          >
            <div
              className="h-full bg-[var(--emerald)] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        );
      })}
    </div>
  );
}
