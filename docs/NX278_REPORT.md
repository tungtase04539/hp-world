# NX278 — direct kit-cache overlap

Base and initial HEAD: `1a577891ce34d4a40343cc5f864b4ae3137e0533`.
Branch: `mac/NX278`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX278/`.
All comparisons use this pinned base. No attachment inputs were supplied.

## Cause and change

Two direct puts previously calculated eviction from the same uncommitted in-memory index. Each six-byte write returned true under an eight-byte cap, while reopening found twelve persistent bytes and the live counter reported six.

One FIFO promise queue now owns each complete get/read/touch, put/evict/write/publish, or remove/delete/publish sequence. Its settled tail releases later admissions after a rejection without retaining a returned packet. Each admitted IDB phase keeps its existing timeout and observation events; queue waiting does not consume a later phase's deadline.

The opening cursor stages metadata until its transaction completes. Reads also wait for transaction completion, and touches, writes and removals publish metadata only after their owning commit. Failures retain the existing disabled-cache behaviour and abort a pending transaction where supported, preventing a timed-out write from committing later.

`close()` synchronously marks the handle terminal and closes its connection once. Already running work can complete its transaction, but closure fences later in-memory publication; queued and later operations return misses/unavailable values. Normal closure retains the last committed counters. Signatures, invalidation keys, packet fields, typed-array bytes and conservative alias accounting are preserved. There is no cross-handle/tab lock or worker protocol change.

## Source and contract evidence

| Item | SHA-256 |
| --- | --- |
| Base `js/gfx/kits/cache.js` | `6282d4f031884ed49bd76df07e8c487142863b6ae05dab8d1186b89c3b66a92b` |
| Candidate `js/gfx/kits/cache.js` | `feb38214677ce8abd5be3b5a614d0f35c79091591a2864ddf12f2f7587e87520` |
| New regression, identical on base and candidate | `a8f0739fd60d91114b246372c86f4e9b58cc371d3cb8ca2052ce89ba6d590e6b` |
| Unchanged `js/gfx/kits/worker.js` | `638f0285cc4b94b98479ea5fbb59464fb91c5829023299c450145e6d0c7d184a` |
| Unchanged `tools/ci_brand_grep.mjs` | `d984cba9f6348b3e3cdd440d7d00920416c96dd74536b8f6968128f7eb833da8` |

A0 read `CLAUDE.md` and the relevant XB2c entries in `KNOWLEDGE.md`; no `APPROACH_NX278.md` or in-worktree `AGENTS.md` exists. User instructions place the lesson in this report; `KNOWLEDGE.md` is unchanged. All five REQUIRES regexes pass against `git show BASE:path` and the candidate. All three Provides regexes and their callable behaviour pass. Public argument lists, `bytesOf`, `kitCacheKey`, and the entire worker adapter are byte-identical. See `a0.json`, `contracts-fingerprints.json`, `red-green-provenance.json`, and `audit.json`.

The dependency log gate belongs to trusted admission. The dispatch supplied planning evidence `log:3917: NOIBO_MERGED XB2cFF 72d309a1 11:50`. No local `final_gate.log` is available in the permitted checkout; no marker was authored or represented as a fresh local verification.

## TASK and A0–A6 results

| Gate | Verdict | Evidence and numeric result |
| --- | --- | --- |
| TASK 1: consistent FIFO index | PASS | Controlled pending commits admit one metadata operation at a time; get/touch/put/remove order is exact; rejected inspection permits the next put. |
| TASK 2: committed bytes and identity | PASS | Two six-byte overlapping puts retain only `b`, six persistent bytes, one row, and equal live/reopened/independently summed bytes. Replacement, same-key writes, removal, signatures, typed arrays and conservative aliases pass. |
| TASK 3: terminal close and fail-soft behaviour | PASS | Repeated synchronous close closes once; no later DB transaction or reopen; active read/write and queued work cannot publish stale metadata. Quota/abort/timeout drain later admissions; existing private/blocked/corrupt-row tests pass. |
| TASK 4: private controllable fixture | PASS | New self-contained fixture stages requests until commit, proves reverse completion capability, holds/reorders completions, and reopens to inspect stored rows. No host paths, sleeps, exported fixture dependency, history input, skip or TODO. |
| A0 | PASS, admission boundary recorded | Five REQUIRES anchors and three Provides anchors; hashes above match the dispatched cache fingerprint. |
| A1 | PASS | 40 caller hits across 11 read-only files; 15 read-only source/guidance fingerprints unchanged. Additional private-symbol search classifies all 20,014 hits, including one binary fixture, as read-only consumers or lexical collisions. No off-allowlist edit is needed. |
| A2 | PASS | Base exit 1: 5 pass / 11 assertion failures / 0 skipped or cancelled. Primary failure is `persisted bytes 12 exceed cap 8`. Candidate exit 0: 16 pass / 0 fail / 0 skip / 0 TODO. |
| A3 | PASS | Unchanged focused regressions: 52 pass / 0 fail / 0 skip / 0 TODO, exit 0; includes worker overlap and exact geometry/key/packet identity consumers. |
| A4 | PASS, bounded continuation documented | JSON inspected before execution: `full:false`, 541 selected / 1,508 total. All 541 files are covered by completed groups, a recorded concurrency-one prefix, and completed server parts. The original 1,800-second invocation timed out; no single 541-file aggregate is claimed. |
| A5 | PASS; diagnostic base/env | Node water BFS exit 0, all five destinations reachable. Software diagnostic exit 1 on both trees: exactly 7 matching resource-404 console messages; all entity/traffic invariant counters zero, 74 vehicles / 36 walkers. Each run closes its sole browser and loopback server. |
| A6 | PASS | Brand CLI exit 0: 918 files, 0 hits, 77 allowed, 0 stale. Changed-file scans with validated allowlist: 0 new brands. Language check exit 1 on both trees, identical 9,600 inherited findings; the cache owner has zero findings. Hermetic census exit 0, 3/3. Scope/diff/contract audit exit 0. |

The regression uses controlled transaction callbacks and mocked timer ticks. Its deadline witness holds a get and touch for nine milliseconds each, then admits a put with a fresh deadline. No timing tolerance or assertion was weakened. The base-red run used the final test bytes on a detached pinned-base checkout; the earlier unchanged-production red run is also retained as `base-red.initial.tap`.

## Commands, exits and retained outputs

`OUT=/Users/macstudio/hp-world-work/jobs-out/NX278`; `dl` runs the supplied `deadline.mjs`. Commands use bounded deadlines; the full suite was never requested or run.

```sh
dl 60 git grep -n -E 'kits/cache\.js|openKitCache|openWorkerKitCache|kitCacheKey|kit cache timeout' 1a577891ce34d4a40343cc5f864b4ae3137e0533 -- 'tests/**' 'server/test/**' 'tools/**'
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx278_cache_overlap.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_gbg3_identity.test.mjs tests/gfx_xb2c_cache.test.mjs tests/gfx_xb2c_ff.test.mjs tests/gfx_xb2c_provides.test.mjs tests/gfx_xb2c_runtime.test.mjs
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 1a577891ce34d4a40343cc5f864b4ae3137e0533 --run --no-cache
dl 900 node tools/diag.mjs --software --quality lite --port "$PORT"
dl 180 node tools/waterbfs.mjs
dl 180 node tools/ci_brand_grep.mjs --json
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs
dl 90 node "$OUT/audit.mjs"
```

The unchanged diagnostic executes with the displayed CLI arguments through `run-diag.mjs`, which allocates loopback port 0 and owns browser/server cleanup in `finally`. Resolved preinstalled browser/module paths are in `diag-resolver.json`; no download or install occurred. Evidence pairs are `base-diag.log`/`diag.log` and `diag-comparison.json` (both exits 1); `waterbfs.log` has exit 0. This CPU software run establishes functional invariants only. It does not certify GPU performance, appearance, a phone, or Gate B; Linux CI reruns diagnostics after merge.

| Outputs | Exit/result |
| --- | --- |
| `caller-census.txt`, `private-symbol-census.txt`, `private-symbol-classification.json`, `census-and-i18n.json` | Searches 0; all hits classified; 0 needed off-allowlist changes. |
| `base-red.tap`, `final.tap`, corresponding `.exit` files | 1 / 0; reproducible behavioural red and green. |
| `regressions.tap`, `regressions.exit` | 0; 52/52. |
| `selection.json`, `selection.exit`, `selector.log`, `selector.exit` | Selection 0 and `full:false`; original run exit 124 after completing the 131-file root group. Continuation and coverage evidence below. |
| `brands.json`, `changed-brands.json`, `brands.exit` | 0; no new or inherited hits in changed files. |
| `base-i18n.log`, `i18n.log`, `i18n-comparison.json` | 1 / 1; identical SHA-256 `d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671`. |
| `census.tap`, `census.exit` | 0; 3/3, zero skips/TODO. |
| `audit.log`, `audit.json`, `audit.exit` | 0; three allowed paths, no whitespace errors, all contracts and read-only fingerprints preserved. |

## Selected-run continuation

The required selector command ran unchanged before any commit. Its global deadline expired during v2 after the entire root group finished. A second bounded call to the unchanged exported `loadSerial`/`runTests` functions completed v2, packaging and miscellaneous groups before expiring in server tests. Server continuation keeps the original concurrency of one, loader arguments and assertions. Every part refuses `full:true` and any file outside the inspected selection.

| Completed coverage | Files | Pass / fail / skip | Evidence |
| --- | ---: | --- | --- |
| Root + network | 131 | 1,127 / 10 / 3 | `selector.log`, complete 1,140-test summary |
| v2 | 146 | 2,309 / 20 / 2 | `selector-resume.log`, complete 2,331-test summary |
| Packaging | 7 | 89 / 7 / 0 | `selector-resume.log`, complete 96-test summary |
| Miscellaneous | 30 | 504 / 1 / 8 | `selector-resume.log`, complete 513-test summary |
| Server indices 0–99 | 100 | 527 / 2 / 1 | `selector-server-0-100.log`, exit 1 |
| Server indices 100–184 | 85 | No aggregate claimed | The active next file at the recorded checkpoint was index 185 under concurrency one; all preceding files had finished. `selector-server-100-227.log`, `server127-progress.json`. |
| Server indices 185–226 | 42 | 285 / 0 / 0 | `selector-server-185-227.log`, exit 0 |

`coverage.mjs` checks the exact union against the 541 inspected files and confirms unchanged production/test hashes; `coverage.json` passes. The active file at index 185 is included in the final part. This is file coverage, with the inherited skips above retained. There is no fabricated combined `TEST_SELECT` total.

Literal candidate runner lines:

```text
TEST_SELECT pass=527 fail=2 files=100 ms=1008074 skip=1
TEST_SELECT pass=285 fail=0 files=42 ms=254466
```

The helpers and commands are retained in `resume-selected.mjs`, `run-selected-part.mjs`, and their `*-selection.json` records. They invoke the original runner API, with 1,800-second limits for the first server parts and 900 seconds for the final 42 files. No test or assertion was removed or relaxed.

## Inherited failures, repeated checks and limits

The three `tests/fix2fu_watchdog.test.mjs` failures reproduce on detached base with the same `ENOENT` for Linux `/proc`, zero passes and three failures. Their uncaught setup error leaves polling timers and a detached child alive on this Mac. After all three failures were recorded, only the owned failed test process and its descendants were reclaimed so the selector could continue. Both narrow replays retain the exact failures; see `watchdog-comparison.json`, `base-watchdog.tap`, `candidate-watchdog.tap`, and the three cleanup JSON records. No assertion, fixture or source was changed to bypass this environment limitation.

The detached base uses the same existing `server/node_modules` and `tools/qa/node_modules` through disposable symlinks; no packages were installed. Early replay attempts before these links had missing-package failures. Those attempts are retained but are not accepted as matching failure evidence. See `base-dependency-links.json`, `base-selected-provisioned.log`, and `base-server0-provisioned.log`.

| Read-only failure group | Pinned-base / isolated evidence |
| --- | --- |
| XB5bSLFU dispatch tape | Same 206,449-byte assertion and actual/expected SHA mismatch on base. `base-selected-node.tap`, `selected-node-comparison.json`. |
| NX86 supervisor, four cases | Same unavailable native `prctl` Python failure trace. `base-selected-node.tap`; normalized checkout paths only, Node teardown stacks retained in raw logs. |
| G16a, I1e activation, NX07, NX46, NX75 and NX76 fixtures | Exact selected files rerun on provisioned base with original group settings. The same failure cases occur in unchanged generators, migration fixtures and process/lifetime setup. Base additionally has one cancelled fixture case; raw output is retained. `base-selected-provisioned.log` (170 pass / 25 fail, including cancellation, across 11 files). |
| Packaging provenance, GLB parts and NX83 lifetime | Provisioned original 7-file packaging group rerun: 90 pass / 6 fail, exit 1. Matching failure assertions remain in unchanged packaging/lifetime code; generated scratch names and child diagnostics vary and are not presented as byte-identical output. `base-pages-all.log`. |
| JS inventory ratchet | Same failing baseline assertion; the strict language output is byte-identical, SHA `d0167890f3adec3266e5d3086890d1bb35bb69e77aec9fdcc6fa491aebaf2671`. Cache findings remain zero. |
| I1a economy / I1e internal server | Provisioned base: 12 pass / 2 fail, exit 1. Both fail on unavailable Linux paths: `/work/i1a-restart-XXXXXX` and `/proc/self/task/<thread>/children`. The live thread number differs; the failure mode and assertion fields match. `base-server0-provisioned.log`, `server-failure-comparison.json`. |
| NX140 gateway sequence fuzz, three cases | Exact file rerun on provisioned base and isolated candidate: 0 pass / 3 fail on each. The first two assertion values match; the third has the same `child-rss-ceiling` resource-baseline failure, with only its generated evidence directory differing. `base-nx140.log`, `candidate-nx140-isolated.log`, `nx140-comparison.json`; no gateway source was edited. |
| G17 SVG snapshot readiness | Broad run has two child failures (`use` geometry 0×0 versus 18×18), plus the parent failure. Both targeted base and unchanged candidate runs pass all 96 checks. `candidate-g17-isolated.tap` exit 0; original broad failures remain recorded. No snapshot, timing allowance or fixture change was made. |
| NX106 global scratch inventory | Broad candidate reports other scratch directories during its cleanup assertion. Isolated candidate check passes 1/1, exit 0, with the original assertion. Provisioned base packaging group also passes this case. `candidate-nx106-isolated.tap`; the broad failure is retained as a shared-scratch fixture limit, not claimed as an exact matching byte diff. |

The native world T1/T3 tests also rerun on the pinned base. All phase, zero-cache-error and positive-reload-hit gates pass on both trees. T3 has the same six unexpected horizon HTTP/console 404s after normalizing only the OS-assigned port. T1 has six matching horizon 404s and four ambience 404s on each tree, but native weather chose rain on candidate and street on base. That path difference remains explicit in `world-comparison.json`; its whole-T1 multiset comparison is false. Both exact ambience paths and both horizon paths independently return 404 on both trees (`world-asset-inputs.json`). No weather, byte, key, order or timing assertion was normalized away. An earlier contended base attempt hit phase deadlines and is retained separately; the accepted isolated replay completes every phase.

These baseline/environment and unchanged-fixture observations do not establish a green repository-wide suite. GO concerns this deliverable: all 16 new deterministic tests and all 52 required read-only regressions pass without skips or TODOs. No new persistent-cache, packet, key, shader or byte-cap failure was found. The required selected files were exercised, and the unrelated raw failures and replay differences remain available for Linux CI and their owners.

Only `js/gfx/kits/cache.js`, `tests/gfx_nx278_cache_overlap.test.mjs`, and this report are authored. Runtime/worker callers, parser anchors, source string literals, snapshots, census counts, localized baselines, generated data, assets, gameplay, defaults and rendering decisions are preserved. No new runtime dependency/module, wire/event, content row or caller argument is introduced. Helpers and raw evidence remain outside Git. No child agents, installs, credentials access, push, deployment, release or server restart were used.

## NX278 (2026-11-12)

An in-memory LRU index must be serialized across the entire read, eviction, write and publication sequence. Successful request callbacks do not establish transaction commit. Keep a neutral queue tail after both fulfilment and rejection, and fence asynchronous publication with a terminal close flag. Verify a persistent byte cap by reopening storage and independently summing packet bytes; a live HUD counter can hide a lost update.

STATUS: GO
