# I1eFUF — fix round (2026-11-08)

STATUS: NO-GO (final). All measured results are below; every unmet gate stays NO-GO.

Scope is the explicit I1eFUF allowlist. The supplied one-commit snapshot is used without historical comparisons. The requested `I1e-FOLLOWUP.md`, prior `docs/I1eFU_REPORT.md` and prior `docs/I1eFU_self_review.md` are absent in the supplied tree/attach; no missing historical report is reconstructed. `/work/attach/primer/PROJECT_PRIMER.md` was read first. No producer, public planner/manifest, asset or migration edits.

Evidence root: `/work/evidence/i1efuf/`. All results below are final; none is pending.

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

## Final verification (serial, all measured)

- E1 client (current tree): **14 passed / 0 failed / 0 skipped** (`e1-client-first.tap`). E1 server: **7 / 0 / 0** (`e1-server.tap`), real local PGlite startup/off/on and G21 fixtures.
- E1 client perturbed scratch: **14 / 0 / 0** (`e1-client-perturbed.tap`). Harmless comments were appended to both `js/assets.js` and `js/assetsizes.js`; before/after hashes are in `perturbation.json`. No whole-set pin is left.
- F6: esbuild 0.28.2 is real (not stubbed), so client tests 8–10 of `i1e_activation` ran and passed inside the 14/14. The scratch tree uses independent fixture commits only because the unchanged planner reads committed blobs.
- E3 attached recursive runner: **FAIL**, exit 1, exact path `tests/fixtures/gfx_xb3/design/XD1/data` (depth `> 4`; `recursive.log`). No tests ran through that runner; it was not edited or replaced.
- Node v24.21.0; no installs, dependency copies or symlinks (`dependencies.json`).

## Browser smoke — final `boot-final/` (one Chromium, `chromiumLaunches: 1`)

Order: public-off → internal-off (`v2=0`) → internal v2 solo → internal v2 online. CPU SwiftShader, tier 1 everywhere, 640×360. Functional evidence only; no performance conclusion. Summary `pass: false`.

| Mode | Tier | Page/console errors | Request errors | HTTP errors | uiIssues | Committed actions | pass |
|---|---:|---|---|---|---|---|---|
| public-off | 1 | 0 | 1: `assets_lite/N1_Nam.glb` ERR_ABORTED | 0 | none | none | false |
| internal-off | 1 | 0 | 1: `assets_lite/lechan.glb` ERR_ABORTED | 0 | none | none | false |
| internal v2 solo | 1 | 0 | 0 | 0 | `origin-start-clipped` (Start button at y=814, viewport 360 high; owner G18/I1d origin picker layout) | `origin-choice sinh_vien` (chosen by native keyboard Enter because the pointer cannot reach the button) | false |
| internal v2 online | 1 | 2 (both "404 Not Found") | 3: `/v1/telemetry/boot` and 2× `/v1/origin` ERR_ABORTED | 2× `GET /v1/origin` 404 | none | none | false |

Online readiness reports `features: ["so"]` only (solo reports the full list: fleet, home, jobs4, needs, npc, origin, passive, shop4, so, wallet, world). The online 404s on `/v1/origin` are therefore real and unresolved here; they belong to the origin/online owner.

Completion matrix (`summary.coverage`): **0 of 12 gates pass**. port-shift, food-shift, transport-shift, service-shift, rental-fuel, shared-tills, needs-home-cost, npc-origin, fish-food-to-so, boards-cups-talent, retained-solo and reconnect each carry a named blocker. `npc-origin` is false because origin selection alone does not prove an NPC relationship commit, even though solo recorded an origin choice. Opened screens, refreshes and refused commands never count as completed actions.

`summary.blockers` (verbatim): `internal build unavailable: internal output not supplied`; `aggregate provenance unavailable: host cumulative I1_FILES.txt is pending`; `T4 NO-GO: pre-I1 producer hashes not supplied`. `PREFLIGHT_GAPS.md` checksum in the attachment also mismatches (expected `280bdae8…`, actual `91cf4626…`).

### Diag (online mode)

FAIL. `diag.log` reports tier 1, hpReady 205 ms, and the one problem: `herokit: không đọc được tệp keep audit/herokit_keep_v1.json … git show HEAD:audit/herokit_keep_v1.json … path 'audit/herokit_keep_v1.json' does not exist in 'HEAD'`. The file is missing from the one-commit box snapshot. It is not a game fault and this job does not fabricate the file.

### Tour — all 11 frames (640×360, CPU SwiftShader, HUD "needs" card covers the left of every frame)

The first 8 verdicts are from `tour-review.json`; bridge, port and station are missing from that file (box evidence, not edited) and were opened and described by the Apply reviewer.

| Frame | Verdict | Description |
|---|---|---|
| tour-opera | FAIL | Camera against a pale building wall/inside corner; Opera House not visible. |
| tour-quanhoa | FAIL | Paved side alley and building backs fill the frame; Quan Hoa subject absent/occluded. |
| tour-lechan | FAIL | Near-uniform beige wall; Le Chan monument absent. |
| tour-lake | FAIL | Close storefront wall/shutter fills the frame; lake absent/occluded. |
| tour-market | PASS | Market stalls, umbrellas, produce and a motorbike across the road; readable. |
| tour-cathedral | FAIL | Clipped/exposed wall planes and gaps; cathedral not visible. |
| tour-museum | FAIL | Repeated building facade over a flat red/orange ground patch; museum not visible, ground suspect. |
| tour-postoffice | FAIL | Camera squeezed against pale/brown walls with a narrow alley gap; post office not visible. |
| tour-bridge | render OK, subject not confirmed | Plaza with two shuttered "ĐIỆN NƯỚC" shopfronts, lamp-lit shop walls, clear sky; the bridge is not identifiable. |
| tour-port | render OK, subject not confirmed | Tree-lined street with parked motorbikes, awnings, red hydrant, flag; port is not identifiable. |
| tour-station | render OK, subject not confirmed | Row of shopfronts with signs, pavement and overhead wires; the station building is not identifiable. |

Result: **7 FAIL, 1 PASS, 3 render OK without a confirmed subject** → tour NO-GO. This job makes no runtime, css or html edit, so these camera/spawn faults and the origin-picker clipping are carried over from the existing `tour.mjs` and v2 origin picker, not caused by this job (no base-vs-branch tour comparison was run). All frames are CPU SwiftShader; a real-GPU tour on noibo must be run before anyone relies on them. Owner items: tour camera/spawn job and origin-picker layout (G18/I1d); on a real GPU at 1280×720 the Start button is also off-screen (y≈1694) and the "Xuất thân" header overlaps the HUD pill.

## Item verdicts

| Item | Verdict | Evidence |
|---|---|---|
| F1 no whole-set pins, perturbed tree | PASS | `e1-client-first.tap`, `e1-client-perturbed.tap`, `perturbation.json` |
| F2 browser smoke ran, matrix written, diag/tour reviewed | NO-GO | `boot-final/summary.json` (0/12, all `pass:false`), `diag.log`, tour table above |
| F3 build blockers named | PASS (reporting); build itself NO-GO | `build-summary.json`, T1 table above |
| F4 `I1_PRE_FILES.json` schema, fail closed | PASS (implementation); T4 NO-GO | `docs/v2/I1_INTEGRATION.md`, `summary.preI1` |
| F5 honest docs/KNOWLEDGE, E3 failure recorded | PASS | this report, `recursive.log` |
| F6 real esbuild, tests 8–10, E1 | PASS | esbuild 0.28.2, client 14/14, server 7/7 |

No GO is claimed. The merge into noibo carries test/QA-tool/doc changes only.
