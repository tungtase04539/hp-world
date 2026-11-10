#!/usr/bin/env bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
set -uo pipefail
cd "${HPW_WORK}/phaseC/wt"
out="${HPW_CFONTS_OUT:-${HPW_WORK}/phaseD/cfonts-diag-final2}"
root="${HPW_WORK}/rel/dist-merge"
mkdir -p "$out"
python -u -c 'import http.server,os,sys; os.chdir(sys.argv[1]); p=int(sys.argv[2]); s=http.server.ThreadingHTTPServer(("127.0.0.1",p),http.server.SimpleHTTPRequestHandler); s.serve_forever()' "$root" 15230 >"$out/http.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
python -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:15230/index.html")' || exit 1
status=0
HPW_QA_EXTRA='&assetsrc=pages' node tools/diag.mjs --port 15230 --quality lite --software >"$out/diag-lite.log" 2>&1 || status=1
HPW_QA_EXTRA='&assetsrc=pages' node tools/diag.mjs --port 15230 --quality full --software >"$out/diag-full.log" 2>&1 || status=1
printf 'status=%s\n' "$status" >"$out/status.txt"
exit "$status"