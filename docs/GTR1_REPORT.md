# GTR1 — Witness-backed GDD trace refresh

Refreshed the static trace with 17 generic witnesses and 11 row corrections. Authored rows now have 46 OK, 7 MISSING_PRODUCER and 0 NO_TEST; generic checks have 46 OK and 4 MISSING_PRODUCER. Every remaining gap has an owner, and no stale witness remains. The focused regressions pass. All selector failures reproduce on the pinned base and are classified as base/env.

## Source and evidence

Pinned base: `ec357ca40921e45b757b7ec9309f9a528c40b5ca`. Code, rows, witnesses and regression commit: `9c9562b17f421815ef36c7c382e8bdc6a9a31bf2`. Branch: `mac/GTR1`. The generated document records this code commit as its source SHA; the subsequent documentation commit is recorded in OUT/final-state.json.

OUT denotes the job evidence directory supplied in the task. This report is copied byte for byte to OUT/GTR1_REPORT.md. Commands use native arm64 Node and the job's deadline.mjs wrapper, abbreviated below as dl. No full suite was run; both selector invocations used the pinned base and no cache.

Read CLAUDE.md and relevant testing, input-contract and purity notes in KNOWLEDGE.md. The latter stays read-only; the append-ready lesson is below. All 15 source admission checks, including the required absence of the witness file on the base, pass in OUT/requires.json. Dispatch merge-marker contracts belong to admission; no trusted dispatch log was supplied, read or synthesized.

The reader census in OUT/census.txt finds only tools/qa/gdd_trace.mjs and the expected NX182, NX217 and NX228 regressions. No outside reader changes behavior. GDD input: `tests/fixtures/nx20/g5a/GDD.md.gz`, 81797 decompressed bytes, SHA-256 `fc1d86c4721d9e8f3c967d32ff9bba15aa12a282775efe4a1f8d6e9544ac4bb7`. GDD prose was inspected in memory.

## Rules and row refresh

The existing parser and generic pass retain their output when no witness applies. After that pass, a named MISSING_PRODUCER check becomes OK only when both producer and test regexes match scanned tree.files bytes. Successful checks record the producer in matches, retain both full references in witness, and explain the result with a Witness reason. Missing references keep the gap and name the absent file. Witness processing adds no source parses, preserving NX228's exact references, eight small-fixture events, error precedence and three-AST retention limit.

Informational chapter systems also require nonempty Vietnamese and English entries in unlock_copy.json and a non-test source reader matching the requested unlocks.systems expression. NX181's card reader is at js/v2/story_book.js:89. These notices describe content available to explore under the owner rule and GDD §2.3; they introduce no chapter entitlement gate. Thirteen existing system features receive witnesses. The only remaining missing system checks are the corner-owner goal and shop helper, documented below.

The account-ban witness uses the account-status gate in server/src/game/jobs4/port.js:119 and the server test that marks an account banned and verifies zero money/XP with not_eligible. Legacy-contract exclusion uses port.js:127 and the server create refusal after a live job_contracts reservation. OUT/legacy-contracts-base.txt shows exactly three solo legacyJobAccepted reads and no solo contract writer or quest3_solo accept path. This is an online exclusion equivalence witness, not evidence of a solo writer. Forwarded meeting flags and points-based title eligibility similarly resolve checker artifacts with their real producers and tests.

Nine inherited rows receive producer/test references: venues, meetings, tri_ky_title, kites_dk04 through kites_dk08, and goal_nguoi_hai_phong. The two stale NO_TEST rows, home_photo_binding and needs_rain_recovery, receive tests; their producer patterns now start in explicit executable branches. IDs, GDD sections, promises and consumers are unchanged. All street_event rows, both remaining relationship-grant rows and reputation retain their complete authored objects.

OUT/excerpts.json and OUT/excerpts.md retain all 56 new producer/test references as file:line plus the code line. The audit tokenizes each first match and rejects comment or string starts. No live repository status is pinned in the new test.

The CLI accepts --witnesses, defaults to the root-relative manifest and treats an absent file as no witnesses, preserving fixture runs. Pure exports staleWitnesses and traceMarkdown support review and rendering. Markdown shows witness producers, every gap owner with UNOWNED fallback, and stale entries or none. The three existing statuses remain unchanged.

## Counts by kind

| Kind | Before OK | Before missing | Before no test | After OK | After missing | After no test |
|---|---|---|---|---|---|---|
| authored | 35 | 16 | 2 | 46 | 7 | 0 |
| ctx_writer | 13 | 2 | 0 | 15 | 0 | 0 |
| relationship_consumer | 5 | 4 | 0 | 7 | 2 | 0 |
| story_system | 11 | 15 | 0 | 24 | 2 | 0 |

The 39 previously non-OK checks comprise 11 STALE_ROW corrections, 17 CHECKER_ARTIFACT corrections and 11 TRUE_GAP entries. Full machine-readable triage: OUT/triage.json.

## Triage

| ID | Class | After | Owner | Evidence |
|---|---|---|---|---|
| ctx.banned | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/port.js:119; server/test/jobs4_service_tour.test.js:357 |
| ctx.legacyJobAccepted | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/port.js:127; server/test/jobs4_port_service.test.js:346 |
| goal_nguoi_hai_phong | STALE_ROW | OK | NX172 | js/shared/v2/goals.js:28; tests/v2/nx172_goals.test.mjs:65 |
| home_photo_binding | STALE_ROW | OK | NX214 | js/shared/home.js:40; tests/v2/nx214_home_photos.test.mjs:222 |
| kites_dk04 | STALE_ROW | OK | NX171 | js/shared/life2.js:12; tests/v2/nx171_kites.test.mjs:75 |
| kites_dk05 | STALE_ROW | OK | NX171 | js/shared/life2.js:13; tests/v2/nx171_kites.test.mjs:75 |
| kites_dk06 | STALE_ROW | OK | NX171 | js/shared/life2.js:14; tests/v2/nx171_kites.test.mjs:75 |
| kites_dk07 | STALE_ROW | OK | NX171 | js/shared/life2.js:15; tests/v2/nx171_kites.test.mjs:75 |
| kites_dk08 | STALE_ROW | OK | NX171 | js/shared/life2.js:16; tests/v2/nx171_kites.test.mjs:75 |
| meetings | STALE_ROW | OK | NX175 | js/v2/npc_meet.js:47; tests/v2/nx175_meet.test.mjs:147 |
| needs_rain_recovery | STALE_ROW | OK | NX216 | js/shared/v2/needs.js:19; tests/v2/nx216_needs_weather.test.mjs:54 |
| relUnlocks.meetings | CHECKER_ARTIFACT | OK | GTR1 | js/npc80/contacts.js:4; tests/v2/nx175_meet.test.mjs:135 |
| relUnlocks.personalItemOrDish | TRUE_GAP | MISSING_PRODUCER | UNOWNED | docs/NX193_REPORT.md:118; js/shared/v2/npc80/rel.js:7 |
| relUnlocks.shopHelper | TRUE_GAP | MISSING_PRODUCER | NX208 | docs/NX208_REPORT.md:6; js/shared/v2/npc80/rel.js:7 |
| relUnlocks.title | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/npc80/tri_ky.js:11; tests/v2/nx202_tri_ky.test.mjs:62 |
| reputation | TRUE_GAP | MISSING_PRODUCER | NX200 | server/src/game/v2/story_facts.js:48; js/v2/solo/story_facts.js:34 |
| street_event_candle_decor | TRUE_GAP | MISSING_PRODUCER | SEVc | content/v2/events.json:371 |
| street_event_shelter | TRUE_GAP | MISSING_PRODUCER | SEVb | content/v2/events.json:62 |
| street_event_shop_demand | TRUE_GAP | MISSING_PRODUCER | SEVd | content/v2/events.json:63 |
| street_event_taxi_delay | TRUE_GAP | MISSING_PRODUCER | SEVa | content/v2/events.json:337 |
| tri_ky_personal_item_or_dish | TRUE_GAP | MISSING_PRODUCER | UNOWNED | docs/NX193_REPORT.md:118; js/shared/v2/npc.js:66 |
| tri_ky_shop_helper | TRUE_GAP | MISSING_PRODUCER | NX208 | docs/NX208_REPORT.md:6; js/shared/v2/npc.js:66 |
| tri_ky_title | STALE_ROW | OK | NX202 | js/shared/v2/npc80/tri_ky.js:17; tests/v2/nx202_tri_ky.test.mjs:62 |
| unlocks.systems.bench_tea | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/needs.js:14; tests/v2/nx216_needs_weather.test.mjs:53 |
| unlocks.systems.goal_chu_goc_pho | TRUE_GAP | MISSING_PRODUCER | NX199 | content/v2/story/ch6.json:28; js/shared/v2/goals.js:8 |
| unlocks.systems.group_jobs | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/groups.js:43; server/test/jobs4_groups.test.js:33 |
| unlocks.systems.job_board | CHECKER_ARTIFACT | OK | GTR1 | js/jobs4/board.js:21; tests/v2/nx230_jobs_browse.test.mjs:36 |
| unlocks.systems.job_shift | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/task.js:51; server/test/jobs4_core.test.js:52 |
| unlocks.systems.night_shift | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/jobs/rank.js:23; tests/v2/i1a_weather.test.mjs:37 |
| unlocks.systems.own_vehicle_in_job | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/transport.js:40; server/test/jobs4_transport_engine.test.js:165 |
| unlocks.systems.passive_income | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/shop_sim.js:60; tests/v2/g8_sim.test.mjs:33 |
| unlocks.systems.personal_stories | CHECKER_ARTIFACT | OK | GTR1 | js/npc80/contacts.js:41; tests/v2/g12_talk.test.mjs:27 |
| unlocks.systems.port_high_ranks | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/jobs/port/stevedore.js:360; tests/v2/g3b_rules.test.mjs:16 |
| unlocks.systems.rank_chu | CHECKER_ARTIFACT | OK | GTR1 | js/shared/v2/econ.js:22; tests/v2/econ_targets.test.mjs:42 |
| unlocks.systems.rent_vehicle | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/transport.js:56; server/test/jobs4_transport_engine.test.js:65 |
| unlocks.systems.second_job | CHECKER_ARTIFACT | OK | GTR1 | server/src/game/jobs4/offers.js:49; tests/v2/nx230_jobs_browse.test.mjs:142 |
| unlocks.systems.shop_helper | TRUE_GAP | MISSING_PRODUCER | NX208 | docs/NX208_REPORT.md:86; content/v2/story/ch5.json:46 |
| unlocks.systems.talent_trial | CHECKER_ARTIFACT | OK | GTR1 | js/talent/ui/solo_snapshot.js:24; tests/v2/nx24_solo_talent_snapshot.test.mjs:228 |
| venues | STALE_ROW | OK | NX168 | js/shared/v2/jobs/venues.js:15; tests/v2/nx168_venues.test.mjs:51 |

## Gap owners

Owner labels follow the binding task. Each gap's source state was rechecked on the pinned base; OUT/gap-proof.json retains exact searches and exits. Event searches target the §10.2 effect keys, distinguishing unrelated weather shelter code.

| ID | Owner | Note |
|---|---|---|
| relUnlocks.personalItemOrDish | UNOWNED | GDD §9.3 content exists; propose an idempotent runtime keepsake grant package |
| relUnlocks.shopHelper | NX208 | GDD §9.3 helper delivery remains NO-GO; requeue after the source-pin fix |
| reputation | NX200 | GDD §13 chapter reputation facts remain unknown |
| street_event_candle_decor | SEVc | GDD §10.2 candleDecor has no runtime effect reader |
| street_event_shelter | SEVb | GDD §10.2 shelter has no event-specific runtime effect reader |
| street_event_shop_demand | SEVd | GDD §10.2 shopDemand has no runtime effect reader |
| street_event_taxi_delay | SEVa | GDD §10.2 taxiDelay has no runtime effect reader |
| tri_ky_personal_item_or_dish | UNOWNED | GDD §9.3 content exists; propose an idempotent runtime keepsake grant package |
| tri_ky_shop_helper | NX208 | GDD §9.3 helper delivery remains NO-GO; requeue after the source-pin fix |
| unlocks.systems.goal_chu_goc_pho | NX199 | GDD §2.3 and §14 corner-owner goal has no runtime evaluator |
| unlocks.systems.shop_helper | NX208 | GDD §9.3 helper delivery remains NO-GO; requeue after the source-pin fix |

The two missing story systems have no delivered feature witness: goal_chu_goc_pho has no runtime evaluator or source symbol, and NX208 remains NO-GO for the shared-rule source pin. Its three helper promises are requeued together. No additional featureless system was found among the 13 witnessed system notices.

NX193 supplies keepsake content without a runtime reader. Propose an unowned grant package that consumes relationship eligibility and the keepsake table, grants the existing item or recipe once in each authority, and tests replay, rollback and reopen. This job implements no grant behavior.

## Validation and acceptance

| Gate / command | Exit or result | Evidence under OUT |
|---|---|---|
| A0: source REQUIRES on git show pinned base | 0; 15/15 pass | requires.json; setup.log |
| A1: baseline CLI and reader census | 0 | before.json; before.log; census.txt |
| A2: new regression before edits | 1 expected; first assertion reports MISSING_PRODUCER | base-red-before-edits.log |
| A2: final regression replayed on detached base | 1 expected; 1 pass / 7 fail / 0 skip | base-red.tap; base-red.exit |
| A2: dl 600 node --test --test-concurrency=1 tests/qa/gtr1_trace_triage.test.mjs | 0; 8 pass / 0 fail / 0 skip | final.tap; final.exit |
| A2: same regression with --import ./tests/net/register.mjs | 0; 8 pass / 0 fail / 0 skip | final-preload.tap; final-preload.exit |
| A3: committed-source CLI twice, JSON and Markdown compared | 0; byte-identical | after.json; after-repeat.json; GDD_TRACE-first.md; cmp.json |
| A3: --strict | 1 expected while 11 gaps remain | strict.json; strict.exit |
| A3: explicit --witnesses equals default | 0 | explicit-witnesses-cmp.exit |
| A3: no NO_TEST; rows OK ≥46; no stale witnesses; every gap owned | PASS | audit.json; gap-proof.json |
| A4: all before non-OK checks classified with file:line evidence | 0; 39 entries | triage.json; excerpts.md |
| A5: dl 900 node --test --test-concurrency=1 NX182, NX217, NX228, GTR1 files | 0; 30 pass / 0 fail / 0 skip | regression-trace.tap; regression-trace.exit |
| A5: dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 E10 and NX225 files | 0; 8 pass / 0 fail / 0 skip | regression-census.tap; regression-census.exit |
| A5: dl 300 node tools/ci_brand_grep.mjs | 0; zero hits | brand.log; brand.exit |
| A5: selector --json --no-cache | 0; full=false, 49 files | selection.json; selection.exit |
| A5: selector --run --no-cache | 1; all failures base/env | selected-tests.log; TEST_SELECT.txt; base-comparison.json |
| A6: Provides, scope, brands and whitespace | 0; six allowed files only | audit.json; scope.json; scope.txt; changed-brands.json |
| Final TASK 1–6 / A0–A6 reread and review | PASS | self_review.md |

The focused trace command names tests/qa/nx182_gdd_trace.test.mjs, nx217_gdd_rows.test.mjs, nx228_gdd_trace_stream.test.mjs and gtr1_trace_triage.test.mjs. The census command names tests/e10_hermetic_census.test.mjs and tests/nx225_hermetic_census.test.mjs. Existing regressions and fixtures are unchanged.

The selector used 49 of 1589 files, full=false, and ran exactly twice including selection-only mode. Literal footer:

```text
TEST_SELECT pass=670 fail=17 files=49 ms=890836 skip=10
```

## Selected failures compared with base

Sixteen failed assertions reproduce with matching names, codes, expected/actual values and messages on a clean detached base worktree. Both sides exit 1. Normalization replaces only each worktree's absolute root with the same marker. The seventeenth failure is the shared scratch census race described below. Raw per-run events, complete comparisons and the clean base identity are retained in OUT/base-comparison.json and candidate-*/base-*.jsonl. The detached worktree is removed after comparison.

| Files / failures | Count | Classification / diagnostic |
|---|---|---|
| nx86_mackit_negative_fixture: original consumer and failure/abort/deadline supervisor cases | 4 | base/env: missing Linux prctl |
| g16a_ingestion and nx46_so_release_metadata generation assertions | 2 | base/env: existing content/v2/so16/art.json metadata mismatch |
| i1e_activation detached-grandchild cleanup assertion | 1 | base/env: absent procfs |
| nx07_migration_scope migration 220 and 240 catch-up targets | 2 | base/env: Linux-only supervisor rejects darwin |
| nx48_asset_manifest SHA-256 object-format fixture | 1 | base/env: existing i1_manifest_pin_invalid result |
| nx75_migration_fixture_lifetime startup, acquisition and descendant cases | 4 | base/env: unsupported native supervisor environment |
| pages/build_pages HEAD plan and stubbed dry-run publication guard | 2 | base/env: existing source-context localization refusals |
| pages/build_pages NX106 mixed catalog scratch census | 1 | base/env: concurrent temporary-directory census race |

The ordinary NX106 replay passed on the candidate and failed on the base as another planner directory appeared. Its assertion compares every matching directory in the shared temporary root, including other jobs. A controlled replay on both unchanged trees uses private OUT scratch roots and one concurrent directory created by this session after the initial census. Both fail the same cleanup assertion with exactly the same expected and actual arrays. No production or test source is altered, and no foreign directory is touched. OUT/nx106-race-proof.json records the timing, identities and identical events. The publication guard uses the existing stub_wrangler fixture and dry-run mode.

The I1e failure left its own detached fixture children running. Six exact PIDs across selector, candidate replay and base replay were terminated only after checking their complete ancestry to this session's command shell, the shell's owned output file and each PID's cwd inside this worktree or OUT. OUT/cleanup-receipts.jsonl and cleanup-summary.json retain every pre-signal proof. No foreign process was signalled.

## Scope and commits

Only tools/qa/gdd_trace.mjs, docs/v2/gdd_trace_witnesses.json, docs/v2/gdd_trace_rows.json, docs/v2/GDD_TRACE.md, tests/qa/gtr1_trace_triage.test.mjs and this report change. Runtime, content, server, existing tests, fixtures and KNOWLEDGE.md remain byte-identical to the base. Changed-file brand scanning finds zero hits, and no host path or user name is committed.

The code commit precedes regeneration and the final documentation commit. Both local commits use Vietnamese messages and the requested co-author trailer. No push, deployment, release, installation, paid API or child agent was used. This is static/CPU evidence; it makes no GPU or gameplay-completeness claim.

## GTR1 (2026-11-13)

Append-ready lesson: a missing syntactic writer can represent an equivalent authoritative gate or a forwarded consumer. Preserve the original generic pass, then require explicit producer and test matches for each exception. Informational chapter notices also need bilingual copy and their reader. Keep absent features visible with accountable owners, and flag witnesses that become independent matches after later merges.

STATUS: GO
