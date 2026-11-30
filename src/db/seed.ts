import type Database from "better-sqlite3";
import { getSqlite } from "./client";
import { hashPasswordSync } from "@/lib/password";

/**
 * Seeds the database with development users and a default dev password.
 * No-ops outside of development (`NODE_ENV !== "development"`).
 */
export function seedDatabase(
  sqlite: Database.Database = getSqlite(),
  nodeEnv: string | undefined = process.env.NODE_ENV
) {
  if (nodeEnv !== "development") {
    return;
  }

  const now = Date.now();

  const users = [
    {
      id: "user-alya",
      email: "alya@example.com",
      name: "Alya",
      avatarInitials: "AL",
      avatarColor: "#1F6E58",
    },
    {
      id: "user-sam",
      email: "sam@example.com",
      name: "Sam",
      avatarInitials: "SM",
      avatarColor: "#2B362F",
    },
    {
      id: "user-maya",
      email: "maya@example.com",
      name: "Maya",
      avatarInitials: "MY",
      avatarColor: "#5E6B62",
    },
  ];

  const insertUser = sqlite.prepare(`
    INSERT OR IGNORE INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  for (const u of users) {
    insertUser.run(u.id, u.email, u.name, u.avatarInitials, u.avatarColor, now);
  }

  const devEmail = (process.env.DEV_USER_EMAIL || "alya@example.com").trim();
  const existing = sqlite
    .prepare(
      `SELECT id, password_hash FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`
    )
    .get(devEmail) as
    | { id: string; password_hash: string | null }
    | undefined;

  if (existing && !existing.password_hash) {
    sqlite
      .prepare(`UPDATE users SET password_hash = ? WHERE id = ?`)
      .run(hashPasswordSync("password"), existing.id);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase(getSqlite(), process.env.NODE_ENV || "development");
  console.log("Seeded Canvas database.");
}
