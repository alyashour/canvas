import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import {
  handleApiError,
  parseJsonBody,
  touchIdeaActivity,
} from "@/lib/api/helpers";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";

const patchIdeaSchema = z.object({
  description: z.string().trim().min(1).max(400).optional(),
  detailsContent: z.string().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id } = await context.params;
    const sqlite = getSqlite();
    const workspace = loadIdeaWorkspace(sqlite, id, user.id);

    if (!workspace) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }
    return NextResponse.json({ idea: workspace });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id } = await context.params;
    const parsed = await parseJsonBody(req, patchIdeaSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const existing = sqlite
      .prepare(`SELECT id FROM ideas WHERE id = ? AND deleted_at IS NULL`)
      .get(id);
    if (!existing) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }

    const now = Date.now();
    sqlite.transaction(() => {
      if (parsed.data.description !== undefined) {
        sqlite
          .prepare(`UPDATE ideas SET description = ? WHERE id = ?`)
          .run(parsed.data.description, id);
      }
      if (parsed.data.detailsContent !== undefined) {
        sqlite
          .prepare(`UPDATE ideas SET details_content = ? WHERE id = ?`)
          .run(parsed.data.detailsContent, id);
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
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireActiveUser(req.headers);
    const { id } = await context.params;
    const sqlite = getSqlite();
    const res = sqlite
      .prepare(`UPDATE ideas SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL`)
      .run(Date.now(), id);
    if (res.changes === 0) {
      return NextResponse.json({ error: "Idea not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
