# NX174 — Horizon/HLOD triangle diet

Date: 2026-11-12. Source/dispatch SHA: `4c58e16e17da549110219462b060181ced63661f`; branch `mac/NX174`. Native arm64 Mac; preinstalled dependencies only. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX174`.

T0 enables simplification for ring 0 by default. T1, including T2M, enables only rings 1–2 with QA-authorized `hz=lite2`; ordinary T1 and all T2/T3 retain their original merged buffers. No residency bounds, source assets, ledger, budgets, device classification or Gate B files changed.

## Implementation

`horizon_simplify.js` is pure and worker-safe, with no imports or THREE dependency. Exact shared vertices recover authored forms. Height bins produce deterministic footprint hulls; ring 0 pairs at most two nearby forms. One skirt triangle per hull edge closes onto a buried apex, preserving complete building bodies while limiting the visible ground inset to 0.5 m. Flat patches whose absolute height is within `maxError` use the existing road-painted land raster; elevated ground and bridge decks stay authored. The returned `maxErrorM` measures roof quantization and discarded flat-patch heights; the independent angular sampler measures the view-dependent skyline separately.

Any triangle containing a core/landmark flag is copied with all positions, signed normals, colours and flags unchanged. Invalid layouts, headers, lengths, nonfinite coordinates or options fall back to source. The worker simplifies only after merging, transfers only the resulting packed soup, and keeps the existing `{n,b,core}` layout. A four-number visible sphere computed from source plus the roof allowance prevents buried apices from widening frustum draws. Main-thread buffer decoding and materials remain unchanged.

`horizon_city.js` evaluates `qaAllowed()` before reading `hz`, then supplies `simplify:{rings}` in every worker job. The static policy re-export keeps the QA gate compatible with existing in-memory city/shader harnesses and avoids an unknown computed-import barrier in isolation scans. Default jobs publish no new bounds metadata.

## A1 contract gate

Every file requirement was checked with `git show $BASE:<path>` before production edits. The simplifier was absent on the base. Both admission markers were then verified in the actual named host log; the initial Git-history probe was not the authoritative log source. No marker was synthesized.

| Contract | Result |
|---|---|
| js/horizon_policy.js | OK |
| js/horizon_policy.js | OK |
| js/horizon_policy.js | OK |
| js/horizon_city.js | OK |
| js/horizon_city.js | OK |
| js/horizon_worker.js | OK |
| js/horizon_worker.js | OK |
| js/qagate.js | OK |
| tools/gfx/ring_budget.mjs | OK |
| docs/XB8c1_REPORT.md | OK |
| docs/XB8c1_REPORT.md | OK |
| tools/qa/gpulock.mjs | OK |
| js/horizon_simplify.js | OK |
| ^NOIBO_MERGED XB8c1FF[cFUB0-9]*\s | OK |
| ^NOIBO_MERGED X0b[cFUB0-9]*\s | OK |

File/absence contracts: 13/13; log contracts: 2/2. Evidence: `contracts-base.json`, `admission-markers.json`. The actual log source is `/Users/macstudio/hp-world-work/phaseD/final_gate.log`.

```text
NOIBO_MERGED XB8c1FF 1867842a 18:56
```

```text
NOIBO_MERGED X0b 4799cf58 15:25
```

## A2/A4 CPU regression and compatibility

The test was written first. `base-red-initial.tap` retains the before-edit red run; `base-red.tap` repeats the final seven-test file on the pinned base. Both fail because simplification is absent (including the actual worker’s unchanged triangle count), with no setup failure or skip. The final run passes all seven tests, with zero skips.

```sh
node --test --test-concurrency=1 --test-timeout=900000 tests/nx174_horizon_t01.test.mjs
```

Payloads come from `content/horizon/manifest.json` through the real worker decoder. Missing checkout payloads are read from the existing immutable asset Git commit, with byte length and SHA-256 checked against the manifest. No substitute tiles, generated assets or installs are used. Both legacy and gfx2 colour modes run at C8 high plus four 1.7 km compass positions.

| Camera/group | Source triangles | Output triangles | Retained | Max sampled height error (m) |
|---|---:|---:|---:|---:|
| compass_0/r0s6 | 18536 | 8818 | 47.57% | 0.020071 |
| compass_0/r0s2 | 18095 | 8612 | 47.59% | 0.008579 |
| compass_1/r0s0 | 12010 | 5490 | 45.71% | 2.120000 |
| compass_1/r0s4 | 17438 | 6828 | 39.16% | 2.120000 |
| compass_2/r0s2 | 526 | 262 | 49.81% | 2.120000 |
| compass_2/r0s6 | 2290 | 1094 | 47.77% | 2.120000 |
| compass_3/r0s4 | 10398 | 4420 | 42.51% | 0.000000 |
| compass_3/r0s0 | 15286 | 6800 | 44.49% | 2.120000 |

C8 has no ordinary T0 resident group inside the strict 800 m ring; this is an empty selection, not a skipped test. Every nonempty T0 group stays at or below 50% of its source triangle count.

| Sector | T0 maximum error (m) | T1 lite2 maximum error (m) |
|---|---:|---:|
| S0 | 0.002208 | 2.129629 |
| S1 | 2.120000 | 2.226328 |
| S2 | 2.120000 | 2.120000 |
| S3 | 2.120000 | 2.120000 |
| S4 | 2.120000 | 2.201687 |
| S5 | 2.120000 | 2.515084 |
| S6 | 2.120000 | 2.120000 |
| S7 | 0.020071 | 2.127640 |

The sampler intersects 4,096 horizontal rays with triangle edges and compares highest interpolated heights, including empty directions. T1 lite2 outer rings reduce from 1,894,378 to 1,022,780 triangles across both modes; ring 0 hashes remain identical. Thirty flag-off camera/tier/mode hashes for T1/T2/T3 match the immutable base. Real core tile hashes and landmark triangles remain exact. A separate closed-body regression verifies edge closure, face winding, packed layout and visible culling bounds.

Nine existing selected HLOD/GFX files were replayed with the selector’s register preload on both base and final code. See `base-horizon.tap`, `final-horizon.tap`, structured events and `horizon-comparison.json`: no new failure by name.

## A3 native GPU before/after

Final data: `hz-gpu.json`; harness: `hz-gpu.mjs` (OUT only). One fresh browser per tier/arm, serialized through `tools/qa/gpulock.mjs`; ANGLE Metal, 1280×720, DPR 1, seed 174, fixed 15:00 clear weather, QA tier pinned, automatic quality/dynamic resolution disabled. Each of five views waits for ready/stable HLOD queues, then records 300 main-scene frame intervals and per-group `renderer.info` deltas. No render suppression or asset substitution. Both final/base arms have 0 page/console/HTTP errors and 0 missing assets.

URLs include `qaTier=0&qa=1`, `qaTier=1&qa=1`, or `qaTier=1&qa=1&hz=lite2`, plus identical fixture controls. `__hp.tier` was 0/1/1 respectively. All six browsers reported `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

| Profile/view | Triangles before → after | Calls before → after | Frame p50 ms before → after | Frame p95 ms before → after |
|---|---:|---:|---:|---:|
| T0/C8 | 0 → 0 | 0 → 0 | 16.50 → 16.40 | 22.60 → 22.70 |
| T0/compass_0 | 36,631 → 17,430 | 2 → 2 | 16.40 → 16.50 | 22.00 → 22.00 |
| T0/compass_1 | 29,448 → 12,318 | 2 → 2 | 16.20 → 16.50 | 21.20 → 21.30 |
| T0/compass_2 | 2,816 → 1,356 | 2 → 2 | 16.30 → 16.70 | 21.20 → 21.60 |
| T0/compass_3 | 25,684 → 11,220 | 2 → 2 | 16.20 → 16.40 | 21.40 → 21.50 |
| T1/C8 | 127,749 → 127,749 | 5 → 5 | 16.60 → 16.90 | 22.70 → 21.70 |
| T1/compass_0 | 63,927 → 63,927 | 4 → 4 | 16.60 → 16.60 | 22.50 → 21.50 |
| T1/compass_1 | 48,069 → 48,069 | 4 → 4 | 16.50 → 16.50 | 22.80 → 22.20 |
| T1/compass_2 | 30,662 → 30,662 | 4 → 4 | 16.70 → 16.40 | 21.80 → 22.90 |
| T1/compass_3 | 46,510 → 46,510 | 4 → 4 | 16.60 → 16.40 | 21.30 → 22.70 |
| T1+lite2/C8 | 127,749 → 68,472 | 5 → 5 | 16.10 → 16.60 | 22.70 → 22.40 |
| T1+lite2/compass_0 | 63,927 → 51,399 | 4 → 4 | 16.20 → 16.60 | 21.90 → 21.80 |
| T1+lite2/compass_1 | 48,069 → 40,016 | 4 → 4 | 16.30 → 16.30 | 21.60 → 22.50 |
| T1+lite2/compass_2 | 30,662 → 16,324 | 4 → 4 | 16.50 → 16.40 | 21.90 → 23.10 |
| T1+lite2/compass_3 | 46,510 → 37,346 | 4 → 4 | 16.50 → 16.30 | 22.10 → 21.70 |

The unchanged-tree baseline predates production edits. Final source fingerprints are stored with the GPU arm and checked again against the restored final files. Screenshots were inspected: closed facades and rooftop edges remain present at the low compass camera; the C8 far silhouette remains visible. Development shell and pre-bounds captures were rejected and retained separately in `hz-gpu-shell-development.json` and `hz-gpu-closed-development.json`; they are not the final table. These are engineering measurements, not Gate B/C certification or owner approval.

## Commands and exits

| Check | Exit/result | Evidence |
|---|---|---|
| New test on original/final base | 1 / 1; missing simplification, no setup error | base-red-initial.tap; base-red.tap |
| New test on final | 0; 7 pass, 0 fail, 0 skip | final.tap |
| Native GPU baseline/final | 0 / 0; 15 settled views per arm, 300 frames/view | gpu-base.log; gpu-final.log; hz-gpu.json |
| node tools/diag.mjs --port <local QA port> --server off | 0; native Metal, 0 JS/entity issues | diag.log |
| HPW_DEBUG_DIR=$OUT node tools/waterbfs.mjs | 0; all five destinations reachable | waterbfs.log; water_debug.png |
| node tools/gfx/ring_budget.mjs --check (before/after) | 1 / 1; identical output | ring-budget-before.json; ring-budget-after.json |
| node tools/ci_brand_grep.mjs --json | 0; 0 hits, 0 stale, 893 runtime files | brands.json |
| Provides regexes + behavior | 5/5 OK; tested in new regression | provides.json; final.tap |
| git diff --check; WRITE_SET audit | 0; only the six permitted paths | diff-stat.txt; validation-summary.json |

Ring-budget exit 1 already existed on the base: stale source fingerprints and incomplete/unverified environment/allocation evidence. Before/after JSON is byte-identical. No `--write`, ledger or budget change was made; all admission rows remain closed.

## A5 selected tests and base/env audit

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache
```

`full=false`, 327/1413 files selected; the full suite was never run. Literal final summary:

```text
TEST_SELECT pass=2817 fail=30 files=327 ms=2194415 skip=16
```

Only failed files and the affected HLOD files were replayed on the actual pinned runtime/index, then final bytes were restored and checked. Baseline and final failure identities are recorded in `failure-comparison.json`. Existing Linux `/proc`/process supervision failures, unavailable host/storage fixtures, and unchanged registry/input-contract assertions are classified below as **base/env**; none is attributed to this deliverable.

| File | Classification | Failed names matched on base |
|---|---|---:|
| server/test/i1a_economy.test.js | base/env | 1 |
| server/test/i1e_internal.test.js | base/env | 1 |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env | 2 |
| server/test/nx91_lifecycle.test.js | base/env | 1 |
| tests/e10_hermetic_census.test.mjs | base/env | 1 |
| tests/nx20_hermetic_inputs.test.mjs | base/env | 2 |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | 4 |
| tests/nx87_overlap_fixture_contract.test.mjs | base/env | 5 |
| tests/pages/build_pages.test.mjs | base/env | 2 |
| tests/pages/glb_parts.test.mjs | base/env | 1 |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | 3 |
| tests/v2/i1e_activation.test.mjs | base/env | 1 |
| tests/v2/nx07_migration_scope.test.mjs | base/env | 2 |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | 4 |

The Mac I1e cleanup assertion itself fails before its detached fixture is reaped; that leaked fixture holds an open pipe after the test finishes. Only the proven owned fixture descendants were stopped after the recorded failure so the selected runner could finish. The failure remains in the result. Exact commands, PIDs and timing are retained in `selected-i1e-fixture-cleanup.json`, replay logs and `test-select-final-command.json`. No assertion was changed or waived.

## A6 scope, Provides and remaining work

Only `js/horizon_simplify.js`, `js/horizon_policy.js`, `js/horizon_city.js`, `js/horizon_worker.js`, `tests/nx174_horizon_t01.test.mjs` and this report are committed. No pushes, deploys, releases, installs or child agents. Runtime brand scan is clean; no new SVG or content assets.

| Provides | Result |
|---|---|
| `js/horizon_simplify.js :: export function simplifyHorizonGroup\(` | OK |
| `js/horizon_simplify.js :: export const HZ_SIMPLIFY_VERSION\s*=\s*'hz-simplify\/1'` | OK |
| `js/horizon_policy.js :: export function horizonSimplifyRings\(` | OK |
| `js/horizon_city.js :: lite2` | OK |
| `js/horizon_worker.js :: simplifyHorizonGroup` | OK |

Follow-up **NX207** must sweep the synchronized water+sky+HLOD budget, protected core overview, allocations and whole-ring residency on target hardware. This task does not open the existing RING_BUDGET or certify unsampled viewpoints/phones. Core overview and authored landmark silhouettes intentionally remain unchanged.

## NX174 (2026-11-12)

- Với HLOD vertex soup, đánh dấu cả tam giác khi có bất kỳ đỉnh core/landmark; sao chép nguyên byte vị trí, normal có dấu, màu và cờ. Chỉ đơn giản hóa sau khi gộp trong worker, giữ nguyên header/offset để luồng chính không thấy tam giác nguồn.
- Hull mái theo bin chiều cao kết hợp váy kín có đỉnh chôn dưới nền giảm tam giác tường mà không để mái lơ lửng. Dùng sphere nguồn cộng biên sai số cho culling; lấy sphere của đỉnh chôn sẽ kéo nhóm khuất vào lượt vẽ và có thể tăng số tam giác thực gửi GPU.
- Mặt phẳng thấp đã có đường trong land raster có thể bỏ trong biên 3 m; giữ cầu và mặt đất cao. Kiểm độc lập chiều cao mép trên theo sector, cả khoảng trống, cùng dữ liệu thật và hash flag-off; không dùng chỉ số tam giác giảm để kết luận ngân sách toàn cảnh đã đạt.
- Cờ thử T1 phải qua qaAllowed; T0 mặc định bật, T1/T2M chỉ lite2, T2/T3 giữ nguyên. Báo cáo riêng số đo Metal, lỗi base/env và ngân sách cũ; NX207 còn phải đo lại toàn bộ môi trường.

STATUS: GO
