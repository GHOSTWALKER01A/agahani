#!/usr/bin/env bash
# Try a release on a throwaway stack before anyone is asked to approve it:
#   bash deploy/rehearse.sh <image-prefix> <commit-sha>
# Needs ports 80 and 443. Works in a new temporary folder with made-up data only.
set -euo pipefail
source_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
cp -R "$source_dir/server/." "$source_dir/compose.rehearsal.yaml" "$work"
cd "$work"

cat > .env <<ENV
COMPOSE_FILE=compose.yaml:compose.rehearsal.yaml
COMPOSE_PROJECT_NAME=agahani-rehearsal
IMAGE_PREFIX=$1
WEB_DOMAIN=localhost
DASHBOARD_DOMAIN=dashboard.localhost
BACKUP_SSLMODE=disable
ENV
cat > api.env <<ENV
DATABASE_URL=postgresql://rehearsal:rehearsal@postgres:5432/rehearsal
DIRECT_URL=postgresql://rehearsal:rehearsal@postgres:5432/rehearsal
JWT_ACCESS_SECRET=$(openssl rand -hex 32)
OTP_PEPPER=$(openssl rand -hex 16)
FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32)
SMTP_HOST=smtp.invalid
SEED_ADMIN_EMAIL=rehearsal@example.com
ENV

export IMAGE_TAG="$2"
finish() {
  status=$?
  if [ "$status" -ne 0 ]; then
    cat last-migration.log 2> /dev/null || true
    docker compose logs --tail 80 || true
  fi
  # Stops and removes only this rehearsal's own containers, network and volumes.
  docker compose --profile jobs down --volumes > /dev/null 2>&1 || true
  exit "$status"
}
trap finish EXIT

bash deploy.sh "$2"

echo "==> Checking pages, the first-admin seed and the row counts for backups"
for url in https://localhost/ https://localhost/farmers https://dashboard.localhost/login; do
  curl -fsSk --max-time 20 -o /dev/null --resolve dashboard.localhost:443:127.0.0.1 "$url"
  echo "ok $url"
done
docker compose run --rm -T migrate ./node_modules/.bin/tsx prisma/seed.ts
docker compose run --rm -T backup sh /jobs/counts.sh
echo "==> Rehearsal passed"
