# NYHa / NX161 — closed solo needs authority

Execution date: 2026-11-12 (UTC+7). The lifecycle regression passes all six cases. All 41 failures from the completed selected run reproduce on the pinned base and are classified `base/env` under the task rule; no new or changed test fails.

- Worktree: `/Users/macstudio/hp-world-work/macq/wt/NYHa`.
- Native work root: `/Users/macstudio/hp-world-work`.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/NYHa`.
- Input: `$EVIDENCE/input/NYHa-in`, extracted outside the worktree.
- Dispatch/base SHA, captured before edits: `b6898dc34bd81752173bd666558bba234a42ca7b`; branch: `mac/NYHa`.
- Historical attachment source SHA: `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5`. Changes use symbols relocated on the dispatch base.
- Archive SHA-256: `1f0b729515fcd3f948eeaf3018c56de3ead0009de3c62d2e4f5fbd009b19ea15`.
- Adjacent checksum-file SHA-256: `101afeb7974a8f3c2a7aa2ac3a05e51cf40f2b79e7d73c64eda362ed7d307456`.

The adjacent archive checksum passed. Every tar member was checked before extraction: absolute paths, traversal, links and non-file/non-directory entries were rejected. No evidence archive was extracted. `input-verification.json` and `input-tar-list.txt` record the checks. The packet verifier also checked all 13 manifest-listed input files.

`test "$HPW_NO_DEPLOY" = 1` passed at start. The inherited compatibility preload remains present. Every test and selector inherits:

```sh
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--test-skip-pattern=^(?:deploy_pages:|stub.*wrangler.*deploy:)"
```

TAP captures additionally use `--test-reporter=tap`. Named deployment exclusions are `deploy_pages:*` and `stub*wrangler*deploy:*`. The first test command was `node "$INPUT/run-deadline.mjs" 30 node --test "$INPUT/deployment-skip.test.mjs"`; the TAP capture has pass=1, fail=0 and neither forbidden sentinel body. Work used preinstalled dependencies; no push, deploy, release, service restart, sudo or child agent was invoked. No world/render change or separate diagnostic/GPU work is part of this fix.

The five REQUIRES symbols pass in `packet-requires.log`. The verified packet records the host merge-log gates `NOIBO_MERGED G10F ab0db9eb 03:30` and `NOIBO_MERGED G20 88bcdf58 01:04`; their provenance is retained in `merge-log-gates.json`. The final checker also verifies the two Provides markers, scope and changed-file brand scan.

`createSoloNeeds` now uses one `assertOpen()` with error message/code `solo_needs_closed`. Consume, sleep, heavy task, source registration and daily costs check it before validation or callbacks; the internal effect path checks before key validation. Consume destructures its argument after the guard. Replays, conflicting intents, invalid arguments and fresh keys all refuse after closure.

Close meters the last active interval and persists the advanced state already marked offline in one store transaction. RAM, the closed flag and the cached first return value change after that transaction returns successfully. The first value is exactly the base pre-offline `needsView`; later close calls return that cached object. Closed state reads use frozen current state. Closed quality queries calculate buff expiry from the frozen expiry and supplied time without advancing or saving needs.

Store, wallet, shared rules/tables, needs HUD and integration disposal/current guards are unchanged. `source-hashes.json` records their byte identity with the pinned base. Public method arguments and arities, receipt formats, viewer prefixes, rates, synchronous nested same-store transactions and the page-closed gap remain compatible.

The new regression uses authored JSON tables, a counted memory backend, the real local store and real wallet. Its counting facade calls `wallet.debit(key, amount)` directly; only the explicit refusal fixture returns `{ok:false}`. No existing test was edited.

| Regression evidence | Result |
| --- | --- |
| Before the production change | Exit 1; 1 pass / 5 fail. Fresh retained consume changes serialized storage; close writes twice; stale replacement writes and conflicting replay refusal also fail. |
| Final new regression | Exit 0; 6 pass / 0 fail, with the same test-file hash as the corrected pre-fix run. |
| Retained commands across a VN day | 24 calls refuse; needs, played time, cost days, wallet, ledger, all receipts and fallback state remain byte-identical: 2,087 bytes / 7 writes before and after. No dependency/source callback or store access occurs. |
| Atomic close and reads | One transaction / one storage commit; final played time 12.345 seconds. Repeated close and reads, including invalid clocks, write nothing. Buff quality expires from 1.05 to 1 at the frozen boundary. |
| Same-store/viewer replacement | Real commands and daily cost succeed together in one outer commit; balance 650,000 → 570,000. The old unregister cannot remove the replacement source; stale calls cannot overwrite its newer state. |
| Viewer isolation | Identical request keys retain separate viewer intents, played time and cost-day state. Closing one viewer cannot mutate the other. |
| Failed close transaction | Zero persisted writes; retry meters the full 70 seconds once and persists one offline document. |
| Wallet refusal rollback | The first real debit is rolled back when the second refuses; wallet, ledger, receipt/day bytes and write count are unchanged. Retry commits both debits once: balance 149,000 → 24,000. |

`nx161-base-initial.tap` retains the initial fixture run. Before any production edit, its expected rent total was corrected from 135,000 to the authored apartment-plus-front rent of 125,000. The corrected baseline, final TAP and unchanged test hash are `nx161-base.tap`, `nx161-final.tap` and `regression-before-fix.sha256`; no assertion was weakened after the production fix. `lifecycle-proof.json` contains the numerical diagnostics.

Commands use the pinned `$BASE`, the input/evidence paths above, and deadline wrappers:

```sh
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base "$BASE" --phase requires
node "$INPUT/run-deadline.mjs" 180 node --test --test-concurrency=1 tests/v2/nx161_*.test.mjs
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/run-deadline.mjs" 2400 node "$INPUT/primer/test_select.mjs" --base "$BASE" --run --no-cache --concurrency 1
```

The first selector preview is `full=false`, 431/1390 files. All 7 required existing files (`g10_*`, `g7_solo*`, `nx01_*`, `nx64_*`) are selected; no omitted-file run is needed. `required-coverage.json` records their exact names. No full suite or `--full` was run.

The final-scope preview selects 433/1390 files with `full=false`. The native selector is byte-identical to the packet selector (SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). Its completed result is:

```text
TEST_SELECT pass=4557 fail=41 files=433 ms=2375481 skip=16
```

The packet selector command reached its original 2,400-second deadline in the later server group: exit 124, no final TEST_SELECT footer. That result is retained in `selector-run.log`/`.exit`; it is not presented as a completed run. The required native selector then completed the entire final 433-file selection within the same 2,400-second deadline, exit 1 solely for the recorded existing failures. No continuation or full-suite run was needed.

Additional exact commands:

```sh
node "$INPUT/run-deadline.mjs" 2460 python3 "$EVIDENCE/run-with-cleanup.py" "$EVIDENCE/selector-native.log" selector-native -- node "$INPUT/run-deadline.mjs" 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1
node "$INPUT/run-deadline.mjs" 3410 python3 "$EVIDENCE/compare-selected-base.py"
node "$INPUT/run-deadline.mjs" 30 python3 "$EVIDENCE/review-base-comparison.py"
node "$INPUT/run-deadline.mjs" 30 node "$INPUT/check_packet.mjs" --root "$PWD" --base "$BASE" --phase final
```

| Command/gate | Exit/result | Evidence |
| --- | --- | --- |
| Deployment sentinel | 0; pass 1 / fail 0; forbidden bodies absent | deployment-skip.tap / .exit |
| Requires packet | 0; five symbols, 13 input hashes | packet-requires.log / .exit |
| Pre-fix regression | 1; pass 1 / fail 5 on stale writes / atomic close / refusal | nx161-base.tap / .exit |
| Final regression | 0; pass 6 / fail 0 | nx161-final.tap / .exit |
| Both selector previews | 0; full=false | selection.json; selection-native.json |
| Packet selector | 124; original deadline, incomplete | selector-run.log / .exit |
| Native selector | 1; completed 4557 pass / 41 base/env fail / 16 skip, 433 files | selector-native.log / .exit |
| Candidate/base capture | All ten bounded test processes exit 1 for existing failures; raw-capture audit exits 1 because it initially required identical failure-list lengths | base-comparison.json commands; selected-failures-*.tap / .json / .exit |
| Per-case comparison review | 0; all 41 selected failures matched on exact pinned base; candidate bytes restored | base-comparison-review.json / .log / .exit; restoration-hashes.json |
| Final staged contracts/scope/brand check | See final verifier result; checks all four staged paths and both Provides | packet-final.log / .exit; diff-stat.txt |
| Report identity / final whitespace / commit audit | See final audit | report-parity.log; final-whitespace.log; commit.log; self_review.md |

`commands.json` records literal commands and exits. Every candidate/base child command, its working directory, complete argv, deadline, exit and TAP/JSON filenames are also in `base-comparison.json.commands`. Root/v2/other/server comparisons have 180-second limits; the three real-build page files have 900 seconds, all clipped to the remaining report budget. No dependency was installed to repair another owner's fixture.

Before the baseline comparison, the four candidate files were backed up under `base-swap-candidate/`. The same authorized worktree was materialized with the pinned base bytes, with new untracked test/report paths temporarily removed. `git diff --exit-code "$BASE"` and the untracked-file check proved an exact base tree before testing. A `finally` block restored the candidate; all four SHA-256 comparisons pass in `restoration-hashes.json`, and the regression hash remains unchanged.

The original comparison audit was too strict about equal failure-list lengths. The corrected read-only review checks the required condition per case: every selected failure has the same test definition and recorded cause on base. Extra base failures are retained. The candidate recapture has 37 failures, the base recapture 42; all 41 from the official selected run are covered. DOM viewports and gateway resource probes vary by run, and base captures both selected DOM viewports and all selected gateway failures. Raw outputs and the initial audit results remain available.

Comparison normalization is limited to ephemeral loopback ports, named fixture-directory IDs, the PID in `/proc/self/task/<pid>/children`, and NX83 run PID/duration/path metadata. NX83 child file, mode, result, issue list, exit/signal, forced/gate/split/leak/abort fields remain equal. Assertion names/locations, error codes and causes remain checked. Existing tests and their assertions are unchanged.

The old I1e `/proc` census fails before cleaning its detached fixture. Only its verified owned child/grandchild were killed after the failure was recorded; the native and comparison wrappers allow 30 seconds before that cleanup. No test was edited or suppressed. `fixture-cleanup.jsonl` records ancestry and actions; the timed-out selector's process group is empty.

Every selected failure is listed below as `base/env`. The exact native/base cause binding for each row is in `base-comparison-review.json.nativeCases`, including the actual parent failure emitted by the native runner.

| Classification | Unchanged test location | Selected failing case |
| --- | --- | --- |
| base/env | `tests/e10_hermetic_census.test.mjs:79` | E10 every pinned Git, host or box input declares its environment contract |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs:8` | NX86 actual original consumer passes inside a three-slot outer environment |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs:34` | NX86 supervisor reaps detached descendants and removes owned fixtures on failure |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs:34` | NX86 supervisor reaps detached descendants and removes owned fixtures on abort |
| base/env | `tests/nx86_mackit_negative_fixture.test.mjs:34` | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs:59` | complete original consumer with absent host archives and unrelated cwd |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs:59` | complete original consumer with misleading host archives and unrelated cwd |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs:65` | all 32 actual spec mutations fail their relevant original assertion and restore cleanly |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs:85` | missing and inherited-missing inputs fail explicitly in the complete original consumer |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs:98` | deadline and abort reap owned descendants and close supervisor handles |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs:121` | 1280 px day |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs:121` | 1280 px night |
| base/env | `tests/v2/i1e_activation.test.mjs:153` | I1e smoke timeout cleans a real detached grandchild before returning |
| base/env | `tests/v2/nx07_migration_scope.test.mjs:12` | NX07 migration scope: migration 220 target accepts current catch-up |
| base/env | `tests/v2/nx07_migration_scope.test.mjs:17` | NX07 migration scope: G9r migration 240 target accepts current catch-up |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs:88` | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs:107` | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs:207` | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:26` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:42` | NX76 runChild timeout reaps a TERM-resistant detached descendant |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:52` | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:75` | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:82` | NX76 real authority setup fault is asserted and all owned disposers run |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:82` | NX76 real authority dispose fault is asserted and all owned disposers run |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:88` | NX76 runChild cancellation awaits the resistant detached descendant without timing out |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs:98` | NX76 runChild spawn error is bounded and leaves the borrowed owner available |
| base/env | `tests/pages/build_pages.test.mjs:175` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD |
| base/env | `tests/pages/glb_parts.test.mjs:156` | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB |
| base/env | `tests/pages/nx83_release_fixture_lifetime.test.mjs:12` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings |
| base/env | `tests/pages/nx83_release_fixture_lifetime.test.mjs:39` | NX83 independent real build outputs clean success, refusal and error siblings |
| base/env | `tests/pages/nx83_release_fixture_lifetime.test.mjs:73` | NX83 interruption fails the owned child and reaps descendants before scratch deletion |
| base/env | `tests/i18n/nx131_js_scan.test.mjs:41` | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline |
| base/env | `server/test/i1a_economy.test.js:50` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay |
| base/env | `server/test/i1e_internal.test.js:24` | I1e rejected options and startup timeout leave no generated fixture or child |
| base/env | `server/test/nx140_gateway_seq_fuzz.test.js:9` | NX140 observes a swallowed synchronous handler throw |
| base/env | `server/test/nx140_gateway_seq_fuzz.test.js:24` | NX140 observes an asynchronous handler rejection |
| base/env | `server/test/nx140_gateway_seq_fuzz.test.js:39` | NX140 seeded valid sequences preserve policies, canary and cleaned memory |
| base/env | `server/test/nx91_lifecycle.test.js:20` | NX91 normal enabled directory discovery links the real eat provider before serving requests |
| base/env | `server/test/ops_static.test.js:124` | every file the server imports from js/ is whitelisted into the image |
| base/env | `tests/v2/g17b_cups_tab_dom.test.mjs:47` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity |

The 16 standard environment-gated skips are named in `selector-skips.txt` and retained below. The deployment-name exclusions above are separate; the first sentinel proves publication-recovery tests remain enabled.

- attached inputs and recorded CSV hash, when explicitly enabled (0.15075ms) # R0_OV not set
- attach-gated full CITYX parity and every input checksum (0.082291ms) # R0_ATTACH not set
- D3 generation is deterministic, pinned, compact and matches committed files (0.114708ms) # ENV G23_D3: missing /work/attach/G23-in/D3/data — Provide /work/attach/G23-in/D3/data to regenerate the authored data. (owner G23; HP_TEST_STRICT=1 runs it anyway)
- G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) (0.082083ms) # ENV: supply G5G_BASE dispatch checkout for source parity
- make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force (0.044709ms) # không có python+Pillow
- splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" (0.027708ms) # không có python+Pillow
- runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy (0.031458ms) # không có python+Pillow
- runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed (0.056458ms) # không có python+Pillow
- runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json (0.031833ms) # không có python+Pillow
- runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub (0.022875ms) # không có python+Pillow
- ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối (0.029958ms) # không có python+Pillow
- fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped (0.0165ms) # không có python+Pillow
- J2F [pg]: a ban committed while the final account lock waits must be observed (0.258916ms) # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- D3 ACL script restricts only a disposable synthetic file to its current owner (0.302875ms) # SKIP
- ops scripts parse in Windows PowerShell 5.1 (0.048833ms) # SKIP
- [pg] boot with DB_URL: migrations, /healthz, PING/PONG (0.242583ms) # TEST_DB_URL not set (run npm run test:pg)

Final delivery is limited to `js/v2/solo/needs.js`, the new NX161 test, this report and one append-only `## NYHa (2026-11-12)` knowledge section. The staged packet check verifies the allowlist, unchanged required base contracts, both Provides and a zero-hit changed-file brand scan; `diff-stat.txt` preserves the complete diff against the pinned base. `unchanged-files.log` explicitly verifies the 7 existing required tests, HUD, store, wallet, shared needs rules and integration file. Diag is not applicable: there are no world/render changes or GPU claims.

The initial report-only brand scan flagged a spelled-out count; both occurrences now use digit 7. The scanner and allowlist are unchanged.

The local Vietnamese commit and exact co-author trailer are recorded in `commit.log`; no push or deployment follows it. The mandatory final acceptance audit is `self_review.md`. The production fix first passed at T+6.635 minutes; later work was selected validation, base comparison and reporting.

STATUS: GO
