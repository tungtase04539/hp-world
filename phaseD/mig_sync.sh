#!/usr/bin/env bash
# Preparation only: never writes the live laptop source or starts consumers.
set -euo pipefail
here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
exec node "$here/mig_sync.mjs" "$@"
