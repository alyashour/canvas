import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";

const createAnnotationSchema = z.object({
  targetType: z.enum(["idea_details", "idea_pillar", "research_topic"]),
  targetId: z.string().min(1),
  quote: z.string().max(1000).default(""),
  anchorFrom: z.number().int().nullable().optional(),
  anchorTo: z.number().int().nullable().optional(),
  note: z.string().trim().min(1).max(2000),
});

const patchAnnotationSchema = z.object({
  id: z.string().min(1),
  resolved: z.boolean().optional(),
  note: z.string().trim().min(1).max(2000).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, createAnnotationSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const id = crypto.randomUUID();
    const now = Date.now();

    sqlite
      .prepare(
        `INSERT INTO annotations (
          id, target_type, target_id, quote, anchor_from, anchor_to,
          note, author_id, resolved_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
      )
      .run(
        id,
        parsed.data.targetType,
        parsed.data.targetId,
        parsed.data.quote,
        parsed.data.anchorFrom ?? null,
        parsed.data.anchorTo ?? null,
        parsed.data.note,
        user.id,
        now,
        now
      );

    return NextResponse.json(
      {
        annotation: {
          id,
          ...parsed.data,
          authorId: user.id,
          authorName: user.name,
          authorInitials: user.avatarInitials,
          resolvedAt: null,
          createdAt: now,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, patchAnnotationSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();
    const { id, resolved, note } = parsed.data;

    if (resolved !== undefined) {
      sqlite
        .prepare(
          `UPDATE annotations SET resolved_at = ?, updated_at = ? WHERE id = ?`
        )
        .run(resolved ? now : null, now, id);
    }
    if (note !== undefined) {
      sqlite
        .prepare(`UPDATE annotations SET note = ?, updated_at = ? WHERE id = ?`)
        .run(note, now, id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    await requireActiveUser(req.headers);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }
    const sqlite = getSqlite();
    sqlite.prepare(`DELETE FROM annotations WHERE id = ?`).run(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
