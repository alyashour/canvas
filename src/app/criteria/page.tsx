import React from "react";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import {
  CriteriaClient,
  type CriterionRow,
} from "@/components/CriteriaClient";

export const dynamic = "force-dynamic";

export default async function CriteriaPage() {
  seedDatabase();
  const user = await requirePageUser("/criteria");
  const sqlite = getSqlite();

  const rows = sqlite
    .prepare(
      `SELECT id, title, description, sort_order
       FROM criteria
       ORDER BY sort_order ASC`
    )
    .all() as Array<{
    id: string;
    title: string;
    description: string;
    sort_order: number;
  }>;

  const initialCriteria: CriterionRow[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    sortOrder: r.sort_order,
  }));

  return <CriteriaClient user={user} initialCriteria={initialCriteria} />;
}
