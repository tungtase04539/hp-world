# NX208 — Tri kỷ giúp việc ở cửa hàng

Pinned base: `d00553c031b2c0d19d21107dccf67de86ca6781e`. Branch: `mac/NX208`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX208` (`OUT`).

## Implementation

- `js/shared/v2/shop_sim.js:119` adds the exact `helper_npcs` command. Its validation rejects duplicate, malformed and sparse IDs. Lines 204–208 keep paid helper slots unchanged, check host eligibility and sort stored names; lowering the helper count trims names deterministically. Line 225 clears names for cart purchase, claim and offer acceptance. Legacy lots need no new field.
- `server/src/game/shop4.js:288` supplies frozen `triKyNpcIds` only to the naming command. The points query at line 365 uses the authenticated account and the same transaction `q`. Fresh command views (line 297) and `state(id)` (line 369) include sorted `helperCandidates`.
- `js/v2/solo/shop4.js:23` reads the existing `npc80:solo` envelope's `state.npcs` inside the store transaction. Lines 59, 105 and 114 provide the same eligibility and view fields. Both hosts call NX202's existing `triKyEligible`; no threshold is duplicated.
- `js/phone/shop4.js:49` adds paired Vietnamese/English copy. Lines 237–240 obtain names from the existing NPC records and filter them by host candidates. Lines 261–267 provide one picker per paid slot; line 272 shows eligible names beside the counter controls. A relationship downgrade hides the name without editing saved assignments or changing cost. Both hosts also refresh this display field when replaying a receipt, including older receipts without the field; stored receipts and all recorded state remain unchanged. Two additional regressions failed before this replay fix and pass afterward (`replay-red-client.tap`, `replay-red-server.tap`).

## Same-cost evidence

`tests/v2/nx208_shop_helper.test.mjs` compares serialized open-day cost, sale ledger moves, till output and complete state fingerprints excluding only `helperNpcIds`. Seeded customer traffic, interval stock, caps and reputation also match. The fixture's two paid helpers cost 160000 per open day in both versions; the identical sale move is -160000. Direct till output is 651 with a 300000 cap.

The online PGlite test runs every migration, snapshots one account and lot, then replays anonymous/named runs from the same durable fixture and clock. Wallet history, complete till rows, passive usage, view caps, stock and reputation compare identically after excluding only the name field. Refusals leave durable state and receipts unchanged. Solo tests use the production local store and verify transaction rollback, candidate reads inside the transaction, downgrade hiding, slot trimming and ownership reset. Phone tests use the existing CPU DOM fixture and test both languages, choices, deduplication and clearing.

## Contracts and validation

All 14 source REQUIRES expressions pass against `git show` of the pinned base (`requires.txt`). No dispatch log input was supplied, and literal admission markers are absent from tracked logs and commit messages. No marker was synthesized. Git history verifies merged NYFcFU (`00580041b`), NX169 (`bca168a84`), NX198 (`9839b5af9`) and NX202/NX202FU (`f05e4f2b5`, `63c99f94b`). Their reports and shared Provides were read; historical dependency report statuses are retained unchanged.

The tests were written and run before production changes. Base results: client 0 pass / 6 fail; server 0 pass / 3 fail; no skips or TODOs. Failures concern the missing command, candidate field or paired copy, with fixture setup successful. `base-red-client.tap` and `base-red-server.tap` retain TAP output. Final focused runs currently pass all 11 new tests, with no skips or TODOs (`final-client.tap`, `final-server.tap`).

The client dependency regression passes 74/74 (`regression-client.tap`): G8 simulation/solo/phone, NX169, NX198, NX202, NX45 and NYFcFU. Required server regression and selected validation are running; this report will be finalized from retained results.

Commands use explicit deadlines and concurrency 1. The required selector is running against the pinned base, selecting 523 of 1516 files with `full=false`. The full suite is not run. Its supervisor bounds total runtime and any stalled test-file process, and verifies current descendant ancestry and an owned cwd before any signal. Temporary test paths belong to this job's `OUT/tmp`.

All seven Provides expressions and behavior, changed-file brand scan using `scanBrandText`, localization using exported `checkSource`, pure `shopView` and economic export byte equality, whitespace and WRITE_SET scope are checked in `provides-audit.json`. Final source checks and selected failure comparisons remain pending.

No dependency installation, push, deployment, release, restart, secret access, manual browser/GPU work or child agent is part of this job. All changes stay in the seven allowed paths. KNOWLEDGE.md is read-only.

## NX208 (2026-11-12)

Append-ready lesson: treat named shop helpers as labels on existing paid slots. Keep relationship facts in host transactions, publish a fresh eligible candidate list separately from stored labels, and let display filtering handle relationship downgrades. The solo NPC key stores an envelope: relationship points live at `state.npcs`. Prove economic neutrality with byte comparisons of complete shared results and a durable online replay using the same account, receipts and clock.

STATUS: NO-GO: final selected validation and self-review are in progress
