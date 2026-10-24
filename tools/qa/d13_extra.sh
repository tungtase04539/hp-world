#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export D13_VIEWS=street
exec bash tools/qa/d13.sh 'beforeExtra1 afterExtra1 beforeExtra2 afterExtra2'
