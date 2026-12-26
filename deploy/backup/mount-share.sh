#!/bin/bash
# One-time setup, run as root: mounts the Unraid share for JournalAI's backups and keeps it
# mounted across restarts. Asks for the share user's password; safe to run again.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
SHARE=//10.55.1.2/journalai-backups
DIR=/mnt/journalaibackup
CREDS=/etc/cifs-journalaibackup

read -rsp "Unraid password for journalaibackup: " password; echo
[ -n "$password" ] || { echo "No password entered; nothing changed."; exit 1; }
(umask 077; printf 'username=journalaibackup\npassword=%s\n' "$password" > "$CREDS")
chmod 600 "$CREDS"
mkdir -p "$DIR"
if ! grep -q " $DIR cifs " /etc/fstab; then
  cp -p /etc/fstab "/etc/fstab.before-journalai"
  [ -z "$(tail -c1 /etc/fstab)" ] || echo >> /etc/fstab
  echo "$SHARE $DIR cifs credentials=$CREDS,rw,iocharset=utf8,vers=3.0,uid=1000,gid=1000,file_mode=0600,dir_mode=0700,nofail,x-systemd.automount 0 0" >> /etc/fstab
fi
systemctl daemon-reload
systemctl restart mnt-journalaibackup.automount
ls "$DIR" > /dev/null 2>&1 || true # wakes the automount
findmnt -t cifs "$DIR" > /dev/null || { echo "The share did not mount. Check the password and the share user's write access, then run this again."; exit 1; }
t="$DIR/.write-test"; echo ok > "$t" && rm "$t"
echo "Mounted $SHARE at $DIR, and it's writable."
