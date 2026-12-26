#!/bin/bash
# Morning check that last night's JournalAI backup exists here and on Unraid.
# Sends the app's admins a phone notification if it doesn't.
set -uo pipefail
LOCAL=${LOCAL:-$HOME/backups/journalai}
SHARE=${SHARE:-/mnt/journalaibackup}
ALERT=${ALERT:-docker exec journalai node dist/alert-admins.js}
MAX_AGE_MIN=$((12 * 60))

log() { echo "$(date '+%F %T') check: $*"; }
recent() { [ -n "$(find "$1" -maxdepth 1 -name 'nightly-*.dump' -size +0 -mmin -$MAX_AGE_MIN 2>/dev/null)" ]; }

problem=""
if ! recent "$LOCAL"; then
  problem="Last night's backup didn't run."
elif ! { ls "$SHARE" > /dev/null 2>&1; findmnt -rn -t cifs "$SHARE" > /dev/null; }; then
  problem="Last night's backup is on the server, but Unraid isn't connected."
elif ! recent "$SHARE"; then
  problem="Last night's backup is on the server, but wasn't copied to Unraid."
fi
[ -n "$problem" ] || { log "OK"; exit 0; }
log "PROBLEM: $problem"
$ALERT "JournalAI backup problem" "$problem" || log "FAILED: could not send the alert"
exit 1
