import { NextResponse } from "next/server";
import type Database from "better-sqlite3";
import type { ZodSchema } from "zod";
import { AuthError } from "@/lib/auth";
import { CycleDetectedError } from "@/lib/domain/wiki-graph";
import { IdeaNotFoundError } from "@/lib/domain/fork";

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof CycleDetectedError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (err instanceof IdeaNotFoundError) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
  if (err instanceof SyntaxError) {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
  console.error("API error:", err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function parseJsonBody<T>(
  req: Request,
  schema: ZodSchema<T>
): Promise<{ data: T } | { response: NextResponse }> {
  const raw = await req.json();
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      response: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      ),
    };
  }
  return { data: parsed.data };
}

export function touchIdeaActivity(
  sqlite: Database.Database,
  ideaId: string,
  userId: string,
  now: number = Date.now()
) {
  sqlite
    .prepare(
      `UPDATE ideas
       SET updated_at = ?, updated_by = ?, explored_at = COALESCE(explored_at, ?)
       WHERE id = ?`
    )
    .run(now, userId, now, ideaId);

  sqlite
    .prepare(
      `INSERT INTO idea_activity (idea_id, user_id, last_active_at)
       VALUES (?, ?, ?)
       ON CONFLICT (idea_id, user_id) DO UPDATE SET last_active_at = excluded.last_active_at`
    )
    .run(ideaId, userId, now);
}
