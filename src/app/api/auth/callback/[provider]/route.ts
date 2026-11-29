import { NextResponse } from "next/server";
import { getSqlite } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import {
  AuthError,
  createSessionToken,
  DEV_LOGOUT_COOKIE_NAME,
  parseCookieHeader,
  resolveActiveUser,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";
import {
  exchangeCodeForVerifiedEmail,
  isOAuthProvider,
  isSecureRequest,
  OAUTH_STATE_COOKIE_NAME,
  resolvePublicOrigin,
  verifyOAuthStateToken,
} from "@/lib/oauth";

function redirectToLoginError(
  origin: string,
  errorCode: "unauthorized" | "oauth_failed",
  secure: boolean
) {
  const res = NextResponse.redirect(`${origin}/login?error=${errorCode}`);
  res.cookies.delete({ name: OAUTH_STATE_COOKIE_NAME, path: "/" });
  if (errorCode === "unauthorized") {
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      secure,
    });
  }
  return res;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const origin = resolvePublicOrigin(req);
  const secure = isSecureRequest(req);
  const { provider } = await context.params;

  if (!isOAuthProvider(provider)) {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError || !code || !stateParam) {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  const stateCookie = parseCookieHeader(
    req.headers.get("cookie"),
    OAUTH_STATE_COOKIE_NAME
  );
  if (!stateCookie) {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  let verifiedState;
  try {
    verifiedState = await verifyOAuthStateToken(stateCookie);
  } catch {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  if (
    verifiedState.state !== stateParam ||
    verifiedState.provider !== provider
  ) {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  let email: string;
  try {
    email = await exchangeCodeForVerifiedEmail(
      provider,
      code,
      origin,
      verifiedState.codeVerifier
    );
  } catch {
    return redirectToLoginError(origin, "oauth_failed", secure);
  }

  try {
    seedDatabase();
    const user = resolveActiveUser(getSqlite(), email);
    const sessionToken = await createSessionToken({
      id: user.id,
      email: user.email,
    });

    const res = NextResponse.redirect(`${origin}${verifiedState.next}`);
    res.cookies.delete({ name: OAUTH_STATE_COOKIE_NAME, path: "/" });
    res.cookies.delete({ name: DEV_LOGOUT_COOKIE_NAME, path: "/" });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
      secure,
    });
    return res;
  } catch (err) {
    if (err instanceof AuthError) {
      return redirectToLoginError(origin, "unauthorized", secure);
    }
    return redirectToLoginError(origin, "oauth_failed", secure);
  }
}
