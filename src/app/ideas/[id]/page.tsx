import React from "react";
import { notFound } from "next/navigation";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";
import { ReadClient } from "@/components/ReadClient";

export const dynamic = "force-dynamic";

export default async function ReadIdeaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  seedDatabase();
  const { id } = await params;
  const user = await requirePageUser(`/ideas/${id}`);
  const sqlite = getSqlite();

  const workspace = loadIdeaWorkspace(sqlite, id, user.id);
  if (!workspace) notFound();

  return <ReadClient user={user} idea={workspace} />;
}
