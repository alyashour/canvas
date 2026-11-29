"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus } from "lucide-react";
import { criteriaToMarkdown } from "@/lib/domain/markdown";
import { BottomNav, type NavUser } from "./BottomNav";
import { ShareActions } from "./ShareActions";
import { UndoToast, useUndoStack } from "./UndoToast";

export interface CriterionRow {
  id: string;
  title: string;
  description: string;
  sortOrder: number;
}

function SortableCriterionRow({
  item,
  onSaveEdit,
}: {
  item: CriterionRow;
  onSaveEdit: (id: string, title: string, description: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);

  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSaveEdit(item.id, title.trim(), description.trim());
    setEditing(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="border-b border-[var(--hairline)] py-4"
    >
      {editing ? (
        <form onSubmit={submitEdit} className="space-y-2.5">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="font-serif-editorial w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-1.5 text-[19px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional context..."
            className="w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--surface-white)] px-3 py-1.5 text-[13.5px] text-[var(--prose)] outline-none focus:border-[var(--emerald)]"
          />
          <div className="flex justify-end gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => {
                setTitle(item.title);
                setDescription(item.description);
                setEditing(false);
              }}
              className="px-2.5 py-1 text-[var(--slate)] hover:text-[var(--ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-[6px] bg-[var(--emerald)] px-3 py-1 text-white hover:bg-[var(--emerald-hover)]"
            >
              Save
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label="Reorder criterion"
              className="mt-1 cursor-grab text-[var(--muted)] hover:text-[var(--ink)] active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" />
            </button>
            <div>
              <div className="font-serif-editorial text-[20px] font-normal text-[var(--ink)]">
                {item.title}
              </div>
              {item.description && (
                <p className="mt-1 text-[14px] text-[var(--slate)]">
                  {item.description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 text-[13px] text-[var(--slate)] transition-colors hover:text-[var(--emerald)]"
          >
            Edit
          </button>
        </div>
      )}
    </div>
  );
}

export function CriteriaClient({
  user,
  initialCriteria,
}: {
  user: NavUser;
  initialCriteria: CriterionRow[];
}) {
  const [items, setItems] = useState(initialCriteria);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const {
    pushUndo,
    triggerUndo,
    dismissToast,
    activeEntry,
    undoing,
    setPaused,
  } = useUndoStack();

  const sensors = useSensors(useSensor(PointerSensor));

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    const reordered = arrayMove(items, oldIndex, newIndex);

    const prevOrder = reordered[newIndex - 1]?.sortOrder;
    const nextOrder = reordered[newIndex + 1]?.sortOrder;
    let computedOrder: number;
    if (prevOrder !== undefined && nextOrder !== undefined) {
      computedOrder = (prevOrder + nextOrder) / 2;
    } else if (prevOrder !== undefined) {
      computedOrder = prevOrder + 1000;
    } else if (nextOrder !== undefined) {
      computedOrder = nextOrder / 2;
    } else {
      computedOrder = 1000;
    }

    const previousItems = items;
    const movedItem = items[oldIndex];
    const updated = reordered.map((item, idx) =>
      idx === newIndex ? { ...item, sortOrder: computedOrder } : item
    );
    setItems(updated);

    const res = await fetch("/api/criteria", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: String(active.id), sortOrder: computedOrder }),
    });
    if (res.ok && movedItem) {
      pushUndo({
        label: "Criteria reordered",
        undo: async () => {
          const undoRes = await fetch("/api/criteria", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: movedItem.id,
              sortOrder: movedItem.sortOrder,
            }),
          });
          if (!undoRes.ok) return;
          setItems(previousItems);
        },
      });
    }
  }

  async function saveEdit(id: string, title: string, description: string) {
    const previous = items.find((i) => i.id === id);
    const res = await fetch("/api/criteria", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title, description }),
    });
    if (!res.ok) return;
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, title, description } : i))
    );
    if (previous) {
      pushUndo({
        label: "Criterion updated",
        undo: async () => {
          const undoRes = await fetch("/api/criteria", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: previous.id,
              title: previous.title,
              description: previous.description,
            }),
          });
          if (!undoRes.ok) return;
          setItems((prev) =>
            prev.map((i) => (i.id === previous.id ? previous : i))
          );
        },
      });
    }
  }

  async function addCriterion(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await fetch("/api/criteria", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle.trim(),
        description: newDesc.trim(),
      }),
    });
    if (!res.ok) return;
    const { id, sortOrder } = (await res.json()) as {
      id: string;
      sortOrder: number;
    };
    setItems((prev) => [
      ...prev,
      {
        id,
        title: newTitle.trim(),
        description: newDesc.trim(),
        sortOrder,
      },
    ]);
    setNewTitle("");
    setNewDesc("");
    setShowAdd(false);
  }

  return (
    <div className="mx-auto max-w-3xl px-6 pt-14 pb-32">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <h1 className="font-serif-editorial text-[38px] font-normal tracking-[-0.02em] text-[var(--ink)]">
          Criteria
        </h1>
        <ShareActions getMarkdown={() => criteriaToMarkdown(items)} />
      </div>

      {items.length === 0 ? (
        <p className="font-serif-editorial text-[19px] italic text-[var(--slate)]">
          No founder criteria defined yet.
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="border-t border-[var(--hairline)]">
              {items.map((item) => (
                <SortableCriterionRow
                  key={item.id}
                  item={item}
                  onSaveEdit={saveEdit}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(27,36,30,0.22)] px-4">
          <form
            onSubmit={addCriterion}
            className="vector-frame w-full max-w-md p-6 shadow-[0_16px_48px_rgba(27,36,30,0.16)]"
          >
            <h2 className="font-serif-editorial text-[24px] font-normal text-[var(--ink)]">
              Add Criterion
            </h2>
            <div className="mt-4 space-y-3">
              <input
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Criterion title..."
                className="font-serif-editorial w-full rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] px-3 py-2 text-[18px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
              />
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Optional evaluation notes..."
                className="w-full resize-none rounded-[6px] border border-[var(--hairline-strong)] bg-[var(--linen-elevated)] px-3 py-2 text-[14px] text-[var(--ink)] outline-none focus:border-[var(--emerald)]"
              />
            </div>
            <div className="mt-5 flex justify-end gap-3 text-[13.5px]">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 text-[var(--slate)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="rounded-[6px] bg-[var(--emerald)] px-4 py-1.5 font-medium text-white hover:bg-[var(--emerald-hover)] disabled:opacity-50"
              >
                Add Criterion
              </button>
            </div>
          </form>
        </div>
      )}

      <BottomNav
        user={user}
        contextualLinks={
          <>
            <Link href="/ideas" className="transition-colors hover:text-[var(--ink)]">
              Ideas
            </Link>
            <span className="text-[var(--hairline-strong)]">·</span>
            <Link
              href="/criteria"
              className="font-medium text-[var(--ink)] transition-colors hover:text-[var(--emerald)]"
            >
              Criteria
            </Link>
          </>
        }
        rightAction={
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex h-[50px] items-center gap-2 rounded-[8px] border-[1.2px] border-[var(--ink)] bg-[var(--emerald)] px-5 text-[14px] font-medium text-white shadow-[0_2px_10px_rgba(27,36,30,0.08)] transition-colors hover:bg-[var(--emerald-hover)]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Criterion</span>
          </button>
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
