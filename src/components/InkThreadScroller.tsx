"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

interface InkThreadScrollerProps {
  containerRef?: React.RefObject<HTMLElement | null>;
}

function isScrollableElement(el: HTMLElement | null): el is HTMLElement {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  return (
    (overflowY === "auto" || overflowY === "scroll") &&
    el.scrollHeight > el.clientHeight + 4
  );
}

export function InkThreadScroller({ containerRef }: InkThreadScrollerProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [pct, setPct] = useState(0);
  const [visible, setVisible] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [usesContainer, setUsesContainer] = useState(false);

  const scrubToClientY = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.min(
        1,
        Math.max(0, (clientY - rect.top) / Math.max(1, rect.height))
      );
      const container = containerRef?.current ?? null;
      if (isScrollableElement(container)) {
        container.scrollTop =
          ratio * (container.scrollHeight - container.clientHeight);
      } else {
        window.scrollTo({
          top:
            ratio *
            (document.documentElement.scrollHeight - window.innerHeight),
        });
      }
    },
    [containerRef]
  );

  useEffect(() => {
    function update() {
      const container = containerRef?.current ?? null;
      const containerScrollable = isScrollableElement(container);
      setUsesContainer(containerScrollable);

      const scrollTop = containerScrollable
        ? container.scrollTop
        : window.scrollY;
      const scrollHeight = containerScrollable
        ? container.scrollHeight
        : document.documentElement.scrollHeight;
      const clientHeight = containerScrollable
        ? container.clientHeight
        : window.innerHeight;

      if (scrollHeight <= clientHeight + 4) {
        setVisible(false);
        setPct(0);
        return;
      }

      const maxScroll = Math.max(1, scrollHeight - clientHeight);
      const nextPct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
      setPct(nextPct);
      setVisible(true);
    }

    update();
    const container = containerRef?.current ?? null;
    container?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    const observer = new ResizeObserver(update);
    observer.observe(document.documentElement);
    if (container) observer.observe(container);

    return () => {
      container?.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [containerRef]);

  useEffect(() => {
    if (!dragging) return;
    function onMouseMove(e: MouseEvent) {
      scrubToClientY(e.clientY);
    }
    function onMouseUp() {
      setDragging(false);
    }
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [dragging, scrubToClientY]);

  return (
    <div
      aria-hidden
      onMouseDown={(e) => {
        setDragging(true);
        scrubToClientY(e.clientY);
        e.preventDefault();
      }}
      className={`group ${
        usesContainer
          ? "absolute top-6 right-4 bottom-6"
          : "fixed top-12 right-5 bottom-24 z-30"
      } flex w-[18px] cursor-pointer select-none justify-center transition-opacity duration-150 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div
        ref={trackRef}
        className="relative h-full w-[1px] bg-[var(--hairline-strong)]"
      >
        <div
          className="pointer-events-none absolute top-0 -left-[0.5px] w-[2px] bg-[var(--emerald)]"
          style={{ height: `${pct}%` }}
        />
        <div
          className={`absolute left-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rotate-45 border-[1.5px] transition-[transform,border-color,background-color] duration-150 ${
            dragging
              ? "scale-[1.35] cursor-grabbing border-[var(--emerald)] bg-[var(--mint)]"
              : "cursor-grab border-[var(--ink)] bg-[var(--linen)] group-hover:scale-[1.35] group-hover:border-[var(--emerald)] group-hover:bg-[var(--mint)]"
          }`}
          style={{ top: `${pct}%` }}
        />
      </div>
    </div>
  );
}
