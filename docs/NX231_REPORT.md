# NX231 report

Fleet licensing now reads current v2 transport progression inside the existing account transaction. Acceptance remains blocked by the unchanged G1 ownership fixture, which conflicts with the required precedence after real Jobs4 offers seed current rows.

## Source and scope

- Admitted base and pre-edit HEAD: `63c99f94be8d0209180896a85a77643c1929d9b9`; clean branch `mac/NX231` at dispatch. Native `darwin/arm64`, Node `v24.22.2`.
- Tested code commit: `12cf1680cb184f55498dfef8424ef9984a8f1e84`. Production source SHA-256: `d93f262b6e65974910659bf989f9ac84ef555d59c25ff9092b615c142bc54f9b`.
- Only production edit: `server/src/game/fleet.js`. One parameterized `UNION ALL` query tags v2 and legacy origins. Canonical IDs use the existing `LEGACY_MAPS`; any current row suppresses legacy rows for that canonical job. The unchanged `transportLicenceLevel` owns transport-group membership and the level-10 threshold.
- Both existing callers still pass their account transaction's `q`. No global rank service, XP seeding/update, schema, migration, route, wire key, catalogue row, entitlement, feature flag, phone or shared-rule change.
- New files: `server/test/nx231_fleet_rank.test.js` and `server/test/fixtures/nx231/fleet_rank.js` (3,427 bytes). The fixture imports production services and delegates every SQL operation to migrated PGlite; it does not inject a licence result.
- Incidental edit: the single authorized G2 three-role fixture row changes legacy `xeom` to independent transport job `taxi`. Levels, XP and every assertion are unchanged. G1 is unchanged; the proposed additional setup line exists only in the output directory.
- `docs/NX231_REPORT.md` and the output copy are identical. No shared baseline/census/allowlist, `KNOWLEDGE.md`, API file, dependency or generated content was edited. No push, deployment, release, install, child agent or GPU acceptance claim.

## Regression evidence

`OUT` is `/Users/macstudio/hp-world-work/jobs-out/NX231`; `deadline` means `node "$OUT/deadline.mjs"`, the supplied process-group deadline helper. Raw Node reporter output and exit files are retained.

| Check | Exact command / evidence | Exit and result |
| --- | --- | --- |
| A1, production unchanged | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 server/test/nx231_fleet_rank.test.js` → `base-red.tap`, `base-red.exit`, `base-contract.json` | 1; initial 20 tests: 1 pass / 19 fail / 0 skip / 0 TODO. Required first child fails on gameplay: v2-only `xe_om` level 10 gives `licenceEligible: false`, expected `true`. Setup and real migrations complete. This precedes SQL tracing assertions. |
| A2, final regression | Same exact command → `final.tap`, `final.exit`, `gameplay-evidence.json` | 0; 22 pass / 0 fail / 0 skip / 0 TODO. |
| Final regression on captured base source | Same command plus `--import "$OUT/base-register.mjs"` → `base-final-regression.tap`, `base-module-map.json`, `base-module-loads.jsonl` | 1; 22 tests: 1 pass / 21 fail. Loader verifies the SHA-256 of each source obtained with `git show` at the pinned base. |
| G1 existing file, candidate | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 server/test/jobs4_transport_engine.test.js` → `transport-candidate.tap` | 1; 19 pass / 1 fail. G1 throws `licence_rank_required`. Both corrected G2 group cases pass. |
| G1 existing file, base | Same exact-file command plus the base import above → `transport-base.tap` | 0; all 20 pass using original base production and test source. |
| Reviewable G1 proposal, not applied | Same exact-file command plus `--import "$OUT/proposal-register.mjs"` → `transport-proposed.tap`, `proposed-g1-fixture.patch` | 0; all 20 pass with one extra setup query and every assertion retained. This is an external proposal, not the submitted fixture. |

The final regression covers all four current transport IDs, current legacy aliases, level 9 refusal without debit, unrelated food/service level 10 refusal, legacy-only level 10, current level 9 and level 1 overriding stale legacy level 10, identical-ID precedence, independent current/legacy transport qualifiers, malformed and unknown IDs, request-rank rejection, account locks, fresh state/purchase decisions, and replay after a later rank change.

There are 66 retained wallet/receipt/XP snapshots: 18 before and after state, 10 purchased/replayed table cases, eight refusal cases, and two additional progression snapshots. Eligible table journeys debit exactly 1,000,000 once, move balance 5,000,000 → 4,000,000 and persist one real receipt; refused cases retain 5,000,000 and zero receipts. Both XP tables and timestamps remain unchanged across fleet reads/purchases. Rank traces show one query for state/purchase and zero on receipt replay. Facts publish after commit and do not repeat on replay. The existing I1a passive query-budget/idle-no-write test passes unchanged.

## G1 contract conflict

The existing G1 fixture first inserts current `taxi` level 4 and calls `jobs.offers()`. `server/src/game/jobs4/offers.js` seeds current XP for every catalogue job before availability checks, including `xe_om` level 1 with XP 0. The fixture then adds legacy `xeom` level 10 with XP 100. Strict per-canonical-job precedence therefore yields transport level 4 and correctly refuses its licence purchase.

The new real-offers regression records these actual persisted rows. An account with only the explicitly stated current `taxi` 4 plus legacy `xeom` 10 remains eligible when no current `xe_om` row exists; that separate regression passes.

Your Files and limits section permits the existing transport test edit at “line 178 ONLY” and says G1 must stay unchanged. No exception was assumed. A question requesting authorization for the one-line proposal was submitted asynchronously; no authorization was received. The proposed query promotes the already-seeded current `xe_om` row to level 10 before the existing purchase. It keeps current `taxi` 4, the explicit legacy row and all assertions. Ignoring current level-1/zero-XP rows in production would violate Task 1, so that workaround was not introduced.

## Selector and existing regressions

`deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --json --no-cache` returned exit 0 and `full: false`, selecting 295/1,474 files. Selection was inspected before every execution. All 7 named existing regression files are in that original manifest.

Three original-list executions retained their nonzero exits: `test-select-run.log` (1800-second bound, concurrency 1), `test-select-run-2.log` (outer 1800 / inner 1770 seconds, concurrency 2), and `test-select-run-3.log` (same bounds; root/v2/pages/other serial and server concurrency 4). All ended at exit 124; none emitted a complete original-list summary. The existing I1e `/proc` failure leaked interval children; only verified owned test children were terminated, retaining the failure. Cleanup ownership and commands are in the controller metadata and `selector-owned-cleanup.json`.

To finish the admitted list without repeating completed groups, `selected-continuation.mjs` imports the selector's published `runTests` export and executes the exact remaining original manifest entries. It does not reselect from changed test paths. `selected-continuation-plan.json` partitions all 295 original files, checks source hashes and records completed groups. The exploratory `--files-from` plan expanded outside that original list and was not executed.

Continuation completed: 58 files in completed original groups plus 237 exact remaining entries (221 server + 16 other) cover all 295 original selections. Both source-hash checks passed. Server exit 1: 1,786 pass, 11 fail, 2 cancelled and 4 skipped; the tool counts cancellations in its fail=13 total. Other exit 0: all 319 tests pass. No original selected file was omitted. See `selected-continuation-plan.json`, `test-select-continuation.log` and controller metadata. The original three CLI timeouts remain distinct from this completed continuation.

Literal tool-generated summaries:

```text
TEST_SELECT pass=1786 fail=13 files=221 ms=1037661 skip=4
TEST_SELECT pass=319 fail=0 files=16 ms=323091
```

Selected failing server files: `i1a_economy.test.js`, `i1e_internal.test.js`, `jobs4_transport_engine.test.js`, `nx102_route_census.test.js`, `nx112_u18_cohort.test.js`, `nx140_gateway_seq_fuzz.test.js`, and `nxzcap_port_room.test.js`. G1 is a confirmed introduced acceptance failure: base 20/20, candidate 19/20. The additional four-file base-source control (`base-extra-controls.tap`, propagated to subprocesses) records 14 pass / 6 fail / 1 cancelled and reproduces the discovery timeout, cohort, gateway and port-room failure names. The cohort control also encounters the same uncommitted worktree/Git-blob prerequisite (25 mismatches); that loader comparison does not establish a clean committed-source cohort pass. The candidate has three additional NX102 findings not reproduced in that control: the second discovery/control timeout, injected-setup assertion, and `v2bus_already_bound` result. These census findings remain unresolved; no read-only fixture, ratchet or API limiter was edited.

After report creation, the final plan is 296/1,474 with `full: false`: the original 295 plus `tests/v2/nx48_asset_manifest.test.mjs`. Only that additional file was run with `deadline 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/nx48_asset_manifest.test.mjs`. Exit 0; tests=54, pass=54, fail=0, cancelled=0, skipped=0, todo=0. Evidence: `test-select-final-plan.json`, `final-selection-comparison.json`, `final-extra-nx48.tap`, `final-extra-nx48.exit`.

## Base/environment and scope checks

| Check | Command / evidence | Result |
| --- | --- | --- |
| Base API contract | `deadline 60 node "$OUT/base-contract.mjs"` → `base-contract.json` | 7/7 REQUIRES regexes pass on captured base; dispatch HEAD matches the pin. Log gates were trusted admission inputs; live queue/dependency/log state was not edited. |
| Provides and exact write set | `deadline 180 node "$OUT/audit.mjs"` → `audit.json` | PASS: 2/2 Provides regexes, exact 5-file write set, 3,427-byte fixture, unchanged protected sources and the single authorized incidental row (`audit.json`). |
| Changed-text brands | Same audit, from repository root, uses published `validateAllowlist`, `scanBrandText`, and `brandHits` | 0 contextual hits and 0 raw hits on changed text; final exit 0 is retained in `audit.exit`. Only added/changed text is supplied; raw original prose is independently checked. No allowlist changes. |
| i18n | `deadline 180 node tools/check_i18n_js.mjs --ci --json` → `i18n.json`, `i18n-base.json`, `i18n-base-comparison.json` | Both exit 1; entire JSON is identical: 911 files, 9,657 findings and the same single `js/lm/index.js` ratchet addition. No client source change. |
| A4 census | `deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` → `hermetic.tap` | 27 pass / 2 fail. All three E10 tests pass, with zero new/owned misses. NX20's `g5b` native floating-point fixture mismatch is unchanged. |
| Physical base census | `deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/nx20_hermetic_inputs.test.mjs` → `hermetic-base.tap`, `hermetic-base-comparison.json` | 24 pass / 2 fail; same failure names and identical geometry diagnostic. `base-checkpoint.json` proves all tracked files matched the pin during baseline checks and candidate hashes were restored exactly. |
| Whitespace/stat | `deadline 60 git diff --check 63c99f94be8d0209180896a85a77643c1929d9b9`; `deadline 60 git diff --stat 63c99f94be8d0209180896a85a77643c1929d9b9` | Final exits and five-file statistics are retained in `diff-check.log`, `diff-check.exit`, `diff-stat.log` and `diff-stat.exit`. |

`base-server-known.tap` reproduces I1a's missing `/work` restart directory and I1e's `/proc` child inspection (12 pass / 2 fail). `base-v2-known.tap` reproduces I1e's `/proc` failure, both NX75 Linux-supervisor rejections and an NX07 mutation timeout (10 pass / 3 fail / 1 cancelled). NX07's mutation case passes in the final serial selector group. These are recorded as base/environment results, not attributed to the fleet change.

The two completed Pages selector groups have the same two existing release-plan assertion failures. Their relevant runtime/test/input files are unchanged and their committed input HEAD is the pinned base (`base-pages-targeted.json`). Separate bounded exact-file base comparisons ended at 124 after 900 and 600 seconds; the latter cancelled the file. Independent completed standalone Pages reproduction remains a limitation; no baseline/census was changed to hide findings. The third selector timeout interrupted Pages and its partial NX106 result is retained in that log.

## NX231 (2026-11-12)

- Canonicalize IDs before deciding version precedence. A persisted current row replaces the same job's legacy rank even when lower; independent transport jobs may still qualify.
- Read both versions once through the account transaction's `q`; let the existing shared helper enforce authored transport membership and threshold. Fleet rank reads must not seed XP.
- Jobs4 offers seed current rows for every catalogue job before availability checks. A legacy fixture inserted after offers is not a legacy-only account. Licence setup must supply a current qualifying job where a current row already exists.
- Verify the actual purchase, wallet debit, durable receipt and replay with migrated PGlite. Eligibility-only assertions do not establish a real grant.

STATUS: NO-GO: unchanged G1 ownership fixture fails under required v2 precedence; additional NX102 census findings remain unresolved
