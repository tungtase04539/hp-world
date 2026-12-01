#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# memfloor_vps.sh — cùng luật memfloor.mjs cho các .job CHƯA chạy trên cả hai VPS (--assets lite + --deps ⇒ --memory ≥ 6656m, NEED_MB ≥ 6656). §8e #31.
K=${HPW_SSH_KEY}
R='cd /srv/hp/work/phaseD/box/queue && n=0; for f in *.job; do [ -f "$f" ] || continue; grep -q -- "--assets lite" "$f" && grep -q -- "--deps" "$f" || continue;
 if grep -qE -- "--memory [56]g\b|^NEED_MB=(5120|6144)$" "$f"; then sed -i -E "s/--memory [56]g\b/--memory 6656m/; s/^NEED_MB=(5120|6144)$/NEED_MB=6656/" "$f"; n=$((n+1)); fi; done; echo "$(hostname): $n tệp"'
ssh -i $K -o BatchMode=yes -p 26266 root@103.161.17.27 "$R"
ssh -i $K -o BatchMode=yes -p 6032 root@160.22.106.84 "$R"
