import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import {
  handleApiError,
  parseJsonBody,
  touchIdeaActivity,
} from "@/lib/api/helpers";

const scoreSchema = z.object({
  result: z.enum(["pass", "unsure", "fail"]),
});

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string; criterionId: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id, criterionId } = await context.params;
    const parsed = await parseJsonBody(req, scoreSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const now = Date.now();

    sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO criteria_scores (idea_id, criterion_id, result, updated_by, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (idea_id, criterion_id) DO UPDATE SET
             result = excluded.result,
             updated_by = excluded.updated_by,
             updated_at = excluded.updated_at`
        )
        .run(id, criterionId, parsed.data.result, user.id, now);

      touchIdeaActivity(sqlite, id, user.id, now);
    })();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
