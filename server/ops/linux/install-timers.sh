#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
parse_args "$@"
if ! $execute; then
  plan 'sudo install systemd phocang-backup.service/.timer (03:15 Asia/Ho_Chi_Minh, Persistent=true)' \
    'sudo install phocang-watchdog.service/.timer (every minute); enable timers; enable Docker reboot recovery'
  exit 0
fi
[[ $repo == /srv/phocang/repo && $private == /etc/phocang ]] || die 'Timers require canonical paths'
[[ $(id -u) == 1000 ]] || die 'Run as deploy (UID1000); installer uses sudo for systemd files'
lock_ops
match_active
load_context
# Run as deploy with sudo for only the system unit files; lock remains deploy-owned.
sudo -n true
unit_tmp=$(mktemp -d)
trap 'rm -rf -- "$unit_tmp"' EXIT
cat > "$unit_tmp/phocang-backup.service" <<'UNIT'
[Unit]
Description=Pho Cang encrypted verified backup
Requires=docker.service
After=docker.service network-online.target
[Service]
Type=oneshot
User=deploy
Group=deploy
SupplementaryGroups=docker
UMask=0077
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=/bin/bash /srv/phocang/repo/server/ops/linux/scheduled-backup.sh --systemd-execute
TimeoutStartSec=2h
Nice=10
CPUQuota=100%
MemoryMax=2G
NoNewPrivileges=true
PrivateTmp=true
UNIT
cat > "$unit_tmp/phocang-backup.timer" <<'UNIT'
[Unit]
Description=Pho Cang daily backup
[Timer]
OnCalendar=*-*-* 03:15:00 Asia/Ho_Chi_Minh
Persistent=true
RandomizedDelaySec=120
[Install]
WantedBy=timers.target
UNIT
cat > "$unit_tmp/phocang-watchdog.service" <<'UNIT'
[Unit]
Description=Pho Cang independent host alert journal
After=docker.service network-online.target
[Service]
Type=oneshot
User=deploy
Group=deploy
SupplementaryGroups=docker
UMask=0077
Environment=PATH=/usr/local/bin:/usr/bin:/bin
Environment=HP_PROD_ROOT=/etc/phocang
Environment=HP_PROD_COMPOSE=/srv/phocang/repo/server/docker-compose.prod.yml
Environment=HP_PROD_OVERRIDE=/srv/phocang/repo/server/ops/linux/compose.linux.yml
ExecStart=/usr/bin/env node /srv/phocang/repo/server/ops/linux/watchdog.mjs
TimeoutStartSec=45
NoNewPrivileges=true
PrivateTmp=true
UNIT
cat > "$unit_tmp/phocang-watchdog.timer" <<'UNIT'
[Unit]
Description=Pho Cang host health every minute
[Timer]
OnBootSec=60
OnUnitActiveSec=60
Persistent=true
[Install]
WantedBy=timers.target
UNIT
for unit in "$unit_tmp"/*; do sudo -n install -m 0644 "$unit" /etc/systemd/system/; done
sudo -n systemctl daemon-reload
sudo -n systemctl enable --now docker phocang-backup.timer phocang-watchdog.timer
touch "$private/monitor.enabled"
printf 'Backup and independent alert timers installed; Compose uses restart: unless-stopped\n'
