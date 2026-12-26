#!/bin/sh
# Runs inside the "backup" container:  sh /jobs/dump.sh <file name in backups/>
set -eu
umask 077
file="/backups/$1"
# Prisma's options after the ? mean nothing to pg_dump.
url="${DIRECT_URL%%\?*}"

pg_dump --schema=public --format=custom --no-owner --no-privileges --file="$file.partial" "$url"
pg_restore --list "$file.partial" > /dev/null # a cut-off file fails here
mv "$file.partial" "$file"
