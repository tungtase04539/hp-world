# NX198 — Solo reputation ledger

Date: 2026-11-12. Branch: `mac/NX198`. Captured source and pinned comparison base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX198` (`OUT`).

## Implementation

`createSoloPlayerRep({store})` persists one account document at `player_rep`: `{schema, total, zones, receipts}`. Each receipt retains `{lotId, zone, delta}`. `read()` returns exactly `{schema:'player-rep/1', total, zones}` with the server's verbatim, sorted zone keys. Receipt identity is independent of lot ownership. The server retains its account/receipt primary keys for the account lifetime without time pruning; solo retains the same history rather than admitting old replays after eviction. Duplicate receipts and invalid/nonpositive deltas write nothing. Unsafe total arithmetic throws before persistence.

Shop4 adds two imports, adapter construction, and one call at each existing server-covered producer. Both calls use the shared NX169 `repDelta`; counter keys are `shop4_counter:<shiftId>`, passive keys exactly match the passive credit interval. Recording happens inside the existing synchronous shop transaction, before its final state write. The adapter also owns a nested synchronous transaction for standalone records. Errors roll back player receipts/totals, lot state, wallet, shifts and command receipts together. Passive accrual is covered through both `state()` and `command()`, even with no till room.

NYFcFU reconciliation and other behavior remain byte-identical after removing those five added lines. Shared rules, server modules, solo store, integrations, content and UI remain read-only. The existing lot retains its own reputation after release on this base; the ledger adds only new deltas after reclaim.

## Dependency contracts

All eight source REQUIRES expressions are checked on both pinned and final source. The pre-change solo module is absent. NYFcFU's report ends in GO. NX169's old report is read but unchanged; its old NO-GO is superseded by the dispatch's trusted depsd log admission as explicitly authorized by the task. No `final_gate.log` or log attachment is supplied in this worktree, so log-marker checks remain the stated trusted admission responsibility; no markers are synthesized or represented as locally observed.

## Acceptance evidence

A1 passes: the required `timeout 300 node --test tests/v2/nx198_solo_rep.test.mjs` exits 1 on unchanged production with `ERR_MODULE_NOT_FOUND` for the absent adapter, then exits 0 with 7 pass / 0 fail / 0 skip after implementation. `base-red.tap`, `base-red-latest.tap`, `final.tap` and adjacent exit files retain the runs.

A2 passes: all 7 existing direct solo-shop importers, found with `git grep -l "solo/shop4" -- tests`, pass 109/109 on both pinned and final production. This includes NYFcFU and NX154. The bounded command is `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 <files from neighbor-files.txt>`. `base-neighbors.tap`, `final-neighbors.tap`, their exit files, and `neighbor-comparison.json` retain the exact names and zero new failures.

A4 source checks pass 28/28 (`source-checks.txt`, `source-checks.json`), including all 3 Provides regexes and the exact shop4 diff. The 7 regression cases exercise the exported adapter, its `player_rep` storage, and both Shop4 producer paths. The changed-file scan uses `tools/ci_brand_grep.mjs` exports and passes all 4 files (`brand-changed.json`). The repository scanner exits 0 with 0 hits / 77 allowed / 0 stale (`brand-repo.log`). The final scope/hash check will run again after reporting.

A3 is in progress. Initial selection is bounded: full=false, 479/1479 files. The required final selector command and literal TEST_SELECT line will replace this paragraph after completion. No full suite is run.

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

STATUS: NO-GO: required selected validation is still in progress
