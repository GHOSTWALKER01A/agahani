#!/usr/bin/env bash
# Install the backup timers and the CloudWatch agent settings of this version. Safe to run again.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

install -m 750 -d /var/log/agahani
install -m 644 systemd/* /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now --quiet agahani-db-dump.timer agahani-restore-test.timer

/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config -m ec2 -s -c "file:$PWD/cloudwatch-agent.json" > /var/log/agahani/agent-setup.log 2>&1 ||
  { echo "The CloudWatch agent did not accept its settings. Read /var/log/agahani/agent-setup.log" >&2; exit 1; }
