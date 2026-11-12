# NXZCAP — soft daily cap and port receipt records

Source SHA / pinned comparison base: `72f47c511b644f2ce2c43d26b47acd3440d224c1`.
Branch: `mac/NXZCAP`. Native macOS arm64; no GPU/render work.

OWNER_DAYCAP_RULE SOFT 12/11 11:29 (chủ dự án: "Theo bạn đề xuất"): trần thu nhập ngày = MỀM — ca bắt đầu dưới trần trả đủ, sau khi chạm trần mỗi ca ×0,5 (economy.json softCapFactor 0.5); không đổi số trần; sửa câu D1/SPEC.md:143 cho khớp

The single trusted attachment selects SOFT. Money rules, economy data, CONTRACTS.md and every existing cap assertion remain byte-identical to the pinned base. The marker's requested D1 wording correction is outside this job's SOFT write set and remains a handoff. No final_gate.log or local noibo ref was read; dependency log checks belong to trusted admission.

## Deliverable and blocking consumer audit

`settle(..., {detail:true})` adds integer `dailyCap` and `dailyRoomBefore`; ordinary calls retain their four-field result, including invalid evaluations. The planner opts in, appends `daily_cap_crossed` at an inclusive crossing and `daily_soft_cap` for a shift starting at/above the cap, after eligibility/group calculation, and leaves XP and money unchanged. HARD-only `shiftPayDetail`/clamping is not applicable.

**Required compatibility gate FAIL:** `js/shared/v2/rep.js:26` requires no receipt flags, and `js/shared/v2/cups/rules.js:12` requires `!s.flags.length`. Both reject these informational flags. Real-function evidence in `flag-compatibility.json` shows a quality-1 valid receipt counts as one board shift and cup score 1 with `[]`; either new flag changes board shiftCount to 0 and cup result to null. Production readers feed the persisted flags into these rules (`server/src/game/rep_boards.js:45-49`, `server/src/game/club_cups.js:20-23`). These consumers are outside WRITE_SET. NO-GO is mandatory; neither the flags nor those gates have been hidden or weakened.

**Required preservation gate FAIL:** `tests/sensitive_sites.test.mjs:175-177` checks the exact approved source hashes in `tests/fixtures/SENS1_preservation.json`, including `ship_settle.js`. Its approved SHA-256 `241e9d0420ea46377a47950efd3215a9ea1daebd697c34b63d65246d58a359bb` equals the pinned base; the changed source is `d662916bf04f53750e722603a2486a987cea3b6791fa87b664e8b6a6cf0c6a69`. `sens1-pin.json` proves this is introduced by this deliverable, not base/env. The preservation fixture is outside WRITE_SET and was not repinned. Its owner must approve the intended receipt-only change before updating that pin.

The persistence/bus paths themselves accept the record: `port.js:293-307` unions and stores flags and projects only the committed result fields; `port.js:327-331` emits the existing six-field completion, with no flags. `BUS_EVENTS`/`validateBusEvent` (`js/shared/v2/bus_events.js:16,66-76`) require those exact fields. The real route regression validates the emitted event, stored task flags, result flags, task revision and one ledger row. Migration 221 line 27 stores JSONB flags with no enum. `jobs4/index.js:57` reads result without a flag filter.

Client/other reader audit: solo port (`js/v2/solo/port.js:84-103`) and solo/server tour merge flags without recomputing validity; port lobby/scene inspect public state or local scorer flags, never settlement flags. Shared service-record readers reject only explicit AFK/timeout flags (`js/v2/solo/service_records.js:72`, `server/src/game/jobs4/service.js:33`); ride validation accepts string flags except AFK (`server/src/game/jobs4/transport.js:83-86`). Raw grep inventories: `flag-consumers.txt`, `receipt-flag-consumers.txt`, `client-flags.txt`, `receipt-audit.txt`. Ranking/cups are the unresolved rejection above.

## Exact money before and after

Real `shiftPay` and `planShipSettlement`, fresh account, cap 1,500,000, chu port rank, quality 1, six verified minutes, no modifiers/AFK/decay. In crews the first member has the listed history and other members start at zero. Each cell is base → final; XP stays 15 in all rows.

| Real crew | earnedToday = cap−10 | earnedToday = cap | earnedToday = cap+1 |
| --- | ---: | ---: | ---: |
| Solo / 1 | 38000 → 38000 | 19000 → 19000 | 19000 → 19000 |
| 2 | 41800 → 41800 | 20900 → 20900 | 20900 → 20900 |
| 3 | 43700 → 43700 | 21850 → 21850 | 21850 → 21850 |
| 4 | 45600 → 45600 | 22800 → 22800 | 22800 → 22800 |

All values come from the real functions; no wage formula was duplicated. The next shift after the crossing uses the existing soft factor. `dailyRoomBefore` is 10 / 0 / 0 respectively. New tests cover inclusive exact crossing and exclusion of NPC/AFK/withdrawn/unverified members without changing eligible crew count. Existing assertion edits: **none** (old → new: not applicable).

## Replay and fixture

`server/test/nxzcap_port_room.test.js` boots `bootTestServer` with the complete unchanged FEATURES list, in-memory PGlite and real HTTP guests/WS HELLO/READY/STATE. Before the test body it declares/seeds two adult guests, fresh timestamps, XP 10500, a two-member party, saved spawns and exactly one cap−10 `job_wage` history row. A fixed job/Date clock stays within that VN day; timers and test deadlines use real time. Recorder/scorer/NPC motion and all port create/join/start/action/submit routes are real. No task/proof/result/payout fixture is inserted.

Base and final run the duplicate submit and forced WebSocket reconnect, then retry the identical request. The ordinary authenticated `/v1/jobs4` persisted receipt reader returns identical money, flags and revision; the near-cap task has one `job4:<taskId>` ledger row and one completion event. Receipt revision is 1. The final measured route paid 26411 with `daily_cap_crossed`; random server task timing may vary between independent boots, and the test compares each payout to its real G0 inputs. The normal gateway does not populate `session.deviceId`, so this normal-feature route has groupRealPlayers=0; the pure regression separately pins the real 2/3/4 bonus paths. An initial test-setup expectation of 2 was corrected before production edits; its log is retained as `base-route-fixture-precondition.tap`, not accepted as base-red evidence.

## Service-bonus follow-up measurement

SOFT has no hard-room constraint. Real `servicePay` and `settleWithOwnerBonus` were measured unchanged for chu/quality 1/six-minute ride, with real-customer eligibility (`service-bonus.json`):

| earnedToday | Room | NPC shiftPay | shared servicePay | server owner bonus |
| --- | ---: | ---: | ---: | ---: |
| 1499990 | 10 | 38000 | 41800 | 41800 |
| 1500000 | 0 | 19000 | 20900 | 19000 |
| 1500001 | 0 | 19000 | 20900 | 19000 |

All exceed hard room, as the selected SOFT rule permits. The server ride path has its existing post-cap NPC bound; the shared path still consumes quality allowance. A future HARD decision must review the outer owner bonus. Neither service file was edited.

## Validation and evidence

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NXZCAP`. Every long command uses the supplied `dl` timeout helper; `--test-reporter=tap` makes TAP explicit. No full suite, installs/downloads, push, deployment or child agents. No separate render/GPU/diag validation applies to these source changes. The required selector includes existing DOM-only Chromium fixtures with GPU/WebGL disabled; no GPU performance or rendering claim is made. Existing release tests use dry-run commands and `stub_wrangler`, not a deployment or external account.

- A1 base: `dl 300 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nxzcap_daily_room.test.mjs` → exit 1, 1 pass / 2 fail solely missing `daily_cap_crossed`; `dl 420 node --test --test-reporter=tap --test-concurrency=1 server/test/nxzcap_port_room.test.js` → exit 1, missing durable flag after successful real replay/reconnect. `base-red.tap` / `base-red-daily.tap` preserve the daily-room TAP; `base-red-port.tap` preserves the separate route TAP.
- A1 final, same commands and test-file hashes: exits 0, 3/3 + 1/1 pass, no skip/TODO/cancel; route file total 4.063 s, below 300 s. `final-daily.tap`, `final-port.tap`, `a1-test-hashes.json`.
- A2 V2: `dl 1500 node --test --test-reporter=tap --test-concurrency=1 tests/v2/econ_targets.test.mjs tests/v2/g8_sim.test.mjs tests/v2/i1f_cap.test.mjs tests/v2/i1f_followup.test.mjs tests/v2/g11_property.test.mjs tests/v2/contracts.test.mjs tests/v2/g2_host.test.mjs` → exit 1, 39 pass / 1 failed file. `i1f_followup.test.mjs` cannot resolve package `three`; unchanged base reproduces the same failure in a bounded exact-file comparison, exit 1 (`base-env-i1f_followup.tap/json`). Classified base/env, not a deliverable failure; no dependency install or assertion change.
- A2 server: `dl 2400 node --test --test-reporter=tap --test-concurrency=1 server/test/channels.test.js server/test/nx10_services_receipts.test.js server/test/shared_dot2.test.js server/test/jobs4_port_service.test.js server/test/jobs4_core.test.js server/test/jobs4_food.test.js server/test/jobs4_service_core.test.js` → exit 0, 124 pass, no skips (`a2-server.tap`).
- A3 selection: `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 72f47c511b644f2ce2c43d26b47acd3440d224c1 --json --no-cache` → exit 0, `full=false`, 502/1442 files (`selection.json`).
- A3 exact run: `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 72f47c511b644f2ce2c43d26b47acd3440d224c1 --run --no-cache` ran twice and reached exit 124 at 2400 s each. Raw logs/exits: `selector-timeout.log/.exit`, `selector-retry-timeout.log/.exit`. The exact serial profile remains a required timeout failure; it is not reported as green.
- A3 bounded supplemental run: `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 72f47c511b644f2ce2c43d26b47acd3440d224c1 --run --no-cache --concurrency 2` → exit 1 after completing the same 502 selected files, full=false. This uses the selector's supported concurrency option; no source, assertion, file selection or per-test timeout was weakened. Both NXZCAP files pass in this completed run. `selector-run.log`, `selector-run.exit`, `selector-summary.json`.

```text
TEST_SELECT pass=5335 fail=108 files=502 ms=1831339 skip=17
```

A pre-existing I1e lifecycle test fails with ENOENT for Linux `/proc` and leaves referenced interval processes alive. The bounded pristine-base case reproduced that failure and hang (`base-env-i1e-lifecycle.tap/json`). Only verified, test-owned interval descendants were cleaned after the existing failure, preserving FAIL and leaving the test worker alive. All actions are recorded in `selector-process-cleanup.json`, `selector-default-retry-cleanup.json`, `selector-retry-cleanup.json`; `watch-selector-lifecycle.mjs` was outside the repository. No tests were skipped by this supervision.

Bounded exact-case comparisons used `dl 1200 node "$OUT/compare-selected-base.mjs" "$OUT/selector-timeout.log"`, the same command with `"$OUT/server-failure-cases.json"`, `dl 300 node "$OUT/compare-selected-base.mjs" "$OUT/remaining-gift-cases.json"`, and `dl 420 node "$OUT/compare-selected-base.mjs"`. Each compared test is byte-identical to the pinned base. The two modified runtime files were served from pinned Git bytes via a read-only module/fs overlay; other tracked dependencies were unchanged. Exact per-case argv, cwd, exits and raw TAP are in `base-comparisons.json` and `base-compare-*.tap`; current runtime files were not edited by those comparisons. The earlier standalone I1f and I1e base checks temporarily restored only these two files and restored their final bytes in finally.

The following selected failures have matching base assertions and are classified **base/env**, never the sole reason for NO-GO:

- `server/test/anticheat_review.test.js`
- `server/test/i1a_economy.test.js`
- `server/test/i1e_internal.test.js`
- `server/test/nx112_u18_cohort.test.js`
- `server/test/nx140_gateway_seq_fuzz.test.js` (synchronous-handler case only; resource-baseline observations remain unmeasured)
- `server/test/nx143_event_relationship.test.js`
- `server/test/nx144_gift.test.js`
- `server/test/nx145_world_buy_relationship.test.js`
- `server/test/nx90_claim_relationship.test.js`
- `tests/e10_hermetic_census.test.mjs`
- `tests/i18n/nx131_js_scan.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/nx83_release_fixture_lifetime.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`

NX83 diagnostic PIDs/durationMs and I1e `/proc/self/task/<tid>` vary by process; only these telemetry values were normalized for comparison, with raw outputs retained. SENS1 passes on the base and fails on the candidate, so it is explicitly **deliverable/fail**. Two observations remain **UNMEASURED**: the existing DOM test of feature flags/CSS parity fails in both versions but in different viewport sets (`g17b-comparison.json`), and an NX140 candidate run stopped at `child-rss-ceiling` before fuzz behavior while its paired base passed. A separate NX140 synchronous-handler case fails identically on both versions. No clean baseline, regression attribution or PASS is claimed for the unresolved cases.

- A4: `dl 60 node "$OUT/check-deliverable.mjs"` verifies all 13 source REQUIRES, all 4 Provides regexes, unchanged A1 test hashes, exact SOFT scope and 16 protected file byte comparisons (`deliverable-check.json`). No REQUIRES exceptions were used. Provides behavior is covered by the two new regressions; consumer compatibility is separately FAIL above.
- A4: `git diff --stat "$BASE"` plus untracked files is retained in `scope.txt`; exactly host.js, ship_settle.js, the two new tests and this report change. `git diff "$BASE" -- content` is empty. No package/lock, migration, client, service, port controller or KNOWLEDGE change.
- A4: `dl 300 node tools/ci_brand_grep.mjs --json > "$OUT/brand.json"` → exit 0; hits=0, waiting=0, stale=0 and changed-file hits=0 (`brand-summary.json`).
- Real consumer and service measurements: `dl 30 node "$OUT/measure-consumers.mjs"` → execution exit 0, consumer gate FAIL, values in `flag-compatibility.json` and `service-bonus.json`.

The local commit and final task-by-task review are recorded in `$OUT/commit.json` and `$OUT/self_review.md`. Implementation stopped before T+8 minutes; remaining work was validation/reporting. Both report copies are identical. No unresolved required FAIL is treated as GO.


## NXZCAP (2026-11-12)

Append-ready KNOWLEDGE lesson (KNOWLEDGE.md remains read-only): soft daily-cap crossing and post-cap receipts need informational records appended only after eligibility and crew calculation. The persisted flag channel is also consumed as an abnormal-shift filter by ranking/cups; adding non-error flags requires those owners to classify informational flags explicitly before merge. Optional host settlement details preserve ordinary caller shape, and a successful ledger/replay test alone does not prove every receipt consumer accepts new flags.

STATUS: NO-GO: ranking/cups reject daily-cap flags; SENS1 source pin mismatch; exact selector profile and two selected observations remain unresolved

## NXZCAPF revalidation — 2026-11-12

The preceding NO-GO records the original NXZCAP run. NXZCAPF uses pinned base `3de5165536689abd83918f2f5a503bd9bedc162b` and trusted NXZCAP input `3804308b5`. The owner-authorized SOFT receipt deliverable is retained byte for byte: host detail, settlement source and both original tests have their original hashes. Money, quality/valid rules, cap values, content and migrations are unchanged.

Both receipt consumers now share an informational-flag allowlist. Daily cap annotations count in rep boards and job/relay cups; AFK and every other flag still exclude the shift. The new real-function and persisted `lai_cau` DB/rep-route/cup regressions fail against pinned runtime bytes (13 pass / 13 fail) and pass unchanged after the fix (26/26). The approved receipt-only `ship_settle.js` hash is the sole SENS1 repin; preservation now passes 9/9. D1/SPEC.md:143 changes only the owner-requested SOFT sentence under **OWNER_DAYCAP_RULE SOFT 12/11 11:29**.

Revalidation: original daily-room tests 3/3; A2 server 124/124; rep/cup server consumers 65/65. A2 V2 has 39 pass and the inherited `three` resolution failure. The unchanged original port route now reaches a stale zero-device assertion (`2 !== 0` at line 182), reproduced against the pinned base; its later replay checks are not reached. All failing native SVG parity viewport assertions are reproduced on base. No original test was edited.

The completed current selector uses supported concurrency 2 and test-case timeouts, selects 554/1454 files with full=false, and exits 1:

```text
TEST_SELECT pass=6030 fail=45 files=554 ms=1851550 skip=22
```

Of those failures, 42 match base/env assertions; two NX112 Git-clean gates disappear after the local code commit (unchanged file 6/6 pass). The remaining NX140 seeded resource observation repeats `child-rss-ceiling` on candidate while base passes; it remains **UNMEASURED**, as in the original input, and is not classified base/env or as a protocol regression. The old exact serial-profile timeouts (twice at 2400 seconds, 502 files) and completed 108-failure concurrency-2 run remain historical non-blocking items under this job's MAC TEST RULE. The current GO concerns the authorized receipt/consumer deliverable and its passing new/changed tests; all inherited limitations remain recorded.

Full commands, failure classification, protected hashes and evidence are in `docs/NXZCAPF_REPORT.md` and `/Users/macstudio/hp-world-work/jobs-out/NXZCAPF`. Code commit: `4515f4448513b93aa391e3d3f86b9b7841e40ff3`; report commit metadata is in that evidence directory. This closes NXZCAP's two consumer/preservation blockers without changing its SOFT payout implementation.

STATUS: GO
