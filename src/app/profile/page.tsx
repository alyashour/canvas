import React from "react";
import { seedDatabase } from "@/db/seed";
import { requirePageUser } from "@/lib/auth";
import { ProfileClient } from "@/components/ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  seedDatabase();
  const user = await requirePageUser("/profile");

  return <ProfileClient user={user} />;
}
