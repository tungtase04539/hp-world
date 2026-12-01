# TAL-INTEGRATE — integration report

Status: **not accepted; required gameplay integration remains incomplete**. No push, release or production migration. No child agents.

## Branch integration

Merged with `git merge --no-ff` in requested order: d-tal-a, d-tal-b, d-tal-bal, d-tal-core, d-tal-group, d-tal-roles, d-tal-story, d-tal-ui. Seven merge commits; d-tal-story was already an ancestor and has no package commit. No textual conflicts. `git log tonghop --grep S30` returned no commits; no S30 story was available to merge. Existing story/dialogue retained without TAL overlay scenes.

## Implemented changes

- C1: immediate `respec_apply`, allocation and active-session checks, 30000 D1 debit, applied journal/receipt in one transaction; replay does not debit again. Migration191 edited directly. UI preview/confirmation applies the returned tree after ACK. Waiting command/status/event/copy removed from runtime.
- C2: 5 XP per eligible minute, no daily/explore/creative caps. Migration190 edited directly. Overlapping intervals are counted once; duplicate source claims are durable. Trusted AFK evidence of five minutes yields zero. Opponent chess budget and location check-in limits remain available in fact validation.
- C3: distinct verified human accounts yield 20/35/50%; prior same-guild membership adds25%; full mission roles add25%; max100%. GROUP completion calls this rule. Bonus is stored separately; a stronger late proof adds only the missing percentage on the original VN day. Production activity evidence adapters remain a missing acceptance gate below.
- C4: new thresholds, unbounded XP, level/point cap20, snapshot xpTotal/mastery, bound cosmetic reward milestones1/5/10/25/50, public mastery display. No XP-to-wallet transfer. New eight-profile progression output: impl/BAL/INTEGRATED_PROGRESSION.json. Matched D1 ledger controls have identical wallets.
- C5: canonical chapter claim hooks retained; historical claims reconcile without XP. Chapter1 permits choosing any first branch without trial. Removed absent TAL-STORY imports and overlays. App chapter hints read main story titles; S30 names cannot be confirmed until S30 is on tonghop.
- C6: reviewed forty node names/descriptions and eight role titles applied, effects unchanged. Proposed alternative branch names explicitly marked unapproved in the text handoff were kept canonical; reviewed introductions retained.
- Follow-up: account-scoped, case-normalized D1 respec ledger keys prevent two accounts reusing a UUID from sharing a fee receipt. Mastery milestones now render bound cosmetics/name frames. A/B, role and group translation namespaces load in their actual export shapes. The HUD bonus renderer listens to authoritative talent snapshots; live bonus evidence calculation remains open below.
- Native LIFE rhythm, shuttle and chess-clock effects now use B parameters derived from the persisted tree inside the source transaction. Baseline timing is preserved, with no money/inventory change. Chess clocks are pinned per human seat on joining, with NPC clocks unchanged. Removed the old introduction wording from branch hints.

## Validation

- TAL module suite: 135 passed after updated C1–C5 expectations.
- TAL server suite before final extra regressions:24 passed. Latest CORE suite16 passed; additional CORE change suite9 passed, including AFK, uncapped XP/mastery, immediate respec, duplicate charge protection, late bonus upgrades, opponent/place limits and VN midnight.
- BAL real SQL/service audit:6 passed, explicit authority fixtures; this is not online gameplay evidence. Existing24 allocation/economy scenarios plus108 sensitivity scenarios rerun; new8 progression profiles include360 minutes and same-guild group comparisons.
- Latest full net run:439 total,437 passed,1 skipped,1 failed: existing D16 congestion (40 stalled vehicles). The earlier roadprobe timing failure passed on this rerun. Focused account/play-limit/reconnect checks passed23/23. Assertions unchanged. No standalone performance run.
- Browser diagnostics on10480 under gpulock: lite TIER1/full TIER3, Radeon890M, both zero JavaScript errors. Solo app captures also have zero errors. The final online seeded progression/respec flow passes on both lite/full: choose craft, learn craft.t1, preview/confirm an immediate switch to trade.t1; tree, receipt, one D1 debit and exactly30000 wallet delta asserted. Both runs have zero JavaScript errors and zero rejected API responses. Refreshing quest state after the fee changes D1's balance version resolved the earlier409 stale_revision. Evidence: external integrate-evidence/online-{lite,full}.{json,png}. This seeded flow is not new-player onboarding acceptance.
- Pages/wave7 against committed integration:80 total,79 passed,1 skipped,0 failed. Earlier runs targeted pre-fix HEAD and reported absent withdrawn STORY imports; those results are superseded.
- Full server suite:786 total,781 passed,3 skipped,2 failed (SO-9 and C1b resume). C1b rerun alone passed1/1; the full run is therefore not reported as green. LIFE with the new native effects regression passed7/7. Latest respec regression includes uppercase UUIDs and independent fees for two accounts sharing the same request ID.
- `node --check`:35 initial changed JS/MJS files plus final net/LIFE/QA changes passed; `git diff --check` passed. Final implementation commits: de8292e2,496e477e,a910e3ff; validation reporting is committed separately.

## Required work still open

1. CORE handoff lacks real `rolePlan/prepareRole/activateRole/verifyRoleAction/closeRole`, source inventory reservations, seats/routes/photos, D1 role settlement, and D10 group award adapters. They remain fail-closed503. All eight exclusive roles and a complete real two/four-human mission are **not certified**.
2. Existing ordinary party/chess/food/tour/ferry activities do not yet emit the full C3 verified co-play membership/overlap evidence. The shared rule and GROUP completion calculation alone do not satisfy that runtime requirement. The HUD/app render a bonus supplied by a snapshot, but live bonus evidence/state calculation and remote street role badges remain incomplete.
3. Second QUAN counter/shared NPC budget and its respec cleanup are not implemented. Existing one-counter inventory/cap were preserved. No false claim that trade.t5 currently opens a second stall.
4. LIFE2 reel and LIFE rhythm/shuttle/chess-clock effects are connected. The other A/B effects are not yet connected to every legacy gameplay authority. Competition rank/roster modules have tests, but the full real tournament journey remains unverified.
5. S30 is absent on tonghop. This branch retains canonical claim hooks and app hints, but does not provide the new thirty-minute story/onboarding/discover content owned by S30. New-player onboarding-to-role-to-tournament E2E remains open.

These are implementation gaps, not missing credentials or a request for user approval. This report deliberately does not certify the requested full TAL-INTEGRATE acceptance.
