import type Database from "better-sqlite3";
import type { AuthenticatedUser } from "@/lib/auth";

/**
 * Derives 2 uppercase avatar initials from the first two letters of a user's display name.
 */
export function computeAvatarInitials(name: string): string {
  const letters = name.trim().replace(/\s+/g, "");
  if (!letters) return "?";
  return letters.slice(0, 2).toUpperCase();
}

export interface UpdateUserProfileInput {
  name?: string;
  avatarColor?: string;
}

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

/**
 * Updates a user's display name, avatar initials, and/or avatar color,
 * leaving email and created_at unchanged.
 */
export function updateUserProfile(
  sqlite: Database.Database,
  userId: string,
  input: string | UpdateUserProfileInput
): AuthenticatedUser {
  const existing = sqlite
    .prepare(
      `SELECT id, email, name, avatar_initials, avatar_color, password_hash, created_at
       FROM users
       WHERE id = ? AND is_active = 1
       LIMIT 1`
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        name: string;
        avatar_initials: string;
        avatar_color: string;
        password_hash: string | null;
        created_at: number;
      }
    | undefined;

  if (!existing) {
    throw new Error("User not found or inactive");
  }

  const opts: UpdateUserProfileInput =
    typeof input === "string" ? { name: input } : input;

  const name =
    opts.name !== undefined ? opts.name.trim() : existing.name;
  if (name.length <= 2) {
    throw new Error("Name must be more than 2 characters");
  }

  const avatarInitials =
    opts.name !== undefined
      ? computeAvatarInitials(name)
      : existing.avatar_initials;

  let avatarColor = existing.avatar_color;
  if (opts.avatarColor !== undefined) {
    const cleanedColor = opts.avatarColor.trim().toUpperCase();
    if (!HEX_COLOR_RE.test(cleanedColor)) {
      throw new Error("Avatar color must be a valid hex color");
    }
    avatarColor = cleanedColor;
  }

  sqlite
    .prepare(
      `UPDATE users
       SET name = ?, avatar_initials = ?, avatar_color = ?
       WHERE id = ? AND is_active = 1`
    )
    .run(name, avatarInitials, avatarColor, userId);

  return {
    id: existing.id,
    email: existing.email,
    name,
    avatarInitials,
    avatarColor,
    hasPassword: Boolean(existing.password_hash),
    createdAt: existing.created_at,
  };
}
