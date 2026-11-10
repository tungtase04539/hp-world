#!/usr/bin/env bash
# Default is a read-only plan. Run --execute only during the owner's handoff.
set -euo pipefail
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
exec node "$here/mig_cutover.mjs" "$@"
