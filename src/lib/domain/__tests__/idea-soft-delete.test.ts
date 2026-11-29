import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { loadIdeaWorkspace } from "../idea-loader";
import { forkIdea, IdeaNotFoundError } from "../fork";

describe("idea soft delete and restore", () => {
  it("hides soft-deleted ideas from workspace, fork, and linked counts, then restores intact", () => {
    const sqlite = createSqliteInstance(":memory:");
    const now = Date.now();

    sqlite
      .prepare(
        `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
         VALUES ('u1', 'a@b.com', 'A', 'A', '#000', 1, ?)`
      )
      .run(now);

    sqlite
      .prepare(
        `INSERT INTO ideas (id, description, details_content, explored_at, created_by, updated_by, created_at, updated_at)
         VALUES ('idea-1', 'First idea', '<p>Details 1</p>', ?, 'u1', 'u1', ?, ?)`
      )
      .run(now, now, now);

    sqlite
      .prepare(
        `INSERT INTO ideas (id, description, details_content, explored_at, created_by, updated_by, created_at, updated_at)
         VALUES ('idea-2', 'Second idea', '<p>Details 2</p>', ?, 'u1', 'u1', ?, ?)`
      )
      .run(now, now, now);

    sqlite
      .prepare(
        `INSERT INTO idea_pins (user_id, idea_id, created_at) VALUES ('u1', 'idea-1', ?)`
      )
      .run(now);

    sqlite
      .prepare(
        `INSERT INTO research_topics (id, title, content, created_by, updated_by, created_at, updated_at)
         VALUES ('topic-1', 'Shared Topic', '<p>Wiki</p>', 'u1', 'u1', ?, ?)`
      )
      .run(now, now);

    sqlite
      .prepare(
        `INSERT INTO idea_placements (id, idea_id, pillar_id, topic_id, sort_order, created_at)
         VALUES ('pl-1', 'idea-1', 'problem-user-need', 'topic-1', 1000, ?),
                ('pl-2', 'idea-2', 'problem-user-need', 'topic-1', 1000, ?)`
      )
      .run(now, now);

    // Before delete: both ideas visible, shared topic linked to 2 ideas
    const before2 = loadIdeaWorkspace(sqlite, "idea-2", "u1");
    expect(before2?.pillars[0].topics[0].linkedIdeaCount).toBe(2);

    // Soft-delete idea-1
    sqlite
      .prepare(`UPDATE ideas SET deleted_at = ? WHERE id = ?`)
      .run(now, "idea-1");

    expect(loadIdeaWorkspace(sqlite, "idea-1", "u1")).toBeNull();
    expect(() =>
      forkIdea(sqlite, {
        sourceIdeaId: "idea-1",
        newDescription: "Fork",
        userId: "u1",
      })
    ).toThrow(IdeaNotFoundError);

    const during2 = loadIdeaWorkspace(sqlite, "idea-2", "u1");
    expect(during2?.pillars[0].topics[0].linkedIdeaCount).toBe(1);

    // Restore idea-1
    sqlite
      .prepare(`UPDATE ideas SET deleted_at = NULL WHERE id = ?`)
      .run("idea-1");

    const restored1 = loadIdeaWorkspace(sqlite, "idea-1", "u1");
    expect(restored1).not.toBeNull();
    expect(restored1?.description).toBe("First idea");
    expect(restored1?.isPinned).toBe(true);
    expect(restored1?.pillars[0].topics).toHaveLength(1);
    expect(restored1?.pillars[0].topics[0].linkedIdeaCount).toBe(2);
  });
});
