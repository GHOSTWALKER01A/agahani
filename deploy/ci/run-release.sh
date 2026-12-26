#!/usr/bin/env bash
# Runs in GitHub Actions after the approval:  bash deploy/ci/run-release.sh <commit-sha>
# Starts the agahani-deploy document on the server, waits for it and shows what it printed.
# Stopping this job does not stop the release on the server.
set -euo pipefail
VERSION="${1:?usage: run-release.sh <commit-sha>}"
POLL_SECONDS="${POLL_SECONDS:-10}"
DOCUMENT="${DOCUMENT:-agahani-deploy}"

servers="$(aws ec2 describe-instances --output text --query 'Reservations[].Instances[].InstanceId' \
  --filters Name=tag:agahani-env,Values=production Name=instance-state-name,Values=running)"
if [ "$(wc -w <<< "$servers")" -ne 1 ]; then
  echo "::error::Expected one running server tagged agahani-env=production, found $(wc -w <<< "$servers")."
  exit 1
fi
server="$(xargs <<< "$servers")"
# The logs are public. GitHub replaces the server's ID with *** from here on.
[ -z "${GITHUB_ACTIONS:-}" ] || echo "::add-mask::$server"

# --timeout-seconds is how long the server may take to pick up the command, not how long it may run.
command="$(aws ssm send-command --instance-ids "$server" --document-name "$DOCUMENT" \
  --parameters "Version=$VERSION" --timeout-seconds 120 --comment "GitHub run ${GITHUB_RUN_ID:-by hand}" \
  --cloud-watch-output-config CloudWatchOutputEnabled=true,CloudWatchLogGroupName=/agahani/production/deploy \
  --query Command.CommandId --output text)"
echo "Release started (command $command)"

for _ in $(seq $((1700 / POLL_SECONDS))); do
  sleep "$POLL_SECONDS"
  # Right after the start, AWS may not know the command yet.
  result="$(aws ssm get-command-invocation --command-id "$command" --instance-id "$server" --output json 2> /dev/null)" ||
    continue
  status="$(jq -r .Status <<< "$result")"
  case "$status" in
    Pending | InProgress | Delayed) continue ;;
  esac
  jq -r '.StandardOutputContent, .StandardErrorContent' <<< "$result"
  if [ "$status" = Success ]; then
    exit 0
  fi
  echo "::error::The release ended with status $status. The messages above say what happened."
  exit 1
done
echo "::error::No result after 28 minutes. Look at the command in Systems Manager -> Run Command."
exit 1
