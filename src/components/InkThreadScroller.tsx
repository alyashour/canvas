"use client";

import React, { useEffect, useState } from "react";

interface InkThreadScrollerProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

export function InkThreadScroller({ containerRef }: InkThreadScrollerProps) {
  const [thumb, setThumb] = useState({ top: 0, height: 24, visible: false });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function update() {
      const target = containerRef.current;
      if (!target) return;
      const { scrollTop, scrollHeight, clientHeight } = target;
      if (scrollHeight <= clientHeight + 4) {
        setThumb({ top: 0, height: 24, visible: false });
        return;
      }
      const ratio = clientHeight / scrollHeight;
      const height = Math.max(24, Math.round(clientHeight * ratio));
      const maxTop = clientHeight - height;
      const top = Math.round(
        (scrollTop / (scrollHeight - clientHeight)) * maxTop
      );
      setThumb({ top, height, visible: true });
    }

    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);

    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [containerRef]);

  if (!thumb.visible) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-0 right-1.5 bottom-0 w-[3px]"
    >
      <div className="h-full w-[1px] bg-[var(--hairline)] mx-auto" />
      <div
        className="absolute left-0 w-[3px] rounded-[2px] bg-[var(--ink)] transition-[top] duration-75"
        style={{ top: `${thumb.top}px`, height: `${thumb.height}px` }}
      />
    </div>
  );
}
