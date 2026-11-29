import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  avatar_color TEXT NOT NULL,
  password_hash TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  forked_from_idea_id TEXT REFERENCES ideas(id) ON DELETE SET NULL,
  details_content TEXT NOT NULL DEFAULT '',
  explored_at INTEGER,
  created_by TEXT NOT NULL REFERENCES users(id),
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE TABLE IF NOT EXISTS idea_pins (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, idea_id)
);

CREATE TABLE IF NOT EXISTS idea_activity (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_active_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, user_id)
);

CREATE TABLE IF NOT EXISTS idea_pillars (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  pillar_id TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'done', 'skipped')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, pillar_id)
);

CREATE TABLE IF NOT EXISTS research_topics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL REFERENCES users(id),
  updated_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS topic_edges (
  parent_topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  child_topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  sort_order REAL NOT NULL,
  PRIMARY KEY (parent_topic_id, child_topic_id),
  CHECK (parent_topic_id != child_topic_id)
);

CREATE TABLE IF NOT EXISTS idea_placements (
  id TEXT PRIMARY KEY,
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  pillar_id TEXT NOT NULL,
  topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  sort_order REAL NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (idea_id, pillar_id, topic_id)
);

CREATE TABLE IF NOT EXISTS idea_topic_statuses (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES research_topics(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'done', 'skipped')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, topic_id)
);

CREATE TABLE IF NOT EXISTS criteria (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order REAL NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS criteria_scores (
  idea_id TEXT NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
  criterion_id TEXT NOT NULL REFERENCES criteria(id) ON DELETE CASCADE,
  result TEXT NOT NULL DEFAULT 'unsure'
    CHECK (result IN ('pass', 'unsure', 'fail')),
  updated_by TEXT NOT NULL REFERENCES users(id),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, criterion_id)
);

CREATE TABLE IF NOT EXISTS annotations (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL
    CHECK (target_type IN ('idea_details', 'idea_pillar', 'research_topic')),
  target_id TEXT NOT NULL,
  quote TEXT NOT NULL DEFAULT '',
  anchor_from INTEGER,
  anchor_to INTEGER,
  note TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES users(id),
  resolved_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ideas_updated_at ON ideas(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ideas_forked_from ON ideas(forked_from_idea_id);
CREATE INDEX IF NOT EXISTS idx_topic_edges_parent ON topic_edges(parent_topic_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_topic_edges_child ON topic_edges(child_topic_id);
CREATE INDEX IF NOT EXISTS idx_idea_placements_idea ON idea_placements(idea_id, pillar_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_idea_placements_topic ON idea_placements(topic_id);
CREATE INDEX IF NOT EXISTS idx_annotations_target ON annotations(target_type, target_id);
`;

export function createSqliteInstance(dbPath: string) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new Database(dbPath);
  sqlite.exec(SCHEMA_SQL);
  const ideaCols = sqlite
    .prepare(`PRAGMA table_info(ideas)`)
    .all() as Array<{ name: string }>;
  if (!ideaCols.some((c) => c.name === "deleted_at")) {
    sqlite.exec(`ALTER TABLE ideas ADD COLUMN deleted_at INTEGER`);
  }
  const userCols = sqlite
    .prepare(`PRAGMA table_info(users)`)
    .all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === "password_hash")) {
    sqlite.exec(`ALTER TABLE users ADD COLUMN password_hash TEXT`);
  }
  return sqlite;
}

const globalForDb = globalThis as unknown as {
  __canvasSqlite?: Database.Database;
  __canvasDb?: ReturnType<typeof drizzle<typeof schema>>;
};

export function getDbPath(): string {
  return (
    process.env.CANVAS_DB_PATH ||
    path.join(process.cwd(), "data", "canvas.db")
  );
}

export function getSqlite(): Database.Database {
  if (!globalForDb.__canvasSqlite) {
    globalForDb.__canvasSqlite = createSqliteInstance(getDbPath());
  }
  return globalForDb.__canvasSqlite;
}

export function getDb() {
  if (!globalForDb.__canvasDb) {
    globalForDb.__canvasDb = drizzle(getSqlite(), { schema });
  }
  return globalForDb.__canvasDb;
}

export type CanvasDb = ReturnType<typeof getDb>;
