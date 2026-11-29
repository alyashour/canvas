import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";
import { updateUserProfile } from "@/lib/domain/profile";

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(100, "Name must be 100 characters or less")
      .optional(),
    avatarInitials: z
      .string()
      .trim()
      .min(1, "Avatar initials are required")
      .max(2, "Avatar initials must be 1 or 2 characters")
      .optional(),
    avatarColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, "Avatar color must be a valid hex color")
      .optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.avatarInitials !== undefined ||
      data.avatarColor !== undefined,
    { message: "At least one profile field is required" }
  );

export async function GET(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const parsed = await parseJsonBody(req, updateProfileSchema);
    if ("response" in parsed) return parsed.response;

    const updated = updateUserProfile(getSqlite(), user.id, parsed.data);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
