#!/bin/bash
# Nightly JournalAI database backup: one copy here, one on the Unraid share.
# Photos are in R2, not in here. Exits with an error if either copy can't be made and checked.
#
# Restore into an empty database:
#   docker exec -i journalai-db pg_restore -U journalai -d journalai --clean --if-exists < FILE
set -euo pipefail
umask 077
LOCAL=${LOCAL:-$HOME/backups/journalai}
SHARE=${SHARE:-/mnt/journalaibackup}
KEEP=14

log() { echo "$(date '+%F %T') $*"; }
trap 'log "FAILED (line $LINENO)"' ERR
mkdir -p "$LOCAL"
exec 9>"$LOCAL/.lock"
flock -n 9 || { log "FAILED: another backup is running"; exit 1; }

# Only the newest nightly files are kept. Backups made by hand (pre-*) are never touched.
prune() {
  find "$1" -maxdepth 1 -type f -name 'nightly-*.dump' -printf '%f\n' | sort -r |
    tail -n +$((KEEP + 1)) | while read -r f; do rm -f -- "$1/$f"; done
}

name="nightly-$(date +%Y%m%d-%H%M%S).dump"
tmp="$LOCAL/.partial.dump"
docker exec journalai-db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$tmp"
# Read the whole file back, so a damaged or empty one never counts as a backup.
rows=$(docker exec -i journalai-db pg_restore -a -f - < "$tmp" |
  awk '/^COPY public\.snippet /{c=1;next} /^\\\./{c=0} c{n++} END{print n+0}')
[ "$rows" -gt 0 ] || { log "FAILED: the backup has no snippets"; exit 1; }
mv "$tmp" "$LOCAL/$name"
prune "$LOCAL"
log "Saved $name here ($rows snippets)"

ls "$SHARE" > /dev/null 2>&1 || true # wakes the automount
findmnt -rn -t cifs "$SHARE" > /dev/null || { log "FAILED: the Unraid share isn't connected"; exit 1; }
cp "$LOCAL/$name" "$SHARE/.partial.dump"
cmp "$LOCAL/$name" "$SHARE/.partial.dump"
mv "$SHARE/.partial.dump" "$SHARE/$name"
prune "$SHARE"
log "Copied $name to Unraid"
