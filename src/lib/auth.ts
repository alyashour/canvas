import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type Database from "better-sqlite3";
import { getSqlite } from "@/db/client";

export const SESSION_COOKIE_NAME = "canvas_session";
export const DEV_LOGOUT_COOKIE_NAME = "canvas_dev_logged_out";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  hasPassword: boolean;
  createdAt: number;
}

export class AuthError extends Error {
  status: 401 | 403;
  constructor(message: string, status: 401 | 403) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new AuthError("AUTH_SECRET is not configured", 401);
  }
  return new TextEncoder().encode(secret);
}

export function parseCookieHeader(
  cookieHeader: string | null,
  name: string
): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      const raw = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}

export async function createSessionToken(user: {
  id: string;
  email: string;
}): Promise<string> {
  const secret = getAuthSecret();
  return new SignJWT({ email: user.email.toLowerCase() })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secret);
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; email: string }> {
  const secret = getAuthSecret();
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    const email = payload.email;
    const sub = payload.sub;
    if (typeof email !== "string" || !email || typeof sub !== "string" || !sub) {
      throw new AuthError("Invalid session claims", 401);
    }
    return { userId: sub, email: email.toLowerCase() };
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError("Invalid or expired session", 401);
  }
}

export function resolveActiveUser(
  sqlite: Database.Database,
  email: string
): AuthenticatedUser {
  const row = sqlite
    .prepare(
      `SELECT id, email, name, avatar_initials, avatar_color, password_hash, is_active, created_at
       FROM users
       WHERE LOWER(email) = LOWER(?)
       LIMIT 1`
    )
    .get(email) as
    | {
        id: string;
        email: string;
        name: string;
        avatar_initials: string;
        avatar_color: string;
        password_hash: string | null;
        is_active: number;
        created_at: number;
      }
    | undefined;

  if (!row || row.is_active !== 1) {
    throw new AuthError("User is not authorized or inactive", 403);
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
    hasPassword: Boolean(row.password_hash),
    createdAt: row.created_at,
  };
}

async function readCookieValue(
  name: string,
  incomingHeaders?: Headers
): Promise<string | null> {
  if (incomingHeaders) {
    return parseCookieHeader(incomingHeaders.get("cookie"), name);
  }
  const cookieStore = await cookies();
  return cookieStore.get(name)?.value ?? null;
}

export async function requireActiveUser(
  incomingHeaders?: Headers,
  sqlite: Database.Database = getSqlite()
): Promise<AuthenticatedUser> {
  const token = await readCookieValue(SESSION_COOKIE_NAME, incomingHeaders);

  if (token) {
    const { email } = await verifySessionToken(token);
    return resolveActiveUser(sqlite, email);
  }

  if (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_USER_EMAIL
  ) {
    const devLoggedOut = await readCookieValue(
      DEV_LOGOUT_COOKIE_NAME,
      incomingHeaders
    );
    if (devLoggedOut !== "1") {
      // Only read headers when needed in dev bypass
      if (!incomingHeaders) {
        await headers();
      }
      return resolveActiveUser(sqlite, process.env.DEV_USER_EMAIL);
    }
  }

  throw new AuthError("Authentication required", 401);
}

export async function getOptionalActiveUser(
  incomingHeaders?: Headers,
  sqlite: Database.Database = getSqlite()
): Promise<AuthenticatedUser | null> {
  try {
    return await requireActiveUser(incomingHeaders, sqlite);
  } catch {
    return null;
  }
}

export async function requirePageUser(
  nextPath?: string
): Promise<AuthenticatedUser> {
  try {
    return await requireActiveUser();
  } catch (err) {
    if (err instanceof AuthError && err.status === 403) {
      redirect("/login?error=unauthorized");
    }
    const target =
      nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
        ? `/login?next=${encodeURIComponent(nextPath)}`
        : "/login";
    redirect(target);
  }
}
