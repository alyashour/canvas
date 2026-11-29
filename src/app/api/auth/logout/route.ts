import { NextResponse } from "next/server";
import { DEV_LOGOUT_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth";
import { isSecureRequest } from "@/lib/oauth";

export async function POST(req: Request) {
  const secure = isSecureRequest(req);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure,
  });
  if (process.env.NODE_ENV === "development") {
    res.cookies.set(DEV_LOGOUT_COOKIE_NAME, "1", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure,
    });
  }
  return res;
}
