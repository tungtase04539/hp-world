#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port=9950
out="C:/Users/Admin/hp-world-work/phaseD/ld/evidence-invite"
serve_root="${LD_INVITE_SERVE_ROOT:-$PWD}"
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then echo "Port $port in use" >&2; exit 1; fi
(cd "$serve_root" && python -m http.server "$port" --bind 127.0.0.1 > "$out/server.log" 2>&1) &
server_pid=$!
cleanup() {
  powershell.exe -NoProfile -Command '$c=Get-NetTCPConnection -LocalPort 9950 -State Listen -ErrorAction SilentlyContinue; if($c){$p=Get-CimInstance Win32_Process -Filter "ProcessId = $($c.OwningProcess)"; if($p.CommandLine -like "*-m http.server 9950 --bind 127.0.0.1*"){Stop-Process -Id $p.ProcessId}}' >/dev/null 2>&1 || true
  kill "$server_pid" 2>/dev/null || true
}
trap cleanup EXIT
sleep 2
kill -0 "$server_pid"
if [[ "${LD_INVITE_DIAG_ONLY:-0}" != "1" ]]; then
  browser_log=browser
  if [[ "${LD_INVITE_DIST:-0}" == "1" ]]; then browser_log=browser-built-solo; fi
  HPW_GPU=dgpu LD_INVITE_PORT="$port" LD_INVITE_OUT="$out" node tools/qa/gpulock.mjs run -- node tools/qa/ld_invite_browser.mjs > "$out/$browser_log.log" 2>&1
fi
if [[ "${LD_INVITE_BROWSER_ONLY:-0}" == "1" ]]; then exit 0; fi
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port "$port" --quality lite > "$out/diag-lite.log" 2>&1
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port "$port" --quality full > "$out/diag-full.log" 2>&1
