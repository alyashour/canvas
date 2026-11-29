#!/usr/bin/env sh
# Weekly SQLite online backup with max-5 retention.
# Example crontab (Sunday at 03:00):
#   0 3 * * 0 /path/to/scripts/backup.sh /path/to/data/canvas.db /path/to/backups

set -eu

DB_PATH="${1:-./data/canvas.db}"
BACKUP_DIR="${2:-./backups}"
MAX_BACKUPS=5

if [ ! -f "$DB_PATH" ]; then
  echo "Database not found at $DB_PATH" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="${BACKUP_DIR}/canvas-${STAMP}.db"

sqlite3 "$DB_PATH" ".backup '${TARGET}'"
echo "Created backup: ${TARGET}"

# Keep only the 5 newest weekly snapshots
ls -1t "${BACKUP_DIR}"/canvas-*.db 2>/dev/null | tail -n +$((MAX_BACKUPS + 1)) | xargs -r rm -f
