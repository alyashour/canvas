import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export type OAuthProvider = "google" | "github";

export const OAUTH_STATE_COOKIE_NAME = "canvas_oauth_state";
export const OAUTH_STATE_MAX_AGE_SECONDS = 600; // 10 minutes

export interface OAuthStatePayload {
  state: string;
  provider: OAuthProvider;
  next: string;
  codeVerifier: string;
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === "google" || value === "github";
}

export function getEnabledProviders(): Record<OAuthProvider, boolean> {
  return {
    google: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ),
    github: Boolean(
      process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
    ),
  };
}

function getProviderCredentials(provider: OAuthProvider): {
  clientId: string;
  clientSecret: string;
} {
  if (provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new Error("Google OAuth is not configured");
    }
    return { clientId, clientSecret };
  }
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("GitHub OAuth is not configured");
  }
  return { clientId, clientSecret };
}

function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set and at least 16 characters");
  }
  return new TextEncoder().encode(secret);
}

export function resolvePublicOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const forwardedHost = req.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || req.headers.get("host")?.trim();
  if (host) {
    const forwardedProto = req.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const proto =
      forwardedProto ||
      (new URL(req.url).protocol === "https:" ? "https" : "http");
    return `${proto}://${host}`;
  }

  return new URL(req.url).origin;
}

export function isSecureRequest(req: Request): boolean {
  return resolvePublicOrigin(req).startsWith("https://");
}

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/ideas";
  }
  return next;
}

export function generateRandomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function createPkceChallenge(codeVerifier: string): string {
  return createHash("sha256").update(codeVerifier).digest("base64url");
}

export async function createOAuthStateToken(
  payload: OAuthStatePayload
): Promise<string> {
  return new SignJWT({
    state: payload.state,
    provider: payload.provider,
    next: payload.next,
    codeVerifier: payload.codeVerifier,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${OAUTH_STATE_MAX_AGE_SECONDS}s`)
    .sign(getAuthSecretBytes());
}

export async function verifyOAuthStateToken(
  token: string
): Promise<OAuthStatePayload> {
  const { payload } = await jwtVerify(token, getAuthSecretBytes(), {
    algorithms: ["HS256"],
  });
  const { state, provider, next, codeVerifier } = payload;
  if (
    typeof state !== "string" ||
    typeof provider !== "string" ||
    !isOAuthProvider(provider) ||
    typeof next !== "string" ||
    typeof codeVerifier !== "string"
  ) {
    throw new Error("Invalid OAuth state payload");
  }
  return { state, provider, next: sanitizeNextPath(next), codeVerifier };
}

export function buildAuthorizationUrl(
  provider: OAuthProvider,
  origin: string,
  state: string,
  codeVerifier: string
): string {
  const { clientId } = getProviderCredentials(provider);
  const redirectUri = `${origin}/api/auth/callback/${provider}`;

  if (provider === "google") {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: createPkceChallenge(codeVerifier),
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeCodeForVerifiedEmail(
  provider: OAuthProvider,
  code: string,
  origin: string,
  codeVerifier: string
): Promise<string> {
  const { clientId, clientSecret } = getProviderCredentials(provider);
  const redirectUri = `${origin}/api/auth/callback/${provider}`;

  if (provider === "google") {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      throw new Error("Google token exchange failed");
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error("Google token response missing access_token");
    }

    const userRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      }
    );

    if (!userRes.ok) {
      throw new Error("Google userinfo request failed");
    }

    const userJson = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };
    if (!userJson.email || userJson.email_verified !== true) {
      throw new Error("Google account email is not verified");
    }

    return userJson.email.toLowerCase();
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error("GitHub token exchange failed");
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    error?: string;
  };
  if (!tokenJson.access_token) {
    throw new Error(tokenJson.error ?? "GitHub token missing access_token");
  }

  const emailsRes = await fetch("https://api.github.com/user/emails", {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "startup-research-canvas",
    },
  });

  if (!emailsRes.ok) {
    throw new Error("GitHub emails request failed");
  }

  const emails = (await emailsRes.json()) as Array<{
    email: string;
    primary: boolean;
    verified: boolean;
  }>;

  const primaryVerified = emails.find((e) => e.primary && e.verified);
  const anyVerified = emails.find((e) => e.verified);
  const chosen = primaryVerified ?? anyVerified;

  if (!chosen?.email) {
    throw new Error("No verified email found on GitHub account");
  }

  return chosen.email.toLowerCase();
}
