#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export D13_QUALITIES=lite D13_VIEWS=street
exec bash tools/qa/d13.sh 'beforeMemory afterMemory'
