#!/bin/bash
set -euo pipefail
source "$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh"
exec node "$HPW_SCRIPT_PD/daemonctl.mjs" start "$@"
