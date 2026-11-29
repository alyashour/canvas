import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { addTopicEdge, CycleDetectedError, wouldCreateCycle } from "../wiki-graph";

function setupDb() {
  const sqlite = createSqliteInstance(":memory:");
  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
       VALUES ('u1', 'a@b.com', 'A', 'A', '#000', 1, ?)`
    )
    .run(now);

  for (const id of ["A", "B", "C"]) {
    sqlite
      .prepare(
        `INSERT INTO research_topics (id, title, content, created_by, updated_by, created_at, updated_at)
         VALUES (?, ?, '', 'u1', 'u1', ?, ?)`
      )
      .run(id, `Topic ${id}`, now, now);
  }
  return sqlite;
}

describe("wiki graph cycle prevention", () => {
  it("rejects self-loops and multi-hop cycles", () => {
    const sqlite = setupDb();
    expect(wouldCreateCycle(sqlite, "A", "A")).toBe(true);

    addTopicEdge(sqlite, "A", "B");
    addTopicEdge(sqlite, "B", "C");

    expect(() => addTopicEdge(sqlite, "C", "A")).toThrow(CycleDetectedError);
  });
});
