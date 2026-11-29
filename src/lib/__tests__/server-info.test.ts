import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSqliteInstance } from "@/db/client";
import {
  formatBytes,
  getDatabaseSizeBytes,
  getLastUpdatedAt,
  getServerInfo,
} from "../server-info";

describe("formatBytes", () => {
  it("formats zero, bytes, kilobytes, and megabytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1024 * 1024 * 1.25)).toBe("1.25 MB");
  });
});

describe("getServerInfo", () => {
  it("returns version, buildHash, null lastUpdatedAt for empty DB, and memory size", () => {
    const sqlite = createSqliteInstance(":memory:");
    const info = getServerInfo({ sqlite, dbPath: ":memory:" });

    expect(info.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(info.buildHash.length).toBeGreaterThan(0);
    expect(info.lastUpdatedAt).toBeNull();
    expect(info.dbSizeBytes).toBeGreaterThanOrEqual(0);
    sqlite.close();
  });

  it("picks the latest updated_at across content tables and sums db + wal files", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-info-"));
    const dbPath = path.join(tmpDir, "canvas.db");
    const sqlite = createSqliteInstance(dbPath);

    try {
      sqlite
        .prepare(
          `INSERT INTO users (id, email, name, avatar_initials, avatar_color, is_active, created_at)
           VALUES ('u1', 'a@b.c', 'Alice', 'AL', '#1F6E58', 1, 1000)`
        )
        .run();

      sqlite
        .prepare(
          `INSERT INTO ideas (id, description, created_by, updated_by, created_at, updated_at)
           VALUES ('i1', 'Idea 1', 'u1', 'u1', 1000, 2000)`
        )
        .run();

      sqlite
        .prepare(
          `INSERT INTO annotations (id, target_type, target_id, note, author_id, created_at, updated_at)
           VALUES ('a1', 'idea_details', 'i1', 'Note', 'u1', 1500, 5000)`
        )
        .run();

      expect(getLastUpdatedAt(sqlite)).toBe(5000);
      expect(getDatabaseSizeBytes(dbPath, sqlite)).toBeGreaterThan(0);

      const info = getServerInfo({ sqlite, dbPath });
      expect(info.lastUpdatedAt).toBe(5000);
      expect(info.dbSizeBytes).toBeGreaterThan(0);
    } finally {
      sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
