import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api/helpers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id } = await context.params;
    const sqlite = getSqlite();

    const exists = sqlite
      .prepare(`SELECT id FROM ideas WHERE id = ? AND deleted_at IS NULL`)
      .get(id);
    if (!exists) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }

    const pinned = sqlite
      .prepare(`SELECT 1 FROM idea_pins WHERE user_id = ? AND idea_id = ?`)
      .get(user.id, id);

    if (pinned) {
      sqlite
        .prepare(`DELETE FROM idea_pins WHERE user_id = ? AND idea_id = ?`)
        .run(user.id, id);
      return NextResponse.json({ isPinned: false });
    }

    sqlite
      .prepare(
        `INSERT INTO idea_pins (user_id, idea_id, created_at) VALUES (?, ?, ?)`
      )
      .run(user.id, id, Date.now());
    return NextResponse.json({ isPinned: true });
  } catch (err) {
    return handleApiError(err);
  }
}
