import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import {
  AuthError,
  createSessionToken,
  requireActiveUser,
  resolveActiveUser,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";
import {
  buildAuthorizationUrl,
  createOAuthStateToken,
  resolvePublicOrigin,
  sanitizeNextPath,
  verifyOAuthStateToken,
} from "@/lib/oauth";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("auth guard", () => {
  const originalSecret = process.env.AUTH_SECRET;
  const originalAppUrl = process.env.APP_URL;
  const originalGoogleId = process.env.GOOGLE_CLIENT_ID;
  const originalGoogleSecret = process.env.GOOGLE_CLIENT_SECRET;
  const originalGithubId = process.env.GITHUB_CLIENT_ID;
  const originalGithubSecret = process.env.GITHUB_CLIENT_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret-with-at-least-32-chars-1234";
  });

  afterEach(() => {
    process.env.AUTH_SECRET = originalSecret;
    process.env.APP_URL = originalAppUrl;
    process.env.GOOGLE_CLIENT_ID = originalGoogleId;
    process.env.GOOGLE_CLIENT_SECRET = originalGoogleSecret;
    process.env.GITHUB_CLIENT_ID = originalGithubId;
    process.env.GITHUB_CLIENT_SECRET = originalGithubSecret;
  });

  it("fails closed when session cookie is missing in non-dev mode", async () => {
    const sqlite = createSqliteInstance(":memory:");
    await expect(
      requireActiveUser(new Headers(), sqlite)
    ).rejects.toThrow(AuthError);
  });

  it("rejects unknown or inactive users and accepts active users", () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'active@example.com', 'Active', 'AC', '#1F6E58', 1, ?),
                ('u2', 'inactive@example.com', 'Inactive', 'IN', '#000', 0, ?)`
      )
      .run(now, now);

    expect(resolveActiveUser(sqlite, "active@example.com").id).toBe("u1");
    expect(() => resolveActiveUser(sqlite, "inactive@example.com")).toThrow(
      AuthError
    );
    expect(() => resolveActiveUser(sqlite, "unknown@example.com")).toThrow(
      AuthError
    );
  });

  it("signs and verifies session cookies for active users", async () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'active@example.com', 'Active', 'AC', '#1F6E58', 1, ?)`
      )
      .run(now);

    const token = await createSessionToken({
      id: "u1",
      email: "active@example.com",
    });
    const verified = await verifySessionToken(token);
    expect(verified).toEqual({ userId: "u1", email: "active@example.com" });

    const headers = new Headers({
      cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    });
    const user = await requireActiveUser(headers, sqlite);
    expect(user.id).toBe("u1");
    expect(user.email).toBe("active@example.com");
  });

  it("rejects tampered session cookies", async () => {
    const sqlite = createSqliteInstance(":memory:");
    const headers = new Headers({
      cookie: `${SESSION_COOKIE_NAME}=not.a.valid.jwt`,
    });
    await expect(requireActiveUser(headers, sqlite)).rejects.toThrow(AuthError);
  });

  it("signs and verifies OAuth state tokens and sanitizes next paths", async () => {
    const stateToken = await createOAuthStateToken({
      state: "state-123",
      provider: "google",
      next: "/criteria",
      codeVerifier: "verifier-xyz",
    });
    const decoded = await verifyOAuthStateToken(stateToken);
    expect(decoded).toEqual({
      state: "state-123",
      provider: "google",
      next: "/criteria",
      codeVerifier: "verifier-xyz",
    });

    expect(sanitizeNextPath("/ideas/123")).toBe("/ideas/123");
    expect(sanitizeNextPath("//evil.example")).toBe("/ideas");
    expect(sanitizeNextPath("https://evil.example")).toBe("/ideas");
    expect(sanitizeNextPath(null)).toBe("/ideas");
  });

  it("builds Google and GitHub authorization URLs and resolves forwarded origin", () => {
    process.env.GOOGLE_CLIENT_ID = "g-client";
    process.env.GOOGLE_CLIENT_SECRET = "g-secret";
    process.env.GITHUB_CLIENT_ID = "gh-client";
    process.env.GITHUB_CLIENT_SECRET = "gh-secret";

    const googleUrl = new URL(
      buildAuthorizationUrl("google", "https://canvas.example", "s1", "v1")
    );
    expect(googleUrl.origin).toBe("https://accounts.google.com");
    expect(googleUrl.searchParams.get("redirect_uri")).toBe(
      "https://canvas.example/api/auth/callback/google"
    );
    expect(googleUrl.searchParams.get("code_challenge_method")).toBe("S256");

    const githubUrl = new URL(
      buildAuthorizationUrl("github", "https://canvas.example", "s1", "v1")
    );
    expect(githubUrl.origin).toBe("https://github.com");
    expect(githubUrl.searchParams.get("redirect_uri")).toBe(
      "https://canvas.example/api/auth/callback/github"
    );

    delete process.env.APP_URL;
    const req = new Request("http://127.0.0.1:3000/api/auth/login/google", {
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "canvas.example",
      },
    });
    expect(resolvePublicOrigin(req)).toBe("https://canvas.example");
  });

  it("hashes and verifies passwords with scrypt and tracks hasPassword", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("correct-horse-battery", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
    await expect(hashPassword("short")).rejects.toThrow();

    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, password_hash, is_active, created_at)
         VALUES ('u1', 'withpass@example.com', 'With Pass', 'WP', '#1F6E58', ?, 1, ?),
                ('u2', 'nopass@example.com', 'No Pass', 'NP', '#1F6E58', NULL, 1, ?)`
      )
      .run(hash, now, now);

    expect(resolveActiveUser(sqlite, "withpass@example.com").hasPassword).toBe(true);
    expect(resolveActiveUser(sqlite, "nopass@example.com").hasPassword).toBe(false);
  });
});
