import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import {
  handleApiError,
  parseJsonBody,
  touchIdeaActivity,
} from "@/lib/api/helpers";
import { addTopicEdge } from "@/lib/domain/wiki-graph";
import { PILLAR_MAP } from "@/lib/pillars";

const attachTopicSchema = z.object({
  pillarId: z.string().optional(),
  parentTopicId: z.string().optional(),
  existingTopicId: z.string().optional(),
  title: z.string().trim().min(1).max(200).optional(),
  sortOrder: z.number().optional(),
});

export async function GET(req: Request) {
  try {
    await requireActiveUser(req.headers);
    const sqlite = getSqlite();
    const topics = sqlite
      .prepare(
        `SELECT id, title, updated_at FROM research_topics ORDER BY updated_at DESC`
      )
      .all();
    return NextResponse.json({ topics });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id } = await context.params;
    const parsed = await parseJsonBody(req, attachTopicSchema);
    if ("response" in parsed) return parsed.response;

    const { pillarId, parentTopicId, existingTopicId, title, sortOrder } =
      parsed.data;
    if (!pillarId && !parentTopicId) {
      return NextResponse.json(
        { error: "Either pillarId or parentTopicId is required" },
        { status: 400 }
      );
    }
    if (pillarId && !PILLAR_MAP.has(pillarId)) {
      return NextResponse.json({ error: "Unknown pillar" }, { status: 400 });
    }
    if (!existingTopicId && !title) {
      return NextResponse.json(
        { error: "Either existingTopicId or title is required" },
        { status: 400 }
      );
    }

    const sqlite = getSqlite();
    const now = Date.now();
    let topicId = existingTopicId ?? crypto.randomUUID();

    sqlite.transaction(() => {
      if (!existingTopicId && title) {
        sqlite
          .prepare(
            `INSERT INTO research_topics (id, title, content, created_by, updated_by, created_at, updated_at)
             VALUES (?, ?, '', ?, ?, ?, ?)`
          )
          .run(topicId, title, user.id, user.id, now, now);
      }

      if (parentTopicId) {
        addTopicEdge(sqlite, parentTopicId, topicId);
      } else if (pillarId) {
        const nextOrder =
          sortOrder ??
          (
            sqlite
              .prepare(
                `SELECT COALESCE(MAX(sort_order), 0) + 1000 AS next_order
                 FROM idea_placements WHERE idea_id = ? AND pillar_id = ?`
              )
              .get(id, pillarId) as { next_order: number }
          ).next_order ??
          1000;

        sqlite
          .prepare(
            `INSERT OR IGNORE INTO idea_placements (id, idea_id, pillar_id, topic_id, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(crypto.randomUUID(), id, pillarId, topicId, nextOrder, now);
      }

      touchIdeaActivity(sqlite, id, user.id, now);
    })();

    return NextResponse.json({ topicId }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
