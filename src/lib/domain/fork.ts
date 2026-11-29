import type Database from "better-sqlite3";
import crypto from "node:crypto";

export interface ForkIdeaInput {
  sourceIdeaId: string;
  newDescription: string;
  userId: string;
}

export class IdeaNotFoundError extends Error {
  constructor(ideaId: string) {
    super(`Idea not found: ${ideaId}`);
    this.name = "IdeaNotFoundError";
  }
}

/**
 * Forks an existing idea in a single atomic transaction:
 * 1. Creates new ideas row with forked_from_idea_id, copied details_content, explored_at = now
 * 2. Copies idea_pillars, idea_placements, idea_topic_statuses, and criteria_scores
 * 3. Records idea_activity for the forking user
 */
export function forkIdea(
  sqlite: Database.Database,
  input: ForkIdeaInput
): string {
  const { sourceIdeaId, newDescription, userId } = input;
  const trimmed = newDescription.trim();
  if (!trimmed) {
    throw new Error("A single-sentence description is required when forking.");
  }

  const runFork = sqlite.transaction(() => {
    const source = sqlite
      .prepare(`SELECT id, details_content FROM ideas WHERE id = ? AND deleted_at IS NULL`)
      .get(sourceIdeaId) as
      | { id: string; details_content: string }
      | undefined;

    if (!source) {
      throw new IdeaNotFoundError(sourceIdeaId);
    }

    const now = Date.now();
    const newId = crypto.randomUUID();

    sqlite
      .prepare(
        `INSERT INTO ideas (
          id, description, forked_from_idea_id, details_content,
          explored_at, created_by, updated_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        newId,
        trimmed,
        source.id,
        source.details_content,
        now,
        userId,
        userId,
        now,
        now
      );

    sqlite
      .prepare(
        `INSERT INTO idea_pillars (idea_id, pillar_id, content, status, updated_by, updated_at)
         SELECT ?, pillar_id, content, status, ?, ?
         FROM idea_pillars
         WHERE idea_id = ?`
      )
      .run(newId, userId, now, source.id);

    const placements = sqlite
      .prepare(
        `SELECT pillar_id, topic_id, sort_order
         FROM idea_placements
         WHERE idea_id = ?`
      )
      .all(source.id) as Array<{
      pillar_id: string;
      topic_id: string;
      sort_order: number;
    }>;

    const insertPlacement = sqlite.prepare(
      `INSERT INTO idea_placements (id, idea_id, pillar_id, topic_id, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const p of placements) {
      insertPlacement.run(
        crypto.randomUUID(),
        newId,
        p.pillar_id,
        p.topic_id,
        p.sort_order,
        now
      );
    }

    sqlite
      .prepare(
        `INSERT INTO idea_topic_statuses (idea_id, topic_id, status, updated_by, updated_at)
         SELECT ?, topic_id, status, ?, ?
         FROM idea_topic_statuses
         WHERE idea_id = ?`
      )
      .run(newId, userId, now, source.id);

    sqlite
      .prepare(
        `INSERT INTO criteria_scores (idea_id, criterion_id, result, updated_by, updated_at)
         SELECT ?, criterion_id, result, ?, ?
         FROM criteria_scores
         WHERE idea_id = ?`
      )
      .run(newId, userId, now, source.id);

    sqlite
      .prepare(
        `INSERT INTO idea_activity (idea_id, user_id, last_active_at)
         VALUES (?, ?, ?)`
      )
      .run(newId, userId, now);

    return newId;
  });

  return runFork();
}
