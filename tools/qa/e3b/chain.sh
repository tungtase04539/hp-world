#!/usr/bin/env bash
# E3b: chuỗi dữ liệu đầy đủ; chạy từ bất kỳ thư mục nào, không tải mạng.
set -euo pipefail
cd "$(dirname "$0")/../../.."
node --max-old-space-size=512 tools/gen_facade_fp.mjs --collect audit/pano_read_v1 audit/fp_plan.json
node --max-old-space-size=1536 tools/process_buildings.mjs "$@"
node --max-old-space-size=512 tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json
node --max-old-space-size=512 tools/check_herokit.mjs
node --max-old-space-size=512 tools/gen_view_evidence.mjs
sha256sum audit/facade_fp.json js/buildings_real.js js/herokit_data.js js/view_evidence.js
