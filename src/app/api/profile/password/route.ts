import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { handleApiError } from "@/lib/api/helpers";
import { requireActiveUser } from "@/lib/auth";
import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "@/lib/password";

export async function POST(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const body = (await req.json()) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };

    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      return NextResponse.json({ error: strengthError }, { status: 400 });
    }

    const sqlite = getSqlite();
    const row = sqlite
      .prepare(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`)
      .get(user.id) as { password_hash: string | null } | undefined;

    if (row?.password_hash) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Current password is required." },
          { status: 400 }
        );
      }
      const matches = await verifyPassword(currentPassword, row.password_hash);
      if (!matches) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 403 }
        );
      }
    }

    const nextHash = await hashPassword(newPassword);
    sqlite
      .prepare(`UPDATE users SET password_hash = ? WHERE id = ?`)
      .run(nextHash, user.id);

    return NextResponse.json({ ok: true, hasPassword: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireActiveUser(req.headers);
    const sqlite = getSqlite();
    const row = sqlite
      .prepare(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`)
      .get(user.id) as { password_hash: string | null } | undefined;

    if (row?.password_hash) {
      let currentPassword = "";
      try {
        const body = (await req.json()) as { currentPassword?: unknown };
        currentPassword =
          typeof body.currentPassword === "string" ? body.currentPassword : "";
      } catch {
        currentPassword = "";
      }

      if (!currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to remove password." },
          { status: 400 }
        );
      }
      const matches = await verifyPassword(currentPassword, row.password_hash);
      if (!matches) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 403 }
        );
      }
    }

    sqlite
      .prepare(`UPDATE users SET password_hash = NULL WHERE id = ?`)
      .run(user.id);

    return NextResponse.json({ ok: true, hasPassword: false });
  } catch (err) {
    return handleApiError(err);
  }
}
