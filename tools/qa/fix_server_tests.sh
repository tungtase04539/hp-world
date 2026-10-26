#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/c2/fix-server-evidence
mkdir -p "$out"
export HPW_FUNCTIONAL_ONLY=1
hook=$(cygpath -m "$PWD/tools/qa/fix_server_ports.mjs")
export NODE_OPTIONS="${NODE_OPTIONS:-} --import=file:///$hook"
status=0
npm --prefix server test > "$out/server-final.log" 2>&1
rc=$?;echo "$rc" > "$out/server-final.exit"
if [[ "$rc" != 0 ]];then status=1;fi
exit "$status"
