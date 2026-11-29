import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";

const createIdeaSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(400),
});

export async function GET(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const sqlite = getSqlite();

    const rows = sqlite
      .prepare(
        `SELECT id, description, forked_from_idea_id, explored_at, created_at, updated_at
         FROM ideas
         WHERE deleted_at IS NULL
         ORDER BY updated_at DESC`
      )
      .all() as Array<{
      id: string;
      description: string;
      forked_from_idea_id: string | null;
      explored_at: number | null;
      created_at: number;
      updated_at: number;
    }>;

    const activityRows = sqlite
      .prepare(
        `SELECT ia.idea_id, u.id AS user_id, u.name, u.avatar_initials, u.avatar_color, ia.last_active_at
         FROM idea_activity ia
         JOIN users u ON u.id = ia.user_id
         ORDER BY ia.last_active_at DESC`
      )
      .all() as Array<{
      idea_id: string;
      user_id: string;
      name: string;
      avatar_initials: string;
      avatar_color: string;
      last_active_at: number;
    }>;

    const activityByIdea = new Map<
      string,
      Array<{ id: string; name: string; initials: string; color: string }>
    >();
    for (const a of activityRows) {
      const list = activityByIdea.get(a.idea_id) ?? [];
      list.push({
        id: a.user_id,
        name: a.name,
        initials: a.avatar_initials,
        color: a.avatar_color,
      });
      activityByIdea.set(a.idea_id, list);
    }

    const totalCriteria = (
      sqlite.prepare(`SELECT COUNT(*) AS cnt FROM criteria`).get() as {
        cnt: number;
      }
    ).cnt;

    const items = rows.map((r) => {
      const workspace = loadIdeaWorkspace(sqlite, r.id, user.id);
      const passedCount =
        workspace?.criteria.filter((c) => c.result === "pass").length ?? 0;

      return {
        id: r.id,
        description: r.description,
        forkedFromIdeaId: r.forked_from_idea_id,
        isNew: r.explored_at === null,
        isPinned: workspace?.isPinned ?? false,
        overallPercent: workspace?.progress.overallPercent ?? 0,
        pillarSegments: workspace?.progress.pillarSegments ?? [],
        criteriaPassed: passedCount,
        criteriaTotal: totalCriteria,
        recentUsers: (activityByIdea.get(r.id) ?? []).slice(0, 3),
        updatedAt: r.updated_at,
        createdAt: r.created_at,
      };
    });

    items.sort(
      (a, b) =>
        Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt
    );

    return NextResponse.json({ ideas: items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, createIdeaSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const id = crypto.randomUUID();
    const now = Date.now();

    sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO ideas (
            id, description, details_content, explored_at,
            created_by, updated_by, created_at, updated_at
          ) VALUES (?, ?, '', NULL, ?, ?, ?, ?)`
        )
        .run(id, parsed.data.description, user.id, user.id, now, now);

      sqlite
        .prepare(
          `INSERT INTO idea_activity (idea_id, user_id, last_active_at)
           VALUES (?, ?, ?)`
        )
        .run(id, user.id, now);
    })();

    const totalCriteria = (
      sqlite.prepare(`SELECT COUNT(*) AS cnt FROM criteria`).get() as {
        cnt: number;
      }
    ).cnt;
    const workspace = loadIdeaWorkspace(sqlite, id, user.id);

    const idea = {
      id,
      description: parsed.data.description,
      isNew: true,
      isPinned: workspace?.isPinned ?? false,
      overallPercent: workspace?.progress.overallPercent ?? 0,
      pillarSegments: workspace?.progress.pillarSegments ?? [],
      criteriaPassed: 0,
      criteriaTotal: totalCriteria,
      recentUsers: [
        {
          id: user.id,
          name: user.name,
          initials: user.avatarInitials,
          color: user.avatarColor,
        },
      ],
      updatedAt: now,
    };

    return NextResponse.json({ id, idea }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
