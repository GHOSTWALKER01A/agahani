#!/usr/bin/env bash
# Every hour (systemd/agahani-db-dump.timer): dump the database and store it in S3, where this server
# can add dumps but cannot change or delete them. Reports success to CloudWatch; an alarm fires if that stops.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
echo "$(date -u +%FT%TZ) dump started"

exec 9> .deploy.lock
flock -w 1500 9 || { echo "A release has been running for 25 minutes" >&2; exit 1; }
set -a
# shellcheck source=/dev/null
. ./.env
IMAGE_TAG="$(cat .current-version)"
COMPOSE_PROGRESS=quiet
set +a

# Personal data is not kept longer than the privacy notice says: dumps from before a release for 35 days, like
# the daily ones in S3, and the logs of a failed release for 14 days, like those in CloudWatch.
find backups -maxdepth 1 -name '*.dump' -mtime +34 -delete
find . -maxdepth 1 -name 'last-*.log' -mtime +13 -delete

rm -rf backups/hourly
install -m 700 -d backups/hourly
trap 'rm -rf backups/hourly' EXIT

counts="$(docker compose run --rm -T backup sh /jobs/counts.sh)"
docker compose run --rm -T backup sh /jobs/dump.sh hourly/db.dump

# The bucket refuses an upload without --if-none-match, so nobody can replace a good dump with a bad one.
store() {
  aws s3api put-object --bucket "$BACKUP_BUCKET" --key "$1" --body backups/hourly/db.dump --if-none-match '*' \
    --checksum-algorithm SHA256 --metadata "{\"counts\":\"$counts\",\"version\":\"$IMAGE_TAG\"}" > /dev/null
}
store "hourly/$(date -u +%Y-%m-%dT%H-%M-%SZ).dump"
daily="daily/$(date -u +%F).dump"
if ! aws s3api head-object --bucket "$BACKUP_BUCKET" --key "$daily" > /dev/null 2>&1; then
  store "$daily"
fi

aws cloudwatch put-metric-data --namespace Agahani/Backup --metric-name DbDumpOk --value 1
echo "$(date -u +%FT%TZ) dump stored, $(stat -c %s backups/hourly/db.dump) bytes, $counts"
