# GBRaFU — native Mac readiness follow-up

Date: 2026-11-12. Pinned base / original HEAD: `7233e9b9b5bb8c72f06c7a283f2f4ffe73175974`; branch `mac/GBRaFU`; native darwin/arm64, Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/GBRaFU/`. No push, deploy, release, existing-server restart, dependency installation or child agent.

Result: **NO-GO**. The single native Metal attempt timed out before street settlement. A1 and sign-atlas checks pass; successful browser TTR, the after-ready window and owner frames remain unmeasured.

## Glyph metrics and readiness

GBRd is already merged. Its report explicitly skipped the live check, so GBRaFU runs one native Mac attempt. `sign_atlas.js` remains byte-identical to the pinned base: all five actual metric fields must be finite, advance width must be nonnegative, and ascent + descent must be nonnegative. Signed ascent/descent locate ink relative to the baseline; a glyph wholly above the baseline can have negative descent. Font loading is already gated on the nine bundled FontFaces, FontFaceSet readiness, and explicit load/check calls. This follow-up does not substitute guessed metrics or change font/layout formulas.

`gfx_xb5brdy_metrics.test.mjs` connects real `buildStreetSigns` owners and their real atlas promises to `buildStreetDressing` through the visual factory seam. Fake canvas metrics include negative ascent, negative descent and zero ink for spaces. Held font and upload promises prove that `whenSettled` waits for both; valid metrics then reach first readiness. Nonfinite ascent and negative total ink height reject activation, keep readiness false, and leave `firstReadyAtMs=null`. These are renderer-free lifecycle/geometry checks, not raster or GPU measurements. They pass on the pinned base that already includes GBRd.

## Yield cadence

`yield.js` permits at most 256 slices when the current task's `performance.now()` has advanced. It retains the 8 ms bound and a 64-slice bound when elapsed time is zero or negative. Progress is checked in each task, so a clock held after an earlier advancing task returns to 64. MessageChannel ownership, timer fallback, cancellation and disposal are unchanged; no planner or checkpoint implementation changes.

New A1 b regressions cover both MessageChannel and timer fallback. For 1,024 slices advancing by 0.001 ms, the pinned base yields 15 times and fails the expected 3; the candidate yields 3 times with a maximum chain of 256. Forcing an 8 ms boundary and then holding the clock restores a maximum chain of 64. The existing 0.25 ms witness additionally asserts a maximum of 32 slices, proving that the 8 ms limit still wins. Constant-clock e tests remain green.

The cheap A1 b measurement performs 512 actual Node MessageChannel yields without a timing assertion. The final focused measurements are 11.501666 ms total / 0.022464 ms per yield on base and 11.904167 ms / 0.023250 ms per yield on candidate (`base-new-final.tap`, `final-new.tap`); A1 and selector observations are also retained. This measures Node messaging overhead only. It does not measure browser yield cost or establish a browser speedup; no TTR is inferred from yield counts.

## Verification

Every long command has a TERM timeout and kill-after bound. A1 is the requested command plus the TAP reporter, bounded at 600 seconds:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5brdy_*.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_street_flag.test.mjs
```

Final A1, including the 32-slice assertion and corrected fake-clock cleanup: **65 pass, 0 fail, 0 skip/cancel/TODO** (`A1-final.tap`, 30.554 seconds, exit 0). The initial green run is retained separately in `A1.tap`. Sign-atlas checks (`gfx_gbrd_glyph_bounds`, `gfx_xb5b7_contract`, `gfx_xb5b2_contract`, `a6_shopsign_atlas`) are **88 pass, 0 fail, 0 skip/cancel/TODO** (`sign-atlas.tap`, 19.936 seconds, exit 0), including GBRd's base layout/draw digests.

The exact new-test red replay uses `base-yield.mjs`, a read-only Node load hook for the pinned base's `yield.js`. It substitutes the only changed production file; all other production files equal the pinned base. Final focused tests: base 5 pass / 2 expected assertion failures (`15 !== 3`), candidate 7 pass / 0 fail (`base-new-final.tap`, `final-new.tap`). The earlier development log `base-new-regressions.tap` also contains a fixture ABI error corrected before the final red replay; it is not counted as a product regression. No fixture/import/setup failure is used as red evidence.

Historical cases named by this task were run unchanged on both sides:

| File / exact test name | This Mac |
| --- | --- |
| `gfx_xb5bsl_slices.test.mjs` — `XB5bSLFU timing measures slow JSON saves outside every planner phase` | Passes on base and candidate; the historical failure is not reproduced here. |
| `gfx_xb5b8_contract.test.mjs` — `budget CLI exits zero only for complete measured fixture and one for actual caps x2 fixture` | Passes on base and candidate; the historical failure is not reproduced here. |
| `gfx_xb5bsl_slices.test.mjs` — `XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes` | **base/env**: identical bytes 206449, actual SHA `c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf`, expected `8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d`. |

Evidence: `base-inherited.tap`, `final-inherited.tap`, `inherited-comparison.json`. None of these tests or their pins changed.

## Live evidence and measurement limits

The sole live attempt **failed**: `whenSettled({timeoutMs:900000})` rejected `Street settlement timeout` while the coalesced refresh was still planning. Its script and raw evidence are `live-readiness.mjs`, `live-readiness.log`, `live-progress.jsonl`, and `live-readiness.json`. No retry was performed. `docs/XB5bRDY_REPORT.md` has an appended follow-up section and keeps a final NO-GO; it is not flipped to GO.

| Observation | Measured value |
| --- | --- |
| Runtime | Chromium 157.0.8103.51; TIER 1 / T1; native darwin/arm64 Node v24.22.2 |
| Actual GPU | `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; lease acquired through `tools/qa/gpulock.mjs` |
| Readiness viewport | 1280×720, DPR 1; local assets; clear weather; fixed 17:20 game time; real performance clock; traffic enabled |
| Accepted initial plan | All eight passes: `[3068,17181,7155,1781,21,17,320,3216]` |
| At timeout | `ready=false`, `planning=true`, `needsInitialPlan=false`, `firstReadyAtMs=null`, `failure=null` |
| Replans / builds / cancellations / coalesced refreshes | 2 / 0 / 0 / 1 |
| Current refresh slices / macrotask yields | 2,713,800 / 10,780; last-plan elapsed remains null because that plan had not completed |
| Browser errors | 0 page errors, 86 completed HTTP errors, 85 console errors, 0 failed requests; raw URLs retained |
| Cleanup | Browser closed, owned loopback server closed, GPU lease released |

The observed timeout is not a glyph-metrics rejection and is not waived as base/env. This attempt did not reach activation, so actual browser glyph metrics were not captured and the merged fix has no completed browser activation proof from this job. The script's readiness wait lasts 900 seconds; the job's overall process times are not a successful TTR.

The Apple GPU lane was available. The planned real-GPU PC 1280×720 and phone 390×844 day/night frame phase was gated on successful settlement and was not reached. **No owner frames were captured** under `/Users/macstudio/hp-world-work/jobs-out/GBRa/owner/`; no fallback or unfinished scene is presented as ready evidence.

The orchestrator's complete A3 timing/certification run remains separate. A functional settlement timestamp alone does not establish its normalized box estimate, required after-ready frame p95, full profile matrix, real phone performance or Gate B. Those measurements are not manufactured by this report. Owner frames, if captured, are desktop Chrome viewport emulation at 1280×720 and 390×844, not a physical-phone benchmark.

## Selected tests and scope

The exact required child command ran with the pinned SHA, never the stale local `noibo` ref. `timeout --signal=TERM --kill-after=10s 7200` bounds `run-selected.mjs`; the supervisor records the command, exit and narrowly scoped fixture cleanup without altering tests or their results.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7233e9b9b5bb8c72f06c7a283f2f4ffe73175974 --run
```

Completed all **441/1437 selected files**, `full=false`, exit 1. No full suite was run. Raw footer (not reduced by inherited failures):

```text
TEST_SELECT pass=5054 fail=106 files=441 ms=3635385 skip=17
```

The 106 recorded failure names comprise **100 confirmed base/env matches and 6 unwaived handoffs**. All changed tests passed. The selector's 17 skips remain in the raw count. Its root/v2/Pages/other/server pass/fail counts are 663/8, 2210/15, 89/6, 450/1 and 1642/76 respectively. Evidence: `selector.log`, `selector-exit.json`, `selector-failures.json`, `selector-plan.json` and `pristine-comparison.json`.

After the selector closed, the candidate was clean and committed at `1a0c98bb65d1ad40caabaaf81e3d328249473679`. The replay checked out the **actual pinned base** in this worktree, confirmed HEAD exactly `7233e9b9b5bb8c72f06c7a283f2f4ffe73175974` and an empty `git status --porcelain`, ran the 20 complete failing files other than the long world/cache browser file, and restored `mac/GBRaFU` at the original candidate commit with a clean status. No commits were made on the detached base. This preserves full file fixture setup for the tests that build from HEAD; earlier read-only production-source replays are retained as supplementary evidence.

| Pristine base log | Tests | Pass | Fail |
| --- | ---: | ---: | ---: |
| `base-pristine-register.log` | 75 | 53 | 22 |
| `base-pristine-plain.log` | 61 | 54 | 7 |
| `base-pristine-server.log` | 101 | 28 | 73 |

These three runs completed within their bounds, with zero skips/cancellations/TODO. Base has 102 failures in the replayed files: 100 match the candidate's failure messages and assertion locations, and the two NX83 failures discussed below have different complete diagnostics. `pristine-base-replays.json` records exact commands, clean base state, exits and branch restoration. `pristine-counts.json` retains the raw base counts. The only message normalizations used for confirmed matches are the random NX08 scratch-directory suffix and the process ID embedded in Linux `/proc/self/task/{pid}/children`; both are explicitly recorded per case. Original message hashes and lengths remain in `pristine-comparison.json`.

I1e's Linux `/proc` census failed and left its two detached timer fixtures alive. Only after the recorded failure, the supervisor verified their ancestry under this run and their exact fixture source, then sent SIGTERM to those two PIDs. The same cleanup was used in the base replay. The failures remain counted. See `selector-fixture-cleanup.jsonl`, `base-pristine-register-fixture-cleanup.jsonl`, and the retained supervisor source.

### Exact observed failure names

Every selected failure is retained below; base/env failures are not themselves a reason for this job's NO-GO.

| File / exact test name | Classification | Pristine-base evidence |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` — E10 every pinned Git, host or box input declares its environment contract | base/env | `base-pristine-register.log` |
| `tests/gfx_xb2c_health.test.mjs` — browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | Unresolved; no waiver | Not replayed |
| `tests/gfx_xb5b5_contract.test.mjs` — immutable authored provenance, pass1/2 bytes, source words and no caller mutation | base/env | `base-pristine-register.log` |
| `tests/gfx_xb5bsl_slices.test.mjs` — XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/env | `base-pristine-register.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 actual original consumer passes inside a three-slot outer environment | base/env | `base-pristine-register.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | `base-pristine-register.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | `base-pristine-register.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` — NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | `base-pristine-register.log` |
| `tests/v2/i1e_activation.test.mjs` — I1e smoke timeout cleans a real detached grandchild before returning | base/env | `base-pristine-register.log` |
| `tests/v2/nx07_migration_scope.test.mjs` — NX07 migration scope: migration 220 target accepts current catch-up | base/env | `base-pristine-register.log` |
| `tests/v2/nx07_migration_scope.test.mjs` — NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | `base-pristine-register.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | `base-pristine-register.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | `base-pristine-register.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | `base-pristine-register.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` — NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real authority setup fault is asserted and all owned disposers run | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 real authority dispose fault is asserted and all owned disposers run | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | `base-pristine-register.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | `base-pristine-register.log` |
| `tests/pages/build_pages.test.mjs` — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env | `base-pristine-plain.log` |
| `tests/pages/build_pages.test.mjs` — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env | `base-pristine-plain.log` |
| `tests/pages/glb_parts.test.mjs` — kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env | `base-pristine-plain.log` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | Unresolved; no waiver | `base-pristine-plain.log` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 independent real build outputs clean success, refusal and error siblings | Unresolved; no waiver | `base-pristine-plain.log` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/env | `base-pristine-plain.log` |
| `tests/i18n/nx131_js_scan.test.mjs` — actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | base/env | `base-pristine-plain.log` |
| `server/test/anticheat_review.test.js` — real TOUR stamp router records verified stamp IDs and rejected payloads | base/env | `base-pristine-server.log` |
| `server/test/i1a_economy.test.js` — I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env | `base-pristine-server.log` |
| `server/test/i1e_internal.test.js` — I1e rejected options and startup timeout leave no generated fixture or child | base/env | `base-pristine-server.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` — NX140 observes a swallowed synchronous handler throw | Unresolved; no waiver | Not replayed |
| `server/test/nx140_gateway_seq_fuzz.test.js` — NX140 observes an asynchronous handler rejection | Unresolved; no waiver | Not replayed |
| `server/test/nx140_gateway_seq_fuzz.test.js` — NX140 seeded valid sequences preserve policies, canary and cleaned memory | Unresolved; no waiver | Not replayed |
| `server/test/nx143_event_relationship.test.js` — NX143 simultaneous drains, new request replay and durable restart keep one completion and gain | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 incomplete and uncommitted producer work rolls back without a relationship receipt | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 list, reader, relationship write and receipt faults remain retryable and atomic | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help | base/env | `base-pristine-server.log` |
| `server/test/nx143_event_relationship.test.js` — NX143 two bounded passes survive 200 permanent refusals and restart before real valid help | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 A1 authenticated existing-shape route consumes a committed owned unit and adds +6 | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 end to end: purchase mode then unchanged give shape debits the catalog price exactly once | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 liked gift applies the shared reducer: +6, consumes one unit and gives no refund | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 neutral gift applies the shared reducer: +1, consumes one unit and gives no refund | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 disliked gift applies the shared reducer: +0, consumes one unit and gives no refund | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 original VN slot refuses a second gift without consuming or rewriting relationship; another NPC has its own slot | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 game-day and UTC midnight keep the slot; VN midnight resets it | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 optional purchaseId selects a unit; missing, foreign and consumed units never grant or debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 buy fingerprint separates modes/shops/items and preserves historical give and immutable refusal receipts | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 strict authenticated route rejects spoofed fields, modes and malformed IDs without any write | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 unavailable catalog item refusal is immutable and binds its request identity | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 gift preserves existing talk/trusted hashes, day counters, completions, flags and receipt results | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 closed shop refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 wrong sale type refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 outside fixed shop refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 unrelated room refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 expired interior refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 distant cart refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 cart missing geometry refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 cart from interior refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 cart with active interior lacking location refuses with an exact code and zero debit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 accepted world position buys a cart gift at the six metre boundary without interior presence | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 fractional server clocks use integer milliseconds for the shared counter rule and preserve give behavior | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 locked shop facts are reloaded after authority and active home presence cannot use stale world coordinates | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 insufficient funds returns the exact ledger refusal with no debit, aggregate or ownership | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 eligible active session and durable age/playtime are rechecked after authority, outside its transaction | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 far, sleeping and unrelated-interior NPCs retain owned units | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 real NPC80 schedule accepts current/2s latency positions and rejects dry-only shelter spoofing | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects tag tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects price tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects source tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects account tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects amount tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects fingerprint tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable purchase proof rejects missing_debit tampering | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 concurrent same-request buys and competing gives across service instances have one debit/consumption | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at purchase receipt leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at purchase aggregate SQL leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at purchase before commit leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at give state leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at give receipt leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 rollback at give before commit leaves no partial debit, consumption, relationship or event | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 does not swallow unknown or SQL RangeError (range-prototype) | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 does not swallow unknown or SQL RangeError (range-sqlstate) | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 durable restart replays purchase/give receipts and cannot consume the unit again | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 concurrent new buys obey funds and concurrent buy/give plus per-NPC slot never lose a unit | base/env | `base-pristine-server.log` |
| `server/test/nx144_gift.test.js` — NX144 flag-off has no IO/routes and stop prevents new work; catalog availability is lazy and fail closed | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 real world-buy + authenticated NPC GET: four debits, +1 each until the +3 cap | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 real 59/60-point purchases: full and discounted receipts each earn one, including the threshold crossing | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 original purchase time selects the operator in both shift directions; SQL milliseconds are floored | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 delayed reconciliation uses the reducer application day and consumes the capped fourth receipt forever | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 same/new request replay and concurrent drains keep one durable gain per purchase | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 pending real purchases drain concurrently, survive a database restart, and cannot reuse a capped receipt tomorrow | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 200 terminal refusals cannot starve an eligible receipt across bounded drains and a disk restart | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 source validates account, kind, exact immutable full/discount item identity and excludes non-purchases | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 query/content faults and relationship rollback leave no receipt or notification and retry cleanly | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 real route rollback, uncommitted source, account/client spoofing never create a gain | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 lazy production map/tables and untouched loader discover all five authored roles | base/env | `base-pristine-server.log` |
| `server/test/nx145_world_buy_relationship.test.js` — NX145 missing/corrupt map, prices, schedule or paths throw transiently; no terminal null for broken content | base/env | `base-pristine-server.log` |
| `server/test/nx90_claim_relationship.test.js` — NX90 real converted street favour claim and authenticated GET award the giver +10 | base/env | `base-pristine-server.log` |
| `server/test/nx90_claim_relationship.test.js` — NX90 foreign, unclaimed and HTTP-spoofed facts cannot grant relationship points | base/env | `base-pristine-server.log` |
| `server/test/nx90_claim_relationship.test.js` — NX90 relationship rollback leaves no receipt/event and a committed quest retries on state | base/env | `base-pristine-server.log` |
| `server/test/nx90_claim_relationship.test.js` — NX90 transient source query faults create no refusal receipt and succeed on retry | base/env | `base-pristine-server.log` |

### Unwaived handoffs

- **World/cache browser:** T1 first load and real reload passed. The later T3 kits-readiness wait expired at `xb2chfu_health.mjs:136` after 900,000 ms, with a 404 for `assets_lite/npc4_P1_l0_f0.glb`. The full case took 1,020.452 seconds. Its URL uses the kits lane and its renderer is SwiftShader; it is not the native street attempt or a GPU certificate. It was not replayed on base and is not labelled base/env. Full retained JSON and a compact extraction: `selector-world-health.json`, `selector-world-health-summary.json`.
- **Two NX83 cases:** both also fail at the same assertions on the pristine base, with the same child files and the same two reported issues (`event append barrier did not hold a live incomplete record`, `input/helper missing before child completion`). Their complete diagnostic messages differ, so they are not waived by the exact-message comparison. Raw logs and both message hashes are retained. The separate NX83 interruption case matches exactly and is base/env.
- **Three NX140 fuzzer cases:** all pass in the complete pristine-base file, while the selected candidate run fails the swallowed synchronous throw, asynchronous rejection and seeded-valid-sequence cases. The first two assert false versus true; the seeded case reports `child-rss-ceiling` at `resource-baseline`. They remain unresolved, not base/env. No fuzzer, server or resource ceiling was changed.

The readiness timeout is the reason for this follow-up's NO-GO. Passing unit tests and confirmed unrelated base/env failures do not turn the unobserved browser readiness or missing owner frames into a pass.

### Scope and source identity

Implementation commit: `1a0c98bb65d1ad40caabaaf81e3d328249473679`. Only `yield.js`, the two `gfx_xb5brdy_*.test.mjs` files, the two permitted reports, and an EOF `## GBRaFU (2026-11-12)` knowledge section change. `index.js`, `sign_atlas.js`, `place.js`, and the other 28 street source files remain byte-identical to the pinned base. The live runtime hashes match the committed implementation. `place.js` SHA-256 stays `c8af865e64969e2502e869a7a7cb16198d5fad1cf3fbf2fc0e7b686cfe6318a5`; `yield.js` is `34165ea1055be80c40a241439c83e20711de281fec312b979c5df480a8c6ad0f`.

Evidence: `unchanged-sources.json`, `final-fingerprints.json`, `focused-summary.json`, `root-base-comparison.json`, `v2-base-comparison.json` and `scope.json`. A1 retains the existing plan-byte, profile, lifecycle and flag contracts; GBRd's normal layout/draw digests stay green. No planner, pass, budget, asset, package/lockfile, warmup or product UI owner changes. Activities tabs, chess Board API v1 and fishing/kite hold split remain untouched. The original readiness-report body before its final status is preserved; only the permitted follow-up section and final status line are added/updated. KNOWLEDGE is append-only relative to the pinned base.

STATUS: NO-GO: native Metal whenSettled timed out after 900000 ms; first readiness and owner frames unmeasured

## GBRaFUFU (2026-11-12) — noibo follow-up

This report-only follow-up preserves the original GBRaFU report above. Current one-commit noibo snapshot: `97dd7f5889bf85ec31ea8f369a4844142fd1a169` (Linux x64, Node v24.21.0). Evidence is retained in `/work/evidence/GBRaFUFU/`. The content precondition `elapsed>0?256:64` is present; unavailable historical ancestry is not a precondition.

The counterfactual is a separate, clean local Git tree at `9cdf1185b006f27dedbbbd5fd7939d75cfe1c100`: only the documented yield block is reverted to `slices<64&&performance.now()-start<8`. All 8,934 tracked paths were compared before report edits; only `js/gfx/street/yield.js` differs. Tests and installed server dependency inputs are identical. Committing the counterfactual preserves fixtures that read HEAD. This is a file-content comparison against the current snapshot, not a reconstruction of unavailable historical commits. `tree-comparison.json`, `yield-counterfactual.patch` and `replay-plan.json` retain the hashes, exact substitution, commands and bounds.

The live readiness failure is the product issue tracked in **GBRe**: activation waits for the coalesced refresh plan, and planning is slow while real-GPU rendering runs. The measured observations supplied with this task are approximately **83 ms wall per 256-slice yield on Metal**, versus **1.5 ms on SwiftShader**. These are reported observations, not measurements made in this CPU box. No successful TTR, extrapolated TTR, after-ready timing or GPU acceptance is inferred; the original live failure remains recorded above.

### Paired file replays

Both trees ran each complete current file, without test-name filtering or test changes. The root health file uses `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb2c_health.test.mjs`; NX83 uses `node --test --test-concurrency=1 --test-reporter=tap tests/pages/nx83_release_fixture_lifetime.test.mjs`; NX140 runs from `server/` with `node --test --test-concurrency=1 --test-reporter=tap test/nx140_gateway_seq_fuzz.test.js`. Each command is TERM-bounded, with kill-after 10 seconds; exact environments and limits are in `replay-plan.json`. The 840 installed server dependency files have matching relative paths and SHA-256 on both trees (`dependency-and-a1-check.json`).

| Original unwaived handoff: file / exact name | Current yield | Pre-GBRaFU yield | Follow-up classification |
| --- | --- | --- | --- |
| `tests/gfx_xb2c_health.test.mjs` — `browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts` | ENV skip | ENV skip | No GPU lane in this Linux CPU/SwiftShader box (`/dev/dri` absent). The historical named test is also absent from the current file. World/cache remains unconfirmed; no pass or waiver is inferred. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — `NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings` | PASS | PASS | Environment/snapshot dependent historical failure; not reproduced on either tree, no yield regression observed. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — `NX83 independent real build outputs clean success, refusal and error siblings` | PASS | PASS | Environment/snapshot dependent historical failure; not reproduced on either tree, no yield regression observed. |
| `server/test/nx140_gateway_seq_fuzz.test.js` — `NX140 observes a swallowed synchronous handler throw` | PASS | PASS | Environment/snapshot dependent historical failure; not reproduced on either tree, no yield regression observed. |
| `server/test/nx140_gateway_seq_fuzz.test.js` — `NX140 observes an asynchronous handler rejection` | PASS | PASS | Environment/snapshot dependent historical failure; not reproduced on either tree, no yield regression observed. |
| `server/test/nx140_gateway_seq_fuzz.test.js` — `NX140 seeded valid sequences preserve policies, canary and cleaned memory` | PASS | PASS | Environment/snapshot dependent historical failure; not reproduced on either tree, no yield regression observed. |

This classification is limited to the paired current-snapshot replays. Passing both sides does not establish the precise cause of the old Mac failures or matching old failure diagnostics. Their historical results above remain unchanged. No attributable yield regression appeared in the executed cases; the GPU-only handoff remains open.

The other exact names exercised by the complete files are retained separately:

| File / exact name | Current yield | Pre-GBRaFU yield |
| --- | --- | --- |
| `tests/gfx_xb2c_health.test.mjs` — `health CLI reports explicit ENV skips for missing Chromium or playwright-core` | PASS | PASS |
| `tests/gfx_xb2c_health.test.mjs` — `browser module-worker/cache: same-profile second load hits and never times out` | PASS | PASS |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — `NX83 child assertion, early exit, absent result and late nonzero all fail the parent` | PASS | PASS |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` — `NX83 interruption fails the owned child and reaps descendants before scratch deletion` | PASS | PASS |

Full-file totals on **each** tree: health **2 pass / 0 fail**, NX83 **4 pass / 0 fail**, NX140 **3 pass / 0 fail**; all six file commands exit 0, with zero top-level skips/cancellations/TODO. The current module-worker/cache test uses Chromium/SwiftShader without world rendering; it does not replace the historical world/GPU case. NX83's nested original REL1 consumer explicitly skips `REL1 real HEAD release paths each get one Cache-Control even while content refuses release` on both trees because Git audio-storage commit `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea` is missing. Its other four original REL1 tests pass, all 18 original REL2 tests pass, and the NX83 parent preserves that expected skip. It is not counted as passing audio coverage.

Evidence: `candidate-health.tap`, `pre-health.tap`, `candidate-nx83.tap`, `pre-nx83.tap`, `candidate-nx140.tap`, `pre-nx140.tap`, `paired-comparison.json`, `verified-results.json` and `health-scope.json`. NX83 child TAP, barrier/lifetime evidence and original inventories are under `candidate-nx83/` and `pre-nx83/`; NX140 retains child cleanup, fault injection/minimized replay and gzip traces under `candidate-nx140/` and `pre-nx140/`. Both NX83 original-consumer runs report empty leak inventories; the NX140 children close their databases and finish with zero connections, sessions and timers.

### Unchanged A1 and inherited budget case

The exact GBRaFU A1 command above ran unchanged, bounded at 600 seconds, with Node's default spec reporter: **65 pass / 0 fail / 0 skip/cancel/TODO**, exit 0 (`candidate-a1.tap`, 131.287 seconds). This differs from the task's expected **64/65**: `budget CLI exits zero only for complete measured fixture and one for actual caps x2 fixture` passes here. The full unchanged `gfx_xb5b8_contract.test.mjs` also passes **26/26** with the pre-GBRaFU yield tree (`pre-inherited-contract.tap`, exit 0). The inherited failure is not reproduced in this Linux environment; its test, fixture, budget and pins were not modified. No artificial failure is introduced to match the expected count.

Only this report and the EOF `## GBRaFUFU (2026-11-12)` knowledge section change. Production code and tests, including `yield.js`, `place.js`, `index.js` and `sign_atlas.js`, remain byte-identical to the noibo snapshot. No runtime correction is warranted by these paired results. The previous live NO-GO remains a product issue owned by GBRe.

### Selected tests and acceptance

The required selector ran against the snapshot root, `node /work/attach/primer/test_select.mjs --base 97dd7f5889bf85ec31ea8f369a4844142fd1a169 --run`, selecting **25/1450 files**, `full=false`, exit 1. Its raw footer is:

```text
TEST_SELECT pass=425 fail=5 files=25 ms=673281 skip=11
```

All five failures are in unchanged `tests/qa/nx153_telemetry.test.mjs`. A complete-file replay on a clean checkout of the **actual snapshot base** `97dd7f5889bf85ec31ea8f369a4844142fd1a169` gives **12 pass / 5 fail / 0 skip/cancel/TODO**, exit 1, with exactly the same five names below. This checkout restores the original yield too; it is distinct from the earlier counterfactual. These are **base/env**, not changes introduced by this report. Four diagnostics cite missing historical commit `63f855fcbf65622f42e717c4e9eb816a7bc91f84`; the independent-contenders assertion reports the same consequent zero successful reservations (`0 !== 1`) on both sides.

- `NX153: targeted manifests match pinned tracked files and trusted argv/cwd with exact config`
- `NX153: atomic ledger consumes twenty total starts across manifests/restarts and refuses the twenty-first`
- `NX153: concurrent duplicate, failed-start and crashed reservations never restore credit or relaunch`
- `NX153: independent process contenders share one reservation and ledger corruption fails closed`
- `NX153F: Windows drive, UNC and mixed separators preserve traversal, junction and durable-ledger guards`

The 11 selector skips remain visible in the raw result. Evidence: `selector.log`, `selector-base-nx153.tap`, `selector-base-comparison.json`. No full suite or GPU-world replay was run. `scope-check.json` verifies both files retain their entire original byte prefix, and the four protected street modules retain their original SHA-256. The post-commit acceptance check (`--tag GBRaFUFU --report docs/XB5bRDY_FU_REPORT.md`) reports `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`; for NO-GO it checks the report/commit state without rerunning tests, so it is separate from the completed selector above. Raw output is `accept-check.log` / `accept-check.json`.

STATUS: NO-GO: GBRe live readiness still waits for coalesced refresh planning; successful readiness and owner frames remain unmeasured
