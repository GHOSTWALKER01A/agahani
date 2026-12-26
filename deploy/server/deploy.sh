#!/usr/bin/env bash
# Release one version on this server:  bash deploy.sh <commit-sha>
#
# Order: pull, back up, migrate, switch containers, check health.
# If the pull, backup or migration fails, the running version is not touched.
# If the new version is unhealthy, the previous one is started again, with the settings it had.
# Migrations are not reversed.
#
# GitHub Actions logs are public for a public repo, so this script never prints container logs
# or database errors, which can contain personal data. They stay on the server.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

VERSION="${1:-}"
if ! [[ "$VERSION" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Usage: deploy.sh <40-character commit SHA>" >&2
  exit 2
fi
for file in .env api.env; do
  [ -f "$file" ] || { echo "Missing $PWD/$file" >&2; exit 2; }
done

# The hourly database dump uses the same lock, so a migration and a dump never run together.
exec 9> .deploy.lock
flock -w 600 9 || { echo "Another deploy or backup has been running for 10 minutes" >&2; exit 1; }

load_settings() {
  set -a
  # shellcheck source=/dev/null
  . ./.env
  set +a
}
load_settings
PREVIOUS="$(cat .current-version 2> /dev/null || true)"
install -m 700 -d backups

# .live holds the settings of the running version. Bring them back whenever a release does not succeed.
settings=(compose.yaml caddy backup .env api.env)
keep_settings() {
  rm -rf .live.new
  install -m 700 -d .live.new
  cp -a "${settings[@]}" .live.new/
  rm -rf .live
  mv .live.new .live
}
bring_back_settings() {
  [ -d .live ] || return 0
  # New files instead of changed ones: the hourly dump may be running from the old ones.
  cp -a --remove-destination .live/. .
  load_settings
}
finish() {
  local status=$?
  [ "$status" -eq 0 ] || bring_back_settings
  exit "$status"
}
trap finish EXIT

# Goes through Caddy and each site to the API and the database. -k because this checks routing
# on the server itself; the workflow checks the real certificate from outside.
reachable() {
  local host
  for host in "$WEB_DOMAIN" "$DASHBOARD_DOMAIN"; do
    curl -fsSk --retry 20 --retry-delay 3 --retry-all-errors --max-time 10 -o /dev/null \
      --resolve "$host:443:127.0.0.1" "https://$host/backend/health/ready" || return 1
  done
}

start() {
  IMAGE_TAG="$1" docker compose up -d --wait --wait-timeout 180 --remove-orphans &&
    IMAGE_TAG="$1" docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile &&
    reachable
}

export IMAGE_TAG="$VERSION" COMPOSE_PROGRESS=quiet

echo "==> Pulling $VERSION (running now: ${PREVIOUS:-nothing})"
docker compose --profile jobs pull --quiet

echo "==> Backing up the database"
docker compose run --rm -T backup sh /jobs/dump.sh "$(date -u +%Y%m%dT%H%M%SZ)-before-$VERSION.dump"
# Keep the 7 newest. db-dump.sh also removes the ones that are too old.
find backups -maxdepth 1 -name '*.dump' | sort -r | tail -n +8 | xargs -r rm -f

echo "==> Applying migrations"
if ! (umask 077 && docker compose run --rm -T migrate > last-migration.log 2>&1); then
  echo "Migration failed, so nothing was released. On the server, read $PWD/last-migration.log" >&2
  exit 1
fi
grep -E '^Applying migration|^No pending migrations' last-migration.log || true

echo "==> Starting the new version"
if ! start "$VERSION"; then
  # Going back replaces the containers, so keep what they logged.
  (umask 077 && docker compose logs --no-color --tail 200 > last-failed-release.log 2>&1) || true
  echo "The new version is not healthy. On the server, read $PWD/last-failed-release.log" >&2
  # Also when both are the same version: the settings may be what broke it.
  if [ -n "$PREVIOUS" ]; then
    echo "==> Going back to $PREVIOUS" >&2
    bring_back_settings
    if start "$PREVIOUS"; then
      echo "$PREVIOUS is running again. Any migration above stays applied." >&2
    else
      echo "ROLLBACK FAILED. The site needs attention now." >&2
    fi
  fi
  exit 1
fi

# The Caddy and Postgres images that the previous version used and this one does not.
pinned_images() { sed -nE 's/^ *image: (caddy|postgres):[^@]*(@sha256:[0-9a-f]{64}).*/\1\2/p' "$@" 2> /dev/null | sort -u; }
replaced="$(comm -23 <(pinned_images .live/compose.yaml) <(pinned_images compose.yaml))"

echo "$VERSION" > .current-version
keep_settings
echo "==> $VERSION is live"

# Keep this version and the previous one; remove older app images so the disk does not fill up.
docker images --format '{{.Repository}}:{{.Tag}}' |
  awk -v prefix="$IMAGE_PREFIX-" -v now=":$VERSION" -v before=":${PREVIOUS:-$VERSION}" \
    'index($0, prefix) == 1 && !index($0, now) && !index($0, before)' |
  xargs -r docker rmi > /dev/null || true
# Caddy and Postgres too, if this version uses newer ones.
xargs -r docker rmi <<< "$replaced" > /dev/null || true
