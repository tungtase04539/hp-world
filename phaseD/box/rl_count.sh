#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# rl_count.sh — đếm sự kiện lỗi 429 / rate limit / "at capacity" trong codex.jsonl của mọi hộp đang chạy (05/11/2026).
# stallwatch (laptop) gọi qua ssh mỗi 30 phút. In một dòng: "<số hộp> <tổng lỗi 429/rate-limit> <tổng capacity>".
n=0; r=0; c=0
for b in $(docker ps --format '{{.Names}}' | grep '^hp-box-' | grep -v proxy); do
  n=$((n+1))
  E=$(docker exec "$b" sh -c 'grep -E "\"type\":\"(error|turn\.failed)\"" /out/codex.jsonl 2>/dev/null')
  r=$((r + $(printf '%s\n' "$E" | grep -cE '429|[Tt]oo [Mm]any|rate.?limit')))
  c=$((c + $(printf '%s\n' "$E" | grep -ci 'capacity')))
done
echo "$n $r $c"
