import React from "react";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";
import { getServerInfo } from "@/lib/server-info";
import { LandingClient, type RecentIdeaSummary } from "@/components/LandingClient";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  seedDatabase();
  const user = await requirePageUser("/");
  const sqlite = getSqlite();
  const serverInfo = getServerInfo();

  const totalIdeasCount = (
    sqlite
      .prepare(`SELECT COUNT(*) AS cnt FROM ideas WHERE deleted_at IS NULL`)
      .get() as { cnt: number }
  ).cnt;

  const recentRows = sqlite
    .prepare(
      `SELECT id, description, updated_at
       FROM ideas
       WHERE deleted_at IS NULL
       ORDER BY updated_at DESC
       LIMIT 3`
    )
    .all() as Array<{
    id: string;
    description: string;
    updated_at: number;
  }>;

  const recentIdeas: RecentIdeaSummary[] = recentRows.map((row) => {
    const workspace = loadIdeaWorkspace(sqlite, row.id, user.id);
    return {
      id: row.id,
      description: row.description,
      isPinned: workspace?.isPinned ?? false,
      updatedAt: row.updated_at,
      pillarSegments: workspace?.progress.pillarSegments ?? [],
    };
  });

  return (
    <LandingClient
      user={user}
      serverInfo={serverInfo}
      recentIdeas={recentIdeas}
      totalIdeasCount={totalIdeasCount}
    />
  );
}
