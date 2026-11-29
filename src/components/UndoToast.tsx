"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";

export interface UndoEntry {
  id: string;
  label: string;
  undo: () => Promise<void> | void;
}

const TOAST_DURATION_MS = 6000;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  ) {
    return true;
  }
  return target.isContentEditable || Boolean(target.closest("[contenteditable='true']"));
}

/**
 * Manages a per-view stack of undoable actions with an auto-hiding toast
 * and global Cmd/Ctrl+Z shortcut (ignored inside text inputs and editors).
 */
export function useUndoStack() {
  const [stack, setStack] = useState<UndoEntry[]>([]);
  const [visibleId, setVisibleId] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stackRef = useRef(stack);
  stackRef.current = stack;
  const undoingRef = useRef(undoing);
  undoingRef.current = undoing;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    setVisibleId(null);
  }, [clearTimer]);

  const pushUndo = useCallback(
    (entry: Omit<UndoEntry, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const next: UndoEntry = { id, ...entry };
      setStack((prev) => [...prev.slice(-19), next]);
      setVisibleId(id);
    },
    []
  );

  const triggerUndo = useCallback(async () => {
    if (undoingRef.current) return;
    const current = stackRef.current;
    const top = current[current.length - 1];
    if (!top) return;

    setUndoing(true);
    clearTimer();
    try {
      await top.undo();
      setStack((prev) => prev.filter((item) => item.id !== top.id));
      setVisibleId(null);
    } finally {
      setUndoing(false);
    }
  }, [clearTimer]);

  useEffect(() => {
    clearTimer();
    if (!visibleId || paused) return;
    timerRef.current = setTimeout(() => {
      setVisibleId(null);
    }, TOAST_DURATION_MS);
    return clearTimer;
  }, [visibleId, paused, clearTimer]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        if (stackRef.current.length === 0) return;
        e.preventDefault();
        void triggerUndo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerUndo]);

  const activeEntry =
    visibleId !== null
      ? stack.find((item) => item.id === visibleId) ?? null
      : null;

  return {
    pushUndo,
    triggerUndo,
    dismissToast,
    activeEntry,
    canUndo: stack.length > 0,
    undoing,
    setPaused,
  };
}

export function UndoToast({
  entry,
  undoing,
  onUndo,
  onDismiss,
  onPauseChange,
}: {
  entry: UndoEntry | null;
  undoing: boolean;
  onUndo: () => void;
  onDismiss: () => void;
  onPauseChange: (paused: boolean) => void;
}) {
  if (!entry) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => onPauseChange(true)}
      onMouseLeave={() => onPauseChange(false)}
      className="fixed bottom-20 right-6 z-50 flex items-center gap-3 rounded-[6px] border-[1.2px] border-[var(--ink)] bg-[var(--ink)] px-3.5 py-2 text-[13px] text-[var(--linen)] shadow-[0_6px_20px_rgba(27,36,30,0.16)]"
    >
      <span>{entry.label}</span>
      <button
        type="button"
        disabled={undoing}
        onClick={onUndo}
        className="flex items-center gap-1.5 rounded-[4px] border border-white/15 px-2 py-0.5 text-[12px] font-medium text-[var(--linen)] transition-colors hover:bg-white/10 disabled:opacity-60"
      >
        <RotateCcw className="h-3 w-3" />
        <span>{undoing ? "Undoing…" : "Undo"}</span>
        <span className="font-mono-quiet text-[10.5px] text-[var(--muted)]">
          ⌘Z
        </span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="text-[var(--muted)] transition-colors hover:text-[var(--linen)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
