import React from "react";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";
import { HomeClient, type HomeIdeaItem } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function IdeasPage() {
  seedDatabase();
  const user = await requirePageUser("/ideas");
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
      `SELECT ia.idea_id, u.id AS user_id, u.name, u.avatar_initials, u.avatar_color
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

  const ideas: HomeIdeaItem[] = rows.map((r) => {
    const workspace = loadIdeaWorkspace(sqlite, r.id, user.id);
    const passedCount =
      workspace?.criteria.filter((c) => c.result === "pass").length ?? 0;

    return {
      id: r.id,
      description: r.description,
      isNew: r.explored_at === null,
      isPinned: workspace?.isPinned ?? false,
      overallPercent: workspace?.progress.overallPercent ?? 0,
      pillarSegments: workspace?.progress.pillarSegments ?? [],
      criteriaPassed: passedCount,
      criteriaTotal: totalCriteria,
      recentUsers: (activityByIdea.get(r.id) ?? []).slice(0, 3),
      updatedAt: r.updated_at,
    };
  });

  ideas.sort(
    (a, b) =>
      Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt
  );

  return <HomeClient user={user} initialIdeas={ideas} />;
}
