import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";

const createCriterionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(500).optional(),
});

const patchCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(500).optional(),
  sortOrder: z.number().optional(),
});

export async function GET(req: Request) {
  try {
    await requireActiveUser(req.headers);
    const sqlite = getSqlite();
    const items = sqlite
      .prepare(
        `SELECT id, title, description, sort_order, created_at, updated_at
         FROM criteria
         ORDER BY sort_order ASC`
      )
      .all() as Array<{
      id: string;
      title: string;
      description: string;
      sort_order: number;
      created_at: number;
      updated_at: number;
    }>;

    return NextResponse.json({
      criteria: items.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        sortOrder: c.sort_order,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, createCriterionSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();
    const id = crypto.randomUUID();
    const nextOrder =
      (
        sqlite
          .prepare(
            `SELECT COALESCE(MAX(sort_order), 0) + 1000 AS next_order FROM criteria`
          )
          .get() as { next_order: number }
      ).next_order ?? 1000;

    sqlite
      .prepare(
        `INSERT INTO criteria (id, title, description, sort_order, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        parsed.data.title,
        parsed.data.description ?? "",
        nextOrder,
        user.id,
        now,
        now
      );

    return NextResponse.json({ id, sortOrder: nextOrder }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, patchCriterionSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();
    const { id, title, description, sortOrder } = parsed.data;

    const existing = sqlite
      .prepare(`SELECT id, title, description, sort_order FROM criteria WHERE id = ?`)
      .get(id) as
      | { id: string; title: string; description: string; sort_order: number }
      | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Criterion not found" }, { status: 404 });
    }

    sqlite
      .prepare(
        `UPDATE criteria
         SET title = ?, description = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        title ?? existing.title,
        description ?? existing.description,
        sortOrder ?? existing.sort_order,
        now,
        id
      );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
