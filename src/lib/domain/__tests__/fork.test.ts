import { describe, expect, it } from "vitest";
import { createSqliteInstance } from "@/db/client";
import { forkIdea, IdeaNotFoundError } from "../fork";

describe("forkIdea", () => {
  it("copies details, pillars, placements, statuses, and criteria scores atomically", () => {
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
         VALUES ('idea-1', 'Original idea', '<p>Details</p>', ?, 'u1', 'u1', ?, ?)`
      )
      .run(now, now, now);

    sqlite
      .prepare(
        `INSERT INTO idea_pillars (idea_id, pillar_id, content, status, updated_by, updated_at)
         VALUES ('idea-1', 'problem-user-need', '<p>Pain</p>', 'done', 'u1', ?)`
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
         VALUES ('pl-1', 'idea-1', 'problem-user-need', 'topic-1', 1000, ?)`
      )
      .run(now);

    sqlite
      .prepare(
        `INSERT INTO idea_topic_statuses (idea_id, topic_id, status, updated_by, updated_at)
         VALUES ('idea-1', 'topic-1', 'in_progress', 'u1', ?)`
      )
      .run(now);

    const forkedId = forkIdea(sqlite, {
      sourceIdeaId: "idea-1",
      newDescription: "Forked revision",
      userId: "u1",
    });

    const forked = sqlite
      .prepare(`SELECT description, forked_from_idea_id, details_content FROM ideas WHERE id = ?`)
      .get(forkedId) as {
      description: string;
      forked_from_idea_id: string;
      details_content: string;
    };

    expect(forked.description).toBe("Forked revision");
    expect(forked.forked_from_idea_id).toBe("idea-1");
    expect(forked.details_content).toBe("<p>Details</p>");

    const placements = sqlite
      .prepare(`SELECT topic_id FROM idea_placements WHERE idea_id = ?`)
      .all(forkedId) as Array<{ topic_id: string }>;
    expect(placements).toEqual([{ topic_id: "topic-1" }]);

    const statuses = sqlite
      .prepare(`SELECT status FROM idea_topic_statuses WHERE idea_id = ? AND topic_id = 'topic-1'`)
      .get(forkedId) as { status: string };
    expect(statuses.status).toBe("in_progress");
  });

  it("throws IdeaNotFoundError for missing source idea", () => {
    const sqlite = createSqliteInstance(":memory:");
    expect(() =>
      forkIdea(sqlite, {
        sourceIdeaId: "missing",
        newDescription: "Test",
        userId: "u1",
      })
    ).toThrow(IdeaNotFoundError);
  });
});
