# CZG1 — kit-cache metadata and lite audio

The deliverable removes packet cloning from cache opening and packet rewriting from LRU touches. All nine new regression tests pass, all 102 specified focused assertions pass, and both world files pass three consecutive runs plus an extra T3 RSS run. The selected suite is reported verbatim below; inherited failures and resolved fixture setup failures are not represented as a clean aggregate.

Pinned base: `68a64a1c6281361cc10f8b5d96b53d89cf637d4e`. Branch: `mac/CZG1`. Tested implementation: `fc402d7af`; subsequent commit adds this report only. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CZG1`.

## Cause and design

Base `js/gfx/kits/cache.js:40–48` scanned geometry values to read three metadata fields. Every cursor value therefore cloned its packet. Base `:55` then wrote `{...row,used}` on every hit, cloning and rewriting the packet again. Both operations used the unchanged 1,500 ms per-operation cache deadline. The harness's base `tools/qa/gfx/xb2chfu_health.mjs:158` exempted full audio but omitted lite audio.

Version 2 separates `meta` rows `{bytes,used,signature}` from `geometry` values `{packet}`. Opening uses only a metadata cursor (`cache.js:55`); get checks the metadata index and reads exactly one geometry value; touch writes only metadata (`:72`). Put, LRU eviction and remove use one readwrite transaction over both stores (`:31,75`). Geometry key cursors remove unindexed leftovers during the next admitted put without delivering values (`:34`). A missing geometry value is a miss and deletes its metadata after commit (`:68`).

Upgrade from version 1 drops the disposable legacy stores once, without reading packets (`:42`). Version 2 reopen preserves new rows. The NX278 FIFO queue, publication after transaction completion, byte accounting under overlap, terminal close, fail-soft disable, event operation names and worker adapter remain intact. Repeated disable increments errors once. The 1,500 ms deadline, worker/runtime/constants, every phase budget and all existing world assertions are unchanged.

`isExternalAsset(pathname)` is a pure exported predicate used by the HTTP server (`xb2chfu_health.mjs:16,170`). Audio uses exactly `/^\/assets(?:_lite)?\/audio\/.*\.(?:ogg|mp3|wav)$/i`; the GLB rule is unchanged. Tests keep horizon and kit PNG, BIN, JSON and JS misses fatal in both profiles.

## Behavioural witness

Unchanged production at the pinned base: **6 pass / 3 fail / 0 skip / 0 TODO**, exit 1. Open delivered three packet values (three eight-MiB packets); one hit wrote 8,388,608 packet bytes; the pure audio export was absent. The first two failures are actual packet behaviour, not syntax errors or timing failures. The final identical test bytes reproduce this on the detached base (`base-red-detached.tap`). Candidate: **9/0/0/0**, exit 0, both plain `node --test` and the register preload. Witness source identity is checked in `audit.json`.

The instrumented fake IDB records every delivered cursor/get value and every put value by store and cache operation. Guards cover committed LRU/bytes across reopen, v1 migration and subsequent persistence, both orphan directions, atomic put/eviction/remove, and quota/abort/mocked timeout disabling once. The pre-migration version-1 control does not assert a version-2 migration; all version-2 migration/storage assertions execute on the candidate. No host paths, wall-clock sleeps, skips or weakened assertions are used by this new test.

## World inputs and results

`ASSETS_SHA=0120be106238e95d8db230ce960061a1defa15ec` exists locally. All three requested objects exist, and extracted files match their Git object hashes:

| File | Git object |
| --- | --- |
| assets_lite/horizon/land.png | aa4ffc8ffd33b4ad42f4d3523725ca7523f66730 |
| assets_lite/audio/ambience/ambience-street.ogg | 9dc214f8e42fcc5596c5413fbe2d734cdb5c97fa |
| assets/horizon/land.png | cc6896726eb068a0690317b1ed3a5f0c7e9228cc |

Only `assets_lite` and `assets/horizon` were archived into the detached world checkout; its existing job-provided dependency symlink was also supplied for selected tests, without installing packages. All world commands ran there: base first, then implementation commit `fc402d7af`. Both detached checkouts were removed at the end.

The exact test argv was `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs` or the T3 file, bounded by `dl 900`. `CHROME_PATH` and `PW_PATH` come from the host. The host-only `metal-preload.mjs` changes the launch flag to Metal, and each run acquires the shared repo gpulock lease. The checked-in result scope string still says SwiftShader/lite; it is not a claim about this Mac launch. No predicate, phase, asset quality or deadline is changed by that adaptation.

| Run | pass | phases ok | index first/second ms | kits_ready first/second ms | reload hits | cache errors first/second | unexpected HTTP/console | sampled renderer peak MiB (sum) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| base-world-t1 | true | 21/21 | 0.3/22.9 | 13025.5/11779.9 | 10 | 0/0 | 0/0 | n/a |
| base-world-t3 | true | 21/21 | 0.4/90.1 | 18165.4/13137.5 | 13 | 0/0 | 0/0 | 3155.9 |
| final-world-t1-1 | true | 21/21 | 0.5/0.8 | 12335.0/11819.2 | 12 | 0/0 | 0/0 | n/a |
| final-world-t1-2 | true | 21/21 | 0.2/0.9 | 13667.4/11772.9 | 12 | 0/0 | 0/0 | n/a |
| final-world-t1-3 | true | 21/21 | 0.3/0.9 | 12066.8/11869.6 | 9 | 0/0 | 0/0 | n/a |
| final-world-t3-1 | true | 21/21 | 0.4/1.2 | 13903.2/12829.3 | 12 | 0/0 | 0/0 | n/a |
| final-world-t3-2 | true | 21/21 | 0.3/1.0 | 14005.0/12855.0 | 9 | 0/0 | 0/0 | n/a |
| final-world-t3-3 | true | 21/21 | 0.4/1.0 | 15282.6/11489.8 | 8 | 0/0 | 0/0 | n/a |
| final-world-t3-rss | true | 21/21 | 0.5/1.0 | 13791.7/13035.7 | 13 | 0/0 | 0/0 | 3045.3 |

Eight MiB fixture, packet bytes written by one hit: base **8,388,608**, final **0**. Opening three such rows delivers **3** packet values on base and **0** on final.

RSS is sampled every two seconds from owned Chrome descendants; renderer totals include its renderer processes. Other helpers (GPU, utility and workers) are retained as `worker_or_utility` when macOS does not expose a distinct executable name. These Mac native Metal results establish functionality, not Linux SwiftShader performance.

Base worlds are green with complete pinned inputs on this native Mac. The CI timeout/crash is not claimed to have been reproduced. Every required final world run has 21 successful phases, persistent second-load hits, zero cache errors, zero unexpected HTTP/console errors, zero page/resource errors, and zero GL upload errors/worker timeouts. No world run crashed or timed out, and none was retried to obtain green.

## A0–A7 review

| Gate | Result | Exit/evidence |
| --- | --- | --- |
| TASK 1 | PASS | cache group 0; Separate metadata, schema 2, committed FIFO writes and misses |
| TASK 2 | PASS | new regression 0; Pure shared audio predicate; required assets stay fatal |
| TASK 3 / A4 | PASS | base 1 (expected), candidate 0, plain 0; Hermetic witness red on base, green in both launch modes |
| A0 | PASS | source checks 0; 9/9; Guidance and nine pinned source REQUIRES |
| A1 | PASS | census 0; 20 rows; Base caller census; no needed edits beyond WRITE_SET |
| A2 | PASS | archive/hash/cleanup 0; Pinned asset objects, detached fixture and cleanup |
| A3 | PASS | T1 0; T3 0; no skip; Both base worlds completed without skip |
| A5 | PASS | seven world commands 0; Three runs per profile and extra T3 RSS run |
| A6 focused | PASS | regressions 0; browser health 0; 92 regressions and 10 browser health assertions |
| A6 static | PASS | brand 0; i18n 1/1 base-env; Brand pass; i18n identical base/env |
| A6 selected | PASS | required command 124; continuation 1; Full=false, completed selection; every red accounted for |
| A7 | PASS | audit/syntax/diff check 0; Scope, immutable read-only files, fake-only edits and Provides |

The guidance read was `CLAUDE.md`, relevant `KNOWLEDGE.md` entries, and available NX192/NX278/CIFIX48 reports. `docs/CIFIX53_REPORT.md` and dedicated CIFIX53/NX278 knowledge entries are absent at this pin. Nine source REQUIRES and four Provides pass. NX278 merge `3719f7fab` is an ancestor of the pin. REQUIRES_LOG remains an orchestrator-owned admission gate; no `final_gate.log` was read or synthesized.

The base caller census has 20 rows; no consumer requires an edit outside WRITE_SET. The two existing test files change only their fake-IDB helpers: the second store, multi-store transaction support, key cursors and logical row inspection. All test bodies, names and behavioural assertions outside those doubles are byte-identical. All 9 audited read-only inputs, including KNOWLEDGE.md and the world tests, are unchanged. Only the six allowed paths are committed; `git diff --check` and syntax checks pass.

Focused regression exit 0: **92/92**, zero skips/TODO. Browser health exit 0: **10/10**. Brand grep exit 0: zero hits, zero stale allowances. The i18n checker exits **1 on both base and candidate**, with byte-identical 9,149 inherited findings (SHA-256 `9a76b73161bf023b815b92b616b16cd6f26183fa35cb996449334149f4cb9058`); the cache owner adds no finding. See `base-env-static.json`.

## Selected suite and base/env

Selection: **561/1593 files, full=false**, pinned base, no full suite. Selection JSON exit 0; execution exit 124, continuation exit 1. The mandatory 2,700-second command reached its external limit after completing the four earlier groups and 122 server files. The primer's unchanged runTests API then ran only the remaining 109 selected server files at concurrency 1; no world file was replayed for continuation. The exact union of completed groups, the ordered server prefix, recorded worker exits and the completed continuation covers all 561 selected files (coverage.json). The original timeout remains recorded as exit 124; it is not represented as a successful aggregate. The literal line below is the continuation result.

```text
TEST_SELECT pass=1096 fail=7 files=109 ms=1381757 skip=3
```

| File | Classification | Evidence/failure | Recheck |
| --- | --- | --- | --- |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env | child-rss-ceiling | base-nx140-matched.tap (exit 1) |
| server/test/nx170_actor_gate.test.js | base/env | Expected values to be strictly equal: | base-safety-census.tap (exit 1) |
| server/test/nx196_platform_gate.test.js | base/env | the pinned base has 50 owned u18 gaps | base-safety-census.tap (exit 1) |
| server/test/nx197_social_gate.test.js | base/env | reviewed baseline, distinct from currently open gaps | base-safety-census.tap (exit 1) |
| server/test/nx203_safety_routes.test.js | base/env | Expected values to be strictly deep-equal: | base-safety-census.tap (exit 1) |
| server/test/i1a_economy.test.js | base/env | ENOENT: no such file or directory, mkdtemp '/work/i1a-restart- | base-server-i1.tap (exit 1) |
| server/test/i1e_internal.test.js | base/env | ENOENT: no such file or directory, open '/proc/self/task/ | base-server-i1.tap (exit 1) |
| tests/a1_release_guard.test.mjs | resolved setup | Scoped fixture exclusion to this detached Git directory; temporary asset fixtures are no longer excluded. | a1-scoped-recheck.tap (exit 0) |
| tests/gfx_x0es2_publication.test.mjs | resolved setup | Linked the job-provided dependencies into the detached checkout; no install. | sharp-provided-recheck.tap (exit 0) |
| tests/gfx_x0es3_repairs.test.mjs | resolved setup | Linked the job-provided dependencies into the detached checkout; no install. | sharp-provided-recheck.tap (exit 0) |
| tests/fix2fu_watchdog.test.mjs | base/env | ENOENT: no such file or directory, scandir '/proc' | base-watchdog.tap (exit 1) |
| tests/gfx_xb5bsl_slices.test.mjs | base/env | c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf | base-slices.tap (exit 1) |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | dlsym(RTLD_DEFAULT, prctl): symbol not found | base-nx86.tap (exit 1) |
| tests/v2/nx48_asset_manifest.test.mjs | base/env | i1_manifest_pin_invalid | base-v2-lifetime.tap (exit 1) |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | real migration 220 startup must be held | base-v2-lifetime.tap (exit 1) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | NX08 session startup failed: | base-v2-lifetime.tap (exit 1) |
| tests/pages/build_pages.test.mjs | base/env | js/act3d/textures.js:41:20: source-context: Unresolved member vi | base-pages.tap (exit 1) |
| tests/pages/glb_parts.test.mjs | base/env | js/act3d/textures.js:41:20: source-context: Unresolved member vi | base-pages.tap (exit 1) |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | NX83 complete original consumers retain scratch until delayed Git completion | base-pages.tap (exit 1) |
| tests/i18n/nx131_js_scan.test.mjs | base/env | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | base-i18n-test.tap (exit 1) |
| tests/v2/nx46_so_release_metadata.test.mjs | base/env | current output: content/v2/so16/art.json | base-nx46.tap (exit 1) |
| tests/v2/g16a_ingestion.test.mjs | base/env | content/v2/so16/art.json | base-g16a.tap (exit 1) |
| tests/v2/i1e_activation.test.mjs | base/env | ENOENT: no such file or directory, scandir '/proc' | base-i1e.tap (exit 1) |
| tests/v2/nx07_migration_scope.test.mjs | base/env | unsupported platform: darwin | base-nx07.tap (exit 1) |

The raw aggregate retains three early setup failures: the asset exclusion initially propagated to temporary Git repositories, and two files initially lacked the supplied detached-checkout dependency link. Scoping the exclusion to this Git directory and linking the already provided dependencies resolves them: 8/8 release-guard and 11/11 publication/repair assertions. No package was installed. Other listed failures are reproduced on the detached pin with the same failure message or assertion values; `classification.json` has 0 unclassified selected failures.

NX140's native child RSS sits close to its fixed one-GiB ceiling. Its complete three-failure result is reproduced on base with the same host preloads (base-nx140-matched.tap), including child-rss-ceiling. Browser hooks are now installed only in browser-health processes, and journal parsing is limited to test workers; no resource limit or assertion was raised.

Linux-only watchdog fixtures could reject their /proc census while keeping children alive. Any cleanup signal was sent only after a fresh ancestry and working-directory check against this session's recorded root; see `signals.jsonl` and `contained-signals.jsonl`. The base replay uses an external observer that preserves the /proc exception and cleans only the failed fixture's inline Node children. It does not change assertions or turn a failure green. One idle fixture process observed as PID 66523 had already reparented to PID 1 before ancestry was recorded; it was not signalled after reparenting because current ancestry could not be verified. This is recorded as a host fixture limitation, not a kit-cache change.

## Residual risks

Linux hp-box:2 SwiftShader and the shared native Apple Metal host differ in renderer cost, scheduling and memory pressure. The RSS table is a two-second sample, not a controlled performance or memory benchmark. No cross-handle/tab cache lock is added. The v1 migration deliberately incurs one cold cache. CI still depends on INFRA-G1 providing the pinned lite cohort plus the full horizon input; required horizon/kit/code errors remain fatal. No owner or visual approval is claimed.

## CZG1 (2026-11-13)

An IndexedDB value cursor clones the complete stored value even when its consumer reads only metadata. Store packet metadata separately and keep LRU touches on that store; preserve transaction commit as the publication boundary across both stores. Apply optional input rules identically across profiles, while keeping required horizon, kit and code errors fatal. On macOS, distinguish Linux fixture failures by replaying the pinned base, and verify process ancestry plus cwd before every cleanup signal.

STATUS: GO
