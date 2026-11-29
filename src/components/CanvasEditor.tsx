"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Mark, mergeAttributes } from "@tiptap/core";
import { Check, MessageSquarePlus, Trash2 } from "lucide-react";
import type { AnnotationItem } from "@/lib/domain/idea-loader";
import type { AnnotationTargetType } from "@/db/schema";

const InkAnnotationMark = Mark.create({
  name: "inkAnnotation",
  inclusive: false,
  addAttributes() {
    return {
      annotationId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-annotation-id"),
        renderHTML: (attrs) =>
          attrs.annotationId
            ? { "data-annotation-id": attrs.annotationId }
            : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-annotation-id]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { class: "ink-annotation" }),
      0,
    ];
  },
});

interface CanvasEditorProps {
  content: string;
  placeholder?: string;
  targetType: AnnotationTargetType;
  targetId: string;
  annotations: AnnotationItem[];
  onSave: (html: string) => Promise<void>;
  onAnnotationCreated: (annotation: AnnotationItem) => void;
  onAnnotationResolved: (id: string, resolved: boolean) => void;
  onAnnotationDeleted: (id: string) => void;
}

export function CanvasEditor({
  content,
  placeholder = "Write your research notes directly on the page...",
  targetType,
  targetId,
  annotations,
  onSave,
  onAnnotationCreated,
  onAnnotationResolved,
  onAnnotationDeleted,
}: CanvasEditorProps) {
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [noteDraft, setNoteDraft] = useState<{
    quote: string;
    from: number;
    to: number;
    note: string;
  } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestHtmlRef = useRef(content);

  const flushSave = useCallback(
    async (html: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setSaveState("saving");
      try {
        await onSave(html);
        setSaveState("saved");
      } catch {
        setSaveState("idle");
      }
    },
    [onSave]
  );

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder }),
      InkAnnotationMark,
    ],
    content,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      latestHtmlRef.current = html;
      setSaveState("idle");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void flushSave(html);
      }, 700);
    },
  });

  useEffect(() => {
    if (editor && !editor.isFocused && content !== latestHtmlRef.current) {
      latestHtmlRef.current = content;
      editor.commands.setContent(content, false);
    }
  }, [content, editor]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editor) {
          void flushSave(editor.getHTML());
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [editor, flushSave]);

  function startAnnotation() {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    if (from === to) return;
    const quote = editor.state.doc.textBetween(from, to, " ");
    setNoteDraft({ quote, from, to, note: "" });
  }

  async function submitAnnotation(e: React.FormEvent) {
    e.preventDefault();
    if (!editor || !noteDraft || !noteDraft.note.trim()) return;

    const res = await fetch("/api/annotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType,
        targetId,
        quote: noteDraft.quote,
        anchorFrom: noteDraft.from,
        anchorTo: noteDraft.to,
        note: noteDraft.note.trim(),
      }),
    });
    if (!res.ok) return;
    const { annotation } = (await res.json()) as { annotation: AnnotationItem };

    editor
      .chain()
      .focus()
      .setTextSelection({ from: noteDraft.from, to: noteDraft.to })
      .setMark("inkAnnotation", { annotationId: annotation.id })
      .run();

    await flushSave(editor.getHTML());
    onAnnotationCreated(annotation);
    setNoteDraft(null);
  }

  const activeAnnotations = annotations.filter(
    (a) => a.targetType === targetType && a.targetId === targetId
  );

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div>
        <div className="mb-3 flex items-center justify-between text-[12px] text-[var(--muted)]">
          <button
            type="button"
            onClick={startAnnotation}
            className="flex items-center gap-1.5 text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Annotate selection</span>
          </button>
          <span className="font-mono-quiet">
            {saveState === "saving"
              ? "Saving…"
              : saveState === "saved"
                ? "Saved · ⌘S"
                : "⌘S"}
          </span>
        </div>

        <EditorContent editor={editor} />
      </div>

      {/* Margin Notes Column */}
      <aside className="space-y-3">
        {noteDraft && (
          <form
            onSubmit={submitAnnotation}
            className="vector-frame-secondary p-3 space-y-2"
          >
            <div className="font-serif-editorial text-[13px] italic text-[var(--slate)] line-clamp-2">
              “{noteDraft.quote}”
            </div>
            <textarea
              autoFocus
              rows={3}
              value={noteDraft.note}
              onChange={(e) =>
                setNoteDraft((d) => (d ? { ...d, note: e.target.value } : null))
              }
              placeholder="Margin note..."
              className="w-full resize-none rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] p-2 text-[13px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
            />
            <div className="flex justify-end gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setNoteDraft(null)}
                className="px-2 py-1 text-[var(--slate)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-[4px] bg-[var(--emerald)] px-2.5 py-1 text-white hover:bg-[var(--emerald-hover)]"
              >
                Save note
              </button>
            </div>
          </form>
        )}

        {activeAnnotations.map((ann) => (
          <div
            key={ann.id}
            className={`vector-frame-secondary p-3 text-[13px] ${
              ann.resolvedAt ? "opacity-55" : ""
            }`}
          >
            <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--slate)]">
              <span className="font-medium text-[var(--ink)]">
                {ann.authorName}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={ann.resolvedAt ? "Reopen" : "Resolve"}
                  onClick={() =>
                    onAnnotationResolved(ann.id, !ann.resolvedAt)
                  }
                  className="hover:text-[var(--emerald)]"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Delete note"
                  onClick={() => onAnnotationDeleted(ann.id)}
                  className="hover:text-[var(--rust)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {ann.quote && (
              <div className="font-serif-editorial mb-1 border-l-2 border-[var(--emerald)] pl-2 text-[12px] italic text-[var(--slate)] line-clamp-2">
                {ann.quote}
              </div>
            )}
            <p className="text-[var(--prose)] leading-snug">{ann.note}</p>
          </div>
        ))}
      </aside>
    </div>
  );
}
