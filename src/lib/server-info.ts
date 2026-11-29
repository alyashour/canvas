import type Database from "better-sqlite3";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import pkg from "../../package.json";
import { getDbPath, getSqlite } from "@/db/client";

export interface ServerInfo {
  version: string;
  buildHash: string;
  lastUpdatedAt: number | null;
  dbSizeBytes: number;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / 1024 ** idx;
  if (idx === 0) return `${Math.round(value)} B`;
  if (idx === 1) return `${value.toFixed(1)} KB`;
  return `${value.toFixed(2)} MB`;
}

export function resolveBuildHash(): string {
  const fromEnv =
    process.env.BUILD_HASH?.trim() || process.env.CANVAS_BUILD_HASH?.trim();
  if (fromEnv) return fromEnv;

  const buildIdPath = path.join(process.cwd(), ".next", "BUILD_ID");
  if (fs.existsSync(buildIdPath)) {
    try {
      const id = fs.readFileSync(buildIdPath, "utf8").trim();
      if (id) return id.slice(0, 7);
    } catch {
      // ignore read errors
    }
  }

  try {
    const sha = execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (sha) return sha;
  } catch {
    // ignore git errors
  }

  return "dev";
}

export function getDatabaseSizeBytes(
  dbPath: string,
  sqlite?: Database.Database
): number {
  if (dbPath === ":memory:") {
    if (!sqlite) return 0;
    const pageCount = Number(
      sqlite.prepare("PRAGMA page_count").pluck().get() ?? 0
    );
    const pageSize = Number(
      sqlite.prepare("PRAGMA page_size").pluck().get() ?? 0
    );
    return pageCount * pageSize;
  }

  let total = 0;
  for (const candidate of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
    try {
      if (fs.existsSync(candidate)) {
        total += fs.statSync(candidate).size;
      }
    } catch {
      // ignore stat errors
    }
  }
  return total;
}

export function getLastUpdatedAt(sqlite: Database.Database): number | null {
  try {
    const row = sqlite
      .prepare(
        `SELECT MAX(ts) AS last_updated FROM (
          SELECT MAX(updated_at) AS ts FROM ideas
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM idea_pillars
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM research_topics
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM idea_topic_statuses
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM criteria
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM criteria_scores
          UNION ALL
          SELECT MAX(updated_at) AS ts FROM annotations
        )`
      )
      .get() as { last_updated: number | null } | undefined;
    return row?.last_updated ?? null;
  } catch {
    return null;
  }
}

export function getServerInfo(options?: {
  sqlite?: Database.Database;
  dbPath?: string;
}): ServerInfo {
  const dbPath = options?.dbPath ?? getDbPath();
  const sqlite = options?.sqlite ?? getSqlite();

  return {
    version: pkg.version,
    buildHash: resolveBuildHash(),
    lastUpdatedAt: getLastUpdatedAt(sqlite),
    dbSizeBytes: getDatabaseSizeBytes(dbPath, sqlite),
  };
}
