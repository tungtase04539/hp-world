# I1eFUF — fix round (2026-11-08)

STATUS: NO-GO (work in progress; final measured results follow in this file).

Scope is the explicit I1eFUF allowlist. The supplied one-commit snapshot is used without historical comparisons. The requested `I1e-FOLLOWUP.md`, prior `docs/I1eFU_REPORT.md` and prior `docs/I1eFU_self_review.md` are absent in the supplied tree/attach; no missing historical report is reconstructed. `/work/attach/primer/PROJECT_PRIMER.md` was read first. No producer, public planner/manifest, asset or migration edits.

Evidence root: `/work/evidence/i1efuf/`. Initial E1 client: 14 passed, 0 failed/skipped. Final source diagnostics and serial verification are in progress. All incomplete acceptance items remain NO-GO.

## T1 measured build blockers

Command: `node tools/v2/internal_build.mjs --out /work/evidence/i1efuf/internal --json`. Exit **1**; **222 errors**, no artifact. Receipt: `build.json`, condensed `build-summary.json`. Exactly **2,780** base refusals tolerated with SHA-256 `5d1f3528a01db2d002afb631084657a720d46242a64dc5c9317ea41240ca2451`. The internal build and its manifest remain byte-unchanged; tolerance was not loosened.

| Named blocker | Count | Owner |
|---|---:|---|
| ASSETS_SHA `50c4ff4912ca9628497000cc06d615891e62acff` absent in box | 1 | Host asset-storage/provenance; NO-GO. |
| `i1_attached_asset_hash_manifest_required` | 1 | Host/orchestrator hash manifest; none attached; NO-GO. |
| `assets/v2/d2-icons.json` dangling icon refs, including `assets/icons/job-*.svg` | 209 | D2 icon art/catalog owner. Exact targets: 185 `assets/icons/`, 24 `assets/icons_d2_gap/`; the review's job-icon shorthand is not all target names. |
| Missing `assets/layouts/*.svg` refs in `jobs_port.json` / `jobs_service.json` | 10 | G3/G6 layout art/content owners, five each. |
| `content/v2/so16/titles.json:6`, `Street View` hit in “Collector of Street Views” | 1 | G16 titles wording/provenance owner. |

The existing `--asset-hashes <file> --asset-hashes-sha256 <sha256>` flags remain available for an independently supplied host manifest. `/work/attach` contains none; `assetFallback` is null. No manifest was fabricated from local asset bytes.

## Serial verification so far

- E1 current tree: **14 passed / 0 failed / 0 skipped** (`e1-client-first.tap`). E1 server: **7 / 0 / 0** (`e1-server.tap`), actual local PGlite startup/off/on and G21 fixtures.
- Perturbed scratch: **14 / 0 / 0** (`e1-client-perturbed.tap`), harmless comments appended to both `js/assets.js` and `js/assetsizes.js`; before/after hashes in `perturbation.json`. The scratch tree uses independent fixture commits solely because the unchanged planner reads committed blobs; no project ancestry check.
- E3 attached runner: **FAIL**, exit 1, exact path `/work/repo/tests/fixtures/gfx_xb3/design/XD1/data`, depth `> 4`; `recursive.log`. No tests ran through that runner. It was not edited or replaced.
- Node v24.21.0, esbuild **0.28.2** resolved from `/usr/local/lib/node_modules/esbuild/lib/main.js` using the public builder's `createRequire`; existing `NODE_PATH` suffices. Server dependencies were already present. No installs, dependency copies or symlinks were created. See `dependencies.json`.

## Browser attempt 1 — retained failure

`boot/` launched one Chromium, then public/off and internal/off entered the world at tier 1 (SwiftShader), with zero page/console/HTTP errors and one `assets_lite/lechan.glb` `ERR_ABORTED` each. Final asset-load failures were empty. Strict mode result remains FAIL; the abort is not hidden.

Solo v2 exposed a real origin picker layout failure at 640×360: the Start button occupied `{x:415.984375, y:814, width:196.015625, height:56}`, outside the viewport; the fixed layer was 360px tall but its content extended to 898px and overflow was visible. The existing pointer click could not reach it. `boot/solo-origin-layout.json` and `boot/internal-v2-solo/before-origin.png` retain this failure. The owned runner was stopped and fully cleaned; `boot/game-shot.log.lifecycle.json` records `maxChromiumGroups:1`, `remaining:[]`, `stopped:true`. This run is never reclassified as PASS.

The QA continuation uses native keyboard Enter on that same existing control when clipped, records the UI issue, and keeps the mode FAIL. It changes no CSS, runtime, origin authority or stored state directly. `boot-final/` repeats all four modes serially. A native UI action receipt only counts as committed when the actual origin adapter reports the chosen origin; it cannot complete the combined NPC/origin gate by itself.
