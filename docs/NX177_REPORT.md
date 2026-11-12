# NX177 — migration 220 memory budget

Source/base SHA captured before edits: `fcda5958a0339f545bb479ca005f992996956adc`. Branch: `mac/NX177`. Host: native arm64 macOS, Node 24.22.2. Started 2026-11-12 00:33:12 UTC. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX177`.

The mandatory **A0 stop gate fired before any fixture change**. One PGlite database plus the full production migration reached **1,691,680,768 bytes**, exceeding the **335,544,320-byte (320 MiB)** budget by **1,356,136,448 bytes**, or 5.04 times the budget. The floor log completed at 00:34:08 UTC, and all original base invocation measurements completed at 00:36:32 UTC; a0-timing.json retains those filesystem timestamps. Feature work stopped at the floor gate, within the T+35 limit. No fixture, original test, SQL, migration runner, Wasm flags or CI policy was changed. The committed code addition is a diagnostic regression that remains red on the unchanged target. This is an incomplete memory-budget deliverable and is NO-GO.

## A0: measurements and cause

The dispatch CI evidence reports a 5,368,709,120-byte cgroup, concurrency 16, 298 OOM events and 33 OOM kills. Migration 220 was SIGKILLed at about 3.5 seconds, then passed a serial rerun in 30,891 ms. Those are supplied Linux observations, not measurements taken on this Mac. The budget is exactly cgroup memory.max / 16.

The one-instance floor probe is an OUT-only script importing the real createDb and migrate. It creates one in-memory PGlite database, applies all 98 production migrations and closes it in finally. After createDb, before migration, sampled RSS was already **1,627,982,712 bytes**. After full migration it was **1,663,880,200 bytes**. /usr/bin/time -l recorded the kernel peak **1,691,680,768 bytes**. Open counts were 0 → 1 → 0; no scope directories were created. See floor.mjs and base-floor.log.

The following are uninstrumented /usr/bin/time -l peaks, in bytes. Each triplet lists concurrent copies #1 / #2 / #3. Final values are a fresh A1 run against the same unchanged fixture and target, not an optimized implementation.

| Form | Copies | A0 base peak RSS, bytes per copy | Final peak RSS, bytes per copy |
| --- | ---: | --- | --- |
| ci | 1 | 1,615,020,032 | 1,647,575,040 |
| ci | 3 | 1,603,174,400 / 1,603,174,400 / 1,616,592,896 | 1,649,868,800 / 1,660,010,496 / 1,661,075,456 |
| nx07 | 1 | 1,616,805,888 | 1,652,326,400 |
| nx07 | 3 | 1,650,147,328 / 1,655,144,448 / 1,610,563,584 | 1,635,696,640 / 1,669,283,840 / 1,629,667,328 |

All measured targets exited 0, with the same six passing names and no leftover fixture roots. The original uninstrumented triple sums of per-process high-water marks were **4,822,941,696 bytes** (CI) and **4,915,855,360 bytes** (nx07); sums of independent peaks are not simultaneous cgroup usage. Timestamped observation passes below separately estimate simultaneous aggregate RSS.

The base already runs public then game sequentially, creates one closed template per schema, and closes each clone before the next stage. The first instance is sufficient to exceed the budget. After the first template close, sampled RSS remained **1,567,571,832 bytes** (CI observation) and **1,571,520,616 bytes** (nx07 observation). Later RSS can fall after reclamation; close is not an immediate RSS reset. The traces show no overlap of two live PGlite instances within one run. These observations support a high initialization/lifecycle footprint rather than a live-handle count bug. Mac RSS cannot establish the exact Linux allocator peak or reproduce Linux OOM victim selection; no SQL bug was found or claimed.

## Per-stage observations

OUT-only synchronous loader hooks wrap the real createDb/close and mark template/owned/catch-up boundaries in the unmodified source in memory. They do not substitute SQL, assertions or database results. Events include open/close counts and immediate fixture directory listings; a 25 ms unref'ed sampler adds RSS observations. Tables use the maximum sampled process.memoryUsage().rss within each stage, not cumulative resourceUsage().maxRSS. Short spikes can fall between samples; the uninstrumented kernel peaks above remain the acceptance measurement. The CI form also imports wasm.mjs indirectly through scopes.mjs; both entry orders were still measured independently.

### ci stage peaks (bytes)

| Stage | Alone | Concurrent #1 | Concurrent #2 | Concurrent #3 |
| --- | ---: | ---: | ---: | ---: |
| public/template-220 | 1,567,948,664 | 1,634,276,088 | 1,574,961,040 | 1,595,736,144 |
| public/owned | 1,573,568,760 | 411,635,992 | 1,581,007,072 | 1,252,506,864 |
| public/catch-up | 413,947,384 | 594,499,328 | 422,236,752 | 406,754,040 |
| game/template-220 | 1,082,637,848 | 1,134,461,640 | 1,084,980,400 | 1,059,552,768 |
| game/owned | 921,042,552 | 1,134,969,568 | 943,176,880 | 917,454,216 |
| game/catch-up | 934,380,208 | 971,933,248 | 1,129,940,088 | 930,234,672 |

### nx07 stage peaks (bytes)

| Stage | Alone | Concurrent #1 | Concurrent #2 | Concurrent #3 |
| --- | ---: | ---: | ---: | ---: |
| public/template-220 | 1,571,881,064 | 1,610,289,528 | 1,578,008,320 | 1,627,738,872 |
| public/owned | 1,584,825,336 | 1,273,138,904 | 1,235,909,704 | 1,632,195,656 |
| public/catch-up | 435,278,440 | 408,458,144 | 414,815,952 | 413,685,048 |
| game/template-220 | 1,118,321,672 | 1,084,553,864 | 1,080,982,872 | 1,109,540,592 |
| game/owned | 1,128,234,376 | 1,085,061,816 | 917,273,920 | 1,114,898,280 |
| game/catch-up | 1,130,120,096 | 1,096,598,192 | 1,103,529,200 | 1,122,748,256 |

## Open instances and temporary directories over time

| Form | Copies | Opens / closes | Peak live DBs | Peak scope roots / templates / clones | Live DBs / roots at exit | Sampled aggregate RSS, bytes |
| --- | ---: | ---: | ---: | --- | --- | ---: |
| ci | 1 | 6 / 6 | 1 | 1 / 1 / 1 | 0 / 0 | 1,627,292,280 |
| ci | 3 | 18 / 18 | 3 | 3 / 3 / 3 | 0 / 0 | 4,871,618,992 |
| nx07 | 1 | 6 / 6 | 1 | 1 / 1 / 1 | 0 / 0 | 1,618,657,408 |
| nx07 | 3 | 18 / 18 | 3 | 3 / 3 / 3 | 0 / 0 | 4,857,117,400 |

Each schema contributes one template database and two independent clones: 3 opens / 3 closes, and 6 / 6 per run. Every stage has at most one live DB. The closed template directory remains until fixture.close; a clone is present only during its stage and is removed before the next clone starts. Scope root/template/clone counts end at zero. The three-copy groups reach three live DBs, never more, and close all 18 handles. Immediate child listings also retain migration-directory names for every transition. Raw traces: base-measurements/*-observed/trace.jsonl and base-timeline/*/trace.jsonl. Merged wall-clock timelines: timeline-ci-1.jsonl, timeline-ci-3.jsonl, timeline-nx07-1.jsonl, timeline-nx07-3.jsonl; summary: timeline-summary.json. Aggregate RSS uses each process's latest sample and is an estimate, not a cgroup peak.

Success-path cleanup is observed. Failure/cancellation reclamation of a repaired scope fixture is **not certified**, because A0 forbade proceeding with the repair. No claim is made that the pre-existing scope API now meets that requirement.

## Regression and assertion preservation

The first repository code edit was tests/v2/nx177_migration_budget.test.mjs. It runs both exact target forms once alone and as three concurrent copies, waits for all copies, asserts normal exit, all six baseline names, no nx07-scope-* directories in each private TMPDIR, and a real RSS measurement before checking the unchanged 335,544,320-byte limit. It also cross-checks the target's budget declaration once a copy fits the budget. On Darwin it parses /usr/bin/time -l; on Linux its inherited in-child exit hook records resourceUsage().maxRSS × 1024 and excludes the launcher's own reading. Both stdout and stderr, including TAP diagnostic prefixes, are accepted for that hook. Linux behavior still requires the commands below on a Linux host.

base-red-exact.spec.log preserves the requested exact A1 command. Node 24 defaults to the spec reporter here, so an additional outer --test-reporter=tap run preserves actual TAP in base-red.tap. Child invocation arguments stay unchanged. final.tap is a fresh actual TAP run. Both fail on RSS assertions, with no setup, timeout, import, name-population, target exit or fixture-leak failure. Per-copy records are in base-red/, base-red-tap/, selector-budget/ and final-budget/.

All original files remain byte-identical to the pinned base. contracts.json records hashes of migration_220, nx07, both shared fixture APIs, the Linux refusal guard and migrate.js. Therefore the owned/catch-up, fresh history, empty second migrate, assertCoreOwned, game forward migration, locale-index and post-forward proofs are all preserved. No skip, TODO, weaker check, production change or API change was introduced. nx07/nx75 API consistency is preserved by leaving those APIs unchanged.

## Commands and outcomes

All long commands use the supplied dl helper in deadline.sh. OUT and TMPDIR point inside the named result directory. No full suite, install/download, child agent, push, deployment, release, service restart or credential access was used.

| Command / artifact | Exit | Result |
| --- | ---: | --- |
| A0: `dl 600 /usr/bin/time -l node "$OUT/floor.mjs"` — base-floor.log | 0 | One create / close, 98 production migrations; floor exceeds budget |
| A0: `dl 1200 node "$OUT/measure-base.mjs"` — base-measurements/ | 0 | Both exact forms, alone and three concurrent, plus separate observation passes; every target exits 0 with six names |
| A0 timeline: `dl 1200 node "$OUT/measure-timeline.mjs"` — base-timeline/ | 0 | Timestamped real create/close, stage and directory observations |
| A1 exact: `dl 900 node --test --test-concurrency=1 tests/v2/nx177_migration_budget.test.mjs` — base-red-exact.spec.log | 1 | Eight budget failures; all target exits/names/cleanup assertions pass |
| A1 TAP: same outer command with `--test-reporter=tap` — base-red.tap | 1 | Eight budget failures plus their failing parent; zero skips/cancellations/TODOs |
| A2: migration 220, serial run 1 — a2-migration-1.tap | 0 | Same six passing names, zero skip/cancel/TODO |
| A2: migration 220, serial run 2 — a2-migration-2.tap | 0 | Same six passing names, zero skip/cancel/TODO |
| A2: migration 220, serial run 3 — a2-migration-3.tap | 0 | Same six passing names, zero skip/cancel/TODO |
| A2: nx07 `--test-name-pattern="unrelated forward DDL"` — a2-nx07.tap | 0 | One selected case; 2 PASS + 7 DETECTED mutations |
| A2: nx75 `--test-name-pattern="acquisition\|pending acquisition\|unsupported supervisor"` — a2-nx75.tap | 1 | 2 pass / 1 base/env failure; the acquisition case also calls runProcess |
| A3: selector JSON — selection.json | 0 | full=false, 33/1414 files |
| A3: selector run — test-select.log | 1 | Literal summary below; no full suite |
| Pristine base replay — base-env/replay.json | 0 | 7 focused replay commands; same inherited failure names/causes |
| Final A1 TAP — final.tap | 1 | Eight RSS failures; all eight children exit 0, six names each, no leftover scope roots |
| A4: `dl 300 node tools/ci_brand_grep.mjs --json` — brand.json | 0 | No global hits; changed-file scan is recorded separately |

Literal selector line:

```text
TEST_SELECT pass=349 fail=27 files=33 ms=1199110 skip=10
```

The selector's full=false gate is recorded in selection.json. Selected Linux-only failures are failures, never counted as passes. They are classified from a focused replay with both new files temporarily held in OUT, restoring a clean worktree at the pinned base; base-env/status.json proves that state, and finally restores the two files. No stale noibo ref or alternate base was used.

| Classification | Failing subtest on both base and final | File |
| --- | --- | --- |
| base/inherited | E10 every pinned Git, host or box input declares its environment contract | tests/e10_hermetic_census.test.mjs |
| base/env | NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs |
| base/env | complete original consumer with absent host archives and unrelated cwd | tests/nx87_overlap_fixture_contract.test.mjs |
| base/env | complete original consumer with misleading host archives and unrelated cwd | tests/nx87_overlap_fixture_contract.test.mjs |
| base/env | all 32 actual spec mutations fail their relevant original assertion and restore cleanly | tests/nx87_overlap_fixture_contract.test.mjs |
| base/env | missing and inherited-missing inputs fail explicitly in the complete original consumer | tests/nx87_overlap_fixture_contract.test.mjs |
| base/env | deadline and abort reap owned descendants and close supervisor handles | tests/nx87_overlap_fixture_contract.test.mjs |
| base/inherited | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | tests/pages/build_pages.test.mjs |
| base/inherited | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs |
| base/env | NX07 migration scope: migration 220 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs |
| base/env | NX07 migration scope: G9r migration 240 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs |
| base/env | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | tests/v2/nx75_migration_fixture_lifetime.test.mjs |
| base/env | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | tests/v2/nx75_migration_fixture_lifetime.test.mjs |
| base/env | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | tests/v2/nx75_migration_fixture_lifetime.test.mjs |
| base/env | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | tests/v2/nx75_migration_fixture_lifetime.test.mjs |

NX07/NX75 supervisor failures report the same Linux /proc/prctl requirement and unsupported darwin platform on base. NX75's startup-held case fails waiting for a real DB that the unsupported supervisor never starts. The acquisition/assertion/cleanup case reaches a Linux spawn-error check even in the A2 filtered selection. NX86/NX87 fail on the absent prctl symbol. E10 reports the same pre-existing tests/npc5/nk1b.test.mjs host-path declaration. The two Pages failures reproduce the same source-context catalog errors in unchanged runtime files; the deploy CLI case uses the repository stub, with real deployment disabled. These inherited failures alone do not cause NO-GO. The new budget regression is the deliverable's failure and remains unresolved.

A2 exact commands:

```bash
for i in 1 2 3; do dl 600 node --import ./tests/v2/fixtures/nx07/wasm.mjs --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/migration_220.test.mjs || exit 1; done
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern="unrelated forward DDL" tests/v2/nx07_migration_scope.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern="acquisition|pending acquisition|unsupported supervisor" tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

A3 exact commands:

```bash
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache > "$OUT/selection.json"
dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache
```

## Linux CI follow-up and knownFailing proposal

The host orchestrator owns ci/serial.json. Its old reason, count assertion 242 !== 232, is stale for the pinned target: all six assertions pass in the direct Mac runs. **Propose removal of migration_220 from knownFailing only after the budget is made attainable and the following Linux commands are green**, preserving every existing check. Keep the policy unchanged for this NO-GO result. No ci/serial.json edit was made.

Run on Linux with readable /proc, prctl subreaper capability and Python 3; retain per-run output and the same deadlines:

```bash
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/migration_220.test.mjs
dl 600 node --import ./tests/v2/fixtures/nx07/wasm.mjs --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/migration_220.test.mjs
dl 900 node --test --test-concurrency=1 tests/v2/nx177_migration_budget.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

NX07 must pass all 3 top-level cases, including both real runTarget children and all mutations. NX75 must pass all 6 cases, including target/G7 startup cancellation, acquisition/cleanup errors, pending-handle reclamation, explicit host refusal, and parent-exit/deadline descendant reaping. Linux supervised execution was not available on this Mac and is not claimed as passed. The supplied dependency admission log was not attached; the trusted depsd owns that check. No admission marker was synthesized.

## Scope, brands and Provides

Only two new tracked files are delivered: tests/v2/nx177_migration_budget.test.mjs and docs/NX177_REPORT.md. git diff --stat against the captured base, the pre-add untracked inventory, git diff --check, and the final changed-file list are retained in diff-stat.txt, untracked-in-scope.txt, diff-check.log/exit and scope.json. Browser/GPU/diag acceptance is not applicable to this test-only diagnostic delivery; no GPU or browser quality claim is made.

Global brand grep has no hits. brand-changed.json scans both changed files explicitly and records no hits. All 6 source REQUIRES regexes still match; original tracked source remains unchanged. The external dependency log remains host-owned.

| Provides | Regex | Behavior |
| --- | --- | --- |
| migration_220.test.mjs: MIGRATION_220_RSS_BUDGET = 335544320 | FAIL: intentionally not added after mandatory A0 stop | FAIL: all measured runs exceed the budget |
| nx177_migration_budget.test.mjs: maximum resident set size / maxRSS | PASS | PASS as a diagnostic regression: all 8 real children are measured and rejected for exceeding the unchanged budget; Linux hook awaits Linux CI |

The final mandatory item-by-item audit is `/Users/macstudio/hp-world-work/jobs-out/NX177/self_review.md`. Unresolved required items remain FAIL, so GO is forbidden. The report in this worktree and OUT is byte-identical. Completed diagnostic code and this report are committed only on mac/NX177 with the requested Vietnamese subject and co-author trailer.

## NX177 (2026-11-12)

- Đo sàn một PGlite thật trước khi tối ưu vòng đời fixture. Trên Mac arm64 này, một DB + migrate đầy đủ đạt peak RSS 1.691.680.768 B, vượt budget 335.544.320 B ngay khi chưa có clone đồng thời; A0 bắt buộc dừng sửa tính năng.
- Template đã đóng vẫn có thư mục snapshot; không đếm nó là instance sống. Đếm create/close và thư mục theo stage: base có 6 mở / 6 đóng, đỉnh 1 DB sống mỗi lượt; 3 lượt đồng thời có 18 / 18, đỉnh 3 và 0 DB/root lúc thoát. close không bảo đảm RSS hạ ngay; phân biệt RSS mẫu theo stage với maximum RSS cả đời process.
- Đo riêng lệnh CI và lệnh preload wasm.mjs trước. Supervisor NX75 cần Linux /proc, prctl và Python 3; replay lỗi trùng base trên Darwin là base/env, không phải PASS. Chỉ host bỏ knownFailing sau khi budget và cả NX07/NX75 Linux xanh.

STATUS: NO-GO: A0 single-PGlite floor exceeds the required 335544320-byte RSS budget
