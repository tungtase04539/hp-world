#!/usr/bin/env bash
set -uo pipefail
cd "C:/Users/Admin/hp-world-work/phaseD/d-ui"
out=../art-source/d12b/qa
mkdir -p "$out"
python -c 'import pathlib; pathlib.Path("../art-source/d12b/qa/server.pid").unlink(missing_ok=True)'
python -u -c 'import http.server,os,pathlib,sys; os.chdir("C:/Users/Admin/hp-world-work/phaseD/d-ui"); http.server.ThreadingHTTPServer.allow_reuse_address=False; server=http.server.ThreadingHTTPServer(("127.0.0.1",9684),http.server.SimpleHTTPRequestHandler); pathlib.Path(sys.argv[1]).write_text(str(os.getpid())); server.serve_forever()' "$out/server.pid" > "$out/http.log" 2>&1 &
server=$!
trap 'python -c "import os,signal,pathlib; p=pathlib.Path(\"../art-source/d12b/qa/server.pid\"); os.kill(int(p.read_text()),signal.SIGTERM) if p.exists() else None" 2>/dev/null || true; kill "$server" 2>/dev/null || true' EXIT
python -c 'import time,urllib.request; time.sleep(1); r=urllib.request.urlopen("http://127.0.0.1:9684/js/ui/game-hud.js"); assert r.status==200' || exit 1
if [[ "${1:-}" == "--preview-only" ]]; then node tools/qa/d12b_preview.mjs; exit "$?"; fi
if [[ "${1:-}" == "--chat-only" ]]; then node tools/qa/d12b_chat.mjs; exit "$?"; fi
status=0
node tools/qa/d12b_capture.mjs > "$out/capture.log" 2>&1 || status=1
if [[ "${1:-}" == "--capture-only" ]]; then exit "$status"; fi
node tools/diag.mjs --port 9684 --quality full > "$out/diag-full.log" 2>&1 || status=1
node tools/diag.mjs --port 9684 --quality lite > "$out/diag-lite.log" 2>&1 || status=1
exit "$status"
