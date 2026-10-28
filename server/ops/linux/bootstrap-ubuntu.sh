#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
execute=false; dry=false; deploy_key=''; swap_gb=2
while (($#)); do
  case "$1" in
    --dry-run) dry=true ;;
    --execute) execute=true ;;
    --deploy-key|--swap-gb)
      (($#>=2)) || { echo 'Missing argument' >&2; exit 2; }
      case "$1" in --deploy-key) deploy_key=$2 ;; --swap-gb) swap_gb=$2 ;; esac
      shift ;;
    *) echo 'Use --dry-run OR --execute --deploy-key PUBLIC_KEY_FILE [--swap-gb 2|3|4]' >&2; exit 2 ;;
  esac
  shift
done
[[ $swap_gb =~ ^[234]$ ]] || { echo 'Swap must be 2-4 GiB' >&2; exit 2; }
! $execute || ! $dry || { echo 'Conflicting modes' >&2; exit 2; }
if ! $execute; then
  cat <<'PLAN'
DRY RUN (no commands executed):
apt-get update; apt-get install ca-certificates curl gnupg openssh-server sudo ufw fail2ban unattended-upgrades git
useradd --uid 1000 --create-home --shell /bin/bash deploy; usermod -aG sudo,docker deploy
install -m 0600 PUBLIC_KEY_FILE /home/deploy/.ssh/authorized_keys (never replace an existing key set)
sshd: PubkeyAuthentication yes; PasswordAuthentication no; KbdInteractiveAuthentication no; PermitRootLogin no
/usr/sbin/sshd -t; systemctl reload ssh
ufw --force reset; ufw default deny incoming; ufw default allow outgoing; ufw allow SSH_PORT/tcp; ufw --force enable
install fail2ban + unattended-upgrades policies; systemctl enable --now fail2ban unattended-upgrades
fallocate /swapfile (ensure 2-4 GiB total; preserve valid active swap); chmod 0600 /swapfile; mkswap; swapon; update fstab
timedatectl set-timezone Asia/Ho_Chi_Minh
Docker official Ubuntu apt key/repository; apt-get install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
merge Docker daemon log limits json-file/max-size=10m/max-file=3; systemctl enable --now docker
install Node24 official binary after SHA256 verification
install -d /srv/phocang /srv/phocang/images /srv/phocang/releases /srv/phocang/ops-alerts /etc/phocang /var/backups/phocang (owner deploy)
PLAN
  exit 0
fi
[[ ${HPW_NO_DEPLOY:-0} != 1 && ${HPW_NO_PROD:-0} != 1 ]] || { echo 'Execution forbidden in agent environment' >&2; exit 1; }
[[ $EUID == 0 ]] || { echo 'Run bootstrap via sudo' >&2; exit 1; }
# This is OS metadata, never an operator-supplied env file.
source /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 ]] || { echo 'Ubuntu 24.04 required' >&2; exit 1; }
[[ -f $deploy_key && ! -L $deploy_key ]] || { echo 'Require --deploy-key public key file' >&2; exit 1; }
ssh-keygen -lf "$deploy_key" >/dev/null 2>&1 || { echo 'Invalid SSH public key file' >&2; exit 1; }
if id deploy >/dev/null 2>&1; then
  [[ $(id -u deploy) == 1000 ]] || { echo 'deploy must have UID1000 for private container mounts' >&2; exit 1; }
else
  ! getent passwd 1000 >/dev/null || { echo 'UID1000 is occupied; provision a dedicated deploy UID1000 host' >&2; exit 1; }
  useradd --uid 1000 --create-home --shell /bin/bash deploy
fi
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg openssh-server sudo ufw fail2ban unattended-upgrades git python3
usermod -aG sudo deploy
install -d -m 0700 -o deploy -g deploy /home/deploy/.ssh
if [[ ! -s /home/deploy/.ssh/authorized_keys ]]; then
  install -m 0600 -o deploy -g deploy "$deploy_key" /home/deploy/.ssh/authorized_keys
else
  # Idempotent reruns preserve existing keys, but require the supplied key to be present.
  while IFS= read -r line; do
    [[ -z $line || $line == \#* ]] && continue
    grep -Fxq -- "$line" /home/deploy/.ssh/authorized_keys || { echo 'Supplied key absent from deploy authorized_keys' >&2; exit 1; }
  done < "$deploy_key"
fi
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 0600 /home/deploy/.ssh/authorized_keys
# Key-only sudo avoids inventing or handling a password. Docker group is root-equivalent.
printf 'deploy ALL=(ALL:ALL) NOPASSWD: ALL\n' > /etc/sudoers.d/phocang-deploy
chmod 0440 /etc/sudoers.d/phocang-deploy
visudo -cf /etc/sudoers.d/phocang-deploy >/dev/null
ssh_port=$(/usr/sbin/sshd -T | awk '$1=="port"{print $2}')
[[ $ssh_port =~ ^[0-9]+$ ]] || { echo 'Expected one SSH port' >&2; exit 1; }
cat > /etc/ssh/sshd_config.d/00-phocang.conf <<'SSH'
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
SSH
/usr/sbin/sshd -t
effective=$(/usr/sbin/sshd -T -C user=deploy,host=localhost,addr=127.0.0.1)
for setting in 'passwordauthentication no' 'kbdinteractiveauthentication no' 'permitrootlogin no' 'pubkeyauthentication yes'; do
  grep -Fxq "$setting" <<< "$effective" || { echo 'Conflicting SSH policy; keep current session and repair configuration' >&2; exit 1; }
done
root_effective=$(/usr/sbin/sshd -T -C user=root,host=localhost,addr=127.0.0.1)
grep -Fxq 'permitrootlogin no' <<< "$root_effective" || { echo 'Conflicting root SSH policy; repair before closing this session' >&2; exit 1; }
systemctl reload ssh
# Dedicated VPS: deliberately replace preexisting firewall rules; no 80/443 ingress.
ufw --force reset >/dev/null
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow "$ssh_port/tcp" >/dev/null
ufw --force enable >/dev/null
cat > /etc/fail2ban/jail.d/phocang.local <<EOF
[sshd]
enabled = true
backend = systemd
port = $ssh_port
banaction = ufw
maxretry = 5
bantime = 1h
EOF
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'APT'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT
printf 'Unattended-Upgrade::Automatic-Reboot "false";\n' > /etc/apt/apt.conf.d/52phocang
systemctl enable --now fail2ban unattended-upgrades
systemctl restart fail2ban
swap_bytes=$(swapon --show=SIZE --bytes --noheadings | awk '{n+=$1} END{printf "%.0f",n+0}')
[[ $swap_bytes -le 4294967296 ]] || { echo 'Existing swap exceeds 4 GiB; adjust it explicitly before bootstrap' >&2; exit 1; }
if [[ $swap_bytes -lt 2147483648 ]]; then
  [[ $((swap_bytes + swap_gb * 1073741824)) -le 4294967296 ]] || { echo 'Requested additional swap would exceed 4 GiB; use --swap-gb 2' >&2; exit 1; }
  if [[ ! -e /swapfile ]]; then fallocate -l "${swap_gb}G" /swapfile; chmod 0600 /swapfile; mkswap /swapfile >/dev/null; fi
  [[ -f /swapfile && ! -L /swapfile ]] || { echo 'Unsafe swap path' >&2; exit 1; }
  [[ $(stat -c %s /swapfile) -ge 2147483648 && $(stat -c %s /swapfile) -le 4294967296 ]] || { echo 'Existing swapfile size outside 2-4 GiB' >&2; exit 1; }
  chmod 0600 /swapfile
  swapon /swapfile
  grep -qE '^/swapfile[[:space:]]' /etc/fstab || printf '/swapfile none swap sw 0 0\n' >> /etc/fstab
fi
printf 'vm.swappiness=10\n' > /etc/sysctl.d/90-phocang.conf
sysctl -q -p /etc/sysctl.d/90-phocang.conf
timedatectl set-timezone Asia/Ho_Chi_Minh
install -m 0755 -d /etc/apt/keyrings
curl --fail --silent --show-error --location https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod 0644 /etc/apt/keyrings/docker.asc
printf 'deb [arch=%s signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable\n' "$(dpkg --print-architecture)" > /etc/apt/sources.list.d/docker.list
apt-get update -qq
apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker deploy
docker_changed=$(python3 - <<'PY'
import json, os
p='/etc/docker/daemon.json'
c={}
if os.path.exists(p):
    with open(p) as f: c=json.load(f)
before=json.dumps(c, sort_keys=True)
c.update({'log-driver':'json-file','log-opts':{'max-size':'10m','max-file':'3'}})
if json.dumps(c, sort_keys=True)!=before:
    with open(p+'.tmp','w') as f: json.dump(c,f,indent=2)
    os.chmod(p+'.tmp',0o644)
    os.replace(p+'.tmp',p)
    print('yes')
PY
)
systemctl enable --now docker
if [[ $docker_changed == yes ]]; then systemctl restart docker; fi
if ! command -v node >/dev/null || [[ $(node -p 'process.versions.node.split(".")[0]') != 24 ]]; then
  case $(dpkg --print-architecture) in amd64) node_arch=x64 ;; arm64) node_arch=arm64 ;; *) echo 'Unsupported Node architecture' >&2; exit 1 ;; esac
  node_tmp=$(mktemp -d)
  trap 'rm -rf -- "$node_tmp"' EXIT
  curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt -o "$node_tmp/SHASUMS256.txt"
  node_archive=$(awk -v arch="$node_arch" '$2 ~ ("^node-v24\\.[0-9]+\\.[0-9]+-linux-"arch"\\.tar\\.xz$"){print $2}' "$node_tmp/SHASUMS256.txt")
  [[ $node_archive =~ ^node-v24\.[0-9]+\.[0-9]+-linux-(x64|arm64)\.tar\.xz$ ]] || { echo 'Invalid Node24 release manifest' >&2; exit 1; }
  curl -fsSL "https://nodejs.org/dist/latest-v24.x/$node_archive" -o "$node_tmp/$node_archive"
  (cd "$node_tmp"; awk -v name="$node_archive" '$2==name' SHASUMS256.txt | sha256sum -c - >/dev/null)
  install -d -m 0755 /opt/phocang-node24
  tar -xf "$node_tmp/$node_archive" --strip-components=1 -C /opt/phocang-node24
  for binary in node npm npx; do ln -sfn "/opt/phocang-node24/bin/$binary" "/usr/local/bin/$binary"; done
fi
for directory in /srv/phocang /srv/phocang/images /srv/phocang/releases /srv/phocang/ops-alerts /etc/phocang /var/backups/phocang; do
  [[ ! -L $directory ]] || { echo 'Refusing symlinked deployment directory' >&2; exit 1; }
  install -d -m 0700 -o deploy -g deploy "$directory"
done
printf 'Bootstrap complete. Keep this session; test a second SSH key login as deploy before closing it.\n'
