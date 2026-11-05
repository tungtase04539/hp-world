# G0bF — Attempt B, 2026-11-05

STATUS: PARTIAL / NO-GO for the complete G0b acceptance. Both full suites have
finished and been compared by test name. The absent original specification and
area geometry prevent certification of all nine items; the inherited diagnostic
audit failure also remains visible below.

Base supplied to this box: `f39b7fa` (snapshot named `base`, branch initially main).
Branch: `g0bf-attempt-b`. Serialized implementation commits:
`97442c9` (G0c contracts), `9bc89cd` (the explicit live wiring described below).

## Input boundary

The supplied `/in/task.md` contains only the fix-round prompt. Neither
`G0b.md` nor `G0b-REPORT-input.md` exists in the repo or mounted input directories.
The Windows path is unavailable here. Searches and the exact task are preserved
in `/work/evidence/g0bf/`. A clarification was sent while independent work
continued; no source text has arrived. Therefore I cannot truthfully claim to
have reread G0b.md or checked its numbered items 1–9. No guessed nine-item list
has been substituted for that specification.

## Implemented

- G0c: stable module `v2bus`, same object provided by registry, inert before
  enabled registration/after shutdown; isolated factory preserved. Registration
  cleans up on failure, with one enabled app per process.
- `v2push` app-bus contract, CAPS32, reserved EVENT64–80 and documented int32
  mapping. Safe integers/timestamps use two words. Opaque IDs remain in snapshots;
  packets are refresh hints, never payouts or authoritative state.
- Client `init(gameCtx)`, resolved-enabled accessor, independent factory state;
  no host-global access on import/init. Photo detail and durable refund contracts
  are documented in `docs/v2/CONTRACTS.md`.
- Six legacy hooks: drink, check-in, sale, new interior entry, paid job finish,
  economy purchase. They publish after the successful transaction, exclude replay
  and rollback, and allocate no payload while the flag is off.
- Enabled ledger: 50M negative-only named purchases/upgrades; exact positive
  front refund tied to the original durable purchase key, same account, source,
  amount and canonical derived refund key. Replaying after registry restart does
  not credit again. Purchase keys must leave room for the derived refund key
  (157/160 characters), and the reference must own its `purchaseKey` field.
  Other sources keep 1.5M; wallet remains ≤2 billion.
- Server entry/config and gateway CAPS negotiation, private recipient routing,
  stop cleanup and reset on attachment. Area delivery accepts a trusted
  `v2areas.areaOf(x,z)` provider and fails closed without it.
- Client entry loads registry/phone declarations dynamically only with `?v2=1`;
  net emits numeric refresh hints through `social.on('v2push')`. Nine local pending
  apps preserve titles/solo policy and do not request absent feature modules.
  `hp-photo-shot` publishes the local PNG after save with capture-time pose,
  metadata and unique shot ID. Existing tour/group paths stay in place.

## Remaining contract/integration dependency

K1–K8 in `content/v2/places.json` all have `pos:null`, and this snapshot supplies
no authoritative zone geometry/resolver. Legacy nearestSpawn areas are different
regions (for example K3 is Tam Bạc–Chợ Sắt, while legacy spawn4 is Chợ Sắt).
No invented region mapping was added. Real area notifications remain unavailable
until G15/D7 supplies `v2areas`. Account pushes work and the provider seam is tested.

The original specification may contain other required hooks/wiring beyond the
explicit prompt and current contracts. Those cannot be certified without the
missing input. Pending apps are intentionally pending, not completed G2–G18
feature implementations. The existing G0a service-premium issue is unchanged.

## Verification results

- Original registry contracts: 7/7 before and after.
- Final v2 suite: 87/87; four initial G0c tests fail on base, pass after.
- Final refund-key correction (`8d4cc1c`): ledger plus the unchanged seven
  registry contracts pass 8/8. The refreshed ledger reporter result is included
  in the full-client comparison; earlier runs remain in the evidence directory.
- New live tests use actual PGlite transactions and actual WS clients, including
  replay, rollback, account isolation, CAPS and reconnect. Enabled-path tests
  fail on base. Off-path controls pass on both.
- All 15 new tests: base 4 pass / 11 fail, final 15 pass. The four passing base
  cases are disabled-path controls. Complete paired names are in
  `new-tests-comparison.json`. Client net/photo each 2/2 and phone pending 2/2.
- Board v1 / chess / fishing / kite: 43 pass, 1 existing skip, 0 fail. Activities,
  routes, client life/life2 and board integration files are byte unchanged.
- `waterbfs`: all 5 destinations reachable; stdout byte-identical to base.
- Flag-off proof: 68 existing CAPS/EVENT wire encodings and enumerable constants
  byte-identical (SHA256 recorded in `off-bytes.json`). Static-import grep shows
  no client v2 feature import; server hooks import only the inert bus. This is a
  scoped proof, not a claim that modified JS source or every game state has the
  same bytes.
- Exactly three game smoke loads, all PASS: supplied game-shot off; instrumented
  game-shot on; instrumented off. All entered the city with 0 page/console errors
  and 0 failed same-origin JS/GLB requests. On: 8 solo / 9 online pending apps,
  resolved flag true, correct pending screen and Activities tabs. Off: no pending
  apps and **zero v2 JS requests** recorded from before navigation. Screenshots
  were visually checked to show the city, not the title screen.
- Full client inventory: all 458 original files plus all 7 new files executed. The
  normalized comparison includes the four PGlite files run without DOM preload
  and three new PGlite files from the dedicated run. Results by test name:
  base **2858 pass / 124 fail / 40 skip / 7 TODO**; final **2872 pass / 125 fail /
  40 skip / 7 TODO**. There are 15 added passing cases, zero missing old names,
  124 repeated failures and the AI timing difference described below.
  Initial DOM-preloaded PGlite failures/open handles and the corrected raw runs
  are both retained; no tests were deleted or changed to skip.
- Full server: all 196 files on each tree completed. Both base and final have
  **1427 pass / 1 fail / 16 skip**, with zero new failures and zero missing test
  names. The repeated failure is `/probe answers PING, closes on anything else,
  enforces the per-socket limits` (1 vs 0 active probe). The complete name-based
  comparisons are `server-comparison.json` and `client-comparison.json`.
- Direct `tools/diag.mjs` invocations failed before game load (no localhost8177
  server). The existing diagnostic body was then run against the already-open
  on/off smoke pages, adapting only opener/args/exit. Its runtime entity checks
  passed in both; the full diagnostic stayed **FAIL** because committed
  `audit/herokit_keep_v1.json` is absent. `checkHerokit()` on base and final returns
  the same problem, 718/718 matched and hash 7883dcf1. Adapted source and logs are
  retained; this is not reported as a direct runner pass.

The one full-client difference is the existing J13B AI wall-time
slice test. The test, fixture, AI engine and chess rules are byte-identical. A
paired rerun fails that same timing test on **both** base and final, with all
other tests in the file passing. Raw full-suite and rerun results remain visible;
no code or timing threshold was changed to make this pass. This is not a GPU
performance conclusion.

All evidence is under `/work/evidence/g0bf/` and `/work/evidence/shots/g0bf-*`.
No packages installed, no protected metadata/skills files edited, no assets or
library code copied into the patch, no push. SwiftShader used only for functional
checks, with no performance claims.
