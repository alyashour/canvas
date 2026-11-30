import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { seedDatabase } from "@/db/seed";

describe("seedDatabase", () => {
  it("does not insert dev users when NODE_ENV is production", () => {
    const sqlite = createSqliteInstance(":memory:");

    seedDatabase(sqlite, "production");

    const count = (
      sqlite.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as {
        cnt: number;
      }
    ).cnt;
    expect(count).toBe(0);
  });

  it("does not insert dev users when NODE_ENV is test", () => {
    const sqlite = createSqliteInstance(":memory:");

    seedDatabase(sqlite, "test");

    const count = (
      sqlite.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as {
        cnt: number;
      }
    ).cnt;
    expect(count).toBe(0);
  });

  it("inserts dev users and dev password when NODE_ENV is development", () => {
    const sqlite = createSqliteInstance(":memory:");

    seedDatabase(sqlite, "development");

    const rows = sqlite
      .prepare(`SELECT id, email, password_hash FROM users ORDER BY id`)
      .all() as Array<{ id: string; email: string; password_hash: string | null }>;

    expect(rows.map((r) => r.id)).toEqual(["user-alya", "user-maya", "user-sam"]);
    const alya = rows.find((r) => r.id === "user-alya");
    expect(alya?.password_hash).toBeTruthy();
  });
});
