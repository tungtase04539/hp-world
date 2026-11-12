# XB5bRDY / GBRa — street first readiness

Run date: 2026-11-12 (Mac local time). Host: macOS, native arm64 Node (`host-runtime.txt`); CPU software browser. Branch: `mac/GBRa`. Pinned base and original HEAD: `c1d08989dc68556188ede56d7ba1d6ac28c4b01b`. Implementation commit: `fca14e087a9ee976bcfefa44a25d8e34408a5a77`.

Scheduling, boot fact settlement, coalescing and QA settlement are implemented. All 16 new tests pass. Live planning finishes without cancellation, but the sole live readiness run fails in the unchanged sign-atlas glyph measurement. Required readiness time and its box estimate remain UNMEASURED, so this deliverable is PARTIAL.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/GBRa/`. This document and `GBRa_REPORT.md` in that directory are byte-identical. Acceptance commands and exit codes are retained in `commands.log`; source fingerprints are in `live-source.sha256`, `final-source.sha256` and `contracts.json`. No push, deployment, installation, asset download or child agent was used.

## Implementation

- `yield.js` owns an 8 ms task budget and a mandatory 64-slice cap. Cheap slices resume as microtasks; macrotasks use MessageChannel with a timer fallback. Dispose closes channels and resolves pending scheduler work so stale epochs unwind. The exact place.js import remains once, unchanged.
- Deferred planning keeps a snapshot of its starting facts. Updates coalesce into `pendingFacts`, separate from the visual `pending` owner. A completed plan is accepted before a latest-facts refresh. Returning to the active key removes an obsolete refresh. Later planning retains the visible owner; overlapping visual completion generations cannot retire a newer refresh.
- Deferred boot requires two consecutive equal fact keys and non-null weather/date, or a real 3-second timer after the first update. Restore retries immediately. `bootFactChanges` observes the first two updates independently of the boot gate, including a second update after fallback.
- Frame metrics expose native elapsed times and actual slice/yield/cancellation/coalescing counts. QA `whenSettled({timeoutMs})` includes initial planning, pending facts and visual ownership, with at most 32 timed waiters. Failure, context loss, dispose and waiter timeout reject and clean up the relevant waiters.
- Planner/pass files, slice checkpoints, the 300 ms admission, plan bytes, budgets, assets and other product owners are unchanged.

## A1 — red/green behaviour

`tests/gfx_xb5brdy_ready.test.mjs` was written before production edits. The same file has SHA-256 `6386c011f8f83bd2940353dc6f77d7cba68ed51dd98d41998c0b1bcf9eaeef7d` on base and candidate; `A1-test.sha256` verifies this. The first exact invocation used the default reporter (`base-red-default.log` / `final-exact-after-retry.log`); reruns with `--test-reporter=tap` retain TAP in `base-red.tap` / `final.tap`. No import, setup or test timeout caused a/b/d to fail.

| Witness | Pinned base on this Mac | Candidate | Evidence |
| --- | --- | --- | --- |
| a: facts flip every 5 ms after deferred planning starts | 16 replans; initial plan still needed; fails the no-restart assertion | Initial real plan completes, all passes 3–8 nonzero; 0 cancellations and exactly 1 latest-facts refresh | `base-red.tap`, `final.tap` |
| b: counting timer and 1,024 synthetic slices / 256 ms busy clock | 1,024 macrotasks | 31 macrotasks, below 256/8 + 2×8 = 48; real onSlice count 1,024 | Same TAP files |
| c: unchanged planner/oracle and street guards | Same-Mac oracle is unchanged; one dispatch-tape SHA failure reproduces identically on base | T3/T1 async and sync bytes/SHA/facts/passCounts match; guards 61/62, the same 1 base/env failure | `oracle-parity.json`, `street-guards-final-retry.tap`, `base-street-slices.tap` |
| d: weather appears on update two | 2 replans; fails the single-plan assertion | 1 plan after stable complete facts, 0 cancellations, `bootFactChanges=["weather"]`; passes 3–8 nonzero | `base-red.tap`, `final.tap` |
| e: constant performance clock, 193 slices | Green: 193 macrotasks, longest chain 1 | Green: 3 macrotasks, longest chain 64; both MessageChannel and timer fallback covered | Same TAP files |

A1 final: 13 pass, 0 fail/skip/TODO. Coverage also includes real-time fallback under patched performance/Date clocks, failure and timeout, waiter limits and disposal, context loss and immediate restore, retained visible owners, pending visual owners and QA gating. Renderer-free a/d assert completion/pass counts rather than renderer readiness.

`gfx_xb5brdy_boot.test.mjs` adds three regressions: a second update after timer fallback still names date/weather, and mutable caller date/events/lunar data cannot change an active plan's starting snapshot; and restore immediately retries a failed later refresh, retaining the old visible owner until successful completion. The original two fail on base for missing behaviour. The third exposes a later failed refresh whose key prevented restore from retrying: pre-fix candidate reports two attempts instead of three (`retry-before-fix.tap`). The corrected planning catch restores the last accepted fact key before exposing failure. Final tests pass (`final-boot-retry.tap`); the final file is also replayed against pristine base (`base-boot-final.tap`).

## A2 — same-Mac oracle

Both exact commands exited 0. `oracle-parity.mjs` asserts bytes, SHA-256, facts and passCounts equality, and the unchanged 300 ms maximum slice admission. The oracle retains its own setImmediate yield; runtime scheduling does not affect it.

| Profile | Bytes, async = sync | SHA-256, async = sync | Async busy ms | Async slices | Max slice ms | Async / sync elapsed ms |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| T3 | 115,464,937 | `113f094ebc9bcb6b3c04bb799d82649fbbe7321ad0cc40750dfc10706b3e533c` | 52,577.470975 | 4,673,335 | 4.189709 | 114,556.102667 / 39,879.836792 |
| T1 | 86,799,029 | `67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213` | 70,296.386804 | 6,306,771 | 38.575042 | 153,508.232958 / 56,162.263708 |

Raw summaries: `oracle-async-T3.json`, `oracle-async-T1.json`, `oracle-sync-T3.json`, `oracle-sync-T1.json`, `oracle-async.log`, `oracle-sync.log`. `place.js` Git blob remains `999995dda7bf51ed88203227cf298920986b0de3`.

## A3 — single live attempt: FAIL

The attempt used the runtime fingerprints in `live-source.sha256`. A later, one-line planning-failure correction restores the last accepted fact key so `restore()` can retry a failed later refresh; its focused regression was red before that correction and green afterward. `live-source-delta.json` verifies that removing exactly `clockKey=factKey(plan.input);` from the final index reproduces the live index SHA. The live attempt had an activation failure and never exercised that planning-failure branch. The sole attempt is retained without retry, and no final-source readiness/performance pass is claimed. The selector and focused tests were rerun after the correction.

`bound 1800 node "$OUT/live_ready.mjs"` exited 1. One real Chromium process (157.0.8103.51), verified SwiftShader CPU renderer, observed tier 1, configured 320×180 / DPR 1, traffic explicitly enabled, live clocks and planning. There was no hardware fallback and no retry. Full renderer identity is retained in `live_ready.json`.

URL: `http://127.0.0.1:60163/index.html?qa=1&server=off&aq=0&qaTier=1&qaProfile=T1&time=17%3A20&timefreeze=1&weather=clear&cityx=1&assetsrc=local&gfx2=1&traffic=1`.

The initial plan was accepted and the latest-facts plan also completed. Activation then rejected `whenSettled` with `Actual glyph bounds are required` at `js/gfx/street/sign_atlas.js:73`. That file is outside the write set and unchanged. The cause is not attributed to the separate asset 404s and is not waived as a base/env selected-test failure.

| Measurement | Retained value |
| --- | --- |
| macBrowserTTR from navigation | UNMEASURED: readiness rejected |
| Observed failure time from navigation | 281.893700 s |
| Same-Mac T1 oracle busy time | 70.296386804 s |
| Required box estimate | UNMEASURED: no successful TTR |
| Formula and bounds | `boxEstimate = macBrowserTTR × (437 / 70.296386804)`; TTR ≤900 s and estimate ≤1800 s remain unproven |
| Last plan elapsed | 110,450.400000 ms |
| Last plan slices / macrotask yields | 4,727,140 / 73,874 |
| Replans / builds | 2 / 1 |
| Cancelled plans / coalesced refreshes | 0 / 1 |
| bootFactChanges | `[]`: no key component changed between the first two observed updates; the later pending-facts change was not component-traced |
| Final flags | `planning=false`, `needsInitialPlan=false`, `ready=false`, `firstReadyAtMs=null` |
| Pass counts 1..8 | `[3068,17181,7155,1781,21,17,320,3216]` |
| Completed-frame p95 DURING planning | 259.300000 ms, 857 measured intervals |
| Completed-frame p95 AFTER readiness | UNMEASURED, 0 intervals because activation failed |
| Errors | 0 page errors, 30 console errors, 34 completed HTTP errors, 0 failed requests; missing local asset paths retained |
| Cleanup | Browser and owned loopback server closed |

Raw paths: `$OUT/live_ready.mjs`, `$OUT/live_ready.log`, `$OUT/live_ready.json`. The read-only failure extraction in `$OUT/live_ready_failure.json` computes planning p95 from the retained completed-rendered-frame samples. It does not retry or reinterpret failure time as readiness time. These are CPU functional observations; no render/Gate B claim.

## A4 — selected tests and inherited failures

The I1e detached-process test reported an ENOENT failure from its Linux `/proc` collector, then left its timer fixtures alive after every test in that file had reported. A read-only module loader reproduced the exact case from pinned-base Git sources (`base-smoke.tap`, `base-smoke.ndjson`, `pinned_modules.mjs`). Only the two owned timer fixture processes in each run received SIGTERM after the recorded failure; their parent test workers then completed and the selector continued. The failed case remains counted. Ownership/command fingerprints and actions are retained in `fixture-cleanup.ndjson`, `selector-fixture-cleanup.log` and `selector-final-fixture-cleanup.log`. No workspace source was changed for this comparison/cleanup.

`--json --no-cache` exited 0 with `full=false`, 420/1410 selected files. The first exact 5,400-second-bounded selector spanned the final one-line retry correction and is retained as `selector-pre-final.log`: `TEST_SELECT pass=4718 fail=45 files=420 ms=4085938 skip=17`, exit 1. It is not treated as a clean final-source rerun. Its exact-name base comparison is `selector-first-comparison.json` (42 base/env, 3 unresolved). The first run’s unmatched cases were `1280 px day` (passed in final-source run); `1280 px night` (passed in final-source run); `NX140 observes a swallowed synchronous handler throw` (not reported before the final cap). They remain retained observations rather than identical base/env failures.

The final-source rerun uses a 3,360-second bound to reserve the remaining 200-minute job time for the required report and self-review. Its result is:

```text
FINAL-SOURCE SELECTOR INCOMPLETE — no TEST_SELECT summary emitted
```

Selector exit: 124. Owned-process-group cleanup is recorded in `selector-owned-after.json`; no members remain. Evidence: `selector-plan-final-source.json`, `selector-run.log`, `selector-comparison.json`. The final-source run did not complete within its bound. Its bounded exit and any raw summary are retained; the preceding complete run is reported separately, and no final-source complete-selector pass is claimed. The table retains observed named failures; any unfinished group is not an exhaustive failure inventory, and name-only observations are not waived as base/env.

Exact failed names are compared below; base/env means the named failure signature reproduced on the pinned base. Unmatched observations remain unresolved.

| File / exact test name | Classification | Bounded base evidence / observation |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` — E10 every pinned Git, host or box input declares its environment contract | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: tests/npc5/nk1b.test.mjs: host path |
| `tests/gfx_xb2c_health.test.mjs` — browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env | `base-health.tap / base-health.ndjson`; Same 900000 ms T3 kits-ready timeout; T1 first/reload passes on both; raw timing/state retained |
| `tests/gfx_xb5b5_contract.test.mjs` — immutable authored provenance, pass1/2 bytes, source words and no caller mutation | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: js/gfx/street/wires.js; e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453; 95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c |
| `tests/gfx_xb5bsl_slices.test.mjs` — XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: 206449; c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf; 8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 actual original consumer passes inside a three-slot outer environment | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` — complete original consumer with absent host archives and unrelated cwd | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` — complete original consumer with misleading host archives and unrelated cwd | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` — all 32 actual spec mutations fail their relevant original assertion and restore cleanly | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` — missing and inherited-missing inputs fail explicitly in the complete original consumer | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/nx87_overlap_fixture_contract.test.mjs` — deadline and abort reap owned descendants and close supervisor handles | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: dlsym(RTLD_DEFAULT, prctl): symbol not found |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` — NXJc native origin Start remains reachable with the production stylesheet cascade | unresolved | `base-quick.tap / base-quick.ndjson`; GPU lock acquisition timed out with 3 slots busy; no exact-name bounded base replay, so this is NOT waived as base/env. No lock recovery attempted. |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` — NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions | unresolved | `base-quick.tap / base-quick.ndjson`; GPU lock acquisition timed out with 3 slots busy; no exact-name bounded base replay, so this is NOT waived as base/env. No lock recovery attempted. |
| `tests/v2/i1e_activation.test.mjs` — I1e smoke timeout cleans a real detached grandchild before returning | base/env | `base-smoke.tap / base-smoke.ndjson`; Same failure signature: ENOENT: no such file or directory, scandir '/proc' |
| `tests/v2/nx07_migration_scope.test.mjs` — NX07 migration scope: migration 220 target accepts current catch-up | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: NX75 supervisor requires Linux with readable /proc; unsupported platform: darwin |
| `tests/v2/nx07_migration_scope.test.mjs` — NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: NX75 supervisor requires Linux with readable /proc; unsupported platform: darwin |
| `tests/v2/nx154_front_catalog.test.mjs` — NX154 pre-overlay solo saves admit core fronts while preserving owned stalls, carts, wallet and receipts | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: normal existing solo saves must admit all 120 core fronts; 0 !== 120 |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: real migration 220 startup must be held |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: NX75 supervisor requires Linux with readable /proc; unsupported platform: darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: NX75 supervisor requires Linux with readable /proc; unsupported platform: darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | `base-quick.tap / base-quick.ndjson`; Same failure signature: NX75 supervisor requires Linux with readable /proc; unsupported platform: darwin |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real authority setup fault is asserted and all owned disposers run | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real authority dispose fault is asserted and all owned disposers run | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | `base-quick.tap / base-quick.ndjson`; Same before-hook startup failure; base TAP retains underlying NX08 exit 1, NDJSON wraps it as failed before hook |
| `tests/pages/build_pages.test.mjs` — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | `base-plain.tap / base-plain.ndjson`; Same 1540 unique source-context diagnostics; no added source-context entries |
| `tests/pages/build_pages.test.mjs` — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | `base-plain.tap / base-plain.ndjson`; Same 1540 unique source-context diagnostics; no added source-context entries; same refused-build exit 1 versus expected 2 |
| `tests/pages/glb_parts.test.mjs` — kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env | `base-plain.tap / base-plain.ndjson`; Same 1540 unique source-context diagnostics; no added source-context entries |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | base/env | `base-plain.tap / base-plain.ndjson`; Same child file, successful child exit and both event-append/input-helper ownership issues; variable timings/paths retained |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 independent real build outputs clean success, refusal and error siblings | base/env | `base-plain.tap / base-plain.ndjson`; Same child file, successful child exit and both event-append/input-helper ownership issues; variable timings/paths retained |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/env | `base-plain.tap / base-plain.ndjson`; Same named assertion and false !== true; no more specific root cause inferred |
| `tests/i18n/nx131_js_scan.test.mjs` — actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | base/env | `base-plain.tap / base-plain.ndjson`; Same named assertion and false !== true; no more specific root cause inferred |
| `server/test/i1a_economy.test.js` — I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | unresolved | `base-server.tap / base-server.ndjson`; Base also failed but identical failure signature is NOT established. Same failure signature: mkdtemp '/work/i1a-restart-XXXXXX' |
| `server/test/i1e_internal.test.js` — I1e rejected options and startup timeout leave no generated fixture or child | unresolved | `base-server.tap / base-server.ndjson`; Base also failed but identical failure signature is NOT established. Same failure signature: ENOENT: no such file or directory; /proc/self/task/; /children |

The dispatch-tape guard's exact test name is `XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes`. Both sides produce bytes 206449 and actual SHA `c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf`, against expected `8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d`; see `base-street-slices.tap`. These identical base/env failures are recorded separately from the failed mandatory A3 result.

## A5 — diagnostic, contracts and scope

The final-source owned-server diagnostic ran the exact inner command `bound 600 node tools/diag.mjs --port 50179 --quality lite --software`, exit 1. Gameplay/traffic invariants passed (74 vehicles / 36 walkers, all violation counters zero). The 7 console 404 messages match the bounded pinned-base run on port 62305, also exit 1. 7 missing paths match; the final run requests absent `assets_lite/audio/ambience/ambience-street.ogg` while the base run requested absent `ambience-rain.ogg`. Both files are absent from the pinned Git tree and current checkout (`diag-audio-absence.json`). The strict final path comparator therefore exits 1 with this variation, rather than claiming identical paths (`diag-comparison-final.log`, `diag-comparison.json`).

The earlier candidate diagnostic on port 62112 matched all eight base paths exactly; its successful comparison is preserved in `diag-comparison.log`, with raw `diag-before-retry.log` / `diag-before-retry.json`. Both final and base browsers/servers closed. The one-line retry correction changes no audio, weather or asset data. Missing resources remain uncorrected and explicitly retained.

All 19 REQUIRES, 9 Provides, place.js blob, WRITE_SET including untracked files and append-only `KNOWLEDGE.md` checks pass in `contracts.json`. No planner/pass/budget, generated data, asset, lockfile, warmup, probe/golden or other product owner changed. `scanBrandText` / `brandHits` use the validated existing allowlist; code files have no hits, and new documentation/knowledge prose has no added hits. Full historical knowledge is compared to base; quoted prose scans avoid treating Markdown as JavaScript. Evidence: `brands.json`, `brands-final-report.log`.

Changed files and final diff against the pinned original HEAD:

```text
KNOWLEDGE.md                      |   9 ++
 docs/XB5bRDY_REPORT.md            | 212 ++++++++++++++++++++++++++++++++++
 js/gfx/street/index.js            | 120 ++++++++++++++++----
 js/gfx/street/yield.js            |  28 +++++
 tests/gfx_xb5b8_contract.test.mjs |   4 +-
 tests/gfx_xb5brdy_boot.test.mjs   |  56 +++++++++
 tests/gfx_xb5brdy_ready.test.mjs  | 231 ++++++++++++++++++++++++++++++++++++++
 7 files changed, 636 insertions(+), 24 deletions(-)
```

Source SHA-256 fingerprints:

```text
eb3fd41f977cac141bbd8c7ed5e4ae33bf9b767c970549f565e718785387087a  js/gfx/street/index.js
7901610eaba6f83fac0eb646aec0664b2c39bdfa1ded388cb3da8357c0e8e7b0  js/gfx/street/yield.js
c8af865e64969e2502e869a7a7cb16198d5fad1cf3fbf2fc0e7b686cfe6318a5  js/gfx/street/place.js
6386c011f8f83bd2940353dc6f77d7cba68ed51dd98d41998c0b1bcf9eaeef7d  tests/gfx_xb5brdy_ready.test.mjs
e371f9f1b4671cf74b71c7bdc139d15c43e2923de5f974d70b12b0548ded2c69  tests/gfx_xb5brdy_boot.test.mjs
311855b7f78732e0b7b1273a25d07f90706471c77c85b082e5ea945cd3557cbf  tests/gfx_xb5b8_contract.test.mjs
270e4862ac887f52ee93d0a8731b54809c6b82bff2231932dbb95d73855a75ae  KNOWLEDGE.md
```

Only the permitted large-ON deferral/cancellation test in `gfx_xb5b8_contract.test.mjs` changed. Exact diff (blank context lines rendered empty; raw patch retained in `contract-test.diff`):

```diff
diff --git a/tests/gfx_xb5b8_contract.test.mjs b/tests/gfx_xb5b8_contract.test.mjs
index 562258e3..5210bb40 100644
--- a/tests/gfx_xb5b8_contract.test.mjs
+++ b/tests/gfx_xb5b8_contract.test.mjs
@@ -405,9 +405,11 @@ test('world-budget caps x2 fixture reports exactly 1600 > 800 and cannot pass',a

 test('large ON input defers passes 3-8 until update and cancellation prevents a late visual owner',async()=>{
  const f=frontageInput({count:300,hour:12}),control=controlFactory();
- const api=buildStreetDressing(f.raw,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},footprints:f.footprints,streetProfile:'T1',streetVisualsFactory:control.factory});
+ const api=buildStreetDressing(f.raw,{scene:new THREE.Scene(),renderer:{domElement:new EventTarget()},footprints:f.footprints,streetProfile:'T1',streetVisualsFactory:control.factory,
+  streetFacts:()=>({date:{year:2026,month:11,day:12},weather:{state:'clear',wet:0}})});
  const ready=api.ready;
  assert.equal(api.frameStats().needsInitialPlan,true);assert.equal(api.plan.passCounts[3],0);assert.equal(control.instances.length,0);
+ api.update(camera());assert.equal(api.frameStats().planning,false);
  api.update(camera());assert.equal(api.frameStats().planning,true);assert.equal(control.instances.length,0);
  api.dispose();await assert.rejects(ready,/disposed/);await new Promise(resolve=>setTimeout(resolve,20));assert.equal(control.instances.length,0);
 });
```

## Commands and handoff

`OUT=/Users/macstudio/hp-world-work/jobs-out/GBRa`; `bound` is the requested `timeout --signal=TERM --kill-after=5s` wrapper. Main commands are retained verbatim below; reporter variants, base replays, commands/exits and supplementary checks are in `commands.log`.

```sh
bound 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5brdy_ready.test.mjs
bound 2400 node tools/gfx/street_oracle.mjs --mode async --profile T3,T1 --out "$OUT/oracle-async"
bound 2400 node tools/gfx/street_oracle.mjs --mode sync --profile T3,T1 --out "$OUT/oracle-sync"
bound 1800 node "$OUT/live_ready.mjs"
bound 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --json --no-cache
bound 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --run --no-cache
# Final-source rerun, bounded by remaining job time:
bound 3360 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c1d08989dc68556188ede56d7ba1d6ac28c4b01b --run --no-cache
bound 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_gbg1_gpu.test.mjs tests/gfx_xb5bsl_slices.test.mjs tests/gfx_street_flag.test.mjs
bound 600 node tools/diag.mjs --port 50179 --quality lite --software
```

A1 base/final exits 1/0; extra boot base/final 1/0; A2 async/sync/parity 0/0/0; A3 1; A4 plan/run/guards 0/124/1 (guard failure is base/env); A5 final candidate/base diagnostic 1/1; strict final path comparison 1 (absent ambience-file variation), earlier exact-path comparison 0. Scope/contracts/brands checks exit 0. No full suite was run.

Handoff: investigate actual glyph metrics in the sign-atlas owner on the retained Chromium/font environment before attempting a new complete readiness measurement. Preserve this failed attempt, the 900/1800-second bounds, planner bytes and existing budgets. Missing local assets and inherited selected-test failures remain explicitly listed, not silently repaired. `self_review.md` maps every TASK/A1–A5 requirement to commands and evidence. Required A3 readiness, after-ready frame p95 and normalized box estimate remain open. Unmatched selected-test observations are not labelled base/env. Source implementation is committed independently; the report is committed afterward so its final selector evidence can refer to the implementation SHA.

## GBRaFU native follow-up (2026-11-12)

Pinned follow-up base: `7233e9b9b5bb8c72f06c7a283f2f4ffe73175974`. GBRd's signed-glyph-bounds fix is present and unchanged; its report had no live readiness numbers. GBRaFU adds renderer-free readiness tests using the real lettering atlas, signed canvas metrics, held fonts/uploads, and strict invalid-metric rejection. The original report above remains historical evidence of GBRa's failed glyph activation.

The one permitted native follow-up attempt used Chromium 157.0.8103.51, `ANGLE Metal Renderer: Apple M5 Ultra`, TIER 1 / T1, PC viewport 1280×720, DPR 1, local assets and the real GPU lease through `tools/qa/gpulock.mjs`. No clocks or planner results were substituted. Initial planning completed and was accepted; the one coalesced refresh was still planning when `whenSettled({timeoutMs:900000})` rejected `Street settlement timeout`. At failure: `ready=false`, `planning=true`, `needsInitialPlan=false`, `firstReadyAtMs=null`, 2 replans, 0 builds, 0 cancelled plans, 1 coalesced refresh, and 2,713,800 slices / 10,780 yields in the current plan. Accepted pass counts are `[3068,17181,7155,1781,21,17,320,3216]`. No activation failure was observed; activation was not reached. This attempt does not re-test the old browser glyph rejection to completion.

Successful browser TTR, normalized box estimate and after-ready frame p95 remain **UNMEASURED**. The full A3 timing run remains with the orchestrator. The Apple GPU lane was available, but the owner-frame phase required successful settlement and was not reached; no PC/phone day/night readiness frames were produced, and no GPU appearance/performance certificate is claimed. The attempt was not retried. Browser, owned loopback server and GPU lease all closed/released. There were 0 page errors, 86 completed HTTP errors, 85 console errors and 0 failed requests; raw paths are retained, not silently repaired or attributed to the timeout.

GBRaFU's scheduler permits 256 slices only after observed clock progress within the current task; the 8 ms limit and constant-clock 64-slice cap remain. New cadence regressions fail on the pinned base and pass on the follow-up. Details, selected-test evidence and exact inherited names: `docs/XB5bRDY_FU_REPORT.md`. Native evidence: `/Users/macstudio/hp-world-work/jobs-out/GBRaFU/live-readiness.json`, `live-readiness.log`, `live-progress.jsonl` and the retained script. The status stays NO-GO because this live `whenSettled` did not resolve.

GBRaFU final checks: A1 65/65 and sign-atlas 88/88 pass. The required selector completed 441/1437 files with `full=false`: `TEST_SELECT pass=5054 fail=106 files=441 ms=3635385 skip=17`. Pristine pinned-base replays confirm 100 base/env matches; six broader handoffs remain unwaived (details and exact names in the follow-up report). The task branch was restored cleanly after those read-only base checks. These results do not replace the failed native readiness observation.

STATUS: NO-GO: GBRaFU native Metal whenSettled timed out after 900000 ms; first readiness and owner frames unmeasured
