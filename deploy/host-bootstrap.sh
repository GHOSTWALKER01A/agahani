#!/usr/bin/env bash
# Prepares a new Ubuntu 24.04 server. AWS runs it once, as root, on the first boot (Terraform user data).
# Output: /var/log/cloud-init-output.log. When it finishes, /opt/agahani/.server-ready exists and the
# pipeline can release. Safe to run again:  sudo bash host-bootstrap.sh
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
# Ubuntu may be installing its own updates at the same moment. Wait for it instead of failing.
apt_get() { apt-get -o DPkg::Lock::Timeout=600 -q "$@"; }

echo "==> Waiting for the internet"
# The Elastic IP is attached a few seconds after the server starts.
for _ in $(seq 60); do
  curl -fsS --max-time 5 -o /dev/null https://download.docker.com/ && break
  sleep 5
done

echo "==> Docker"
apt_get update
apt_get install -y ca-certificates curl jq unattended-upgrades unzip
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
# shellcheck source=/dev/null
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" \
  > /etc/apt/sources.list.d/docker.list
apt_get update
apt_get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable --now docker

echo "==> AWS CLI and CloudWatch agent"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fsSL https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip -o "$work/awscli.zip"
unzip -q "$work/awscli.zip" -d "$work"
"$work/aws/install" --update
curl -fsSL https://amazoncloudwatch-agent.s3.amazonaws.com/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb -o "$work/agent.deb"
apt_get install -y "$work/agent.deb"

echo "==> 2 GB swap"
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
swapon -a

echo "==> Automatic security updates"
# Restarts only when an update needs it, at 22:30 UTC = 04:00 in India.
cat > /etc/apt/apt.conf.d/52agahani << 'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-WithUsers "true";
Unattended-Upgrade::Automatic-Reboot-Time "22:30";
CONF

# The Systems Manager agent started before the server had internet access. Do not wait for its next try.
snap restart amazon-ssm-agent || true

install -m 700 -d /opt/agahani
touch /opt/agahani/.server-ready
echo "==> Server is ready"
