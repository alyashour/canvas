import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import {
  handleApiError,
  parseJsonBody,
  touchIdeaActivity,
} from "@/lib/api/helpers";

const patchTopicSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().optional(),
  status: z.enum(["not_started", "in_progress", "done", "skipped"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; topicId: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id, topicId } = await context.params;
    const parsed = await parseJsonBody(req, patchTopicSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();

    sqlite.transaction(() => {
      if (parsed.data.title !== undefined) {
        sqlite
          .prepare(
            `UPDATE research_topics SET title = ?, updated_by = ?, updated_at = ? WHERE id = ?`
          )
          .run(parsed.data.title, user.id, now, topicId);
      }
      if (parsed.data.content !== undefined) {
        sqlite
          .prepare(
            `UPDATE research_topics SET content = ?, updated_by = ?, updated_at = ? WHERE id = ?`
          )
          .run(parsed.data.content, user.id, now, topicId);
      }
      if (parsed.data.status !== undefined) {
        sqlite
          .prepare(
            `INSERT INTO idea_topic_statuses (idea_id, topic_id, status, updated_by, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (idea_id, topic_id) DO UPDATE SET
               status = excluded.status,
               updated_by = excluded.updated_by,
               updated_at = excluded.updated_at`
          )
          .run(id, topicId, parsed.data.status, user.id, now);
      }

      touchIdeaActivity(sqlite, id, user.id, now);
    })();

    return NextResponse.json({ ok: true, updatedAt: now });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; topicId: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id, topicId } = await context.params;
    const sqlite = getSqlite();

    const deletedPlacements = sqlite.transaction(() => {
      const placements = sqlite
        .prepare(
          `SELECT pillar_id AS pillarId, topic_id AS topicId, sort_order AS sortOrder
           FROM idea_placements WHERE idea_id = ? AND topic_id = ?`
        )
        .all(id, topicId) as Array<{
        pillarId: string;
        topicId: string;
        sortOrder: number;
      }>;
      sqlite
        .prepare(
          `DELETE FROM idea_placements WHERE idea_id = ? AND topic_id = ?`
        )
        .run(id, topicId);
      touchIdeaActivity(sqlite, id, user.id);
      return placements;
    })();

    return NextResponse.json({ ok: true, deletedPlacements });
  } catch (err) {
    return handleApiError(err);
  }
}
