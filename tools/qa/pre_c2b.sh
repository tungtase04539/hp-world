#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
export CF_TURNSTILE_LIVE_TEST=1
# Headless server/operations checks only; no browser, GPU or load measurements.
# Run the live probe separately: bash tools/qa/pre_c2b.sh live
if [[ "${1:-}" == live ]]; then
  node tools/qa/pre_c2b_live.mjs
else
  node --import ./tools/qa/pre_c2b_ports.mjs --test --test-concurrency=1 \
    server/test/core.test.js server/test/core_auth.test.js \
    server/test/core_session.test.js server/test/operations.test.js \
    server/test/d9_supabase.test.js server/test/d14b.test.js \
    server/test/supabase_db.test.js server/test/platform_erase.test.js \
    server/test/erase_hold.test.js server/test/erase_inflight.test.js \
    server/test/ops_static.test.js server/test/ops_netprobe.test.js \
    server/test/ops_env_db_password.test.js server/test/admin_dot0.test.js \
    server/test/admin_dot1.test.js server/test/turnstile_live.test.js \
    server/test/pre_c2b_ops.test.js server/test/safety_alerts.test.js \
    server/test/pre_c2b_auth_cascade.test.js
fi
