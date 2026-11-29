import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { AuthError, requireActiveUser, resolveActiveUser } from "@/lib/auth";

describe("auth guard", () => {
  it("fails closed when JWT header is missing in non-dev mode", async () => {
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
});
