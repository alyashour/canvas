import React from "react";
import { notFound } from "next/navigation";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requireActiveUser } from "@/lib/auth";
import { loadIdeaWorkspace } from "@/lib/domain/idea-loader";
import { ReadClient } from "@/components/ReadClient";

export const dynamic = "force-dynamic";

export default async function ReadIdeaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  seedDatabase();
  const user = await requireActiveUser();
  const { id } = await params;
  const sqlite = getSqlite();

  const workspace = loadIdeaWorkspace(sqlite, id, user.id);
  if (!workspace) notFound();

  return <ReadClient user={user} idea={workspace} />;
}
