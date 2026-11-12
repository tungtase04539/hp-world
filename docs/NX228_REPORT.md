# NX228 — streaming GDD source analysis

genericChecks now retains NPC, REL and the current source AST, aggregates evidence, then releases the current AST before parsing another file. The final result and CLI outputs match the pinned base. The final RSS median fell 33.9936%; all final peaks are below every base peak. The 4 new regression tests and all 13 unchanged NX182 tests pass, including the real-repository case.

## Source and scope

Captured BASE and source SHA: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`; branch `mac/NX228`; clean checkout confirmed before edits. Final tool SHA-256: `1609c0a84cba1d7c406e61e568a46b287e241e12ba50115ae9d83b291782474c`. Measurements use native arm64, darwin, v24.22.2. The pinned SHA is used for every base comparison; the local base ref is not used.

Only `tools/qa/gdd_trace.mjs`, `tests/qa/nx228_gdd_trace_stream.test.mjs` and this report change. NX182 tests/fixtures, row data, generated trace documentation, telemetry, runtime, content, package files and KNOWLEDGE.md remain unchanged. No dependency installation, network download, release or deployment was performed. Browser/GPU/diag acceptance is not applicable to this source-analysis change.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX228`. Long commands use `node "$OUT/run.mjs" <seconds> <label> <command> ...`; it records stdout, stderr, exit/signal/error and wall time, and kills the owned process group on timeout. The archive pipeline explicitly enables pipefail. The report copy at `$OUT/NX228_REPORT.md` is byte-identical to this file.

## Implementation and contracts

The pre-pass parses the two definition modules once, retains their ASTs and reusable traversal views, builds definitions and reads chapter system IDs. The sorted source pass reuses those canonical parses; every other source is parsed once, contributes relationship/system/context witnesses, then drops its AST and traversal in finally. The original nodesOf remains byte-identical. A private streamNodes view yields the same pre-order/parent links, caches only its node count for the alias bound, and reuses a traversal record consumed immediately by internal destructuring loops. Raw node/parent stacks avoid a record allocation for every visit. Scope lookup records only Identifier nodes, the only node type resolve queries; traversal and declarations remain unchanged. The boolean context-read predicate walks raw nodes without materializing subtree records. Evidence that ultimately uses fileReferences is compacted to the earliest line per sorted file during accumulation; context reads retain all distinct lines. Output ordering, row fields and reason strings are preserved.

Canonical parse errors wait for their sorted source position. Deferred analysis errors retain the base order: parse errors, definition/relationship errors, chapter errors, systems in ID insertion order, then context errors. An oversized-system-ID regression covers lazy regex-engine failures, including a later parse failure and a later unstable alias. Inputs remain unchanged.

`GDD_TRACE_STATS_VERSION = 'gdd-trace-stats/1'` and `genericChecks(tree, {onParse, onRelease} = {})` are exported. Synchronous observer hooks bracket every parse attempt, including failures, and each release; hook return values are ignored. Observers do not alter returned rows. traceRows, scanTree, markdown, CLI handling and schema `gdd-trace/1` remain unchanged. Production changes are confined to genericChecks, its traversal/scope/read-through helpers and the new constant. Import remains inert; the original denied-I/O fixture passes without loading Acorn.

All 3 Provides regexes and their behavior pass in the new test and `contracts.json`. Base admission checks confirm the old genericChecks(tree) signature, scanTree, traceRows, NX182 timeout 60000 and absence of stats. The final scanTree/traceRows signatures and downstream genericChecks prefix still pass. The old exact signature and REQUIRES_NOT are intentionally superseded by TASK 3/Provides, as specified. REQUIRES_LOG is an upstream trusted-depsd admission precondition; no local final_gate.log was supplied and this job creates no merge marker.

## A1 — regression and unchanged NX182 tests

The namespace-import regression was written before production edits. `base-red.tap` exits 1 on the missing stats export, before fixture allocation; no setup/link error, skip or TODO. `base-red-tap.tap` repeats that proof against the final test source, with the candidate tool restored in finally. The final test's first assertion remains the stats version.

| Command (after the bounded wrapper) | Exit | Evidence |
|---|---:|---|
| node --test --test-concurrency=1 --test-timeout=600000 tests/qa/nx228_gdd_trace_stream.test.mjs, before implementation | 1, required red | base-red.tap, base-red.exit.json |
| same command, final | 0; 4/4, zero skip/TODO | final.tap, final.exit.json |
| same command with --test-reporter=tap under /usr/bin/time -l | 0; 4/4 | final-tap.tap, final-tap.stderr |
| node --test --test-concurrency=1 --test-timeout=600000 tests/qa/nx182_gdd_trace.test.mjs | 0; 13/13, zero skip/TODO | nx182.tap, nx182.exit.json |
| node "$OUT/base_red_tap.mjs" | 0; child 1 | base-red-proof.*, base-red-tap.* |
| node "$OUT/heap_negative.mjs" | 0; retained-AST child 1 | heap-negative-proof.*, heap-negative.* |

The small fixture compares every row against an independent eight-row expectation covering all 3 kinds, deduplication/order, missing/available witnesses and input immutability. Twelve precedence cases include both canonical modules failing after an earlier source, unstable aliases before later parse failures, chapter errors and oversized regexes. Missing canonical modules and error paths also balance releases.

The memory fixture has 34 accepted source files (32 large arrays plus NPC/REL), a chapter and explicitly excluded generated/test/fixture entries. Each large source is 120024 bytes; the measured largest single AST costs 6073440 heap bytes, yielding 194350080 bytes if all 32 remain live. Every accepted source parses/releases exactly once, canonical files once, max live 3, final live zero. Forced GC inside onParse measures baseline 8015608, limit 32309368 (= baseline + 4 × AST cost), maximum 8964520. Holding all ASTs exceeds the incremental bound by 8×, exceeding the required 2× margin. Measured test peak is 193724416 bytes (184.75 MiB), below 400 MiB. The retained-AST negative control keeps observer counts balanced until the independent heap assertion fails; bookkeeping alone cannot satisfy this regression.

## A2 — byte and error equality

Command: `node "$OUT/run.mjs" 1200 equality node "$OUT/equality.mjs"`, exit 0. Exact child commands/exits are in equality.json; stdout is equality.tap. R2 is extracted with `git archive "$BASE" js server/src content/v2 tests server/test docs/v2 | tar -x -C "$OUT/r2"` under pipefail.

| Root | JSON cmp | Markdown cmp | Strict JSON cmp | Base/final exit | Base/final strict exit | sourceSha |
|---|---:|---:|---:|---|---|---|
| R1: current checkout, same scanned bytes | 0 | 0 | 0 | 0/0 | 1/1 | pinned BASE |
| R2: base archive, no .git | 0 | 0 | 0 | 0/0 | 1/1 | null |

Strict exits 1 reflect unchanged audit gaps. R1 scans 2996 files and 39718516 bytes, with 17 authored rows and 50 generic rows. All 14 fault-tree base/final pairs exit 2 with byte-identical stderr: early/late syntax, oscillating aliases, broken chapter JSON, invalid system ID, the requested precedence combinations, and oversized system IDs alone and combined with parse/alias/chapter errors. Raw error.*.stderr and cmp results are retained. No source reference or reason string differs.

## A3 — RSS gate

Command: `node "$OUT/run.mjs" 2400 memory node "$OUT/memory.mjs"`, exit 0. Each pair runs base then final CLI on R1 under native `/usr/bin/time -l`, with identical root/JSON/Markdown options. RSS is bytes. Raw output: rss.txt and rss.s*.stderr; full commands, values, hashes and summaries: rss.json.

Set 1 (gate set):

| Pair | Base RSS bytes | Base wall s | Final RSS bytes | Final wall s |
|---|---:|---:|---:|---:|
| 1 | 872071168 | 6.15 | 574652416 | 6.00 |
| 2 | 873381888 | 6.16 | 566706176 | 6.10 |
| 3 | 875888640 | 6.33 | 578338816 | 5.99 |
| 4 | 879411200 | 6.31 | 578142208 | 6.07 |
| 5 | 879919104 | 6.19 | 576684032 | 6.10 |
| 6 | 881688576 | 6.22 | 578813952 | 6.15 |
| 7 | 869875712 | 6.25 | 586563584 | 5.97 |

Base median 875888640 bytes, range 869875712–881688576, spread 1.3487%, median wall 6.22 s. Final median 578142208 bytes, range 566706176–586563584, spread 3.4347%, median wall 6.07 s.

Spread is (max − min) / median. The final gate uses set 1: median ratio 0.6600635990 ≤ 0.75; max(final) 586563584 < min(base) 869875712. Both spreads are below 15%; no noise rerun was needed. The earlier array-based streaming revision was NO-GO: noise after its prescribed 2 sets, and its second median narrowly missed the reduction gate. All 28 samples, raw output and source hash are retained in rss.before-iterator.txt/json with before_iterator_gdd_trace.mjs. A first lazy-record revision also missed the reduction gate; all 14 values and source are retained in rss.lazy-records.txt/json and lazy_records_gdd_trace.mjs. The final implementation then removed per-visit record/child-array allocations, reduced scope entries and compacted file-level evidence; the complete protocol was restarted on that changed source. Earlier values and single exploratory prototype measurements are not pooled or selected into the final gate. Preliminary measurements before the additional precedence fix are also retained as rss.before-edge.txt/json. No GC flags or explicit collection are added to the CLI.

## A4 — concurrent load evidence

Command: `node "$OUT/run.mjs" 1200 load node "$OUT/load.mjs"`, exit 0. Four sibling processes each allocate/touch 1073741824 bytes and continuously update one byte per page. Readiness RSS values are 1089604392, 1089964840, 1089899256, 1089768232 bytes. With all four alive, 3 base CLI runs execute concurrently, then 3 final runs, then the unchanged NX182 file once under the same load. All 4 loaders are terminated and reaped in finally. Raw native time output and TAP are in load.*.stderr/tap; commands, readiness, exits and cleanup are in load.json.

| Run | Exit | Wall s | Peak RSS bytes |
|---|---:|---:|---:|
| load.base.1 | 0 | 7.07 | 869990400 |
| load.base.2 | 0 | 7.04 | 869236736 |
| load.base.3 | 0 | 7.00 | 872464384 |
| load.final.1 | 0 | 6.92 | 580698112 |
| load.final.2 | 0 | 6.88 | 577388544 |
| load.final.3 | 0 | 6.85 | 587546624 |
| load.nx182 | 0 | 7.28 | 589332480 |

No CI-style kill occurred on this host. This experiment imposes no 5 GiB cgroup limit and does not establish that the Linux failure can no longer occur. It is evidence only; the gate is A3 and the new collection regression.

## A5 — selected tests and base controls

Both exact selector commands use `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1`, with `--json --no-cache` (180 s bound) and `--run --no-cache` (1800 s bound). selection.tap records full=false and 44/1461 files. No selected file is dropped and no full suite is run. The run's literal footer is:

```text
TEST_SELECT pass=564 fail=14 files=44 ms=655443 skip=10
```

The first complete run is also retained in selected.first.*: `TEST_SELECT pass=561 fail=17 files=44 ms=1470148 skip=10`. Current run stdout/stderr/exits are selected.*; watcher output is selected-watch.*. selected.source.json confirms identical tool/test hashes before and after the final run. The final native probe cases and catalog-temp case pass; every remaining failing case has base evidence. All NX228 and NX182 checks pass. Standalone E10 and NX20 commands also ran with explicit bounds; e10.* records 2 pass/1 fail, nx20.* records 24 pass/2 fail.

`node "$OUT/run.mjs" 4800 base-controls-resume node "$OUT/compare_base.mjs" --resume` compares bounded exact selected-failure names (original group preload/concurrency), plus both standalone census files. Its raw comparison exits 1 because the transient catalog case changes between phases; the explicit audit described below exits 0. The original 300 s Pages control bound expired; its output/exit is preserved in base.selected-2.timeout-300.* and base-comparison.first-attempt.json. The unfinished control was rerun with a 900 s bound; repository tests and NX182's timeout are unchanged. Each base phase verifies HEAD=BASE, empty status and empty diff after temporarily holding only the 3 candidate files. The candidate is restored byte-for-byte in finally before candidate controls. Structured events retain error codes/messages/actual/expected; persistent-error comparison normalizes duration text only.

| Control group | Base/candidate exit | Base/candidate failures | Raw events equal | Persistent failures equal |
|---|---|---|---|---|
| selected-0 | 1/1 | 5/5 | true | true |
| selected-1 | 1/1 | 9/9 | true | true |
| selected-2 | 1/1 | 3/2 | false | true |
| e10-exact | 1/1 | 1/1 | true | true |
| nx20-exact | 1/1 | 2/2 | true | true |

| Existing failure | Classification and evidence |
|---|---|
| E10 | base/pre-existing: the sole NK1b host-path entry is identical; the new test has zero rule hits. |
| NX86 | base/env: native platform lacks Linux prctl, 4 exact failures. |
| NXJc/NXJcc rendered cases | base/env: native probe cannot acquire the shared GPU lease before its deadline. |
| I1e | base/env: process tracking requires /proc. Only its owned timer parent/grandchild are reaped after the recorded failure; no test process/assertion is bypassed. |
| NX07 and NX75 | base/env: Linux process-supervisor prerequisites and the same startup wait failure. |
| Pages build | base/pre-existing source-context refusals. The first selector also observed NX106's shared catalog-temp census changing names between snapshots; its exact base/candidate result is retained in the paired TAP files. |
| NX20 g5b and parent | base/env: the same native floating-point legacy snapshot differences, including -0.7253087079993067 versus -0.7253087079993069. |

The raw comparison retains unequal shared-catalog snapshots. A separate bounded `node "$OUT/audit_controls.mjs"` audit exits 0 only when every originally selected failure reproduces on the clean base and all persistent failure details match. The catalog assertion is separately recorded with both raw snapshots and counts; random directory names/cardinality are not made equal or reported as a pass. No repository test assertion is changed. Detailed results are in base-comparison.json, base-comparison-audit.json, base.*.events.jsonl and candidate.*.events.jsonl. selected.cleanup.json and corresponding base/candidate cleanup files identify the owned I1 timer PIDs/signals. Existing environment/source failures are outside this deliverable and do not weaken its tests.

## A6 — scope, contracts, final review and remaining limits

`node "$OUT/run.mjs" 60 verify-final node "$OUT/verify.mjs"` checks every applicable admission/final regex, byte-identical NX182 and original nodesOf, unchanged production text outside the streaming/traversal/scope/read-through implementation and stat constant, exact WRITE_SET, no untracked leftovers, git diff --check, and the actual census patterns against the new test. It validates tools/data/brand_grep_allow.json, runs scanBrandText for both changed modules and brandHits for this report: zero hits. Evidence: contracts.json, verify-final.*, scope.txt. No allowlist is changed.

Only the 3 WRITE_SET files are staged/committed on mac/NX228, with a Vietnamese message and the requested co-author trailer. Commit metadata is retained in commit.txt/commit.exit.json. The mandatory final TASK 1–4/A1–A6 reread and item-by-item command/evidence mapping are in self_review.md. There is no unresolved required failure in the changed tool or tests. The remaining limits are the unchanged selected-test debt and absence of a Linux cgroup kill reproduction; the native load experiment makes no GPU, renderer or deployment claim.

## NX228 (2026-11-12)

- A static audit can retain shared definition ASTs and the current AST while storing plain evidence for later deterministic sorting. Delete all current parse/node references before releasing its observer event.
- Streaming must preserve phase error order as well as successful rows. Defer canonical pre-parse errors to sorted source position, and defer alias/chapter/system/context failures behind all parse checks. Lazy regex-engine failures also need that ordering.
- Parse/release counters alone cannot prove collection. Measure one AST, force GC at parse boundaries, set a heap ceiling that separates retaining all inputs, and verify it with a deliberately retained-AST negative control.
- Record native RSS units, every alternating sample, medians and spread; keep memory-pressure evidence separate from a cgroup reproduction claim. Do not increase a test timeout to cover memory pressure.

STATUS: GO
