# NX291 — streamed XB1 fidelity samples

Base: `d00553c031b2c0d19d21107dccf67de86ca6781e`. Branch: `mac/NX291`.
Native darwin/arm64; no network, installation, renderer, GPU, deployment or push.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX291` (`OUT`).
The staged trusted inputs are in `OUT/input` (`INPUT`); `SELECTOR=INPUT/test_select.mjs`.
All baseline comparisons use the pinned base above.

## Behavior and implementation

The original reader traversed the sample array for each parameter and again for
grids, and used its `.length` as the sample count. A one-shot iterable therefore
lost all parameters after the first and reported an undefined sample count.
The caller also retained 20,000 complete kit samples for each group.

`checkFidelity` now initializes parameter, deviation and grid accumulators,
feeds every sample through them in one traversal, then finalizes parameter
metrics followed by grid metrics. State contains scalar counts, sums, extrema,
categorical counts and source-law descriptions. The public signature and result
keys are unchanged. The independent source laws, provenance, strict 2 percentage
point limits, numeric tolerances and non-dock rejection reference remain intact.

The existing kit tests directly yield draws from the same four seed prefixes.
Every existing group still has 20,000 draws. Conditional retry selection,
result caching, matching-metric checks and failure removal are unchanged.
The registered kit test names, schema/hash assertions and byte regeneration
assertions remain unchanged.

## Equivalence and retention

The dispatch reader and kit test were copied unchanged to `OUT/oracle` before
implementation; their source diff against the base was empty. No committed
test reads that snapshot or contains a duplicate reader.

Small equivalence ran before full real equivalence: 49 synthetic source-law
fixtures, 17 small real family/context groups, and 15 negative controls. Arrays
and guarded one-shot iterables match the isolated oracle exactly, including
empty input, unchecked/pinned parameters, malformed grids and rejected states.
Evidence: `oracle/small-proof.log`, `oracle/small-proof.json`.

The real kit test was relocated only in owned scratch to wrap its sampler and
reader. All 24 original calls match: 14 default, 7 conditional, three context,
and zero currently triggered branch retries. This covers 480,000 draws per side.
Every group has identical ordered seed/context hashes, exact integer counts,
metric/key order, source origins and failures. All 4,336 floating fields match
exactly (maximum absolute/relative difference zero), exceeding the required
1e-12 absolute or 1e-10 relative tolerance. Evidence: `oracle/traced-groups.jsonl`,
`oracle/real-proof.json`, `oracle/final-traced.tap`.

All 16 f12 source variants also match the isolated reader using the unchanged
`branch:` sequence: 320,000 additional draws per side, every group 20,000,
maximum floating difference zero. These supplemental groups do not change the
17 registered kit tests or their existing retry decisions. Evidence:
`oracle/branch-proof.json`, `oracle/branch-proof.log`.
All 20 discarded initial failures have a matching metric in the exact current
conditional recheck, with the same name and source origin and no matching
recheck failure. Evidence: `conditional-justifications.json`. An unrelated
f11 style failure in a recheck is preserved in the raw oracle comparison;
the existing retry policy is unchanged.

Retention is structural, independent of N: the lazy producer yields one sample
directly, and the reader finishes all parameters and grids before advancing.
Neither accumulator stores a complete sample or a closure over one. At iterator
transfer the previous consumer reference and next producer result account for
at most two complete samples. Caller-owned array storage is outside this bound.
Revocable proxies invalidate the previous sample and its nested arrays before
the next draw; they detect buffering and deferred consumption. Each of the 24
real calls records one traversal, 20,000 creations/consumptions/releases and at
most one active guarded sample. The committed tests also check N=20,000 and
40,000 and reject six structural retention mutants. No GC/finalizer timing is
used. Counts/maps may contain source condition/state keys; they never contain
complete sampled rows.

## A0–A4 commands and results

Each command ran from the implementation checkout, with explicit deadlines.
Temporary test outputs use `TMPDIR=OUT/tmp`; CPU test concurrency is one.

| Gate | Command (paths abbreviated as defined above) | Exit/result | Evidence |
| --- | --- | --- | --- |
| A0 | Supplied regular-file tar bootstrap with SHA-256 verification and 30 s tar deadlines | 0 | `input/MANIFEST.json`, `dispatch.json` |
| A0 | `node INPUT/deadline.mjs 60 node INPUT/audit.mjs inputs` | 0, INPUTS_OK | `a0.log` |
| A0 | `node INPUT/deadline.mjs 120 node INPUT/audit.mjs contracts BASE` | 0, all three REQUIRES | `a0.log` |
| A1 | `node INPUT/deadline.mjs 300 node --test --test-concurrency=1 tests/qa/nx291_fidelity_stream.test.mjs` | 1; intended named behavior assertion, no skip/TODO/setup failure | `base-red.tap`, `base-red.exit`, `base-red-explicit.tap` |
| A1 | `git diff BASE -- tests/fixtures/gfx_xb1/source_reader.mjs tests/gfx_xb1_kits.test.mjs` before implementation | 0, empty | `base-source.diff` |
| A2 | Identical regression command | 0; 6 pass, 0 fail/skip/TODO | `final.tap`, `final.exit` |
| A2 | `node INPUT/deadline.mjs 2400 node INPUT/audit.mjs regressions` | 1; 131 pass, 2 base/env failures (one child and its parent), 6 inherited skips | `regressions.tap`, `regressions.exit` |
| A2 | `node INPUT/deadline.mjs 300 node INPUT/audit.mjs references` | 0; nine read-only reference files | `references.log` |
| A3 | `node INPUT/deadline.mjs 180 node SELECTOR --base BASE --json --no-cache` | 0; full=false, 47/1515 files | `test-select-plan.json` |
| A3 | `node INPUT/deadline.mjs 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base BASE --run --no-cache --concurrency 1 --test-timeout 900000` | 1; 615 pass, 23 attributed failures, 16 inherited skips across 47 files | `test-select.log`, `test-select.exit` |
| A4 | `node INPUT/deadline.mjs 120 node INPUT/audit.mjs final BASE` | 0; scope, syntax and Provides pass | `final-audit.log` |
| A4 | `node INPUT/deadline.mjs 30 git diff --stat BASE` | 0; six allowed files | `diff-stat.log` |
| A4 | `node INPUT/deadline.mjs 120 node OUT/scan-changes.mjs` using `scanBrandText`/`brandHits` and validated repository allowlist | 0; six files, zero hits | `brands.json` |

The initial one-shot assertion is unchanged between the captured red test and
the final test (`same-regression.json` verifies byte equality of that test call).
The default reporter here emits spec text; additional explicit TAP runs record
both red and final assertions (`base-red-explicit.tap`, `final-explicit.tap`).
The trusted dependency evidence in
`INPUT/facts.json` records `NOIBO_MERGED NXSd ecdbef7d36 08:22`; no merge marker was
created by this job. Admission remains the trusted precheck/final gate's concern.

The canonical and staged selectors are byte-identical, SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Concurrency and child deadlines bound the run for this host; no selected file is
dropped. The final plan still selects the same 47 files with full=false.

```text
TEST_SELECT pass=615 fail=23 files=47 ms=1459436 skip=16
```

All six NX291 cases pass in the selected run without skip/TODO. The 23 failures
comprise 19 base/env failures and four NX87 transient results (three nested cases
and their parent). All ten failed files and every failure name are retained in
`test-select-summary.json`, `selected-failures.json` and the appendix below.
The 16 inherited skips are six NX82 Linux-only cases, two optional R0 input
cases (`R0_OV`/`R0_ATTACH` absent), and eight pre-existing Python/Pillow gates.
Their complete names and reasons are retained verbatim in `selected-skips.log`.
None supplies coverage for NX291's acceptance.

Base controls use an owned detached worktree at the pinned base, with read-only
links to the same preinstalled `server/node_modules` and `tools/qa/node_modules`.
No install is performed. The common control command is
`node INPUT/deadline.mjs SECONDS node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap FILES`,
run with cwd `OUT/base` and `TMPDIR=OUT/base-tmp`.

| Exact control files | Seconds | Exit/counts and attribution | Evidence |
| --- | ---: | --- | --- |
| `tests/nx20_hermetic_inputs.test.mjs` | 300 | 1; identical g5b assertion and parent failure, including exact numeric differences; base/env | `base-nx20.tap`, `base-env-nx20.json` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 300 | 1; 2 pass, 4 fail, missing native `prctl`; base/env, exact traces after root/address normalization | `base-nx86.tap`, `base-env-nx86.json` |
| `tests/j12b_spots.test.mjs`, `tests/v2/g16a_ingestion.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs` | 300 | 1; 5 pass, 4 matching failures, 1 cancelled. The additional 115 s NX07 negative-mutation timeout is absent in candidate; the four selected failures are base/env | `base-selected-extra.tap`, `base-env-extra.json` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 300 | 1; 6 pass, 1 fail, same `art.json` assertion; base/env | `base-nx46.tap`, `base-env-extra.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx81_authority_fixture_lifetime.test.mjs` | 600 | 1; 6 pass, 5 fail, identical unsupported-host/barrier assertions; base/env | `base-nx75-nx81.tap`, `base-env-extra.json` |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 300 | 0; 39 pass, 0 fail/skip | `base-nx87-full.tap` |
| `tests/pages/build_pages.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs` (plain loader; `--test-timeout=900000`) | 900 | 1; 33 pass, 5 fail, 0 cancelled/skip; identical source-context errors and fixture-barrier assertions; base/env | `base-pages.tap`, `base-env-pages.json` |

The first NX87 name-filter attempt matched no nested case and is not credited as
coverage (`base-nx87.tap`); the complete file above was then run. NX20's two
regression failures are one inherited cause: the g5b vehicle snapshot differs at
the same final floating digits on both checkouts. E10 has zero misses and all
87 script-hygiene tests pass. Native NX82's six platform skips remain inherited.

Three additional candidate NX87 commands ran the complete exact file with the
same register/TAP arguments and a 180 s outer deadline. Each passes 39/39 with
zero cancelled/skip/TODO (`nx87-replay-1.tap` through `nx87-replay-3.tap`,
`nx87-replays.json`). The initial selected failures are preserved: its `ps`
subprocess exceeded a 1 s deadline. The base replay and all three unchanged
candidate replays pass; the report treats these as transient host observations,
without claiming that a reader change fixes their cause or historical CI.

The small, real and supplemental branch oracle commands were, respectively,
`node INPUT/deadline.mjs 300 node OUT/oracle/small-proof.mjs`,
`node INPUT/deadline.mjs 900 node --test --test-reporter=tap OUT/oracle/base-traced.test.mjs`
followed by the same command for `OUT/oracle/final-traced.test.mjs`, and
`node INPUT/deadline.mjs 900 node OUT/oracle/branch-proof.mjs`. All exit zero.
Both relocated kit test runs pass all 17 tests without skips. The original
source helper functions `at`, `expected`, `originFor`, `weight` and
`nonDockDoorLaw` are byte-identical (`independent-laws.json`).

## Scope and reference classification

Only the two allowed existing test files, the new QA test, two files under
`tests/qa/fixtures/nx291/`, and this report are changed. NX82 inventories/schedules,
E10 allowances, production code/content, generated data, tooling and
`KNOWLEDGE.md` are read-only. `checkFidelity` still matches Provides.

`OUT/extended-references.log` contains literal `git grep -n -F` searches on BASE
across `tests/**`, `server/test/**`, `tools/**`. `checkFidelity`/reader callers
remain the allowed kit test. The renamed `gridMetrics` has only two original
reader-local hits. New accumulator, generator, fixture and test helper names and
paths have no base callers. The actual four seed literals occur only in the kit
test; other substring hits such as object `context:` properties or prose
`branch:` are unrelated and unchanged. Historical NX167/NX89 data and the NX82
consumer runner are unchanged data/enumerators; the XB1 acceptance tool receives
the audit's syntax/reference check. The classified regression set remains the
five exact files in the supplied facts: kit, NX82, E10, NX20 and script hygiene.
The extra local `tail`, `guard`, `names` and `visit` signature probes also remain
in the log; identically named locals elsewhere are unrelated lexical bindings,
with no API or literal contract changed there. New report/family/test marker
probes have no base consumers. Final E10 rerun: 3/3 pass, no misses.

NX82's Linux-only lifetime tests skip natively here. Independently, the final
`node --test --test-reporter=tap tests/gfx_xb1_kits.test.mjs` subtest-name bytes
match its inventory exactly: 17 tests, 17 pass, 0 fail/cancelled/skipped/TODO.
All 14 `XB1_METRICS` JSON files are byte-identical before/after. The kit file
still creates zero workers. Evidence: `inventory-metrics-check.json`, `after.tap`.
Census, hygiene, scope and brand checks pass with the base/env exception above;
`read-only-check.json` also verifies the eight named read-only contract paths.

## Descriptive wall time and RSS

Pinned command on the base and candidate:
`/usr/bin/time -l node --test --test-reporter=tap tests/gfx_xb1_kits.test.mjs`
(900 s outer deadline; `XB1_METRICS` points to separate owned directories).

| Version | Wall time | Maximum RSS | Tests |
| --- | ---: | ---: | --- |
| Dispatch base | 25.20 s | 925,466,624 bytes | 17/17 pass |
| Streamed reader | 26.02 s | 342,818,816 bytes | 17/17 pass |

These are descriptive single runs under concurrent host load. Acceptance uses
oracle equivalence and the structural retention bound. No timing speedup,
historical CI root cause, scene/render improvement or GPU result is claimed.
Evidence: `before.tap`, `before.time`, `after.tap`, `after.time`.

## All selected failures

1. NX86 actual original consumer passes inside a three-slot outer environment — base/env (`base-env-nx86.json`).
2. NX86 supervisor reaps detached descendants and removes owned fixtures on failure — base/env (`base-env-nx86.json`).
3. NX86 supervisor reaps detached descendants and removes owned fixtures on abort — base/env (`base-env-nx86.json`).
4. NX86 supervisor reaps detached descendants and removes owned fixtures on deadline — base/env (`base-env-nx86.json`).
5. two generator runs produce byte-identical checked-in outputs — base/env (`base-env-extra.json`).
6. G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps — base/env (`base-env-extra.json`).
7. NX07 migration scope: migration 220 target accepts current catch-up — base/env (`base-env-extra.json`).
8. NX07 migration scope: G9r migration 240 target accepts current catch-up — base/env (`base-env-extra.json`).
9. NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs — base/env (`base-env-extra.json`).
10. NX75 lifetime: actual NX07 target cancellation drains startup before the next target — base/env (`base-env-extra.json`).
11. NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts — base/env (`base-env-extra.json`).
12. NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection — base/env (`base-env-extra.json`).
13. NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal — base/env (`base-env-extra.json`).
14. NX81 cancellation at the live allocation barrier is followed by a complete fresh consumer — base/env (`base-env-extra.json`).
15. kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD — base/env (`base-env-pages.json`).
16. deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản — base/env (`base-env-pages.json`).
17. NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings — base/env (`base-env-pages.json`).
18. NX83 independent real build outputs clean success, refusal and error siblings — base/env (`base-env-pages.json`).
19. NX83 interruption fails the owned child and reaps descendants before scratch deletion — base/env (`base-env-pages.json`).
20. all 32 actual spec mutations fail their relevant original assertion and restore cleanly — host/load transient (`nx87-replays.json`).
21. permission contract: XB10b.md — host/load transient (`nx87-replays.json`).
22. permission contract: E15FU-FOLLOWUP.md — host/load transient (`nx87-replays.json`).
23. permission contract: XB10h1.md — host/load transient (`nx87-replays.json`).

## NX291 (2026-11-12)

Ghi chú append-ready cho integrator: Khi kiểm phân phối có nhiều tham số và lưới
phụ thuộc nguồn, khởi tạo bộ đếm theo tham số, nạp từng mẫu đúng một lần, rồi xuất
metric theo thứ tự cũ. Giữ oracle nguồn độc lập, seed, số lượt và chính sách kiểm
lại có điều kiện. Dùng oracle cũ cô lập ngoài Git để so mọi nhóm, proxy thu hồi
để bắt đọc trễ và kiểm cấu trúc để chặn giữ mẫu; không dùng thời điểm GC hoặc
thời gian chạy trên máy chia sẻ làm cổng chấp nhận.

STATUS: GO
