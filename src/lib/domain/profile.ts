import type Database from "better-sqlite3";
import type { AuthenticatedUser } from "@/lib/auth";

/**
 * Derives 1–2 uppercase avatar initials from a user's display name.
 */
export function computeAvatarInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Updates a user's display name and derived avatar initials, leaving email unchanged.
 */
export function updateUserProfile(
  sqlite: Database.Database,
  userId: string,
  rawName: string
): AuthenticatedUser {
  const name = rawName.trim();
  if (!name) {
    throw new Error("Name is required");
  }

  const avatarInitials = computeAvatarInitials(name);
  const result = sqlite
    .prepare(
      `UPDATE users
       SET name = ?, avatar_initials = ?
       WHERE id = ? AND is_active = 1`
    )
    .run(name, avatarInitials, userId);

  if (result.changes === 0) {
    throw new Error("User not found or inactive");
  }

  const row = sqlite
    .prepare(
      `SELECT id, email, name, avatar_initials, avatar_color
       FROM users
       WHERE id = ?
       LIMIT 1`
    )
    .get(userId) as {
    id: string;
    email: string;
    name: string;
    avatar_initials: string;
    avatar_color: string;
  };

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
  };
}
