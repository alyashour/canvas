import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import {
  createSessionToken,
  DEV_LOGOUT_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";
import { isSecureRequest, sanitizeNextPath } from "@/lib/oauth";
import { verifyPassword } from "@/lib/password";

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown; next?: unknown };
  try {
    body = (await req.json()) as {
      email?: unknown;
      password?: unknown;
      next?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  seedDatabase();
  const sqlite = getSqlite();
  const row = sqlite
    .prepare(
      `SELECT id, email, password_hash, is_active
       FROM users
       WHERE LOWER(email) = LOWER(?)
       LIMIT 1`
    )
    .get(email) as
    | {
        id: string;
        email: string;
        password_hash: string | null;
        is_active: number;
      }
    | undefined;

  if (!row || row.is_active !== 1 || !row.password_hash) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  const token = await createSessionToken({ id: row.id, email: row.email });
  const redirectTo = sanitizeNextPath(
    typeof body.next === "string" ? body.next : null
  );

  const res = NextResponse.json({ ok: true, redirectTo });
  res.cookies.delete({ name: DEV_LOGOUT_COOKIE_NAME, path: "/" });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: isSecureRequest(req),
  });
  return res;
}
