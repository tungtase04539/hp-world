#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/c2/g2-places'
mkdir -p "$out"
# The older local release fallback lacks horizon geometry tiles. Use the exact
# pinned, licensed asset commit; these ignored files never enter the code commit.
python - <<'PY'
from pathlib import Path
import subprocess, tarfile, io, re
root=Path.cwd().resolve()
sha=re.search(r"export const ASSETS_SHA\s*=\s*['\"]([0-9a-f]{40})",(root/'js/assets.js').read_text(encoding='utf-8')).group(1)
base=root/'assets_lite'/'horizon'
data=subprocess.check_output(['git','archive',sha,'assets_lite/horizon'])
with tarfile.open(fileobj=io.BytesIO(data)) as tar:
    for member in tar.getmembers():
        target=(root/member.name).resolve()
        assert member.isfile() or member.isdir()
        assert target.is_relative_to(base) or (member.isdir() and target==base.parent)
    tar.extractall(root)
PY
docker build -f server/Dockerfile -t hp-g2-places:local . > "$out/docker-build.log" 2>&1
python tools/qa/fixfeet_server.py 11640 > "$out/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$http_pid"
status=0
node tools/qa/g2_places_compose.mjs > "$out/compose-run.log" 2>&1 || status=1
node tools/diag.mjs --port 11640 --quality lite > "$out/diag-lite.log" 2>&1 || status=1
node tools/diag.mjs --port 11640 --quality full > "$out/diag-full.log" 2>&1 || status=1
exit "$status"
