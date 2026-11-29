import { createRemoteJWKSet, jwtVerify } from "jose";
import { headers } from "next/headers";
import type Database from "better-sqlite3";
import { getSqlite } from "@/db/client";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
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

let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedDomain: string | null = null;

function getJwks(teamDomain: string) {
  if (!cachedJwks || cachedDomain !== teamDomain) {
    const cleanDomain = teamDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
    cachedDomain = cleanDomain;
    cachedJwks = createRemoteJWKSet(
      new URL(`https://${cleanDomain}/cdn-cgi/access/certs`)
    );
  }
  return cachedJwks;
}

export async function verifyCloudflareJwt(token: string): Promise<string> {
  const teamDomain = process.env.CF_ACCESS_TEAM_DOMAIN;
  const aud = process.env.CF_ACCESS_AUD;

  if (!teamDomain || !aud) {
    throw new AuthError("Cloudflare Access is not configured", 401);
  }

  try {
    const jwks = getJwks(teamDomain);
    const cleanDomain = teamDomain.replace(/^https?:\/\//, "").replace(/\/$/, "");
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://${cleanDomain}`,
      audience: aud,
    });
    const email = payload.email;
    if (typeof email !== "string" || !email) {
      throw new AuthError("JWT missing email claim", 403);
    }
    return email.toLowerCase();
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError("Invalid Cloudflare Access JWT", 401);
  }
}

export function resolveActiveUser(
  sqlite: Database.Database,
  email: string
): AuthenticatedUser {
  const row = sqlite
    .prepare(
      `SELECT id, email, name, avatar_initials, avatar_color, is_active, created_at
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
    createdAt: row.created_at,
  };
}

export async function requireActiveUser(
  incomingHeaders?: Headers,
  sqlite: Database.Database = getSqlite()
): Promise<AuthenticatedUser> {
  const h = incomingHeaders ?? (await headers());
  const jwt = h.get("cf-access-jwt-assertion");

  if (jwt) {
    const email = await verifyCloudflareJwt(jwt);
    return resolveActiveUser(sqlite, email);
  }

  if (
    process.env.NODE_ENV === "development" &&
    process.env.DEV_USER_EMAIL
  ) {
    return resolveActiveUser(sqlite, process.env.DEV_USER_EMAIL);
  }

  throw new AuthError("Missing Cloudflare Access assertion", 401);
}
