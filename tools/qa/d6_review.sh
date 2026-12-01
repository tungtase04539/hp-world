#!/usr/bin/env bash
set -euo pipefail
case "${1:-all}" in
  all)
    node tools/qa/d6_devices.mjs
    node tools/qa/d6_devices.mjs --game
    node tools/qa/d6_devices.mjs --phone
    node tools/qa/d6_devices.mjs --cache
    node tools/qa/d6_devices.mjs --shadows
    ;;
  front|game|phone|cache|shadows)
    if [ "$1" = front ]; then node tools/qa/d6_devices.mjs
    else node tools/qa/d6_devices.mjs "--$1"; fi
    ;;
  *) echo 'usage: d6_review.sh [all|front|game|phone|cache|shadows]' >&2; exit 2 ;;
esac
