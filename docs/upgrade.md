# Upgrade Guide

This guide explains how to upgrade **Startup Research Canvas** to the latest packaged container version without losing your data, including how to safely back up your SQLite database and apply any required database transformations.

## Before You Begin

1. **Check the release notes** for the version you are upgrading to. Note whether the release includes:
   - Automatic schema updates only (handled on startup), or
   - Manual database transformation scripts or SQL statements that must be run during the upgrade.
2. **Avoid upgrading while users are actively editing.** Because SQLite runs in WAL mode (`canvas.db`, `canvas.db-wal`, `canvas.db-shm`), stopping the container cleanly before modifying or copying files prevents partial writes.

---

## 1. Back Up Your Database

Always take a clean SQLite backup before pulling or starting a new version.

### Option A: Online backup while Canvas is running

The `canvas` container image includes `sqlite3`, so you can create a consistent snapshot using `.backup`:

```bash
mkdir -p ~/canvas/backups
docker compose exec canvas sqlite3 /data/canvas.db \
  ".backup '/data/canvas-pre-upgrade.db'"
mv ~/canvas/data/canvas-pre-upgrade.db ~/canvas/backups/canvas-$(date +%Y%m%d-%H%M%S).db
```

*(Alternatively, if you have [`scripts/backup.sh`](../scripts/backup.sh) on the host, run `./backup.sh ./data/canvas.db ./backups`.)*

### Option B: Cold backup after stopping Canvas

```bash
cd ~/canvas
docker compose stop canvas
sqlite3 ./data/canvas.db ".backup './backups/canvas-$(date +%Y%m%d-%H%M%S).db'"
```

---

## 2. Pull the Latest Container Image

Pull the updated image from the repository's container registry:

```bash
cd ~/canvas
docker compose pull canvas
```

If you are pinning a specific version tag in `docker-compose.yml` (for example, `ghcr.io/alyashour/canvas:v0.2.0`), update the `image:` line first, then run `docker compose pull canvas`.

---

## 3. Apply Database Transformations (If Needed)

Canvas handles most schema updates automatically, and some releases may include explicit migration steps.

### Automatic Schema Transformations

On startup, Canvas (`src/db/client.ts`) automatically runs:
- `CREATE TABLE IF NOT EXISTS ...` and `CREATE INDEX IF NOT EXISTS ...` for new tables and indexes.
- Additive column checks (such as `PRAGMA table_info(...)` followed by `ALTER TABLE ... ADD COLUMN ...`).

For releases that only rely on automatic schema updates, you do not need to run any manual SQL commands—recreating the container in Step 4 applies them automatically.

### Manual Database Transformations

If a release specifies a manual SQL migration or data transformation script:

1. **Ensure the `canvas` service is stopped** so no requests hit the database mid-transformation:
   ```bash
   docker compose stop canvas
   ```
2. **Apply the SQL transformation** against `./data/canvas.db` using a one-off container with the new image (mounting `./data:/data`):
   ```bash
   docker compose run --rm --no-deps --entrypoint sqlite3 canvas /data/canvas.db < migration.sql
   ```
   Or, if the release provides a Node/TypeScript migration script inside the repository, follow the release notes to run it against `/data/canvas.db` before starting the web server.
3. **Verify the transformation** (for example, inspect the updated table schema):
   ```bash
   docker compose run --rm --no-deps --entrypoint sqlite3 canvas /data/canvas.db ".schema"
   ```

---

## 4. Recreate and Start the Container

Bring the stack back up with the newly pulled image. Your `./data` volume remains mounted at `/data`, preserving all ideas, research topics, criteria, annotations, and user records:

```bash
docker compose up -d
```

Optional: remove old unused Docker images to free disk space once you have confirmed the upgrade works:

```bash
docker image prune -f
```

---

## 5. Verify the Upgrade

1. **Check container health and logs:**
   ```bash
   docker compose ps
   docker compose logs -f canvas
   ```
   Confirm there are no startup or SQLite migration errors.
2. **Check the running version in the UI:**
   Open Canvas in your browser and check the **Profile / Server Info** page (`/profile`), which displays the current app version, build hash, and database size.
3. **Smoke test your data:**
   Confirm existing ideas, criteria, and annotations load as expected and that saving an edit succeeds.

---

## Rollback Procedure

If an upgrade fails or introduces an issue, you can revert to the previous image and your pre-upgrade backup:

1. Stop the container:
   ```bash
   cd ~/canvas
   docker compose stop canvas
   ```
2. Restore the backup (and remove any leftover `-wal` / `-shm` files from the failed run so SQLite does not replay newer WAL frames onto the restored file):
   ```bash
   rm -f ./data/canvas.db-wal ./data/canvas.db-shm
   cp ./backups/canvas-YYYYMMDD-HHMMSS.db ./data/canvas.db
   sudo chown 1001:1001 ./data/canvas.db
   ```
3. Point `image:` in `docker-compose.yml` back to your previous working tag and start the container:
   ```bash
   docker compose up -d
   ```
