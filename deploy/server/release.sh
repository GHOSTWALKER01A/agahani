#!/usr/bin/env bash
# Started on the server by the agahani-deploy document (infra/terraform/modules/deploy_access):
#   AWS_REGION=... bash release.sh <commit-sha>
# Writes the settings from Parameter Store, runs deploy.sh, then installs the backup and monitoring jobs.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
umask 077

VERSION="${1:?usage: release.sh <commit-sha>}"
: "${AWS_REGION:?}"
export AWS_REGION
PARAMETERS="${PARAMETERS:-/agahani/production}"

# Prints NAME=value for every parameter in a folder. Never prints a value when something is wrong.
read_parameters() {
  aws ssm get-parameters-by-path --path "$PARAMETERS/$1/" --with-decryption --output json |
    jq -r '.Parameters[] | (.Name | split("/") | last) as $name
      | if ($name | test("^[A-Z][A-Z0-9_]*$") | not) then error("\($name) is not a valid setting name")
        elif (.Value | test("[\r\n]")) then error("\($name) has more than one line")
        else "\($name)=\(.Value)" end'
}

# <file> <name>...: stops the release if one of the names is missing or empty.
require() {
  local file="$1" name
  shift
  for name in "$@"; do
    grep -q "^$name=." "$file" || { echo "$PARAMETERS: $name is missing" >&2; exit 1; }
  done
}

echo "==> Reading settings"
finish() {
  local status=$?
  rm -f .env.new api.env.new
  # The files of the new version are already here. After a failure, bring back those of the running one.
  if [ "$status" -ne 0 ] && [ -d .live ]; then cp -a --remove-destination .live/. .; fi
  exit "$status"
}
trap finish EXIT
{ read_parameters config; echo "AWS_REGION=$AWS_REGION"; } > .env.new
require .env.new WEB_DOMAIN DASHBOARD_DOMAIN IMAGE_PREFIX BACKUP_BUCKET COPY_BACKUPS
# deploy.sh loads this file as shell code.
if grep -qvE '^[A-Z_]+=[A-Za-z0-9._:/-]+$' .env.new; then
  echo "$PARAMETERS/config has a value with unexpected characters" >&2
  exit 1
fi
read_parameters api > api.env.new
require api.env.new DATABASE_URL DIRECT_URL JWT_ACCESS_SECRET OTP_PEPPER FIELD_ENCRYPTION_KEY
mv .env.new .env
mv api.env.new api.env

bash deploy.sh "$VERSION"

aws ssm put-parameter --name "$PARAMETERS/current-version" --value "$VERSION" --overwrite > /dev/null
if ! bash install-jobs.sh; then
  echo "$VERSION is live, but the backup and monitoring jobs could not be installed" >&2
  exit 1
fi
echo "==> Backups and monitoring are set up"
