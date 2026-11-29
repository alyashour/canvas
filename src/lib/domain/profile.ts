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

export interface UpdateUserProfileInput {
  name?: string;
  avatarInitials?: string;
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
      `SELECT id, email, name, avatar_initials, avatar_color, created_at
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
  if (!name) {
    throw new Error("Name is required");
  }

  let avatarInitials = existing.avatar_initials;
  if (opts.avatarInitials !== undefined) {
    const cleaned = opts.avatarInitials.trim().replace(/\s+/g, "").toUpperCase();
    if (cleaned.length < 1 || cleaned.length > 2) {
      throw new Error("Avatar initials must be 1 or 2 characters");
    }
    avatarInitials = cleaned;
  } else if (typeof input === "string") {
    avatarInitials = computeAvatarInitials(name);
  }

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
    createdAt: existing.created_at,
  };
}
