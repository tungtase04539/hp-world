# SC05 — Cờ, trang trí 20/11 và cửa sổ trang trí

Pinned base and initial HEAD: `f834b6a15c7fbc7eaadc3244f4fbf4fa853581d2`. Branch: `mac/SC05`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/SC05`. The local stale branch ref was never used as a diff target.

The three schools factories/adapters and bilingual content are implemented. SC05's 13 tests pass in three runs and plain Node mode, but this deliverable is **NO-GO**: the publication content checker adds 11 unresolved source-flow findings for the required caller-table banner renderer. Its supporting checker/policy paths are read-only and outside WRITE_SET. No baseline or policy was relaxed.

## Consumer API

- `schoolDecorOn(nowMs, ceremonyTable)` delegates to NQ06. `createDecorWindow({table: ceremonyTable, now, search, flagOn, onChange, doc})` returns `on/evaluate/tick/stats/dispose/rejected`. Pass a `parseCeremonyTable` result. Overrides are parsed by NQ06 and gated by `flagOn`; normal decoration dates always come from that table. Tick deadlines use the earlier shared next-change edge or one minute. There are no timers or import-time browser/time reads.
- `createFlagLayer({tier, table: decorTable, capacity=64, createCanvas})` returns `group/setInstances/setTime/stats/dispose`. Inputs are `{id,x,y=0,z,th,h=9}`; time is seconds. One cloth uniform serves all instances. T0 has poles only.
- `createDecorLayer({tier, table: decorTable, lang='vi', capacity=64, createCanvas, fontSet})` returns `group/setGates/setOn/on/ready/stats/dispose`. Inputs are `{id,x,z,th,w,h=3.2,y=0}`; first duplicate wins and `thptnq` is omitted. Yaw matches world +Y rotation. Banner centre is 0.2 m above the supplied gate height; side runs remain 8 m as gate width varies. All supplied dimensions/coordinates are checked before changing live buffers.
- Callers load `content/schools/decor.json` and pass it as `decorTable`; modules fetch no data. Capacity grows by doubling instance buffers, while geometry/material/texture objects are reused. Visibility toggles only change visibility/counts. Methods ignore updates after disposal; disposals are idempotent.
- `ready` resolves true after one font repaint upon observing a loaded 700 Be Vietnam Pro face covering all U+1EA0–1EF9; it resolves false if disposed first. Fallback `check()` is never trusted. The Vietnamese label is requested even in English mode so the required subset loads; displayed text still follows `lang`. A failed/missing font set leaves readiness pending until a qualifying face or disposal.

## TASK and acceptance A0–A5

- TASK 1–4: implemented within the six permitted files. Canvas-only textures, two city-wide decoration meshes, one/two flag meshes by TIER, shader wind, fixed resident-resource toggles, and the NQ06 wall-clock adapter are covered by tests. No LM registry entry or integration hook was changed.
- TASK 5 / a–k: PASS for the specified SC05 tests: G3 seeded/edge parity, inert wall-clock imports, throttling/overrides/listener cleanup, every tier and N=1/10/60, stable UUIDs and zero geometry-attribute writes below capacity, mip budgets, one wind uniform, verified Vietnamese font readiness, zero new JS/content/brand findings, landmark names and cost. Extra checks cover atomic invalid-input handling, 2→8 capacity growth, resource disposal, yaw/width transforms and English font loading.
- A0: PASS for all 15 pinned-base source REQUIRES/REQUIRES_NOT gates; `requires.json`. NQ06 merge `98f914a18` is an ancestor. Per the Mac source-only recheck instruction, the host REQUIRES_LOG is N/A; `final_gate.log` was never read.
- A1: FAIL for the required checker follow-up. All 11 initial census hits are classified in `census-classification.txt`; no census/fixture row was edited. The later owned content check proves that `tools/source_text_context.mjs:327` cannot resolve the required injected-table normalization, and `tools/build_pages.mjs:352` rejects the unresolved signage. Those paths are outside WRITE_SET. See `owned-content-policy.json` and its minimal reproducer.
- A2: PASS. The first test failed on base with `decor must be on at 13/11 00:00 VN` and `false !== true`, not an import/syntax/missing-content error. `base-red.tap` precedes implementation; `base-red-current.tap` replays the final test on detached pinned base. `red-proof.json` records no skip/TODO. Final runs: final.tap 13/0/0/0; final-2.tap 13/0/0/0; final-3.tap 13/0/0/0; plain.tap 13/0/0/0 (pass/fail/skip/TODO). The additional English subset witness is `font-en-red.tap`.
- A3: FAIL for the 11 owned publication-content findings. The prescribed eight-file regression is 81 pass/1 inherited fail/0 skip/0 TODO, exit 1 (`regress-final.tap`); pinned base reproduces the same NX131 assertion at line 238 (`base-nx131.tap`). Content audit and brand audit exit 0. Global JS audit exits 1 on both trees with identical 9,149 findings; only inventory file count changes from 923 to 926, and the three new modules have zero findings. The publication audit exits 1 on both, but grows from 1950 to 1961 errors, all additions in `js/schools/decor.js`. These additions are owned, not base/env. The selected run uses 357/1597 files with `full=false`; no full suite ran. The prescribed invocation hit its 2,700-second watchdog during v2_features.test.js (exit 124) after 348 completed files. The official selector runTests export then reran the interrupted file and remaining eight files from their starts: 41 pass/0 fail/0 skip/0 TODO, exit 0. selection-coverage.json proves unique coverage of all 357 files without counting the partial interrupted file.
- A4: PASS for CPU artifacts: `budget.json` has 12 tier×N rows; `window.json` has 2,000 LCG(2011) matches and the six requested 2026/2027 edges; `cost.json` has 100,000-tick runs of 0.800/1.394/0.922 ms against 200 ms. All five Provides regexes pass (`provides.json`) and public behaviour passes SC05 tests. GPU, diag and waterbfs: N/A; integration belongs to SC07 and GPU/visual acceptance to SC08.
- A5: six changed files, all in WRITE_SET, no incidental files; `scope.json` and `diff-stat.txt`. `git diff --check` is clean. The final checklist `self_review.md` retains FAIL for A1/A3 and therefore forbids GO.

## Commands and exits

Every long command uses `node "$E/deadline.mjs" <seconds> ...`. This detached-child watchdog verifies ancestry and cwd before signaling owned process groups, sends SIGTERM at the limit and allows SIGKILL two seconds later, with exit 124 for a deadline. The NQ06.md exact helper source was not among the supplied attachments or tracked checkout, so the required mechanics were implemented locally with the binding host ownership checks.

| Command (watchdog seconds) | Exit | Evidence |
|---|---:|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc05_decor.test.mjs` (600), base then candidate | 1 expected / 0 ×3 | `base-red*.tap`, `final*.tap` |
| `node --test tests/schools/sc05_decor.test.mjs` (600) | 0 | `plain.tap` |
| Prescribed eight-file regression with register and concurrency 1 (1500) | 1 base/env | `regress-final.tap`, `base-nx131.tap` |
| `node tools/check_i18n_content.mjs --ci` (300) | 0 | `i18n-content.log` |
| `node tools/check_i18n_js.mjs --ci` (300), candidate and base | 1 / 1 base/env | `i18n-js.log`, `base-i18n-js.log` |
| `node tools/ci_brand_grep.mjs` (300) | 0 | `brand.log` |
| `node tools/pre_c2c_content.mjs` (300), candidate and base | 1 / 1, 11 owned additions | `pre_c2c.json`, `base-pre_c2c.json` |
| Uploaded selector `--base f834b6a15c7fbc7eaadc3244f4fbf4fa853581d2 --json --no-cache` (180) | 0 | `selection.json` |
| Uploaded selector `--base f834b6a15c7fbc7eaadc3244f4fbf4fa853581d2 --run --no-cache` (2700) | 124 | `test-select.log` |
| Official runTests export, nine-file tail (900) | 0 | `test-select-continuation.log` |
| `node "$E/generate-evidence.mjs"` (60) | 0 | budget/window/cost/Provides JSON |

The uploaded selector is `/Users/macstudio/hp-world-work/macq/jobs/SC05/incoming/inputs/box-attach/primer/test_select.mjs`, the MAC_ATTACH mapping for the primer. Exact prescribed regression:

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc05_decor.test.mjs tests/nq/nq06_ceremony.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/a14_phone_icons.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs`.

The original invocation emitted no final TEST_SELECT line. The official nine-file continuation emitted the following actual line; its counts describe that continuation only:

```text
TEST_SELECT pass=41 fail=0 files=9 ms=52173
```

## Selected failures and base/env comparisons

`selected-base-comparison.json` records 24 failures matching the pinned base after normalization of checkout roots, generated scratch/PID fields, elapsed durations and captured-output hashes. Assertions, counts and source locations remain available in the raw logs. Matching failures are **base/env** and are not the reason for this NO-GO. The two NX140 handler-observer cases also failed on base but passed the targeted candidate replay; their original assertion details were not emitted before interruption, so they are recorded separately as base-reproduced/retry-passed rather than asserted to have identical unavailable details. The seeded NX140 RSS-ceiling error matches base.

| Selected file reproducing on pinned base | Failures |
|---|---:|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 |
| `tests/v2/g16a_ingestion.test.mjs` | 1 |
| `tests/v2/i1e_activation.test.mjs` | 1 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 |
| `tests/pages/build_pages.test.mjs` | 2 |
| `tests/pages/glb_parts.test.mjs` | 1 |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 |
| `server/test/i1a_economy.test.js` | 1 |
| `server/test/i1e_internal.test.js` | 1 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 |

The four precommit capture failures came from source provenance reading newly staged content from HEAD (missing decor.json / tracked-blob mismatch). All four cases pass on pinned base and on code commit cec8a5472b4c9e026f1bf06b92c8b8ea16a24acf (base-capture.tap and committed-capture.tap: 4 pass/0 fail/0 skip/0 TODO each). The final report-only amendment preserves every frozen feature/content/test SHA-256 value; the initial failed logs remain unchanged.

The inherited I1e smoke test failed its Linux /proc check and retained two interval fixtures. Exactly those two session-owned PIDs were terminated after fresh ancestry and cwd checks so the selector could continue; the base replay used the same post-failure cleanup. The original failures remain failures. See `selector-owned-tree.json`, `selector-fixture-cleanup.json` and `base-i1e.tap.cleanup.json`. No foreign process or port was signaled or freed. The detached base worktree is removed after comparisons.

## Geometry and texture budgets

These are CPU counts from actual mesh geometries and canvas dimensions, not measured GPU performance. Texture columns combine decoration and flags and are independent of N; the second includes the specified 4/3 mip factor. Bunting tris per school are T3/T2 108, T1 60, T0 36; banner adds 2. Flags are T3 160, T2 96, T1 38 and T0 16 tris per flag. All tier caps pass.

| Tier | N | Decor calls | Decor tris | Flag calls | Flag tris | Texture MiB | With mips MiB |
|---|---:|---:|---:|---:|---:|---:|---:|
| T3 | 1 | 2 | 110 | 2 | 160 | 0.546875 | 0.729167 |
| T3 | 10 | 2 | 1100 | 2 | 1600 | 0.546875 | 0.729167 |
| T3 | 60 | 2 | 6600 | 2 | 9600 | 0.546875 | 0.729167 |
| T2 | 1 | 2 | 110 | 2 | 96 | 0.546875 | 0.729167 |
| T2 | 10 | 2 | 1100 | 2 | 960 | 0.546875 | 0.729167 |
| T2 | 60 | 2 | 6600 | 2 | 5760 | 0.546875 | 0.729167 |
| T1 | 1 | 2 | 62 | 2 | 38 | 0.148438 | 0.197917 |
| T1 | 10 | 2 | 620 | 2 | 380 | 0.148438 | 0.197917 |
| T1 | 60 | 2 | 3720 | 2 | 2280 | 0.148438 | 0.197917 |
| T0 | 1 | 2 | 38 | 1 | 16 | 0.132813 | 0.177083 |
| T0 | 10 | 2 | 380 | 1 | 160 | 0.132813 | 0.177083 |
| T0 | 60 | 2 | 2280 | 1 | 960 | 0.132813 | 0.177083 |

## Risks and remaining work

The publication checker requires a narrowly scoped way to prove externally supplied bilingual canvas text. The current parser has no such data-flow support; the minimal reproducer and all 11 owned findings are retained. The renderer keeps its direct canvas text flow visible; it does not hide calls or add policy exceptions. This follow-up requires files outside this job's write set.

Font/raster appearance, real shader compilation and in-world perf remain integration/SC08 checks. This job uses a fake 2D canvas for deterministic Node coverage and makes no GPU claim. Missing/failed Vietnamese font loading keeps `ready` pending until a qualifying face appears or the layer is disposed. Content shipping and the default-off schools flag belong to SC07; this package performs no fetch or runtime world wiring.

## SC05 (2026-11-14)

Append-ready lesson for the read-only KNOWLEDGE.md: use the one NQ06 calendar for school decoration and throttle steady ticks against its next real-time edge. Keep city-wide decoration to two instanced meshes; encode gate width in the instance matrix so side runs stay eight metres without per-update geometry attributes. Inspect actual loaded Vietnamese font coverage instead of fallback-friendly `fonts.check`, and request that subset in English mode too. Prove publication text-flow compatibility early: a renderer with caller-supplied JSON can satisfy i18n/brand tests while the separate static signage analyser still rejects its unresolved text. Do not alter read-only baselines or disguise the sink to claim GO.

STATUS: NO-GO: A1/A3 new canvas-text findings at tools/build_pages.mjs:352; checker support is outside WRITE_SET
