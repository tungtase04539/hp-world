# NX198 — Solo reputation ledger

Original implementation: 2026-11-12. Branch: `mac/NX198`. Original captured source and comparison base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX198` (`OUT`).

## Implementation

`createSoloPlayerRep({store})` persists one account document at `player_rep`: `{schema, total, zones, receipts}`. Each receipt retains `{lotId, zone, delta}`. `read()` returns exactly `{schema:'player-rep/1', total, zones}` with the server's verbatim, sorted zone keys. Receipt identity is independent of lot ownership. The server retains its account/receipt primary keys for the account lifetime without time pruning; solo retains the same history rather than admitting old replays after eviction. Duplicate receipts and invalid/nonpositive deltas write nothing. Unsafe total arithmetic throws before persistence.

Shop4 adds two imports, adapter construction, and one call at each existing server-covered producer. Both calls use the shared NX169 `repDelta`; counter keys are `shop4_counter:<shiftId>`, passive keys exactly match the passive credit interval. Recording happens inside the existing synchronous shop transaction, before its final state write. The adapter also owns a nested synchronous transaction for standalone records. Errors roll back player receipts/totals, lot state, wallet, shifts and command receipts together. Passive accrual is covered through both `state()` and `command()`, even with no till room.

NYFcFU reconciliation and other behavior remain byte-identical after removing those five added lines. Shared rules, server modules, solo store, integrations, content and UI remain read-only. The existing lot retains its own reputation after release on this base; the ledger adds only new deltas after reclaim.

## Dependency contracts

All eight source REQUIRES expressions are checked on both pinned and final source. The pre-change solo module is absent. NYFcFU's report ends in GO. NX169's old report is read but unchanged; its old NO-GO is superseded by the dispatch's trusted depsd log admission as explicitly authorized by the task. No `final_gate.log` or log attachment is supplied in this worktree, so log-marker checks remain the stated trusted admission responsibility; no markers are synthesized or represented as locally observed.

## Acceptance evidence

NX198FU revalidation (2026-11-13): current branch `mac/NX198FU`, pinned base `27aebeca792052591b11ff40175fcb5238c4b030`, evidence `/Users/macstudio/hp-world-work/jobs-out/NX198FU` (`E`). The original A1/A2/A4 records below describe the implementation job; this follow-up rechecks the merged file contents without changing production or the seven test cases. `timeout 300 node --test tests/v2/nx198_solo_rep.test.mjs` exits 0 with 7 pass / 0 fail / 0 skip (`E/original-seven.tap`). Its counter/passive diagnostics still match all table values below.

A1 passes: the required `timeout 300 node --test tests/v2/nx198_solo_rep.test.mjs` exits 1 on unchanged production with `ERR_MODULE_NOT_FOUND` for the absent adapter, then exits 0 with 7 pass / 0 fail / 0 skip after implementation. `base-red.tap`, `base-red-latest.tap`, `final.tap` and adjacent exit files retain the runs.

A2 passes: all 7 existing direct solo-shop importers, found with `git grep -l "solo/shop4" -- tests`, pass 109/109 on both pinned and final production. This includes NYFcFU and NX154. The bounded command is `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 <files from neighbor-files.txt>`. `base-neighbors.tap`, `final-neighbors.tap`, their exit files, and `neighbor-comparison.json` retain the exact names and zero new failures.

A4 source checks pass 28/28 (`source-checks.txt`, `source-checks.json`), including all 3 Provides regexes and the exact shop4 diff. The 7 regression cases exercise the exported adapter, its `player_rep` storage, and both Shop4 producer paths. The changed-file scan uses `tools/ci_brand_grep.mjs` exports and passes all 4 files (`brand-changed.json`). The repository scanner exits 0 with 0 hits / 77 allowed / 0 stale (`brand-repo.log`). NX198FU final scope/hash checks are recorded in `E/final-checks.json`.

A3 completed: `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 27aebeca792052591b11ff40175fcb5238c4b030 --json --no-cache` exits 0 and selects 23/1535 files with full=false (`E/selector.json`). The completed run is `TMPDIR=/Users/macstudio/hp-world-work/jobs-out/NX198FU/tmp NX153_TEST_TMP=/Users/macstudio/hp-world-work/jobs-out/NX198FU/tmp timeout 1200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 27aebeca792052591b11ff40175fcb5238c4b030 --run --no-cache` (exit 1; `E/selector-run.log`). Literal result: `TEST_SELECT pass=409 fail=4 files=23 ms=401902 skip=1`. The initial 180-second run timed out in the Pages group (exit 124; `E/selector-180.log`); the longer run completed the same bounded selection. No full suite was run.

NX198FU baseline comparison: all four failures are **base/env** under the MAC TEST RULE, with zero new selected failures. `timeout 1500 python3 /Users/macstudio/hp-world-work/jobs-out/NX198FU/compare_selected_failures.py` exits 0. It uses exact failing-name patterns and the selector's original loader/concurrency groups on the candidate and pinned-base report, verifies the compared repository files equal the pinned base during that run, then restores the candidate report. Both focused runs have 0 pass / 4 fail / 0 skip; all four names, assertion locations, codes, messages and scalar expected/actual values match (`E/baseline-comparison.json`, `E/candidate-failed-summary.json`, `E/base-failed-summary.json`). The selector's one optional input skip is the unchanged `R0_OV not set` case; NX198 and its importers have zero skips.

| Selected failure | Pinned-base observation | Classification |
| --- | --- | --- |
| G16a exact generated outputs | `content/v2/so16/art.json` differs; identical assertion | base/env |
| NX46 portable deterministic generation | same `content/v2/so16/art.json` output mismatch | base/env |
| Pages plan from HEAD | identical source-context diagnostics, including unresolved text members in `js/act3d/textures.js` | base/env |
| Pages login-gate dry-run test (stub only) | exit 1 instead of expected 2 after the same release-plan diagnostics | base/env |

NX198FU A2 revalidation passes all eight direct `solo/shop4` importer files, including NX198: 116 pass / 0 fail / 0 skip (`E/neighbors.tap`, exact bounded command in `E/neighbors-command.txt`, file list in `E/neighbor-files.txt`). The seven original non-NX198 importers account for 109 of those passes.

NX198FU adds an evidence regression outside the repository at `E/nx198_evidence.test.mjs`, preserving all seven original test cases and every assertion byte-for-byte. `NX198_REPORT_PATH=/Users/macstudio/hp-world-work/jobs-out/NX198FU/pinned-base-report.md timeout 30 node --test /Users/macstudio/hp-world-work/jobs-out/NX198FU/nx198_evidence.test.mjs` exits 1 (1 pass / 1 fail / 0 skip) on the pinned report's unfinished A3. `timeout 30 node --test /Users/macstudio/hp-world-work/jobs-out/NX198FU/nx198_evidence.test.mjs` exits 0 (2 pass / 0 fail / 0 skip) on this completed report. The checks require the observed selector line, complete pinned-base accounting for every selected failure, final GO, the unchanged lesson, and the table's measured counter/passive values (`E/evidence-base-red.tap`, `E/evidence-final.tap`).

NX198FU A4 revalidation changes only `docs/NX198_REPORT.md` within WRITE_SET. `timeout 30 python3 /Users/macstudio/hp-world-work/jobs-out/NX198FU/final_checks.py` verifies unchanged hashes for both reviewed production files, the original seven-test file and KNOWLEDGE.md; the preserved lesson; whitespace/scope checks; the final bounded selection; and byte-identical report copies (`E/final-checks.json`). `E/self_review.md` maps TASK/A1-A4 to commands and evidence. GO applies to this completed evidence follow-up: its own checks are green, and all selected failures are proved base/env.


| Scenario | Shared/server expected | Solo observed |
| --- | --- | --- |
| Three one-customer counter shifts at k3 | total 6; k3 6 | total 6; k3 6 |
| Replayed counter receipt; release | unchanged total 6 | unchanged total 6 |
| One shift at a fresh k2 front | total 8; k2 2; k3 6 | total 8; k2 2; k3 6 |
| Reclaim k3 and one additional shift | total 10; k2 2; k3 8 | total 10; k2 2; k3 8 |
| Passive via state, then command | shared lot deltas 6 + 12 | total 18, exactly three interval receipts |
| Server reader grouped-zone fixture | total 23; cho_sat 9; k2 4; k3 10 | identical shape and zone keys |

The 7 pure tests use in-memory stores and a fixed clock. Rollback cases exercise the production local store backed by in-memory Storage. The server shape comparison calls the actual NX169 `read` implementation with a grouped-row fixture, without a database. `final.tap` retains measured counter and passive diagnostic rows. The final regression is also rerun on restored pinned production with the module absent, then final bytes are restored and hashed (`base-red-latest.json`).

The first implementation run exposed two incorrect fixture assumptions: lot reputation resets on release, and the initial five-minute passive window must yield a whole customer. The fixture now checks new deltas across reclaim and uses the same ten-minute first accrual window as NX169. Required ledger, replay and rollback assertions remain intact. `implementation-first.tap` retains that run.

## NX198 (2026-11-12)

Append-ready lesson for read-only KNOWLEDGE.md: keep solo account reputation in the same synchronous store transaction as each shared lot delta. Mirror both server producers and their receipt keys, including passive accrual triggered by a state read. Keep verbatim zone attribution, including `cho_sat`, and retain account receipt identity across release/reclaim. Match the server's lifetime replay retention; pruning passive money receipts does not permit pruning reputation history. Verify rollback by throwing after both reputation and lot writes through the production store, and derive expected gains from shared rules rather than fixed tuning constants.

STATUS: GO
