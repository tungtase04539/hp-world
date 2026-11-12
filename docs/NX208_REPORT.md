# NX208 — Tri kỷ giúp việc ở cửa hàng

Pinned base: `d00553c031b2c0d19d21107dccf67de86ca6781e`. Branch: `mac/NX208`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX208` (`OUT`).

The feature is implemented and all 11 new tests pass. Delivery is **NO-GO** because the existing read-only `tests/v2/i1a_offgraph.test.mjs:22` pins the complete shared-rule source. Its base hash passes; the required command changes that hash. The exact one-line refresh is ready in `OUT/i1a-offgraph-proposal.patch`. A WRITE_SET exception was requested; no approval has arrived. No pre-existing test or assertion was changed.

## Implementation and same-cost proof

- `js/shared/v2/shop_sim.js:119` adds `helper_npcs:['lotId','npcIds']`, preserving the existing `helpers` command shape. Validation at line 132 rejects malformed, duplicate and sparse IDs. Lines 204–208 trim names deterministically, enforce already-paid slots, require host eligibility and sort stored IDs. Line 225 clears names on cart purchase, claim and offer acceptance. A legacy lot without the field retains its behavior.
- `server/src/game/shop4.js:288` supplies frozen `triKyNpcIds` only to the naming command. The query at line 365 reads the authenticated holder's points through the existing transaction `q`. Fresh command views (line 297), `state(id)` (line 369), and replayed receipt views (line 280) include current sorted `helperCandidates`. Replays do not rewrite saved receipts or financial state.
- `js/v2/solo/shop4.js:23` reads `npc80:solo` at its actual envelope path, `state.npcs`, inside the store transaction. Lines 59, 100, 105 and 114 provide the same facts and current view fields, including legacy receipts. Both hosts use NX202's exported `triKyEligible`; no relationship threshold is duplicated.
- `js/phone/shop4.js:49` adds four paired Vietnamese/English keys. Lines 237–240 resolve names from the existing NPC records and filter them by host candidates. Lines 261–267 render one picker per paid slot. Line 278 puts the eligible helper-name line in the counter controls panel. A relationship downgrade hides the name while retaining its stored assignment and paid helper count.

The shared regression compares serialized `openDayCost`, `recordShopSale` moves, `tillStep` output, seeded traffic and complete state fingerprints excluding only `helperNpcIds`. Interval stock, caps and reputation also match. In the two-helper front fixture both versions cost 160000 per open day, produce the same -160000 sale move, and return the same direct till result of 651 with a 300000 cap.

The online PGlite regression runs every migration and replays the same account, lot, wallet receipts and clock from a durable fixture snapshot. Economic wallet columns and receipt keys, complete till rows, passive usage, stock, caps and reputation match after excluding only the label field. The observed passive till is 406 in both runs. Refusals leave durable rows unchanged. Solo uses the production local store, checks that relationship reads share the transaction, and verifies rollback even when a rejected naming command first attempts pending accrual. Both hosts cover stale/legacy receipt views without rewriting them. CPU DOM tests cover both languages, candidate-only choices, downgrade hiding, deduplication, clearing and counter grouping.

All 15 audited economic/view exports, including `helperLimit`, `openDayCost`, `recordShopSale`, `tillStep`, `shopIncomeStep`, `shopAccount`, `PROPOSALS` and pure `shopView`, remain byte-identical to the base. Cost, till, cap and reputation math do not read `helperNpcIds`.

## Validation

Tests were written before production changes. Initial untouched-base runs failed 6/6 client and 3/3 server tests for missing feature behavior, with fixture setup succeeding. The final test files were also run against an actual clean checkout of the pinned base: 7/7 client and 4/4 server fail for the missing command/fields, with zero skips or TODOs. The receipt-view and counter-grouping refinements each have their own failing-first evidence. All final candidate tests pass without weakened assertions.

Every long command has an explicit deadline. Commands below use the repository root unless a server cwd is shown; TAP runs additionally specify `--test-reporter=tap`.

| Check / command | Result | Evidence in OUT |
| --- | --- | --- |
| A1: every source REQUIRES regex against `git show "$BASE":<path>` | 14/14 pass | `requires.txt`, `requires-final.json` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx208_shop_helper.test.mjs` | Base exit 1, 7 failures; final exit 0, 7 pass | `base-red-final-client.tap`, `final-client.tap`, adjacent metadata/exit files |
| Server cwd: `node --test --test-concurrency=1 test/nx208_shop_helper.test.js` | Base exit 1, 4 failures; final exit 0, 4 pass | `base-red-final-server.tap`, `final-server.tap` |
| Initial base red; receipt and counter-panel red checks | Expected failures; zero skip/TODO | `base-red-*.tap`, `replay-red-*.tap`, `counter-panel-red.tap` |
| G8 simulation/solo/phone, NX169, NX198, NX202, NX45, NYFcFU client files | Exit 0; 74 pass, zero fail/skip/TODO | `regression-client-final.tap` |
| Server Shop4, reclaim, boot, NX169, NX202, NX102 census and NX170 actor files | Exit 0; 56 pass, zero fail/skip/TODO | `regression-server-final.tap` |
| Required `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --run` | Exit 1; literal summary below | `selector.log`, `selector.log.json`, `TEST_SELECT.txt` |
| Only the 18 failed files on actual pinned HEAD | Bounded replay completed; candidate restored | `base-selected.log`, `base-selected-commands.json`, `base-working-tree.txt`, `base-restored-primary.json` |
| Candidate talent retry, unchanged code | Exit 0; both files green | `candidate-talents.log`, structured reporter records |
| Same talent tests on actual base within the original VN-midnight clock window | Same seven XP assertion failures reproduced | `midnight_clock.mjs`, `base-talents-midnight.log`, `base-restored-midnight.json` |
| A5: Provides, immutable exports, localization, brands, whitespace and scope | All pass | `provides-audit.json`, `source-audit.log`, `brand-changed.json`, `diff-stat.txt` |

Client regression command:

```sh
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/g8_sim.test.mjs tests/v2/g8_solo.test.mjs tests/v2/g8_client.test.mjs tests/v2/nx169_player_rep.test.mjs tests/v2/nx198_solo_rep.test.mjs tests/v2/nx202_tri_ky.test.mjs tests/v2/nx45_contact_detail.test.mjs tests/v2/nyfcfu_saved_state.test.mjs
```

Server regression command:

```sh
cd server
timeout 600s node --test --test-concurrency=1 --test-reporter=tap test/shop4.test.js test/shop4_reclaim.test.js test/shop4_boot.test.js test/nx169_player_rep.test.js test/nx202_tri_ky.test.js test/nx102_route_census.test.js test/nx170_actor_gate.test.js
```

Literal required selector line:

```text
TEST_SELECT pass=5796 fail=43 files=523 ms=4678198 skip=16
```

Selection is `full=false`, 523/1516 files. The full suite was never run. The six original NX208 client checks and all four final online checks pass inside that run. The final added replay/grouping assertions also pass in the focused final runs, and the affected 130 existing checks pass after the host/view changes.

## Failure audit and remaining blocker

The 43 selected failures contain 42 substantive failures plus the cups parent aggregate. The audit identifies **34 base/env failures, seven base/time failures, one existing cups aggregate and one introduced source-pin failure**. None of the base/env or base/time failures causes this NO-GO.

Base/env covers NX86's absent native `prctl`, I1e/NX07/NX75/NX76 process and fixture assumptions, stale notebook art metadata, the cups SVG-load race, existing publication/localization diagnostics and gateway fuzz checks. All substantive diagnostics match after normalizing runtime PIDs, loopback ports, scratch paths and test durations. Unchanged-line mappings are verified against exact source text before normalizing shifted diagnostic line numbers. For both NX83 failures, retained raw child-TAP hashes are first verified, then complete normalized child TAP, inventory, exits, issues and cleanup metadata compare equal (`nx83-equivalence.json`). The base additionally shows the same SVG race in one more viewport.

The seven talent failures came from fixtures using `Date.now() - 240000` across VN midnight. Both candidate files pass unchanged later. Replaying the original crossing window on the pinned base reproduces all seven original XP values and assertions. Only the test process clock is offset and it continues advancing; no production file, fixture source or assertion is changed. These are recorded separately as base/time (`failure-classification.json`).

The introduced failure is `I1a R1 shop_sim exports preserve the off graph except the wage-cap constants`. Its expected hash is `784e766f543c04b1f58b9f8f16463de0878ef0c090d6edf98cb32dc9bce8679c`; the required shared command produces `c05a5c22fafee5de037660eb29b75411b10a17393586648b695a5cdc249fdd9b`. The unchanged test passes 2/2 on the base. Refreshing that one expected hash preserves the complete source assertion and the original interior smoke check. The task explicitly makes other tests read-only, so `i1a-offgraph-proposal.patch` remains unapplied pending the requested exception.

## Contracts, scope and final review

All seven Provides patterns match and their behavior is exercised: `helper_npcs`, `helper_not_tri_ky`, sorted/reset `helperNpcIds`, both transactional `triKyNpcIds` producers, and both `helperCandidates` views. Exported `checkSource` accepts the complete phone source and all new paired keys. `scanBrandText` with the repository's validated allowlist reports zero changed-file hits. Only the four permitted production files, two NX208 test files and this report change.

No dispatch log input was supplied, and literal `NOIBO_MERGED` markers are absent from the permitted tracked logs and commit messages. No marker is synthesized or independently claimed. Actual pinned history confirms NYFcFU (`00580041b`), NX169 (`bca168a84`), NX198 (`9839b5af9`) and NX202/NX202FU (`f05e4f2b5`, `63c99f94b`); their reports and shared exports were read. Historical dependency report statuses remain untouched.

Local code commits: `cda58c606`, `06966600d`, `e9b91d591`; the report commit is recorded in `OUT/commit-final.log`. All commits stay on `mac/NX208`, use Vietnamese messages and the requested co-author trailer. The base comparisons temporarily detach only this clean worktree and restore the branch plus all seven file hashes. Timed-out test descendants are signalled only after checking current ancestry and an owned cwd; signal receipts are retained. No foreign process is signalled, and no port is freed.

Preinstalled dependencies only; no install, push, deployment, release, service restart, secret/auth-home access, manual browser/GPU work or child agent. Existing selector-owned browser fixtures remain test evidence, with no GPU-performance claim. Activities, chess Board host API v1 and fishing/kite behavior retain their source bytes. `KNOWLEDGE.md` remains read-only. Final checklist: `OUT/self_review.md`; final source hashes: `OUT/source-hashes.json`. The report in OUT is an exact copy of this file.

## NX208 (2026-11-12)

Append-ready lesson: name existing paid helper slots without feeding identity into economic math. Read eligibility inside host transactions and project current candidates separately from stored labels. Refresh that display projection even for old command receipts while preserving their saved bytes and financial replay. Solo NPC state is wrapped at `npc80:solo.state.npcs`. Audit deterministic source pins when deliberately extending shared command rules, and use an actual pinned HEAD for Git-based build comparisons. Fixtures with four-minute intervals can straddle VN midnight; reproduce their clock window before attributing XP rounding to unrelated code.

STATUS: NO-GO: introduced I1a source hash pin requires a WRITE_SET exception
