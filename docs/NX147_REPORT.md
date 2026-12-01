# NX147 / NYEa — Street help policy and mechanic proof

Source/base: `2b4eee3c0fc47bbeb1a104d7731a2eaa75a430b5`, branch `mac/NYEa`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NYEa`.

The shared policy now maps `xe_chet_may/K2` to `npc.n18_chu_tam` and
`xe_chet_may/K5` to `npc.n45_anh_dat`, with action `repair_vehicle`.
These are PLAN_NEXT7 implementation mappings. The existing `hoc_viec`
mechanic task is the free training/help slice; it does not establish player
rank, unlocks or payment.

## Inputs and source verification

The uploaded archive SHA-256 is
`806189fe9153a78c1958c10102b234f773a03c24ceb28bf962d1b58beea2be98`.
All archive paths and types were checked before extraction into the evidence
directory; links, traversal and special files were rejected. No nested evidence
archive was unpacked. `manifest.log` verifies every supplied checksum.

Read `CLAUDE.md`, `KNOWLEDGE.md` section 8e, `facts.md`,
`canonical-leads.json`, `design-excerpts.md`, `approach-facts.md` and
`contract-H.md`. The packet's historical source SHAs are
`baf18f49c892a10b74626b9340f636d5f7abdd29` (facts/leads) and
`650d82970c16fa174c973dec3b5bd1255a3d68ce` (proof/approach).
All 31 canonical-proof source hashes and both profile hashes still match
this pinned base; see `source-verification.log`.

The same log records actual merge commits and verifies each is an ancestor
of the pinned base:

```
NOIBO_MERGED G12c ef801d5d7bdeec26ea6d3bfd3f1bf831394088cc
NOIBO_MERGED G6g dc5df8520ef1a71c213ac33f54c83981862a6bda
NOIBO_MERGED G15b ad1fd2519d2b9cee07bd493d828457ea31088895
```

These lines are local merge-ancestry evidence. The packet audit labels the
three dispatch-log gates separately. All nine source REQUIRES and all seven
Provides pass in `contracts.log`.

## Behavior and handoff

The three production files are the policy, its JSON Schema 2020-12 schema,
and `js/shared/v2/world/street_help.js`. The schema fixes exact root/row keys,
two unique rows and K2/K5 ordering. The exhaustive lookup test keeps the pure
lookup equal to the supplied JSON; both make and score reject policy drift.

Both entry points match an active `streetEventsAt` occurrence using only
`id,type,zone,gameDay,startHour,endHour`. They use `zoneOf`, the mapped canonical
record, and actual `npcStateAt` positions at the injected instant or 2 seconds
earlier. Dry/wet schedules, talkability and the existing inclusive 4m rule
apply. Copy/variant overlays are ignored. The schedule anchor and path must
refer to the mapped NPC and zone.

Start calls the unchanged `mechanicPlugin.makeTask(seed,'hoc_viec',
{role:'tho_sua'})` and retains its bounds and log limits. Remaining occurrence
time comes from `realMsUntilGameHour`, including midnight, using the current
shared clock. Score verifies the retained task against that generator, checks
finite elapsed within its min/max bounds, and requires both real host
evaluation with `elapsedS=elapsedMs/1000` and real plugin completion. Existing
reaction, ordering, stimulus, future-event, AFK and plausibility checks remain.
Valid completed low-quality logs succeed; no quality or G22 threshold was added.

The API accepts exactly the documented make/score envelopes and exact
`data={policy,tables,records,anchors,paths}`. Tables must include jobs, economy,
ranks, events, world_v2, objects and transit_geo. Borrowed data is not mutated
or frozen. Failure results are `{ok:false,code}`; principal codes are
`invalid_request`, `invalid_data`, `invalid_policy`, `invalid_time`,
`invalid_weather`, `unsupported_event`, `inactive_occurrence`,
`invalid_position`, `wrong_zone`, `invalid_npc`, `npc_asleep`, `npc_too_far`,
`insufficient_time`, `lead_mismatch`, `invalid_task`, `invalid_duration`,
`invalid_events`, `invalid_score`, with `invalid_input` for malformed values
that throw in dependencies.

`streetHelpHash` implements synchronous SHA-256 here over UTF-8 canonical
JSON, recursively sorted object keys and preserved array order. It rejects
nonfinite numbers, undefined, cycles, non-JSON objects, accessors, symbol keys,
array holes and hidden/extra properties with TypeError. Repeated acyclic
references are valid. Known vectors, numeric keys, Unicode, padding boundaries,
a million-character value and generated samples match Node's test-only oracle.

Producers must retain the issued task and start context, supply trusted
elapsed/time/position/weather, filter endpoint intents and own account binding,
replay/occurrence transactions and success-row persistence. Use
`taskHash=streetHelpHash(task)` and
`proofHash=streetHelpHash({helpId,accountId,occurrenceId,leadNpcId,startedAt,events})`
with producer-owned identity and raw actions. This stateless shared layer
cannot recognize a different, fully consistent task/seed/log triple as a replay.
It awards no money, XP, reputation or relationship points. Producer and consumer
wiring remains outside this write set.

## Validation

Before production edits, the new test ran on the unchanged pinned base and
failed its explicit presence assertion before attempting import:
`NX147 contract missing: content/v2/street_help.json`. Evidence: `red.log`.
The final focused regression passes 18/18, with no skips, in `green.log`.
Its four positive cases use actual K2/K5 scheduled breakdowns, converted
canonical records, dry/wet positions and real mechanic logs through the host.
Coverage also includes malformed/duplicate policy, unsupported events,
wrong/unknown lead, invalid zone, sleeping/far NPCs, two-second grace, expiry,
remaining-time and elapsed boundaries, incomplete/duplicate/reordered logs,
forged timing, reward/status/account fields and changed task/proof identity.

Two initial test-coordinate/boundary expectations were corrected after the
first implementation run: adding 4 to one coordinate rounded the measured
distance above 4, and a fractional event end needs a floored last legal start.
Those intermediate results are preserved in `green-1.log`; no production
proximity tolerance was introduced.

The four real scheduled proofs, including full tasks, raw actions, task/proof
hashes, real host evaluation and shared results, are in `mechanic-proof.json`.

The selector inspection chose 572/1,388 files and `full=false`; see
`selection.json`, `selection-inspected.log` and `selection-audit.log`.
The packet selector's default single-worker run reached its 1,800-second
deadline in the existing server group (exit 124). It has no final summary;
the partial output remains in `selected-packet.log`.

The required native selector completed with two workers, using the same
572-file selection (exit 1):

```
TEST_SELECT pass=5950 fail=47 files=572 ms=1535792 skip=25
```

The supplied packet and native selectors are byte-identical, SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Both runs passed all 18 NX147 tests. No full suite ran.

All 47 selected failures reproduced on the actual pinned base. For that
comparison only the four newly added production/report files were moved aside;
all tracked files remained the pinned base, and the new regression remained
available to demonstrate its contract failure. The helper restored every file
in `finally`, verified in `base-restored.log`.

Failed names from both selector logs were then rerun on final, with the same
register/plain/server loading environments. Of the 47 inherited failures,
46 persisted at the same assertions and one passed the final targeted rerun
(`server/test/nx140_gateway_seq_fuzz.test.js`, swallowed synchronous handler
throw). Classification: **base/env**, with that one recorded as intermittent.
There are no unresolved introduced failures. On base the new regression has
one expected missing-policy failure; on final it has 18 passes.

Of the 46 persistent failures, 43 have matching normalized errors. Three
also have the same assertion values and causes: two NX83 fixture issue lists
match exactly, with only process IDs, temporary paths, durations and TAP
digests differing; I1e's missing `/proc/self/task/<PID>/children` differs only
in PID. Raw comparisons and per-test classifications are retained in
`comparison.json`, `comparison.md` and `diagnostic-review.json`; exact child
commands are in `base-comparison-*.command.json` and
`final-comparison-*.command.json`.

The base/env files are:

```
server/test/i1a_economy.test.js
server/test/i1e_internal.test.js
server/test/nx102_route_census.test.js
server/test/nx140_gateway_seq_fuzz.test.js
server/test/nx91_lifecycle.test.js
server/test/nxwg_work.test.js
server/test/ops_static.test.js
tests/club_form.test.mjs
tests/e10_hermetic_census.test.mjs
tests/i18n/nx131_js_scan.test.mjs
tests/nx86_mackit_negative_fixture.test.mjs
tests/nx87_overlap_fixture_contract.test.mjs
tests/pages/build_pages.test.mjs
tests/pages/glb_parts.test.mjs
tests/pages/nx83_release_fixture_lifetime.test.mjs
tests/v2/g9_phone.test.mjs
tests/v2/i1e_activation.test.mjs
tests/v2/nx07_migration_scope.test.mjs
tests/v2/nx75_migration_fixture_lifetime.test.mjs
tests/v2/nx76_phone_fixture_ownership.test.mjs
tests/v2/nxjdf_talent_consent_layout.test.mjs
```

Browser loading was explicitly blocked with `browser-disabled.mjs` to honor
this job's no-browser constraint. This produces honest inherited browser-test
errors rather than browser or GPU claims. Temporary test outputs used `E/tmp`.
The existing I1e timeout fixture cannot reap its interval descendants on Mac
because its cleanup scans Linux `/proc`. After its own 20-second timeout,
only its two verified owned fixture processes were terminated. The initial
cleanup and subsequent 35-second scoped watchers are documented in
`selected-timeout-cleanup.json`, `native-timeout-cleanup.json`,
`base-timeout-cleanup.json` and `final-timeout-cleanup.json`.
No existing test or helper source was changed.

Commands below ran from the worktree. `INPUT` is `E/input/NYEa-in`, `E` is
the evidence directory above, and `BASE` is the immutable pinned SHA above.
The same focused command produced the original red and final green logs.

```sh
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" manifest
node "$INPUT/run-deadline.mjs" 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx147_*.test.mjs
node "$INPUT/run-deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE" --json --no-cache > "$E/selection.json"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" selection "$E/selection.json"
env -u CHROME_PATH TMPDIR="$E/tmp" PW_PATH="file://$E/browser-disabled.mjs" NXJC_OUT="$E/tmp/nxjc" node "$INPUT/run-deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE" --run --no-cache
env -u CHROME_PATH TMPDIR="$E/tmp" PW_PATH="file://$E/browser-disabled.mjs" NXJC_OUT="$E/tmp/nxjc" node "$INPUT/run-deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 2
node "$INPUT/run-deadline.mjs" 1800 node "$E/compare-base.mjs" base
node "$INPUT/run-deadline.mjs" 1800 node "$E/compare-base.mjs" final
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" contracts "$BASE"
node "$INPUT/run-deadline.mjs" 60 node "$INPUT/audit.mjs" scope "$BASE"
```

Final scope, brand checks and self-review are recorded in `scope-final.log`,
`brands-final.log`, `git-diff-stat.log` and `self_review.md`. There are exactly
five allowed repo additions, including exactly three production files. The
pre-stage untracked inventory is retained; no other repo file changed.
No rendering changes: browser, GPU, screenshots and diag are N/A. No
dependencies installed, push, deploy, release or child agents. These results
establish the shared policy and mechanic proof; producer/consumer integration
and the Linux merge checks remain their owners' work.

STATUS: GO
