import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import {
  AuthError,
  createSessionToken,
  DEV_LOGOUT_COOKIE_NAME,
  resolveActiveUser,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";
import { isSecureRequest, sanitizeNextPath } from "@/lib/oauth";

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: { email?: unknown; next?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; next?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  try {
    seedDatabase();
    const user = resolveActiveUser(getSqlite(), email);
    const token = await createSessionToken({
      id: user.id,
      email: user.email,
    });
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
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: "Your email is not authorized on this Canvas." },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: "Could not sign in" }, { status: 500 });
  }
}
