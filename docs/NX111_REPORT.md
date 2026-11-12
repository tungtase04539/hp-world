# NX111 — service pair caps and real port parties

NO-GO. The owned runner and regression exercise real routes, but the required
port premiums and complete group comparison are not satisfied. Ride, rental,
unpaid eating, replay, VN-day controls, capture reconciliation and shutdown pass.
The full regression deliberately retains its failing GO assertion.

Pinned diff base and pre-edit HEAD: `fcda5958a0339f545bb479ca005f992996956adc`.
Branch: `mac/NXZb`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXZb`.
The final commit SHA and evidence manifest are recorded in `NXZb_REPORT.md` there.

## Deliverable and limits

The three owned files are `server/bots/v2_scen_social.mjs`,
`server/test/nx111_social.test.js` and this report. The controller exports
`runSocialScenario(options)` and accepts `--seed`, `--run-id`, `--out`.
Import has no IO, networking, timer or listener side effects. It uses public I1g
capture/parser/schema, normal FEATURES, all I1 readiness/provides gates, real
guest auth, refresh, HTTP and WS. It owns its offer/task input planners and
validates port input and physical replay. No private sibling runner or test
module is imported. Test helpers explicitly permitted by the contract are used.

Fixture grants, age, ranks, learning, friendship and spawn placement precede
capture; opening grants are not income. Fleet setup buys real vehicles and hires
a driver on a separate assigned vehicle to establish passive room. Tested rental
vehicles remain AVAILABLE. No successful service/order/shift receipt, earned
history or device/session property is installed. Production code, formulas,
content, public flags, Activities, Board API, holds and assets are unchanged.
Find/taste routes are excluded. No push, deployment, release or GPU claim.

`CLAUDE.md` and relevant `KNOWLEDGE.md` sections were read. Lessons remain in
this report because the explicit write set forbids changing KNOWLEDGE.
The named `jobs-out/NX156/APPROACH_NXZ_REDLINE.md` is absent. Trusted dispatcher
log admission evidence is unavailable locally; no merge/readiness marker is
emitted and no live control is edited. These missing inputs are not claimed PASS.

## TASK results

| Task | Result | Evidence and practical limit |
| --- | --- | --- |
| 1: import/CLI, normal composition, real routes, owned planners | PASS | Export/CLI/import tests; final A2/A3; all I1 providers checked before fixtures/capture |
| 2: ride 3/refused 4, rental 1/refused 2, group 2/3/4 | FAIL overall | Ride/rental PASS; all three real group cells settle but no required premium |
| 2: unpaid eat and separate legacy paid refusal | PASS | Real counter start/submit; committed `readUnpaidCustomerOrder` proof; one eat effect; legacy four-key refusal leaves money unchanged |
| 2: eat cap | UNMEASURED | Only one completed same-pair unpaid order; no claim of two completions plus third refusal |
| 3: order, available vehicles, directed/independent pairs, same-device, replay/day | PASS | Main order group/rental/eat/ride; separate labelled day-clock server; all control statuses PASS |
| 4: real parties and integer settlement | PASS for membership/payment | Committed mixed shift/member/party rows, 18 wage rows, all integer oracles exact |
| 4: 1.10/1.15/1.20 premiums and equal quality/context | FAIL | Two/three-member ratios 1.00; four-member quality differs from solo baselines; own planner gap retained |
| 4: modifier cap and daily room | FAIL / UNMEASURED | Pure math shows bonus outside modifierCap but no remaining-room clamp; real near-cap route UNMEASURED |
| 4: dropout, insufficient real players, NPC filler | FAIL overall | No phantom premium; insufficient start refuses; expected eligible-device counts fail because all committed device keys are NULL |
| 4: talent rules | PASS, unchanged | Reported talent XP multiplier 1; no talent-rule edits |
| 5: committed proof/capture/all actors/reconciliation | PASS with I1g gap | 862 parsed rows, 30 actors, zero unexpected errors, clean stop; I1g port wages remain groupSize 1 |
| 6: ride last, seated and observed | PASS | Three genuine seated WS trips, fresh server positions, fourth pair_cap; no coordinate injection or production tuning |

Main final evidence is `social-complete.jsonl.summary.json`, from the final
controller bytes. Original exact A3 output `social.jsonl` and subsequent
separate development captures are retained unchanged. Original A3 failed late
authentication; the final controller refreshes its generated tokens through the
real auth route. A late signal plan was corrected to arrive before the truck
leaves; the physical planner tests remain strict. Earlier failed runs are not
used as final acceptance evidence. An early development daily-cap fixture
inserted synthetic earned-history rows; that approach was removed. Its captures
are retained but excluded from cap/income proof. Final runs insert no synthetic
income history and label the real near-cap cell UNMEASURED.

### Port evidence and blockers

The consenting leader creates a party; members accept, stay connected, join and
start. Actions and submissions follow the real port routes. Separate fresh
accounts are used for every cell and each per-role solo baseline. A helper
leaves the baseline shift through the real leave route. No prior wages or decay
contaminate these accounts. First-round task hour/weather and original task
reservation modifiers are used for comparison, rather than an automatic future
round's context. Origin is null, prior earned/worked minutes are zero, weather
is clear, hour bucket is 16 and modifiers are empty in the final main run.

| Cell | Party/mixed members | Authenticated distinct devices | Committed device keys | Valid wage rows | Observed ratio to solo |
| --- | ---: | ---: | ---: | ---: | --- |
| Distinct 2 | 2 | 2 | 0 | 2 | 1.0000, 1.0000 |
| Distinct 3 | 3 | 3 | 0 | 3 | 1.0000 for all |
| Distinct 4 | 4 | 4 | 0 | 4 | 0.9733 for pin/signal/truck; crane 1.1496, unequal quality |
| Same device 2 | 2 | 1 | 0 | 2 | 1.0000, no premium |
| Dropout 2 | 2 | 2 | 0 | 1 | 1.0000; withdrawn member receives zero |
| Insufficient | party 2, only leader joins shift | 2 fixture devices | not used | 0 | start returns not_eligible |

Normal I1 composition at `server/src/game/v2/integration/jobs.js:141` reads
`session(id)?.deviceId`. Current join/session code never fills it. All captured
live device fields and committed mixed-member device keys are absent, so
settlement reports `groupRealPlayers:0`, bonus 0 even for real distinct guests.
No device identity is patched into a session. Same-device/dropout controls also
retain FAIL on their expected eligible count of one, despite no phantom premium.

Pin/signal/truck solo payments are 17973/21692/35555 at quality 1.25 and
203/245/320.001 seconds. Four-person shared quality is 1.2166667; solo crane
quality is 1.0583333 at 330.001 seconds. Therefore the four-person comparison is
also an owned equal-quality baseline gap, independently of the missing device
wiring. Its crane ratio must not be read as a premium. Every committed amount
matches integer `shiftPay`, `planMixedSettlement`, `planShipSettlement` and the
corresponding one-row wallet entry. There are 23 evaluated member rows,
including five unpaid withdrawn/invalid members, and 18 port wage entries.

`g0-boundary-audit.json` is explicitly a pure public-formula audit with zero
synthetic income rows and no real-route claim. With modifiers [0.35,0.35], the
0.35 modifierCap still permits 1.10/1.15/1.20 group multipliers outside that cap.
However, earned 3499990 with cap 3500000 and ten remaining pays 47334; at cap it
pays 23667. `shiftPay` delegates to the existing soft `jobWage` threshold; it does
not clamp to remaining room. The final real cell's pure boundary check likewise
pays 23861 against ten remaining. No real near-cap history was manufactured;
that route cell remains UNMEASURED. No economy repair is permitted here.

### Service evidence

Rental completes once for 15000 into till. The same seller's second confirmed
AVAILABLE vehicle refuses `pair_cap`; a different available seller refuses
`rental_active`. The reverse directed pair completes. Both committed leases are
86400 seconds. In a separate normal-FEATURES process with labelled `app.nowMs`
test clock, crossing VN midnight by 20 seconds resets pairLeft from 0 to 1 while
86380 lease seconds remain. Start still refuses rental_active. Renewal succeeds
after actual lease expiry in that clock. Same-device accounts complete uncounted
with zero seller/till credit. This clock is not a performance claim.

Eating buys/places/opens a real cart using current shop world geometry/catalog,
starts its real eight-minute counter shift, submits authored input, and reads the
committed unpaid order. The five-key target includes `seam:'g8u1'`. Final quality
is 1.25, verified order seconds 99, counter pay 50190, eat till credit 8043 and one
needs effect. Completion replay changes neither wallet nor passive ledgers.
The separate four-key legacy order refuses `food_shift_already_paid`, is
cancelled, and is not used as eat-cap evidence.

Ride uses the shipped personal motorbike path, actual ASK/ANSWER/SEATED WS
messages, HTTP `{anchor_id}` mapped by the real provider, and speed-plausible
8 m/s states. Three trips take 33/34/33 verified seconds, each travels 180.753 m
against about 270.3 m planned, finishes within 0.025 m, and has 322–323 movement
observations. Driver/passenger observations are under 36 ms old at completion.
The state sender serializes every actor's states with at least 50 ms real-time
spacing, including heartbeat/test-clock traffic; movement iterations are at
least 100 ms. No correction/decode errors occur. Seller gets 1965/2025/1965;
fourth quote and start both demonstrate pair_cap. This same directed pair also
has one rental log, proving service independence. Development and final ride
work completed within the 90-minute lane budget; final A3/A2 ended about
01:45 UTC against the conservative 02:01:58 UTC ride deadline.

### Capture and identity

Capture registers first among stop-hook owners. After heartbeat/client drain,
normal producer stop hooks finish, capture closes, then DB closes. A retained
capture error is explicitly propagated despite main.js swallowing hook errors.
Committed ledger scans run outside transactions. Every JSONL row is parsed and
sequence checked; independent counts/sums and every actor's committed
reconciliation are checked. Files are created exclusively, never appended,
rewritten, resumed or deleted. IDs are HMAC pseudonyms; keys/tokens remain in
RAM. The bounded summary supplies committed group proof. Unchanged I1g v1
emits port `groupSize:1`, which is a capture gap, not evidence of group 2/3/4.

Main totals: 862/862 parsed rows, 30 actors, 30 wallet rows, net 78945, gross
469945, costs 391000; 63 passive rows credit 38043. Day-clock totals: 47/47 rows,
five actors, three wallet rows net -75000 and three passive credits sum 20000.
Both captures reconcile, report zero unexpected errors and stop cleanly.
`final-evidence-audit.json` independently verifies the parser, identity, hashes,
member arithmetic and committed sums from the immutable final evidence.
`v2_till` is classified as transfer, never extra income (observed wallet till
transfer total zero). Fixture grants are excluded by opening capture afterward.

| Digest | SHA-256 |
| --- | --- |
| Input tar | ea39645c87c339c14476ce4999ed2da51ed82b2bfb46bfa3a4ac2d9e69d3f9bd |
| Controller | 33fffecbc0a7b89f513e8cf9b52d75dafcdb6c5cfa7eec2920565e93054af4fc |
| Own source | d0759ec281f895dfa348aab1d1a6028fa23814d73eaa3732910ce98c12cf15c2 |
| Own public config | e2aa5c8d2390bc4cf8cbb14f92f552b04f9093cc35fb411e065808f395b58b40 |
| I1g harness | 88e70c22dfda50730bd86a7b073e3890ce5e05fce6985ff6b4e4c8bf1601b0be |
| Final main capture | 7bc6c72bbec315250a1b7332d107e9560fad41109e865de3ce080f131cbda3a2 |
| Final day-clock capture | e4cce65fe718860c9b8f0cb6433c81508c4207bc237c0b9a8fb424f7a22cd09d |
| Final A2 main capture | 05f9664a39f315c7acabcfaaa3d793b38ecb69e48cd42bbd4922d8572a988eb1 |

The 40-hex capture baseHash is the pre-edit HEAD above. Own `nxz_source_v1`
hashes sorted tracked blob bytes of server/src, shared and content using
path-NUL-length-NUL-bytes. Own `nxz_config_v1` canonicalizes publicConfig,
removes sensitive/port fields and normalizes ephemeral paths. The controller
hash separately identifies the owned runner. Final source bytes are retained in
`final-controller.source.txt`; complete evidence hashes are outside Git.

## Acceptance commands and results

Commands run in the native worktree with OUT/INPUT pointing to the paths above,
BASE pinned as above and pipefail enabled. Long commands have explicit deadlines.
No full suite or broad test glob was run.

| Gate | Exact command (after environment exports) | Result/evidence |
| --- | --- | --- |
| A0 | `node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"` | PASS; a0.log/a0.json |
| A1 inputs | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | PASS, eight manifest entries; a1-inputs.log |
| A1 source | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | PASS, all required source regexes; a1-requires.log |
| A2 red, then unchanged GO gate | `node "$INPUT/deadline.mjs" 1800 node --test --test-concurrency=1 server/test/nx111_social.test.js` | Base red: missing owned module assertion in 2 ms, no setup/timeout. Final: 3 PASS, 1 FAIL, no skip/TODO; a2-complete.tap, 988.052 s; nx111-regression-b6JnaC/social.jsonl |
| A3 original | `node "$INPUT/deadline.mjs" 5400 node server/bots/v2_scen_social.mjs --seed 111 --run-id nx111_social --out "$OUT/social.jsonl"` | Exit 1; retained original auth/group failures |
| A3 final | `node "$INPUT/deadline.mjs" 5400 node server/bots/v2_scen_social.mjs --seed 111 --run-id nx111_social_complete --out "$OUT/social-complete.jsonl"` | Exit 1 on required port gates; final summary above; a3-complete-cli.log |
| A4 inspect | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --json --no-cache` | PASS full=false, 31/1414; selection-final.json |
| A4 run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcda5958a0339f545bb479ca005f992996956adc --run --no-cache` | FAIL/INCOMPLETE: exit 124 at 1800 s during nx111_social; a4-selected.log; no final TEST_SELECT result footer |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | PASS; all source/Provides/scope/brands checks; a5-final.log (checked after this report was finalized) |

A0 records darwin/arm64, Node v24.22.2 ABI 137, real uWS load and node_modules
realpath `/Users/macstudio/hp-world/server/node_modules`. Both worktree and linked
lock hashes equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`.
Input extraction verified the adjacent tar hash and rejected traversal, links and
special files before writing under OUT, within a 60 s alarm. No evidence archive
was unpacked. `facts-recheck.json` records 14/18 unique files matching the older
attachment snapshot; v2_scenarios, the shop4 feature and client ports/solo differ.
Current captureRecipe/detail/action allowlists and source gates were rechecked.

Literal selection line:

```text
TEST_SELECT_INFO base=fcda5958a0339f545bb479ca005f992996956adc changed=3 selected=31/1414 full=no graph_ms=1513 parsed=4403 reparsed=4403
```

Selected inherited failures are classified separately as base/env: the exact I1e
smoke cleanup case fails identically on `/proc` on the pinned base; both exact
Pages guard cases reproduce their source-context errors on the pinned base
(1971 matching quoted findings). Evidence: base-env.tap,
base-env-comparison.json, base-pages.tap, base-pages-comparison.json. A bounded
Git-blob module loader records loaded pinned source hashes without resetting the
worktree. The detached fixture left by the Mac `/proc` failure was stopped only
after verifying it belonged to this selector. Pages checks use explicit stub
fixtures/dry-run; no real deployment or auth-home access occurs. These failures
are not alone a NO-GO reason. All 31 selected affected files remain in the selection; none was manually
dropped. The 1800-second run timed out in the server group, interrupting its
NX111 instance; its partial capture is excluded from acceptance. Completed
groups report root+net 35 pass/one inherited skip, v2 186 pass/one base/env fail,
Pages 50 pass/two base/env fails, other 120 pass. Server group prints 12 passing
I1g tests before interruption. There is no final TEST_SELECT result footer.
A4 is incomplete; the separately completed new regression also fails
independently. No run is presented as green.

Lessons: refresh generated auth before long service flows; keep first-round
context when automatic rounds exist; normal v2 has one process bus lease, so use
a separate labelled clock process; trust committed party/member rows rather
than the I1g v1 groupSize field; distinguish missing device wiring, own unequal
quality, and pure cap math from completed real-route proof.

STATUS: NO-GO: required port premiums, equal-quality group comparison, real daily-cap proof and A4 completion remain incomplete
