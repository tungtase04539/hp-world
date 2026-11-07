QAF3 — photo framing guides, 07/11/2026

The dispatch base was `31e5f301` (corrected from a wrong sha in the box report; matches meta.json). Before the repair, the real G6 photo mount with rank `tho`, seed `313`, and game hour `6.5` rendered a 312×176 px opaque `rgb(215,237,236)` viewfinder at 390×844 and a 758×248 px opaque viewfinder at 1280×720. It repeated `Bến sông Cấm · 9 người` inside the block. Reproduction files are in `/work/evidence/qaf3/baseline/`, including `reproduction.json`, `stock-real-kit-390-before.png`, and `stock-real-kit-1280-before.png`.

The repair keeps the existing scene surface visible and adds self-made, noninteractive thirds, four corner marks, and a dual-tone light/dark horizon guide. The caption remains outside the viewfinder; the location and subject count remain in the brief above it. The guide reads the existing `camera.read()` pose and uses the same G16 `shotMetrics` horizon value, with the camera-local up sign for direction. Invalid or unavailable pose data falls back to `0deg`. The viewfinder itself remains the existing camera drag/pinch/wheel target, and the camera, scene, capture listener, shot codec, scorer, payload, timing and disposal paths remain unchanged.

The composition boundary is deliberate: the probe uses the real `createV2Kit` and `mountServiceJob`, while the camera and scene ports are the stock G6 stage doubles. The injected scene surface is a flat QA fixture, so this certifies overlay behavior and port interaction only; it does not certify a production photo scene, a production renderer or 60 fps.

Validation:

- `timeout 240 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g6c_client.test.mjs tests/v2/g6c_photo.test.mjs tests/v2/g6c_geometry.test.mjs tests/v2/qaf3_photo_overlay.test.mjs` — 49 pass, 0 fail, 0 skip.
- `timeout 900 node tools/qa/qaf3_photo_overlay.mjs --root . --out /work/evidence/qaf3/browser` — pass; 12 screenshots at 390×844 and 1280×720 across bright/dark surfaces, initial/tilted/updated pose states, zero page/console/request errors.
- The probe asserts positive view and scene geometry, transparent interior pixels, distinct thirds/corners/horizon, signed pose response and safe fallback, dual-tone guide contrast with relative luminance difference ≥0.25, no guide input interception, 44 px controls, cleanup, and behavior parity. `/work/evidence/qaf3/browser/behavior.json` is byte-identical to the dispatch-base `/work/evidence/qaf3/baseline/behavior.json` for camera writes, scene models, capture metadata, encoded shot payloads and scores.
- Before/after screenshots: `/work/evidence/qaf3/baseline/stock-real-kit-390-before.png`, `/work/evidence/qaf3/browser/390-bright-initial.png`, `/work/evidence/qaf3/browser/390-dark-initial.png`, `/work/evidence/qaf3/browser/1280-bright-initial.png`, and `/work/evidence/qaf3/browser/1280-dark-initial.png`. Tilted and updated PNGs plus surface fixtures are in the same browser directory.

The outstanding review is real GPU visual inspection at 390×844, DPR3, day 10:00 and night 21:00. SwiftShader in this box supplies functional evidence only and cannot certify production scene appearance or performance.

Only the scoped production files, the focused test, the focused browser probe and this report changed. No assets, brands, fetched imagery, renderer or per-frame allocation loop were added. The active POL2/VPS2 ownership check remained clear in this snapshot; this work stays within the QAF3 allowlist.

STATUS: GO
