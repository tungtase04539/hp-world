#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# ship_web.sh <sha máy chủ đang chạy> — chỉ đưa WEB lên tonghop khi mã máy chủ không đổi so với bản đang chạy; ngược lại dùng ship_ui3.sh.
W=${HPW_WORK}/phaseC/wt; R=${HPW_WORK}/phaseD/rel; PG=${HPW_WORK}/pages; SRV=$1
SHA=$(git -C $W rev-parse tonghop); S=${SHA:0:8}; echo "WEB_START $(date +%H:%M) $SHA (máy chủ $SRV)"
ch=$(git -C $W diff --name-only $SRV $SHA -- server/src server/package.json server/package-lock.json server/Dockerfile server/docker-compose.prod.yml | head -3)
[ -z "$ch" ] || { echo "WEB_ABORT mã máy chủ đổi ($ch) → chạy ship_ui3.sh"; exit 2; }
[ -z "$(git -C $W status --porcelain)" ] || { echo "WEB_ABORT phaseC/wt bẩn"; exit 1; }
(cd $W && node tools/deploy_pages.mjs --project phocang --commit $SHA --dry-run > $R/web_dry_$S.log 2>&1) && grep -q "commit $(echo $SHA | cut -c1-7)" $R/web_dry_$S.log || { echo "WEB_ABORT build"; tail -5 $R/web_dry_$S.log; exit 1; }
(cd $PG && WRANGLER_SEND_METRICS=false npx --yes wrangler@4 deploy --config "$PG/wrangler.jsonc" --message "hp-world $(echo $SHA | cut -c1-7)" > $R/web_up_$S.log 2>&1) || { echo "WEB_ABORT deploy"; tail -8 $R/web_up_$S.log; exit 1; }
for i in $(seq 1 18); do v=$(curl -s "https://phocang.app/version.json?t=$(date +%s%N)" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).sha)}catch{console.log("")}})'); [ "$v" = "$SHA" ] && break; sleep 10; done
[ "$v" = "$SHA" ] || { echo "WEB_WARN version.json=$v"; exit 1; }
echo "WEB_OK $(date +%H:%M) $SHA"; curl -sI https://phocang.app/ | grep -i -E "^(HTTP|permissions-policy)" | cut -c1-160
bash ${HPW_WORK}/phaseD/cleanup_work.sh >> ${HPW_WORK}/phaseD/cleanup.log 2>&1
