#!/usr/bin/env bash
# A4 supersedes the sunny-looking v1 capture. Historical v1 runner: commit 7e092ab.
set -euo pipefail
exec bash "$(dirname "$0")/run_v2.sh"
