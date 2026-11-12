# NX294 ABBA summary integrity

**NO-GO:** strict validation is implemented and the new regression passes, but two existing caller tests regress. The necessary compatibility change is in read-only `tools/qa/gfx/xb10_perf_golden.mjs`; no scope expansion was made.

BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213`. Branch: `mac/NX294`.
Dispatch/report date: 2026-11-12; native arm64 CPU execution crossed local midnight.
Worktree: `/Users/macstudio/hp-world-work/macq/wt/NX294`.
OUT: `/Users/macstudio/hp-world-work/jobs-out/NX294`.

## Behavior and boundary

The base grouped by a delimiter-joined viewport/view/pair key, then accepted two finite A values and two finite B values. It did not verify unique slots, the ABBA schedule or compatible metadata. A duplicate A slot therefore produced a complete numeric delta; `base-duplicate-result.json` records medianDelta 10.

Only `pairedSummary` and two private validation helpers changed in the library. Every supplied pair/run must be a finite nonnegative number; every row must have an integer order 0..3 and the matching ABBA side. Unique valid slots also guarantee no more than two members per side. Contradictions throw `ERR_ABBA_INTEGRITY`, carrying pair/viewport/view in both the message and error properties. Consistent incomplete groups retain empty byView entries and contribute no delta. Internal tuple keys avoid delimiter collisions; ambiguous public viewport/view keys are rejected. Pair/cell ordering makes calculations and delta arrays independent of capture-array order.

Phase, GPU, TIER, profile, profileSource and targetFps must have consistent presence and exact `String()` values across the corpus because overall combines its cells. Viewport/view permit multiple cells, require consistent presence, and normalize by `String()`. Legacy optional metadata omitted everywhere remains valid. Supplied renderScale must be a finite number greater than zero; it can vary between rows and may be absent. Measurement filtering remains `Number.isFinite`, without coercing null, missing or string timings. CSV string parsing is unchanged and callers retain responsibility for numeric conversion. Summary shape, signConsistency, equal pair weighting, invalidRows and timingVerdict:null remain intact; software captures retain counters and omit timing deltas.

The read-only golden runner violates these new input rules in its failure paths:

| Location | Existing behavior | Result with strict validation |
| --- | --- | --- |
| `tools/qa/gfx/xb10_perf_golden.mjs:238` | save() computes pairedSummary before writing windows.json | A validation error prevents the updated failure evidence being persisted. |
| `tools/qa/gfx/xb10_perf_golden.mjs:241` and `:254` | failedCell adds a row with run:'boot', no pair/order and incomplete metadata | `invalid run (pair=undefined, viewport=640x360, view=C1_main_walk)`. |
| `tools/qa/gfx/xb10_perf_golden.mjs:275` | Measurement catch adds a failure row omitting GPU/profileSource | `incompatible GPU (pair=0, viewport=640x360, view=C1_main_walk)`. |

`tests/gfx_xb10ardy_street.test.mjs` passes 23/23 on BASE and fails two cases on final, including a repeat without the cleanup observer:

- `GBRc actual CLIs: boot rejection retained as FAILED cell; invalid perf flag rejected before launch`
- `GBRc missing injected fact entry: post-boot count/perf failures retain the cell and never use a live fallback`

The caller must separate failure placeholders from ABBA measurement input and persist failure evidence even when summary validation throws. Accepting these placeholders inside the validator would waive the supplied-identifier and partial-identity rules. The caller is outside WRITE_SET, so this dependency remains unresolved. Evidence: `caller-boundary.json`, `caller-failure-stderr.log`, `caller-failure-proof.tap`, `base-xb10ardy-street.tap`, `final-xb10ardy-without-observer.tap`.

## A0: admission and inputs

The initial HEAD was captured/exported as BASE and matched the pinned SHA. The branch was clean. The trusted tar hash and regular-file entry types were checked before extraction into OUT/input. Manifest validation and baseline REQUIRES both exited 0 (`a0.json`, `inputs.log`, `contracts.log`, `bootstrap.json`). No evidence.tar.gz was unpacked.

The hash-verified facts.json contains dependency evidence `NOIBO_MERGED X0b 4799cf58 15:25`; the required regex matches that supplied evidence. Admission itself belongs to the trusted depsd/precheck/final_gate process. No marker was synthesized. All three baseline REQUIRES passed: pairedSummary export, CSV_HEADER declaration and the software-summary regression name. Final Provides also passed.

Commands used throughout, from the implementation worktree unless explicitly marked as the detached base control:

```sh
set -o pipefail
export BASE=fc37caa1416af6a7da853d462802d1da7e5f7213
export OUT=/Users/macstudio/hp-world-work/jobs-out/NX294
export INPUT="$OUT/input"
export SELECTOR="$INPUT/test_select.mjs"
node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"
```

## A1–A2: red, final and classified checks

The new test was written first while the library was untouched. The first named duplicate-slot assertion failed with “Missing expected exception”; this was a behavioral failure, not an import/setup/timeout/skip failure. Base: 15 tests, 3 pass, 12 fail, 0 skipped/cancelled/TODO, exit 1. The original library diff was empty (`base-source.diff`, `base-red.json`, `base-test.diff`, `base-red.tap`).

Final: the identical test file passes 15/15, exit 0, with no skips/cancellations/TODO. Its SHA-256 is `f6727467622c4a24a03b2d47ec92d950e88c53e511bfeeb444306e6d4996065a` on both runs (`final.json`, `final.tap`). The exact default-reporter commands were also run and their output retained; explicit TAP reporter runs generated the .tap evidence.

```sh
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx294_abba_integrity.test.mjs
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 --test-reporter=tap tests/qa/nx294_abba_integrity.test.mjs
node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions
node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references
node "$INPUT/deadline.mjs" 60 node "$OUT/base-parity.mjs"
```

Coverage includes all 24 input permutations, all 24 slot assignments, duplicate/drop/missing/out-of-range cells, metadata mismatch and partial presence, public-key collisions, two viewports and multiple views, finite/invalid optional measurements, strict CSV numeric ownership, renderScale changes, software/mixed-validity captures, positive/negative/zero sign consistency and five valid ABBA pairs. Every capture prefix 1..20 succeeds. A separate exact-source BASE import proves every prefix and the weighted multi-view fixture deep-equal BASE, including pair means and medians (`base-parity.json`, exit 0). Prefix/suffix comparison proves every other export and median helper is byte unchanged.

Classified regressions: exit 1, 134 tests total, 132 pass, 2 fail, no skips. The two counts are the NX20 g5b subtest and its parent, caused by the same geometry floating-point comparison on BASE (`base-nx20.tap`, exit 1: 26 tests, 24 pass, 2 fail). This is base/env, not the NO-GO reason. E10 census passed all three cases and includes the intent-to-add new test. Hygiene passed 87/87 with zero findings/stale allowances and syntax concurrency 4. The CPU XB10a bundle fixture and existing gfx_perf_gate/lean_hud tests passed. Source/reference checks passed for 20 read-only files, exit 0 (`references.log`).

## A3: bounded selection and attribution

The staged selector is byte-identical to the mandated canonical primer (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`; `selector-hash.json`). The plan was inspected before execution: full=false, 96/1524 files. The final report plan was checked again. No full suite was run and no selected file was dropped.

```sh
node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fc37caa1416af6a7da853d462802d1da7e5f7213 --run --no-cache --concurrency 1
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fc37caa1416af6a7da853d462802d1da7e5f7213 --run --no-cache --concurrency 1 --test-timeout 30000
node "$INPUT/deadline.mjs" 2400 node "$OUT/run-selected-files.mjs"
```

Literal canonical selector line:

```text
TEST_SELECT_INFO base=fc37caa1416af6a7da853d462802d1da7e5f7213 changed=3 selected=96/1524 full=no graph_ms=1488 parsed=4617 reparsed=4617
```

The native batch stalls after the three Linux /proc watchdog failures, including with Node's test timeout. Both batch attempts were stopped through their verified owned deadline PIDs, exit 1; base watchdog controls reproduce all three ENOENT failures and the hang (outer exit 124). All 96 selected files were then run individually using the primer's planRuns loader/cwd, concurrency 1, a 900-second child bound and a 45-second bound for the already-proven watchdog hang. `selected-results.json` preserves every exact invocation, exit/signal and log. Cleanup observes spawned descendants, verifies PID/start/cwd ownership, and reaps only this job's fixtures; it does not change assertions or test results. Early watchdog orphan cleanup and stopped runner identities are retained separately in OUT.

The complete replay attempted 96/96 files (96 runs), exit 1. 94 runs emitted complete TAP summaries: 1119 tests, 1083 pass, 19 fail, 17 inherited skips, 0 cancelled and 0 TODO. Bounded partial runs are reported separately rather than fabricated into a completed count: `tests/fix2fu_watchdog.test.mjs`: 0 observed passes and 3 observed failures, without a final footer; `tests/v2/i1e_activation.test.mjs`: 10 observed passes and 1 observed failures, without a final footer. The new 15-case file passes in the selected replay. Every cleanup invocation exited 0.

All selected failures, including base controls:

| Selected file | Classification | Observed failure | Exact-file base evidence |
| --- | --- | --- | --- |
| `tests/cityx_traffic_data.test.mjs` | base/env | Float32/geometry equality | base-cityx-traffic.tap (exit 1) |
| `tests/fix2fu_watchdog.test.mjs` | base/env | Three missing /proc failures followed by a hang | base-watchdog.tap and base-watchdog-bounded.tap (exit 124) |
| `tests/gfx_xb10ardy_street.test.mjs` | NEW; NO-GO | Two FAILED-cell persistence regressions; BASE 23/23, final 21/23 | base-xb10ardy-street.tap (exit 0); final-xb10ardy-without-observer.tap (exit 1) |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | base/env | Imported CITYX geometry failure plus the original consumer assertion | base-nx78-nx86.tap (exit 1) |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env | Four Linux prctl supervisor failures | base-nx78-nx86.tap (exit 1) |
| `tests/pages/build_pages.test.mjs` | base/env | Two unchanged source-context/build policy failures | base-pages-build.tap (exit 1) |
| `tests/v2/g16a_ingestion.test.mjs` | base/env | Generated content/v2/so16/art.json reproducibility assertion | base-g16a.tap (exit 1) |
| `tests/v2/i1e_activation.test.mjs` | base/env | Missing /proc in the detached-child cleanup test, then a hang | base-i1e.tap (exit 124) |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env | Two migration controls require the Linux /proc/prctl supervisor | base-nx07.tap (exit 1; same preinstalled server dependencies) |
| `tests/v2/nx46_so_release_metadata.test.mjs` | base/env | Generated content/v2/so16/art.json reproducibility assertion | base-nx46-nx75.tap (exit 1) |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env | Four lifetime controls require the Linux supervisor/startup fixture | base-nx46-nx75.tap (exit 1) |

`failure-attribution.json` compares each base/env failure's name and error body, normalizing only checkout paths and diagnostic durations: 21 matched base/env cases and two new caller cases. The NX07 base control reused the implementation's preinstalled server modules through an owned symlink after require.resolve confirmed identical resolution; its initial missing-dependency control is retained separately (`base-dependencies.json`). Nothing was installed.

Inherited skips contribute no NX294 coverage:

- `tests/ai/ds_pano_ab.test.mjs`: 8 inherited skips; không có python+Pillow.
- `tests/gfx_xb2b_core_coverage.test.mjs`: 5 inherited skips; ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory.
- `tests/gfx_xb2b_street_night.test.mjs`: 1 inherited skips; ENV: set XB2B_STREET_NIGHT_OUT for the serial Chromium street gate.
- `tests/gfx_xb3rfu_guards.test.mjs`: 1 inherited skips; No cityx path under js/gfx/kits; XB8b2 roof capacity is outside --check..
- `tests/ring_prep_final_data.test.mjs`: 1 inherited skips; R0_OV not set.
- `tests/ring_prep_osm_data.test.mjs`: 1 inherited skips; R0_ATTACH not set.

## A4: scope, references, brands and limits

Only these regular files changed: `tools/qa/gfx/perf_gate_lib.mjs`, `tests/qa/nx294_abba_integrity.test.mjs`, `docs/NX294_REPORT.md`. There are no incidental or untracked repository paths. Gate-B capture/probe/bundle runners, existing test names/assertions/fixtures, production files, configuration and KNOWLEDGE.md remain unchanged. The temporary detached BASE worktree was used only for bounded exact-file controls and removed afterward.

```sh
node "$INPUT/deadline.mjs" 180 node "$OUT/extended-references.mjs"
node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"
node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"
node "$INPUT/deadline.mjs" 120 node "$OUT/verify-final.mjs"
```

Final scope/Provides, syntax and whitespace checks pass (exit 0). `scanBrandText` for the changed modules and `brandHits` for this report use the repository's validated allowlist and report zero hits. Evidence: `final-checks.json`, `brand-scan.json`, `diff-stat.txt`, `final-audit.log`. Original classification remains in input/references.md; an extended baseline git grep -n -F audit covers all added implementation/test literals, new helper names, test names and new file paths: 101 queries, 15854 classified path:line hits, no new external symbol contract (`extended-references.json` and `.log`, exit 0). Literal/private-name reuses are read-only and do not introduce callers; the complete selected plan includes transitive caller tests.

No network, install, browser capture, real GPU run, push, deploy or release was performed. Deploy-related selected tests use their existing local stub. Diag/GPU evidence is N/A because no world/rendering code changed. These CPU fixtures do not establish a performance certificate, scene speedup or historical CI root cause. The two new caller regressions are the decisive limitation; inherited base/env failures alone do not determine status. Final task-by-task review is in OUT/self_review.md. Code and both reports are committed only on the original job branch with the requested Vietnamese message and exact co-author trailer; external shared hooks and signing are disabled for the local commit to avoid unrequested work or key reads.

## NX294 (2026-11-12)

Validate capture integrity before computing paired deltas, while allowing consistent ABBA prefixes to save after each row. Treat renderScale as a window measurement rather than an identity and preserve strict numeric timing filters. Also audit error paths: a runner may append boot sentinels or partial failure records before asking for another summary. A stricter input contract needs the caller to preserve that failure evidence separately. When the necessary caller is explicitly read-only, record the exact boundary and retain NO-GO instead of weakening validation or silently expanding scope.

STATUS: NO-GO: read-only tools/qa/gfx/xb10_perf_golden.mjs emits incompatible failure rows; two caller regressions require an out-of-scope fix
