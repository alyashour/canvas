import React from "react";
import { notFound } from "next/navigation";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";
import { ExploreClient } from "@/components/ExploreClient";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ node?: string }>;
}) {
  seedDatabase();
  const { id } = await params;
  const user = await requirePageUser(`/ideas/${id}/explore`);
  const { node } = await searchParams;
  const sqlite = getSqlite();

  const workspace = loadIdeaWorkspace(sqlite, id, user.id);
  if (!workspace) notFound();

  const allWikiTopics = sqlite
    .prepare(`SELECT id, title FROM research_topics ORDER BY updated_at DESC`)
    .all() as Array<{ id: string; title: string }>;

  return (
    <ExploreClient
      user={user}
      initialIdea={workspace}
      initialWikiTopics={allWikiTopics}
      initialNode={node}
    />
  );
}
