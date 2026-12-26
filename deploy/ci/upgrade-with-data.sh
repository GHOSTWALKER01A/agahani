#!/usr/bin/env bash
# CI: try the new migrations on a database that has rows:  bash deploy/ci/upgrade-with-data.sh <base-commit>
# An empty database accepts migrations that fail in production, such as a new NOT NULL column without a default.
# Builds the database as the base commit would, fills it with that commit's demo data, then migrates it to this one.
# DATABASE_URL and DIRECT_URL must name a throwaway database. It is created if it does not exist.
set -euo pipefail
base="${1:?usage: upgrade-with-data.sh <base-commit>}"
root="$(git rev-parse --show-toplevel)"
cd "$root"

new="$(git diff --name-only --no-renames --diff-filter=A "$base" HEAD -- 'apps/api/prisma/migrations/*/migration.sql')"
if [ -z "$new" ]; then
  echo "No new migrations"
  exit 0
fi

work="$(mktemp -d)"
finish() {
  cd "$root"
  git worktree remove --force "$work/base" 2> /dev/null || true
  rm -rf "$work"
}
trap finish EXIT
git worktree add --quiet --detach "$work/base" "$base"

echo "==> Database of $base with its demo data"
cd "$work/base"
pnpm install --frozen-lockfile --prefer-offline --filter '@agahani/api...'
pnpm --filter @agahani/shared build
pnpm db:generate
pnpm db:deploy
SEED_DEMO_DATA=true FIELD_ENCRYPTION_KEY="$(openssl rand -base64 32)" pnpm db:seed

echo "==> New migrations on that database:"
echo "$new"
cd "$root"
pnpm db:deploy
