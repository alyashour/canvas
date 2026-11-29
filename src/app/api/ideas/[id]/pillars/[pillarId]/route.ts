import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import {
  handleApiError,
  parseJsonBody,
  touchIdeaActivity,
} from "@/lib/api/helpers";
import { PILLAR_MAP } from "@/lib/pillars";

const patchPillarSchema = z.object({
  content: z.string().optional(),
  status: z.enum(["not_started", "in_progress", "done", "skipped"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; pillarId: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id, pillarId } = await context.params;

    if (!PILLAR_MAP.has(pillarId)) {
      return NextResponse.json({ error: "Unknown pillar" }, { status: 400 });
    }

    const parsed = await parseJsonBody(req, patchPillarSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();

    sqlite.transaction(() => {
      const existing = sqlite
        .prepare(
          `SELECT content, status FROM idea_pillars WHERE idea_id = ? AND pillar_id = ?`
        )
        .get(id, pillarId) as { content: string; status: string } | undefined;

      const nextContent = parsed.data.content ?? existing?.content ?? "";
      const nextStatus =
        parsed.data.status ?? existing?.status ?? "not_started";

      sqlite
        .prepare(
          `INSERT INTO idea_pillars (idea_id, pillar_id, content, status, updated_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (idea_id, pillar_id) DO UPDATE SET
             content = excluded.content,
             status = excluded.status,
             updated_by = excluded.updated_by,
             updated_at = excluded.updated_at`
        )
        .run(id, pillarId, nextContent, nextStatus, user.id, now);

      touchIdeaActivity(sqlite, id, user.id, now);
    })();

    return NextResponse.json({ ok: true, updatedAt: now });
  } catch (err) {
    return handleApiError(err);
  }
}
