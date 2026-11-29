import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api/helpers";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireActiveUser(req.headers);
    const { id } = await context.params;
    const sqlite = getSqlite();

    const res = sqlite
      .prepare(
        `UPDATE ideas SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL`
      )
      .run(id);

    if (res.changes === 0) {
      return NextResponse.json(
        { error: "Deleted idea not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
