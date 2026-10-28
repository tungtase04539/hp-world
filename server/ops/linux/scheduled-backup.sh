#!/usr/bin/env bash
set -Eeuo pipefail
kit_dir=$(cd -- "$(dirname -- "$0")" && pwd)
# Internal systemd entrypoint. Human-facing backup.sh remains dry by default.
[[ ${1:-} == --systemd-execute && $# == 1 ]] || { echo 'Internal timer entrypoint requires --systemd-execute' >&2; exit 2; }
sha=$(node -e 'const s=require("/etc/phocang/release-state.json");if(!/^[a-f0-9]{40}$/.test(s.releaseSha)||!s.completed)process.exit(1);process.stdout.write(s.releaseSha)')
exec bash "$kit_dir/backup.sh" --execute-production --release-sha "$sha"
