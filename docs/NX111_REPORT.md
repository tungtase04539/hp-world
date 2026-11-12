# NXZbR — NX111 service pair caps and port groups

The owned regression and all required service/group cells pass. Admission is
NO-GO because the supplied trusted excerpt has no `NOIBO_MERGED NXZDEV...` or
`NOIBO_MERGED NXZCAP...` lines. Both dependencies are present in the pinned source
and their reports say GO; source presence does not replace the required trusted
merge-log evidence. The two missing lines were requested during the job and were
not supplied. The three remaining selected-test failures are independently
reproduced on the pinned base and classified `base/env`; they do not cause this
NO-GO decision.

Pinned BASE and initial checkout HEAD: `f47f6d55eb69edcd7e906ca2f1d2904e43ccfdd0`. Branch: `mac/NXZbR`.
OUT: `/Users/macstudio/hp-world-work/jobs-out/NXZbR`.
INPUT: `$OUT/NXZb-in`. Every diff/selection/base comparison uses that pinned SHA.
No local noibo ref was used. Code commit: `271d563b487cbb859d0fc8b2fec81c802a4869cc`;
final regression commit: `20a252b1a376f2f3381e3e14d00cf1190c2ac66e`.
The final report commit is recorded separately in `$OUT/commit-metadata.json` to
avoid a self-referential report hash.

Final controller SHA-256: `d22d03407f148075120a566cced880eb7eb8a53489a51792e206fb3830220b32`.
Final test SHA-256: `75f2f1982f20b17e360536f7b4e4a1b56eb5aa8762fbe51b0f671e396edb721d`.
The controller stayed frozen throughout the final captures and final tests.
Only the three WRITE_SET files changed; no production, shared/content, package,
lock, generated/render, KNOWLEDGE or live-control files changed. No installation,
push, deployment, release, live-server restart, GPU work or child agent was used.
CLAUDE.md and relevant KNOWLEDGE entries were read; lessons are recorded here.
Diagnostic/render/GPU checks are N/A for this change.

A0 runs natively on darwin/arm64, Node v24.22.2, ABI 137. loadUws succeeds.
server/node_modules resolves to `/Users/macstudio/hp-world/server/node_modules`;
the worktree and resolved package-lock SHA-256 both equal
`938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`.

All three supplied tar files passed adjacent SHA-256 and every inner MANIFEST
entry. Traversal, absolute paths, links and non-file/directory entries were
rejected before extraction. Verification/extraction took 0.003 seconds under a
60-second deadline (`attachments-verified.json`). Evidence was extracted beside
INPUT, and the reuse archive was read only as reference. No evidence.tar.gz or
laptop final_gate.log was sought.

| Input | SHA-256 | Inner files / result |
| --- | --- | --- |
| NXZb-in.tar | ea39645c87c339c14476ce4999ed2da51ed82b2bfb46bfa3a4ac2d9e69d3f9bd | 8 / PASS |
| NXZ-evidence.tar | e2be1adc183ddf54c726d50561cf88f52917f48330dc3c38a33f36c23c3b35a9 | 4 / PASS |
| NXZbR-reuse.tar | b8952663a25b296c91debcd410949298a19328b6f25553a32e78d146f9f2bb35 | 4 / PASS |

`NXZ-evidence/final_gate_excerpt.log`, REVIEW.json, VERIFY.json and the redline
are the admission evidence. The original DEPS_OK, 7 original producer/ready
log gates and all 43 original source gates pass. The readiness entry identifies
tested source `00580041bbacba185a3bf1830b3ad470170370d6`. The 7 added source
gates also pass. The two added producer-log gates are MISSING (`admission.json`).
`docs/NXZCAP_REPORT.md` contains `OWNER_DAYCAP_RULE SOFT`; no alternative owner
rule was invented. The five stale packet source hashes were rechecked against
current source: v2_scenarios, the shop4 feature, shop4, integration ports and
integration solo. Their current contracts and real routes were verified.

`runSocialScenario(options)` is import safe and the CLI validates seed/run-id/out
and `--only` before IO. The default lanes are rental, eat, ride. Group matrices
run only with explicit `--only group`, which cannot be mixed with other lanes.
The approved reuse shaped parsing, capture, rental, unpaid eat, replay, VN-day
controls and ride. Reused lines were checked against the pinned implementation;
the rejected group comparison and long test layout were replaced.

Normal FEATURES, `whenI1Ready` and every I1 provides entry are used. Guests use
real auth, HTTP and WS. All fixtures precede capture. The capture stop hook is
registered before normal stop-hook owners; producers stop, capture drains and
closes, then the DB closes. Retained hook/heartbeat/capture failures propagate
after app.stop. Production providers, evaluators, receipts and tuning are used
unchanged. No sibling/private or *.test.* module is imported by the controller.

Fresh accounts are used per group cell and per role's solo twin, age one hour,
earnedToday/minutesWorkedToday zero, first cap band 1500000/72h, origin null,
channel 1, hour 8, clear weather. Rank/XP match by role (tho/800, truck
tho_ca/3500). Every planned task, event and action matches its twin; task hashes
exclude only the unique shiftId. Real create/join precedes a declared seed-only
fixture on a fresh OPEN round-0 shift before capture. Production start generates
all tasks; no task JSON, action log, evaluation, proof or result is seeded.

Port start requires two people. Each solo twin therefore uses a consenting
starter who withdraws without submitting or earning money. The four-member
signaller's starter also performs the matching crane course before withdrawing;
its work remains unsubmitted. Only the solo role is eligible and paid. This
preserves the same physical/scored observations while proving eligible size 1.
Every task log passes validatePortEvents. Receipt quality and verifiedMinutes,
task/action hashes and full pay context must match before computing a ratio.
A mismatch marks FAIL and leaves the ratio null.

All nine matched roles have scored quality 1.25. Exact integer receipt/ledger pay
matches shiftPay, planShipSettlement and planMixedSettlement recomputed from
committed task evaluations, device keys, ranks, modifiers and day-history inputs.
Job XP, talent multiplier and eligibility also match the planners. Ratios below
pass 1.10/1.15/1.20 within the required tolerance; no quality normalization occurs.

| Devices | Role | Verified seconds, both twins | Solo money | Group money | Ratio |
| --- | --- | ---: | ---: | ---: | ---: |
| 2 | chang_buoc | 203.000 | 17973 | 19771 | 1.10003895 |
| 2 | ra_hieu | 245.000 | 21692 | 23861 | 1.09999078 |
| 3 | chang_buoc | 203.000 | 17973 | 20670 | 1.15005842 |
| 3 | ra_hieu | 245.000 | 21692 | 24946 | 1.15000922 |
| 3 | xe_tai | 320.001 | 35555 | 40889 | 1.15002109 |
| 4 | chang_buoc | 203.000 | 17973 | 21568 | 1.20002226 |
| 4 | lai_cau | 330.001 | 29218 | 35062 | 1.20001369 |
| 4 | ra_hieu | 247.250 | 21891 | 26270 | 1.20003654 |
| 4 | xe_tai | 320.001 | 35555 | 42666 | 1.20000000 |

Committed game.party/party_member, v2_jobs4_mixed_shift/member and v2_jobs4_task
rows supply membership and payout proof. Summary actors are HMAC pseudonyms;
device/account/receipt keys are never written as raw identifiers. For every
invalid/unsubmitted member the receipt money/groupBonus and wage-row count are
zero. The real disconnect route exercises port.js takenOver handling, so NPC
coverage is measured rather than inferred.

| Eligible-count control | Committed member rows / distinct device keys | Eligible devices | Paid members / premium | Unsubmitted member |
| --- | --- | ---: | --- | --- |
| Three real devices, one withdraws before submit | 3 / 3 | 2 | 2 / 0.10 | 0 money, 0 bonus, 0 ledger rows |
| Three real members, crane disconnects and is taken over | 3 / 3 | 2 | 2 / 0.10 | NPC takeover: 0 money, 0 bonus, 0 ledger rows |
| Two accounts share guest deviceId, third is distinct | 3 / 2 | 2 | 3 / 0.10 | N/A |
| Insufficient real starters | Real start refuses not_eligible | N/A | 0 | Committed money unchanged |

The real near-cap member has a declared same-VN-day prior wage of 1499990 seeded
before capture, leaving R=10 under the first cap 1500000. The history is excluded
from captured income. Its real two-device shift pays 19771 and the committed
task flags include daily_cap_crossed. The second real shift pays 9885, flags
daily_soft_cap and matches SOFT factor 0.5 against unsoftened pay 19771, including
the two-device bonus. Recomputed planner dailyRoomBefore is 10 then 0; dailyCap
is 1500000. Neither field is claimed as persisted receipt data, and the runner
asserts their absence from the receipt projection. Details are under
`groups[control=daily_cap].capBoundary` in the bounded group summary.

A separately labelled public-function control from committed inputs checks that
the group multiplier is outside modifierCap: cap 0.35 gives 29117 at and above
the modifier cap versus 24264 without group premium, ratio 1.20000824. This is a
pure function control, not an additional real-shift claim. Daily-boundary
behavior follows the merged SOFT rule described above.

Rental passes one completed directed pair and an actual pair_cap refusal using
the same seller's second AVAILABLE vehicle. A different available seller returns
rental_active. The reverse pair completes independently; committed main rental
rows total two. Refusal and replay retain wallet/passive totals. Cross-service
independence is proved with that same pair's rental and three counted rides.

Unpaid eat completes real counter start/submit then the service target with
food_id, lot_id, order_id, shift_id and seam g8u1. The committed unpaid-order
reader proves success; quality 1.25, verified 99 seconds, counter wage 50192,
into-till 8043 and one effect row. The separate legacy four-key paid-shift target
refuses food_shift_already_paid and leaves money unchanged on replay. Eat-cap
is explicitly UNMEASURED: only one same-pair completed order was observed, so no
third-order pair-cap proof is claimed. Find/taste routes are excluded.

VN-day reset uses a separate normal server labelled app_now_ms_test_clock.
Across midnight in 20 seconds, pairLeft changes 0 to 1 while the 86400-second
lease still has 86380 seconds remaining. Starts still refuse rental_active;
renewal succeeds only after actual lease expiry. Two same-device guests are
excluded from counted/seller pay. This clock is not a performance claim. Fast
counter regression additionally labels both Date and app.nowMs as fixture time;
ride always uses a fresh real-time host. WS STATE calls remain at least 50 ms
apart in real time, including under accelerated clocks.

Ride runs last. Three actual seated WS passenger trips count, followed by an
actual fourth-start pair_cap refusal. Each HTTP target uses anchor_id; the
unchanged integration maps it to the provider. Real state movement follows the
authored path at 8 m/s with fresh accepted observations, without session-coordinate
injection. All three trips have 180.753437 m accepted displacement against plans
270.284/270.313/270.284 m, exceeding max(150 m, 0.6*planned). Destination errors
are 0.02449/0.02316/0.02449 m. They use 286/284/281 observations, minimum measured
moving-state spacing 100.93/102.34/101.16 ms, fresh driver/passenger ages below
142 ms, and zero wire corrections/decode errors. Seller pay is 1965/2025/2025;
buyer pay 7000 each; verified duration 33/34/34 seconds. Ride phase takes 102.7 s.
The final ride-bearing regression finished at 09:57:54 UTC, 83m09s after job
start 08:34:45 UTC; ride development was complete within 90 minutes. Later
selector executions are verification of unchanged code.

Every JSONL row is parsed with the current strict I1g v1 parser/schema. Independent
counts/sums from parsed wallet/passive rows match capture closure and committed
DB reconciliation for every actor, scanned outside transactions. Fixture grants
are outside capture. v2_till remains a transfer. Files are create-once and an
existing-output attempt proves refusal without mutation. All final captures end
in stop, report zero unexpected errors and have clean timer/socket/DB shutdown.
I1g port wage groupSize remains 1, its documented metadata gap; it is not used as
group membership proof and JSONL is never edited to claim 2/3/4.

| Final raw capture | Rows | Actors | Wallet rows / net | Passive rows / applied | Reconciliation |
| --- | ---: | ---: | --- | --- | --- |
| group.jsonl | 1602 | 40 | 29 / 722610 | 0 / 0 | PASS |
| social.jsonl | 184 | 5 | 12 / -334793 | 63 / 38043 | PASS |
| social.jsonl.day_clock.jsonl | 47 | 5 | 3 / -75000 | 3 / 20000 | PASS |

Raw SHA-256: group `aa5e1c91943639b8517401f8a931897101783c4ec1359b74a28ae67f4ef0d50f`;
social `12ce0b39ac9b74459b587897c8355efff0612279676a4b5ea06b4a34a02340a1`;
day-clock `85b04d136293459385359ca973bc40deb9c289376cb8317c34f0ec5b5e8e373b`.
`artifact-audit.json` independently verifies the totals; 29 group receipt payments
sum to 722610. Runtime sourceHash is
`7862d0639a5ad4aa23cfd9ad90b223a07ab614bddddf649457750d00dda05df0`
using facts.json nxz_source_v1. Public configHash is
`a1f5b4b959d29df653371de348a5b0be396d42b12d8670bb5a76061392b63d58`
using nxz_config_v1. Harness hash remains I1g's own; controller hash is separate.
Capture baseHash is f47f6d55... for group and 271d563b... for social, each the
40-hex HEAD at that run's start; both have identical runtime/controller hashes.

The exact acceptance commands use these bindings:

```bash
export BASE=f47f6d55eb69edcd7e906ca2f1d2904e43ccfdd0
export OUT=/Users/macstudio/hp-world-work/jobs-out/NXZbR
export INPUT="$OUT/NXZb-in"
node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 420 node --test --test-concurrency=1 server/test/nx111_social.test.js
node "$INPUT/deadline.mjs" 900 node server/bots/v2_scen_social.mjs --only group --seed 111 --run-id nx111_group --out "$OUT/group.jsonl"
node "$INPUT/deadline.mjs" 5400 node server/bots/v2_scen_social.mjs --only rental,eat,ride --seed 111 --run-id nx111_social --out "$OUT/social.jsonl"
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

| Gate | Result | Exit / elapsed | Exact evidence under OUT |
| --- | --- | --- | --- |
| A0 native uWS / equal dependency lock | PASS | 0 / 0.09 s | a0.log, a0.exit |
| A1 inputs / original source requires | PASS | 0 / 0.09, 0.66 s | a1-inputs.log, a1-requires.log |
| Added dependency admission | FAIL: two trusted log lines missing | Source 7/7 PASS | admission.json, NXZ-evidence/final_gate_excerpt.log |
| A2 unchanged final test on pinned base | RED as required: owned module absent | 1 / 0.20 s | base-red-pinned.tap, base-red-pinned.json |
| A2 final candidate | PASS 3/3, no skip/TODO | 0 / 168.23 s (file 168.10 s) | a2-final-ride.log, a2-final-ride.exit |
| A3b explicit group | PASS | 0 / 146.51 s, below 600 s | a3b-final.log, group.jsonl.summary.json |
| A3 rental/eat then ride | PASS; eat-cap UNMEASURED | 0 / 623.01 s | a3-final.log, social.jsonl.summary.json |
| A4 selection inspection | PASS full=false, exactly 35/1460 files | 0 / 2.13 s | a4-selection-repeat.log, selection.json |
| A4 exact default selected run | Owned tests PASS; 3 base/env failures | 1 / 1052.01 s | a4-default-complete.log, a4-default-complete.json |
| A5 contracts / provides / scope / brands | PASS | 0; final duration in commands.jsonl | a5-acceptance.log, scope-final.json |

The final A2 test bytes, SHA above, were copied alone into a detached checkout at
the literal pinned BASE. It fails all three tests solely with ENOENT or
ERR_MODULE_NOT_FOUND for the owned absent controller, in 0.20 seconds, before any
setup/timeout. The same final file passes against the deliverable. Only one
nx111_*.test.js file exists; it contains rental, unpaid eat, replay, VN reset,
capture/parser roundtrip and three real rides. It contains no group matrix,
skip, TODO or environment-gated test body. The default selected run also passes
the owned file under its 300-second requirement (integration case 156.75 s);
its exact per-case duration is retained in a4-default-complete.log.

The initial exact default selector reached its 1800-second deadline (exit 124,
a4-run.log); that failed attempt is retained. A supported concurrency-2 repeat
ran the identical 35 files in 832.33 seconds, exit 1, literal result:

```text
TEST_SELECT pass=558 fail=3 files=35 ms=830506 skip=1
```

The final exact default command also completes all 35 files, with no dropped
affected tests and full=false. Its literal result is:

```text
TEST_SELECT pass=558 fail=3 files=35 ms=1049990 skip=1
```

To let the runner exit after the inherited /proc failure, supervision reaps only
the two provable literal dummy-interval descendants created by that exact I1e
test, after its failure is emitted. Ancestry, command hashes and SIGTERM are
recorded in a4-default-process-cleanup.json and a4-repeat-process-cleanup.json.
No worker, assertion, test selection or failure status is suppressed or changed.
No full suite was run. The one inherited skip is outside the owned test.

| Selected failure | Pinned-base comparison | Classification |
| --- | --- | --- |
| tests/v2/i1e_activation.test.mjs:153, detached grandchild cleanup | Same ENOENT/scandir /proc; test/tool bytes equal | base/env |
| tests/pages/build_pages.test.mjs:175, HEAD build plan | Identical normalized error signature feb83887... | base/env |
| tests/pages/build_pages.test.mjs:449, local release-guard fixture | Identical normalized error signature 8be2b800... | base/env |

`base-env-i1e-exact.json`, `base-env-pages-exact.json` and commands.jsonl retain
the exact bounded name-pattern commands, cwd and exits. Their comparison JSON
files retain complete SHA-256 signatures/source equality. Final default-run
comparison is in base-env-pages-final-comparison.json (duration/path/stack
normalization only). The Pages fixture
uses a local stub and blocked/dry-run paths; no deployment or host authentication
is performed. An initial NX106 scratch-directory snapshot assertion also failed
when a foreign temporary directory disappeared; its isolated pinned-base and
candidate cases both pass, and both completed selector runs pass that case.
It is recorded as a transient observation, not claimed as a reproduced base
failure. No unrelated production code was changed to address these tests.

Earlier development failures/timeouts remain in commands.jsonl and their raw
logs. They led to the explicit fast counter clock, real WS action pacing,
same-plan crane/signaller observations and correct committed cap-account lookup.
They are not final acceptance evidence. The final controller, tests and immutable
captures named above replace those development runs without deleting them.

Lessons: compare receipt quality/time/context before computing economic ratios;
derive device eligibility from committed member keys and planner inputs; follow
the merged owner cap rule and label unpersisted planner fields precisely. Keep
slow matrices in the explicit CLI and use a labelled fixture clock for the
counter while retaining real-time ride observations. Reproduce unrelated Mac
failures on the pinned base before attribution. Admission markers must come from
trusted evidence rather than source inference. Final self_review.md maps every
TASK/A0-A5 requirement to its exact evidence and decision.

STATUS: NO-GO: required trusted NXZDEV and NXZCAP merge-log lines are missing
