#!/usr/bin/env bash
# Every day (systemd/agahani-restore-test.timer): prove that the newest dump in S3 can be restored.
# Restores it into a throwaway Postgres without network access and compares the row counts. Then checks that S3
# has copied the dump to the second region.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
echo "$(date -u +%FT%TZ) restore test started"
set -a
# shellcheck source=/dev/null
. ./.env
set +a

container=agahani-restore-test
work="$(mktemp -d /var/tmp/agahani-restore.XXXXXX)"
finish() {
  docker rm --force --volumes "$container" > /dev/null 2>&1 || true
  rm -rf "$work"
}
trap finish EXIT
docker rm --force --volumes "$container" > /dev/null 2>&1 || true

# Names start with the time, so the last one is the newest.
key="$(aws s3api list-objects-v2 --bucket "$BACKUP_BUCKET" --prefix hourly/ --output json |
  jq -er '[.Contents[].Key] | sort | last')"
counts="$(aws s3api get-object --bucket "$BACKUP_BUCKET" --key "$key" "$work/db.dump" --output json |
  jq -er '.Metadata.counts')"

# The version that made the dump.
postgres="$(IMAGE_TAG=none docker compose --profile jobs config --format json | jq -er .services.backup.image)"
docker run --detach --name "$container" --network none --memory 256m \
  --env POSTGRES_HOST_AUTH_METHOD=trust --volume "$work:/dump:ro" \
  "$postgres" -c fsync=off > /dev/null
in_container() { docker exec "$container" "$@"; }

# Over TCP, because the image's setup phase answers on the socket only.
for _ in $(seq 60); do
  in_container pg_isready --quiet --host 127.0.0.1 && break
  sleep 1
done
in_container pg_restore --host 127.0.0.1 --username postgres --dbname postgres \
  --schema=public --no-owner --exit-on-error /dump/db.dump

checked=0
IFS=';' read -ra pairs <<< "$counts"
for pair in "${pairs[@]}"; do
  table="${pair%%=*}" expected="${pair#*=}"
  [[ "$table" =~ ^[a-z_]+$ && "$expected" =~ ^[0-9]+$ ]] || { echo "Unreadable row counts in $key" >&2; exit 1; }
  found="$(in_container psql --host 127.0.0.1 --username postgres -Atc "select count(*) from public.$table")"
  if [ "$found" -lt "$expected" ]; then
    echo "$key: $table has $found rows, but the database had $expected" >&2
    exit 1
  fi
  checked=$((checked + 1))
done
[ "$checked" -gt 0 ] || { echo "$key has no row counts" >&2; exit 1; }

# S3 needs a few minutes for a new dump. It reports a failed copy only here, so nothing else would notice.
copied="not needed"
if [ "$COPY_BACKUPS" = true ]; then
  for _ in $(seq 90); do
    copied="$(aws s3api head-object --bucket "$BACKUP_BUCKET" --key "$key" --query ReplicationStatus --output text)"
    [ "$copied" = PENDING ] || break
    sleep "${POLL_SECONDS:-10}"
  done
  if [ "$copied" != COMPLETED ]; then
    echo "$key can be restored, but it was not copied to the second region (status: $copied)" >&2
    exit 1
  fi
fi

aws cloudwatch put-metric-data --namespace Agahani/Backup --metric-name RestoreTestOk --value 1
echo "$(date -u +%FT%TZ) restore test passed: $key, $counts, copy: $copied"
