import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { computeAvatarInitials, updateUserProfile } from "@/lib/domain/profile";

describe("profile domain", () => {
  it("computes avatar initials from single and multi-word names", () => {
    expect(computeAvatarInitials("Alya")).toBe("AL");
    expect(computeAvatarInitials("Alya Chen")).toBe("AC");
    expect(computeAvatarInitials("  Sam   Lee  Parker ")).toBe("SP");
    expect(computeAvatarInitials("X")).toBe("X");
  });

  it("updates user name and avatar initials without altering email", () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'alya@example.com', 'Alya', 'AL', '#1F6E58', 1, ?)`
      )
      .run(now);

    const updated = updateUserProfile(sqlite, "u1", "  Alya   Chen ");

    expect(updated).toEqual({
      id: "u1",
      email: "alya@example.com",
      name: "Alya   Chen",
      avatarInitials: "AC",
      avatarColor: "#1F6E58",
      createdAt: now,
    });

    const row = sqlite
      .prepare(`SELECT email, name, avatar_initials FROM users WHERE id = 'u1'`)
      .get() as { email: string; name: string; avatar_initials: string };

    expect(row.email).toBe("alya@example.com");
    expect(row.name).toBe("Alya   Chen");
    expect(row.avatar_initials).toBe("AC");
  });

  it("rejects empty or whitespace-only names", () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'alya@example.com', 'Alya', 'AL', '#1F6E58', 1, ?)`
      )
      .run(now);

    expect(() => updateUserProfile(sqlite, "u1", "   ")).toThrow(
      "Name is required"
    );
  });

  it("updates avatar initials and avatar color while preserving created_at", () => {
    const sqlite = createSqliteInstance(":memory:");
    const createdAt = 1700000000000;
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'user@example.com', 'Jane Doe', 'JD', '#1F6E58', 1, ?)`
      )
      .run(createdAt);

    const updated = updateUserProfile(sqlite, "u1", {
      name: "Jane Smith",
      avatarInitials: "js",
      avatarColor: "#3b5b78",
    });

    expect(updated).toEqual({
      id: "u1",
      email: "user@example.com",
      name: "Jane Smith",
      avatarInitials: "JS",
      avatarColor: "#3B5B78",
      createdAt,
    });
  });

  it("rejects invalid avatar initials or hex colors", () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();
    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'user@example.com', 'Jane Doe', 'JD', '#1F6E58', 1, ?)`
      )
      .run(now);

    expect(() =>
      updateUserProfile(sqlite, "u1", { avatarInitials: "ABC" })
    ).toThrow("Avatar initials must be 1 or 2 characters");

    expect(() =>
      updateUserProfile(sqlite, "u1", { avatarColor: "red" })
    ).toThrow("Avatar color must be a valid hex color");
  });
});
