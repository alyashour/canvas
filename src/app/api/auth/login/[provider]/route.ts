import { NextResponse } from "next/server";
import {
  buildAuthorizationUrl,
  createOAuthStateToken,
  generateRandomToken,
  getEnabledProviders,
  isOAuthProvider,
  isSecureRequest,
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_MAX_AGE_SECONDS,
  resolvePublicOrigin,
  sanitizeNextPath,
} from "@/lib/oauth";

export async function GET(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (!isOAuthProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }

  const enabled = getEnabledProviders();
  if (!enabled[provider]) {
    return NextResponse.json(
      { error: `${provider} OAuth is not configured` },
      { status: 400 }
    );
  }

  const origin = resolvePublicOrigin(req);
  const url = new URL(req.url);
  const next = sanitizeNextPath(url.searchParams.get("next"));
  const state = generateRandomToken(24);
  const codeVerifier = generateRandomToken(32);

  const stateToken = await createOAuthStateToken({
    state,
    provider,
    next,
    codeVerifier,
  });

  const authUrl = buildAuthorizationUrl(provider, origin, state, codeVerifier);
  const res = NextResponse.redirect(authUrl);
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
    secure: isSecureRequest(req),
  });
  return res;
}
