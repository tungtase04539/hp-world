# NX281 — shared material initialization retry

Date: 2026-11-12. Branch: `mac/NX281`. Base captured before edits:
`1a577891ce34d4a40343cc5f864b4ae3137e0533`.
All base comparisons use this pinned commit. The local moving base ref was not used.
Environment: native macOS arm64, Node v24.22.2; existing dependencies only.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX281` (`OUT` below).

## Change and ownership

Both caches previously retained rejected Promises. `loadMaterialInputs()` and
`sharedMaterialLibrary()` now cache a guarded attempt Promise: rejection clears
only that attempt's cache before consumers observe the original error. The
session also clears its failed profile. An explicit next call can retry; there
is no automatic retry, timer, new import, public argument or runtime dependency.

Failed session initialization disposes its created library and its owned texture
system once. Independent cleanup guards preserve the initialization error and
allow both cleanup operations and the cache reset to finish if a disposer throws.
Supplied textures, wet uniforms and warm callbacks remain borrowed. Successful
Promise/library identity, synchronous profile checks and normal consumer lease
release/disposal behavior stay intact. Successful disposal never resets the cache.

Only `js/gfx/materials/shared.js`, the private test and this report are deliverables.
No authored content, geometry, shader, catalog, residency, default, flag, asset,
consumer, manifest, baseline or KNOWLEDGE.md change is needed.

## A0–A6 evidence

| Item | Result | Evidence in OUT |
| --- | --- | --- |
| A0 rules and contracts | PASS: CLAUDE.md and relevant XB9/XB9FU/I1h knowledge read; no binding APPROACH_NX281.md present; 5/5 Requires and 4/4 Provides regexes match base and final | `a0-contracts.json`, `a6-contracts.json` |
| A1 caller census | PASS: 46/46 original hits and 26/26 protected file hashes unchanged | `caller-census.txt`, `a6-scope-pre-report.json` |
| A2 failing first | PASS: unchanged production yields 2 pass / 12 behavioral fail, exit 1; final yields 14 pass / 0 fail / 0 skip / 0 TODO, exit 0 | `base-production-diff.txt`, `base-red.tap`, `final.tap`, associated `.exit` files |
| A3 focused consumers | PASS: 112 pass / 0 fail / 0 skip / 0 TODO, exit 0 | `focused.log`, `focused.exit` |
| A4 selector | PASS execution/coverage: all 553 selected files completed through verified checkpoints; full=false. Final 111 files: 1,152 pass / 3 matching base failures / 3 skip, exit 1. Broader baseline/platform limits remain documented below | selector logs, `selector-final-coverage.json`, `selection-complete.json` |
| A5 water reachability | PASS: 5/5 destinations reachable, exit 0 | `waterbfs.log`, `water_debug.png` |
| A5 advisory software diagnostic | base/env: base and final exit 1 with the same 7 HTTP 404 console errors; traffic invariant violations 0 on both | `diag-resolver.json`, `diag-base.log`, `diag-final.log`, `diag-comparison.json` |
| A6 brands | PASS: 918 runtime files, 0 hits, 0 stale exceptions, exit 0; validated allowlist; runtime and private-test raw/context scans have 0 hits | `brands-final.json`, `a6-scope-pre-report.json` |
| A6 i18n | base/env: exact command exits 1 on both with 9,600 findings in 918 files; complete output is byte-identical | `i18n-base.log`, `i18n-final.log`, `i18n-comparison.json` |
| A6 hermetic census | PASS: 3 pass / 0 fail / 0 skip / 0 TODO, exit 0, including the staged new test | `census-final.log`, `census-staged.log` |
| A6 scope and whitespace | PASS: exactly the 3 allowed paths; whitespace check exit 0 | `a6-scope-final.json`, staged diff evidence in OUT |
| Mandatory final self-review | PASS for the deliverable; raw baseline/platform limits explicitly retained; commit and cleanup verification recorded with the final review | `self_review.md` maps every TASK/A0–A6 item |

The dependency log gate belongs to trusted admission. Supplied planning evidence
is `log:3099: NOIBO_MERGED XB9FU 3a960161 05:19`; no local final_gate.log is
present and no marker was created or altered.

## Commands and acceptance gates

Every long command used the supplied `OUT/deadline.mjs` helper through `dl`.
No full suite was run.

```sh
# A1, exit 0
dl 60 git grep -n -E 'materials/shared\.js|sharedMaterialLibrary|loadMaterialInputs|landmarkCapacities|landmarkRows' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'
# A2, identical command before/after production changes; exits 1 / 0
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx281_shared_retry.test.mjs
# A3, exit 0
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_x0epub2_consumer.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb9_shared.test.mjs tests/v2/i1h_constructors.test.mjs tests/v2/i1h_materials.test.mjs tests/v2/i1h_recovery.test.mjs tests/v2/kf1c_rare.test.mjs tests/v2/i1e_proof.test.mjs
# A4 JSON was inspected before running: full=false, 553/1508 selected; exit 0
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
# A5, final/base diagnostic exits 1 / 1; water exit 0
dl 900 node tools/diag.mjs --software --quality lite --port "$PORT"
dl 180 node tools/waterbfs.mjs
# A6, exits 0 / 1 / 0
dl 180 node tools/ci_brand_grep.mjs --json
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs
```

The diagnostic used job-owned loopback HTTP servers with OS-assigned ports, one
software browser at a time, existing CHROME_PATH/PW_PATH, and blocked external
requests. Servers and browsers closed after each run. These checks provide no
GPU, performance, look, physical-phone or Gate B approval.

## Selector environment controls

The initial exact selector command stalled after three existing watchdog tests
failed on missing `/proc`; their detached children and timers survived the
failed assertions. The same isolated base tests reproduced the failure/hang.
The initial selector and base comparison were terminated with exit 143; their
logs and exact owned-process cleanup evidence remain in OUT. A bounded base
rerun also demonstrated that `--test-timeout=15000` did not close those leftover
handles (outer deadline exit 124).

The selector rerun keeps its file selection, concurrency, assertions and tool
source unchanged. An external preload adds the supported Node
`--test-force-exit` flag to the affected root group, so it exits after all tests
finish. The three `/proc` failures remain failures. The v2 I1e smoke-child test
then reproduced another `/proc` failure/hang on both checkouts. That attempt was
stopped with exit 143, its completed 130-file root group retained, and all 423
remaining files restarted through the selector's unchanged exported `runTests`
function. The same exit adapter applies to v2. After v2, pages and miscellaneous
groups completed, the 235-file server group was moved to a fresh bounded run
before the prior command's deadline. Its partial results were discarded and
the whole server group repeated. The final coverage record retains 318
completed files and 235 server files, exactly the original 553-file selection.
A later serial-run checkpoint observes the direct file child of the Node
runner under `--test-concurrency=1`: 124 prior server files have returned, while
the active file and all later files are repeated in full. This retains 442
completed files and runs the final 111. The checkpoint records the runner/file
PIDs, ordered manifests, observation time and prior log SHA256. Coverage is
checked against the original complete selection; no active file or selected
assertion is omitted.
The preload records only watchdog/smoke child PIDs and ownership for cleanup.
A2 and A3 ran without this adapter. Details: `selector-mac-preload.mjs`, `selector-run.log`,
`selector-initial-stop.json`, `base-selected-initial.log`,
`base-watchdog-bounded.log`, `base-watchdog-force-exit.log`,
`watchdog-owned.jsonl`, `watchdog-cleanup.jsonl`, `selector-v2-stop.json`,
`base-i1e-activation-forced.log`, `resume-selected.mjs`,
`selector-resume-coverage.json`, `selector-server-coverage.json`,
`selector-server-stop.json`, `server-file-checkpoint.mjs`,
`selector-final-coverage.json`, `selector-file-stop.json`, `selector-last.log`.

The unchanged selector reporter emitted this literal final line:

```text
TEST_SELECT pass=1152 fail=3 files=111 ms=1418706 skip=3
```

This line describes the last 111 files. The coverage manifest retains the other
442 completed files, including the 124 completed files from the serial server
prefix. Together they cover the original 553 selected files exactly; no full
suite was run. The earlier complete 318-file groups reported 4,051 pass,
43 baseline/platform failures and 16 skips. The serial prefix retains the
2 matching base failures and the native abort described below. No aggregate
TEST_SELECT line was fabricated for the interrupted runs.

Exact command/exit mapping for all runs and base controls is in
`validation_commands.md` in OUT. The continuation commands use the original
selection JSON, unchanged selector `runTests()` implementation and original
concurrency plan, each under `dl 1800`. The final coverage check is
`selection-complete.json` (`allCovered:true`, `covered:553`, `full:false`).

## Base/env comparisons and limits

Every failing file in the completed 318-file selection was run on a detached
copy of the pinned base. The main evidence is `inherited-comparison.json` and
the following base logs; all original outcomes are retained.

| Read-only failing files | Base evidence and finding |
| --- | --- |
| `a10_lm_night`, `gfx_xb5bsl_slices`, `world1_ridge_dragons` | `base-a10.log`, `base-slices.log`, `base-nx87-ridge.log`: identical actual geometry/dispatch SHA256 values and expected-pin mismatches; see `inherited-hash-comparison.json` |
| `fix2fu_watchdog`, `v2/i1e_activation` | `base-watchdog-force-exit.log`, `base-i1e-activation-forced.log`: same missing `/proc` errors and leftover-handle behavior |
| `gfx_xb2c_health_world_t1`, `gfx_xb2c_health_world_t3` | `base-health-tests.log`, `base-health/world/*/health.json`: identical missing asset path/status sets; candidate T3 `post_frames` timeout also occurs on base; base additionally hits T1 `post_frames` and T3 `snapshot` deadlines |
| `nx86_mackit_negative_fixture` | `base-nx86.log`: same missing native `prctl` symbol in the process supervisor |
| `nx87_overlap_fixture_contract` | `base-nx87-ridge.log`: same 1-second `ps` observation timeout; the base run fails earlier than mutation enumeration. A separate replay of the three named mutation controls passes 4/4 (`base-nx87-targeted.log`), so this is a load-sensitive observer failure, not an identical set of failing subcases |
| `v2/g16a_ingestion`, `v2/nx46_so_release_metadata` | `base-g16a-g17b.log`, `base-v2-lifecycle.log`: same generated `content/v2/so16/art.json` mismatch |
| `v2/g17b_cups_tab_dom` | `base-g16a-g17b.log`: same flag-off layout assertion, at 390 px night on base; candidate fails day subcases. A second base run passes. This is a variable baseline DOM failure; exact failing size/theme sets are not claimed identical |
| `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime`, `v2/nx76_phone_fixture_ownership` | `base-v2-lifecycle.log`: same unsupported-Darwin/Linux-supervisor, startup-hold and session-startup failures; the base also fails an additional negative-control case |
| `pages/build_pages`, `pages/glb_parts`, `pages/nx83_release_fixture_lifetime` | `base-pages.log`: all 6 candidate failures reproduce, including unavailable release inputs, the mocked authentication gate and fixture lifetime controls; no deployment was performed |
| `i18n/nx131_js_scan` | `base-selected-other.log`: same version:1 inventory coverage assertion fails |
| `server/test/i1a_economy`, `server/test/i1e_internal` | `base-selected-server.log`: the same missing `/work` restart directory and `/proc/self/task/.../children` failures after restoring read-only links to the checkout's existing installed dependencies |
| `server/test/nx140_gateway_seq_fuzz` | `base-nx140.log`: all 3 fail on the pinned base; the valid sequence has the same `child-rss-ceiling` / `resource-baseline` diagnosis, with no recorded handler, unhandled-rejection, uncaught-exception or logger faults |

One `server/test/jobs4_flag.test.js` process aborted inside native V8 with
`Check failed: end > addr`, in `ThreadIsolation`/`UnregisterWasmAllocation`.
The paired base run and 5 fixed base replays all pass; this is **not** classified
as an identical base/env failure. A candidate replay also passes, and its
module-load observation records 717 loaded modules, the real test file loaded,
and `shared.js` never loaded. The original native abort remains an explicit
platform observation; no VM workaround or server change is included.
Evidence: `jobs4-native-control.json`, `base-jobs4-{1..5}.log`,
`candidate-jobs4-observed.log`, `jobs4-load-observation.jsonl`.

The detached base initially lacked ignored dependency links. Before using the
server comparisons, it received read-only links to this worktree's existing
`server/node_modules` and `tools/qa/node_modules`; no dependency was installed.
The incomplete first comparison is retained separately as
`base-selected-server-before-dependency-links.log` and is not used to bless
missing-package failures.

No assertion, pin, fixture or baseline was edited to turn these checks green.
The Mac rule makes the verdict concern this deliverable and its new tests;
A2 and A3 are fully green. The variable DOM/observer cases above remain
explicit limits, rather than claims of a clean broad suite. Linux CI will
rerun the selection after merge.

## Contracts, fingerprints and census

All four Provides are tested as parser regexes and behavior: shared session
recovery/identity/leases, controlled input recovery/memoization, shipped landmark
row selection, and desktop/phone capacities across T0/T1/T2M/T2/T3. The private
test uses query-isolated modules, local controlled fetch responses and controlled
resource factories around the real library, pools and leases. There is no real
HTTP or download in the new tests.

All 35 runtime string/template spans remain byte-identical and ordered; their
serialized SHA256 is `2e3e3d955f8af708c1615d17dddb56dc53e7f3032653c375b160696cb7fa2a0f`.
Both landmark helper bodies are byte-identical. The four source-message manifest
pins and the i18n baseline remain unchanged.

The 46 census hits are classified individually in the scope evidence: 3 browser
fixture references, 25 test/assertion references, 4 collectible-test local-name
collisions, 1 i18n inventory row, 9 QA consumer references and 4 message pins.
The three read-only runtime consumers retain their hashes and shared leases.
The cache-symbol search has only 5 base hits, all private to shared.js.
Additional `attempt`, `lib`, `textures` and `ownsTextures` occurrences are local
initialization/ownership bookkeeping; their scoped search is saved in
`changed-private-symbols.txt`. No new public symbol or runtime message was added.

| File/hash | SHA256 |
| --- | --- |
| Base shared.js | `1f59e6b0e7096b853c47f73d84c8e691ed9bb3a709c386cf0bce0e01899ba93a` |
| Final shared.js | `03fb8ed8694b274925fc667fe45537efab9cf42171eb1fe72a571764db692f24` |
| New private test, unchanged since base-red | `415adae9c38ad092e0ea14b0db1b09c421950c80ee1edeeafe8aa63a16fb4766` |
| Base/final complete i18n output | `d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671` |

## NX281 (2026-11-12)

Memoize the handled attempt Promise itself to preserve concurrent identity.
Clear rejected cache entries using an attempt-identity guard before rethrowing
the original error. Keep failed-attempt cleanup separate from successful shared
lease disposal, and isolate each owned disposer so cleanup errors cannot hide
the cause or prevent a retry. Exercise recovery immediately from a rejection
callback, and keep borrowed-resource counters in failure controls.

The new private test was written at 14:24:44 UTC, before the production edit
at 14:26:18 UTC. Production code remained frozen through validation, well
before the T+120 feature cutoff. Only the 3 allowed files are committed on the
owned branch, with the required author trailer. The detached base is removed
after comparisons; no push, deployment, installation or child agent is used.

The GO verdict covers the failed-initialization retry/resource contract and
its fully passing A2/A3 acceptance tests. The broad selection retains the
baseline/platform failures, variable observer/DOM subcases and the one
unreproduced native abort exactly as reported above.

STATUS: GO
