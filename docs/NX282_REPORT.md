# NX282 report

SSR capture now invalidates the sole history target before allocation, resize, rectangle mutation or drawing. History texture/camera uniforms and the capture counter are published after drawing and caller-target restoration both succeed. A failed capture stays invalid; the next successful capture recovers.

Pinned base and initial HEAD: `1a577891ce34d4a40343cc5f864b4ae3137e0533`. Branch: `mac/NX282`. No comparison used the local noibo ref. Host: native `darwin/arm64`, Node `v24.22.2`. Job started at 2026-11-12 14:20:46 UTC; feature implementation finished before T+80. No dependencies installed, child agents, push, deployment, release or service restart.

| Artifact | SHA-256 |
|---|---|
| Base `js/gfx/weather/ssr_lite.js` | `2774d17a71ed18c306caa1d534aeacbf2489ed534ed76f5e1025ef94927bc529` |
| Final `js/gfx/weather/ssr_lite.js` | `a4e58587fdc8d423908a92103570f7088023d2d2820e8d1c4b5523ae894aefb0` |
| New regression, identical in red and green runs | `315e15e079657f2d0ce7b168e7509a4e46c2441194bacafb8c87c58b4b96bf63` |
| Unchanged shader/profile/camera setup prefix | `6ff834939a9fee171fbb321dc48aac175797588c4e420043720113d6ae1a664d` |
| Unchanged API/diagnostics/disposal suffix | `e3d53704d9a094992131ab20d32c113e81e478aa5c99bbdb52d797745747c2ad` |

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX282/`. Each long command used the provided `deadline.mjs` helper, with bounded per-file subprocesses for the selector fallback. `session.txt`, `BASE`, and `host.json` retain dispatch identity. Final commit identity is recorded in `commit.txt` and `self_review.md`; it cannot be embedded in its own committed report.

The cause was a flag left true during an in-place history overwrite. Resize can dispose storage before drawing, and a failed render can partly overwrite it. The prior `finally` restored the target pointer but neither invalidated history nor preserved cube-face/mipmap state. A restoration error could also replace the original draw error.

The capture transaction now saves the target and optional active cube face/mipmap, invalidates history, attempts mutation and one full-screen draw, and always attempts restoration. Single errors propagate unchanged. When capture and restoration both fail, the original thrown value retains its identity and existing cause; an extensible thrown object also carries the restoration error in non-enumerable `ssrRestoreError`. Falsy or immutable thrown values still propagate unchanged. No second history target, pass, draw, source import or caller argument was added.

| TASK | Verdict and evidence |
|---|---|
| 1: transactional validity/publication | PASS: invalid before resize/bind/render; failed resize/bind/render/restore leaves validity 0 and counters/uniform publication unchanged; `final.tap`, `runtime.diff`. |
| 2: restore target and subresources/errors | PASS: minimum renderer shape, optional getters independently and together, partial bind failure, default target, simultaneous errors and immutable/falsy errors; `final.tap`. |
| 3: recovery/resources/profile gates | PASS: recovery publishes exact history scales and camera matrices (matrix tolerance only: 1e-12); same-size texture identities preserved; one target/one draw; T3=16, T2=8, QA T2M=4 at half resolution; disabled T2M/T1/T0 and disposed capture are no-ops; disposal events occur once. |
| 4: requested regressions and compatibility | PASS: all required failure injections/recovery/disposal covered; shaders, edge fade, formats, rectangle math, diagnostics, profile logic and caller interfaces preserved. No new camera policy or reflection design. |

| Gate | Command / exit / evidence |
|---|---|
| A0 | Read `CLAUDE.md` and relevant `KNOWLEDGE.md` sections (XB4d, E10, J7/J8 and test guidance); `APPROACH_NX282.md` absent. `dl 60 node "$OUT/contracts.mjs" base` -> 0: REQUIRES 5/5, Provides regexes 2/2; `a0-contracts.log`, `base-contracts.json`. Dependency XB4d log gate uses trusted dispatch evidence `log:2923: NOIBO_MERGED XB4d 1ab7ba3e 01:36`; no admission marker was fabricated or external log modified. |
| A1 | `dl 60 git grep -n -E 'ssr_lite\.js|createSsrLite|historyValid|gfx4d_historyValid|SSR capture needs' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'` -> 0; `a1-census.txt`. Extended searches/classifications: `census-classified.json`, `additional-symbols-classified.json`; no off-allowlist edit needed. |
| A2 red | On unchanged production: `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx282_ssr_history_failure.test.mjs` -> 1: 17 tests, 5 pass, 12 behavioral failures, 0 skips/TODO/cancelled. Required resize redraw fails with actual validity 1 versus expected 0; `base-red.tap`, empty `red-production-unchanged.diff`. |
| A2 green | Identical command and test bytes -> 0: 17/17 pass, 0 fail/skip/TODO/cancelled; `final.tap`, matching `base-red-test.sha256` / `final-test.sha256`. Node's default reporter is spec; the requested `.tap` evidence filenames are retained. |
| A3 | `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb4d_contract.test.mjs` -> 0: 9/9 pass, 0 fail/skip/TODO; `xb4d.tap`. |
| A4 JSON | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache` -> 0; inspected before execution: `full=false`, 358/1508 selected; `selection.json`. Rechecked with the report present: changed=3, full=false, same 358-file selected set (`selection-final.json`, comparison exit 0). |
| A4 run | `dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache` -> 124 (blocked after unrelated fixture cleanup failures). Supplemental grouped run with `--test-timeout 120000 --concurrency 1` also -> 124. All 358 selected files were then attempted through the unchanged selector API with 120-second per-file process deadlines; 3160 pass / 26 failures / 17 existing skips, 9 process caps. Every failing file was compared with detached base; see below and `selected-comparison.json`. |
| A5 diag | `dl 900 node tools/diag.mjs --software --quality lite --port "$PORT"` via job-owned loopback HTTP helper, OS-assigned ports 59231 final / 60552 base -> 1 on both: 7 identical resource 404 console errors. SKIP-advisory, base/env. All reported traffic failure counters are 0 for 74 vehicles/36 walkers on both. `diag-final.log`, `diag-base.log`, `diag-compare.json` (comparison exit 0). Browser/server finally cleanup verified. |
| A5 water | `HPW_DEBUG_DIR="$OUT" dl 180 node tools/waterbfs.mjs` -> 0: 5/5 destinations reachable; `waterbfs.log`, `water_debug.png`. |
| A6 contracts/scope | `dl 60 node "$OUT/contracts.mjs" final` -> 0: REQUIRES 5/5, Provides 2/2 and all 11 protected read-only fingerprints unchanged; `a6-contracts.log`. `runtime-audit.json` confirms unchanged imports/shaders/setup/return API and original literals; one target/quad/draw/increment site each. Final scope/diff checks: `scope-audit.json`, `diff-check.log`, `final-diff-stat.txt`. |
| A6 brands | `dl 180 node tools/ci_brand_grep.mjs --json` -> 0: 918 owner files, 0 hits, 77 allowed, 0 stale. `scanBrandText` / `brandHits` scans all three changed files with 60 validated allowlist entries, comparing base; `changed-brands.json`. No new brands or exceptions. |
| A6 i18n | `dl 300 node tools/check_i18n_js.mjs --ci` -> 1 on final and detached base: exactly 9600 existing findings in 918 files; complete outputs byte-identical (`cmp` -> 0). `i18n.log`, `base-i18n.log`, `i18n-compare.exit`. No new localized literals or baseline edits. |
| A6 census | `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` -> 0: 3/3 pass, 0 fail/skip/TODO. The new test was included through intent-to-add before this check; self-made inline fixtures, no host/history inputs; `e10.tap`. |

The literal aggregate selector line (sum of unchanged selector API per-file results; a killed file contributes one run failure) is:

```text
TEST_SELECT pass=3160 fail=26 files=358 ms=4668777 skip=17
```

`file-selector-current.json` and its per-file logs preserve every result, command group, exit and unchanged-tool summary. The checkpointed current batches used `dl 2100`, `dl 1800`, then `dl 900`; completed files were retained, and an interrupted in-flight file was retried. No full suite was run. The grouped supplemental root batch completed 331 tests: 324 pass, 4 inherited prctl failures, 3 existing skips; the new regression itself has no skips. Original NX87 process-observation failures involved a one-second ps timeout, also observed on base; NX87 passed in the supplemental root batch.

Detached base was created with `dl 180 git worktree add --detach "$OUT/base-worktree" "$BASE"`. Its server/QA dependency directories were linked to the same preinstalled worktree dependencies, without installation (`base-preinstalled-deps.json`). An initial control lacking those links was discarded and retained as `base-first-missing-deps*`. Baseline reruns used `dl 300/600 node "$OUT/selected-files.mjs" base`, the same selector API, preloads, fixtures and per-file caps; only failed selected files were rerun.

| Selected file | Final / base exit | Classification |
|---|---|---|
| `server/test/i1a_economy.test.js` | 1 / 1 | base/env: Linux-only /work temporary directory is absent |
| `server/test/i1e_internal.test.js` | 1 / 1 | base/env: Linux-only /proc process metadata is absent |
| `server/test/nx110_ownership.test.js` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `server/test/nx111_social.test.js` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 / 1 | base/env: identical child-RSS ceiling failure on native arm64 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 / 1 | base/env: identical failed test names and normalized error/actual/expected diagnostics |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 / 1 | base/env: Linux child-subreaper prctl symbol is unavailable |
| `tests/pages/build_pages.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/pages/glb_parts.test.mjs` | 1 / 1 | base/env: identical failed test names and normalized error/actual/expected diagnostics |
| `tests/pages/nx165_publication_recovery.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/pages/rel2_release_blockers.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/v2/g16a_ingestion.test.mjs` | 1 / 1 | base/env: identical failed test names and normalized error/actual/expected diagnostics |
| `tests/v2/i1e_activation.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/v2/nx07_migration_scope.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 / 1 | base/env: identical failed test names and normalized error/actual/expected diagnostics |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 / 1 | base/env: Linux child-subreaper prctl symbol is unavailable |
| `tests/voice_qa/host.test.mjs` | 124 / 124 | base/timeout: same 120-second per-file process cap; incomplete assertions are not claimed |

Comparison normalizes only root paths, process IDs in /proc paths, elapsed test labels and evidence-directory names; failed names and actual/expected diagnostics are retained. Timeouts remain recorded as incomplete runs. They do not imply that later assertions passed. Base/env outcomes do not count against this SSR deliverable under the Mac test rule. The laptop CI reruns the tests on Linux after merge.

The required failing-first scenario used a real PerspectiveCamera and a T2 64x64 capture followed by a 128x64 throwing redraw (`nx282-render`). The error identity is preserved, validity becomes exactly 0, captures stays 1, only one draw completed, and the original target is restored. Recovery makes validity exactly 1 and captures 2, with updated matrices and scale `[0.625, 0.75]` and viewport `[0, 0, 80, 48]`. The same-size sequence keeps the same target and both texture identities.

Scope is exactly `js/gfx/weather/ssr_lite.js`, `tests/gfx_nx282_ssr_history_failure.test.mjs`, `docs/NX282_REPORT.md`. The report copy in the evidence directory is identical. Caller reads `js/gfx/weather/index.js:3,10` and `js/gfx/xb4_install.js:398` need no edits. A1's 7 read-only hits are preserved: `tests/gfx_xb4d_contract.test.mjs:8,44,50,51,52`, `tools/i18n_js_baseline.json:11516`, `tools/qa/gfx/xb4d_probe.html:109`. Extended domain search is 39 base / 94 final hits, with all 14 non-owned rows unchanged; the additional local/builtin/error-name search preserves all 12,522 read-only matches. Every text hit has a path/line and classification in evidence; binary lexical matches are separately classified by path. Historical QA source hashes/URLs and the source guard scanner were not regenerated or changed. `KNOWLEDGE.md` is unchanged; the lesson is below.

These are CPU/stub correctness checks and a software advisory run. No real-GPU, visual, performance, phone or Gate B approval is claimed. The repository i18n findings, 7 advisory resource 404s, selected-file failures and process caps are retained as explicit inherited/environment limits. No off-allowlist fix, threshold relaxation, fixture-row edit or historical evidence regeneration was made.

## NX282 (2026-11-12)

A validity flag for a single reusable render target must be cleared before the first possible reallocation or overwrite. Publication belongs after both the draw and restoration succeed. Treat restoration as part of the capture transaction, preserve the primary error when cleanup also fails, and test the warmed-history failure/recovery path as well as the initial capture.

STATUS: GO
