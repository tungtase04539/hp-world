# NX110 / NXZa — admission evidence unavailable

Dispatch date: 2026-11-12. Branch: `mac/NXZa`. Initial HEAD and every comparison base: `fcda5958a0339f545bb479ca005f992996956adc`. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NXZa` (`OUT`). Inputs: `OUT/NXZa-in` (`INPUT`).

The mandatory shop-world hold cannot be verified as released from the supplied evidence. All 35 source contracts pass, and the NYFa, NYFc and NYFcFU merge commits exist. Neither the supplied attachment nor the permitted checkout evidence contains the required trusted `NXZ_SHOP_WORLD_READY <40-hex-source> GO` record and its same-source review. The named `jobs-out/NX156/APPROACH_NXZ_REDLINE.md` is absent at both the checkout-relative path and the job-output root. The attachment states that a trusted precheck checks logs before admission, but supplies no precheck result or log excerpt. This report does not assert that an authoritative external log lacks the record; that log was not supplied or inspected.

The task explicitly says that a merge, JSON file or job-written marker cannot release the hold. A request for the trusted readiness/log evidence and redline was submitted through the session clarification tool. No readiness marker was created. Implementation and scenario execution remain held. This is an incomplete deliverable, not a newly demonstrated production defect.

Only this report changes in Git. The scenario export and new regression are absent. No purchase, passive-income, smoke, capture, reconciliation, replay, error-count or cleanup acceptance is claimed.

| Preflight | Result | Evidence under OUT |
| --- | --- | --- |
| Initial checkout | Clean; pinned HEAD and own branch | `dispatch-verification.json`, `git-admission-search.json` |
| Attachment | SHA-256 `ad512757fdf2e0536cae87f55c51fc0656a6583ae44872d2dab9c3e220c80b25`; adjacent checksum matches; all members checked for absolute paths, traversal and nonregular/link entries before extraction | `attachment-verification.json` |
| Input manifest | All 8 entries match | `a1-inputs.log`, `a1-inputs.exit` |
| A0 | PASS: native darwin/arm64, Node v24.22.2, ABI 137, worktree uWS loads | `a0.log`, `a0.json`, `a0.exit` |
| Linked lock | Both SHA-256 values `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`; real modules `/Users/macstudio/hp-world/server/node_modules` | `a0.json` |
| Source REQUIRES | All 35 pass at the pin | `a1-requires.log`, `a1-requires.exit` |
| Refreshed facts | 18/23 full-file hashes and 19/23 excerpts still match; differences recorded without repinning or editing inputs | `dispatch-verification.json` |
| Source identity | `nxz_source_v1` SHA-256 `d0759ec281f895dfa348aab1d1a6028fa23814d73eaa3732910ce98c12cf15c2`; 903 committed source files, 79,809,146 bytes | `source-identity.json`; identity only, no readiness attestation or capture |
| Log contracts | UNVERIFIED: 8 required trusted-log patterns have no supplied result | `git-admission-search.json`, attachment `job.json` |
| Binding redline | UNAVAILABLE at both permitted interpretations of its path | `dispatch-verification.json` |

The 4 changed fact paths are `server/bots/v2_scenarios.mjs`, `server/src/game/v2/features/shop4.js`, `js/v2/integration/ports.js` and `js/v2/integration/solo.js`. Their current hashes and excerpt comparisons are retained in the dispatch record. Source regex success does not substitute for same-source normal-FEATURES route/replay review.

The attachment was processed under a 60-second alarm. An initial extraction attempt encountered the host Python's unsupported `extractall(filter=...)` argument before extracting any member. The retry rechecked the checksum and every member, required an empty destination and extracted only validated regular files/directories. The exit/error records are in `extraction-attempts.json`. No nested evidence archive was opened. `CLAUDE.md` and the relevant G7/G8/G9/I1g knowledge were read; the user WRITE_SET takes precedence over the repository's general knowledge-update instruction. Lessons stay in this report.

Commands use the variables above and `set -o pipefail` where output is captured. Every potentially long command has a deadline.

| Acceptance command | Result |
| --- | --- |
| `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | Exit 0; A0 evidence above |
| `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | Exit 0; 8/8 |
| `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | Exit 0; 35/35 |
| A2: `node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 server/test/nx110_ownership.test.js` | NOT RUN: held before implementation/regression. No valid base-red or green evidence |
| A3: `node "$INPUT/deadline.mjs" 1200 node server/bots/v2_scen_ownership.mjs --actors 20 --game-minutes 30 --seed 110 --run-id nx110_smoke --out "$OUT/ownership.jsonl"` | NOT RUN: held; module absent. All real-time measurements UNMEASURED |
| A4 selection: `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache` | Exit 0; `full=false`, 20/1413 files; `test-select.json`, `test-select.exit` |
| A4 execution: `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache` | Exit 1; all 20 selected files completed; 293 pass, 2 fail, 1 skip, 0 TODO/cancelled; `test-select-run.log`, `test-select-run.exit` |
| A4 exact baseline: `node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 '--test-name-pattern=^(?:kế hoạch dựng từ HEAD: không lỗi,\|deploy_pages: giữ cổng cấm phát hành;)' --test-reporter=spec tests/pages/build_pages.test.mjs` in `OUT/base-compare` | Exit 1; both exact selected failures reproduce on the pin. `base-exact-pages.log`, `base-exact-pages.exit`, `exact-base-comparison.json` |
| A5: `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | Exit 1; all source contracts, report Provides, scope and brands pass; missing scenario Provides fails without waiver. `a5-precommit.log`, `a5-final.log` and adjacent exit files |

The literal selector footer is:

```text
TEST_SELECT pass=293 fail=2 files=20 ms=633390 skip=1
```

Both selected failures are `base/env` in `tests/pages/build_pages.test.mjs`: the HEAD release-plan assertion at line 178 reports existing `js/act3d/` source-context diagnostics, and the dry-run refusal assertion at line 472 receives exit 1 instead of 2 because of those diagnostics. The bounded comparison used a detached isolated worktree at the pinned commit, without resetting the task checkout. The test source SHA-256 is identical in both checkouts: `7c78a0e22df32dfa92d8fdcf0d78b7cfa0610e95add601ea595a12300b0e4f36`.

The complete assertion messages, actual/expected values, operators and source frames match. Comparison normalizes checkout prefixes and Node internal scheduling frames that differ between a full selected group and a filtered exact-case run. Raw logs and both raw/canonical failure hashes remain intact in `exact-base-comparison.json`; the canonical assertion hashes are `42d622bc169da0c7e18caf70ad3c203c4db128b6928775a790cb8d31bc14cf30` and `ecb49a5230597e57723e30d81e857f92c896c3c3d961deca909830ceaaa3f982`. These inherited failures alone do not cause this NO-GO. The full suite was not run and no selected file was omitted. The dry-run test uses the repository's `stub_wrangler.mjs`, with no account login or real deployment.

TASK 1–5 and capture acceptance remain unfulfilled: there is no import-safe owned runner or CLI, prepared adult/WS cohort, genuine ownership sequence, real queue offer, fleet licence/driver flow, labelled clock controls, 20-actor real-time smoke, money/replay evidence, complete parsed capture, independent reconciliation or measured cleanup. Fixture funds, ownership, provider responses and money were not fabricated. The required 30 game-minutes correspond to `30 * 7175 / 1440 = 149.4791667` real seconds; this is a specified conversion, not an elapsed measurement.

No full suite, dependency installation/download, production repair, renderer/GPU tool, push, deploy, release, shared queue/log edit or child agent was used. No secret/auth-home content was accessed. The only external module path observation is A0's required `realpath`/lock check; the isolated comparison reused the same preinstalled dependency link. Every base/environment classification has an exact pinned-base comparison.

Lesson for a resumed attempt: obtain the actual trusted log/precheck result and the named redline before treating source-regex or merge success as admission. Retain both the dispatch source identity and the review's source identity. The mandatory readiness marker must originate from its trusted owner.

Final self-review: `OUT/self_review.md`. `OUT/admission-blockers.json` records the missing evidence and an ingestion-only follow-up proposal; it makes no live dependency/queue/log change. `OUT/evidence-hashes.json` retains evidence SHA-256 values, and `OUT/final-audit.json` retains the final local commit identity and scope. The local commit disables signing and uses a task-owned empty hooks directory to avoid external hooks/key access, without changing persistent Git configuration. Required incomplete work makes this NO-GO independently of selected-test results.

STATUS: NO-GO: mandatory trusted readiness/log evidence and binding redline unavailable; ownership implementation and acceptance incomplete
