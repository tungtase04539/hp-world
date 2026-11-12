# NX217 — Extended GDD conformance rows

Added 36 rows across all 17 requested sections and regenerated the NX182 trace. All 17 inherited rows retain their authored bytes and objects. The two regression files pass together: 18 pass, zero fail, skip or TODO. Selected failures reproduce with identical failure names, error signatures and exits on the clean pinned base.

## Source and task coverage

Source SHA and captured BASE: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Branch: `mac/NX217`; the worktree began clean at the pinned base. Every diff and base comparison uses that SHA.

GDD input: `tests/fixtures/nx20/g5a/GDD.md.gz`; 81797 decompressed bytes; SHA-256 `fc1d86c4721d9e8f3c967d32ff9bba15aa12a282775efe4a1f8d6e9544ac4bb7`. The source was decompressed in memory only. No GDD prose was written to a new file.

1. Appended 36 snake_case rows with unique ids, short English paraphrases, non-null relative consumers and the original row schema. Three absent producer patterns are forward references; three event promises have no confirmed targeting contract and use null producers.
2. Generated `docs/v2/GDD_TRACE.md` with the unchanged CLI and its original format. It still contains the authored venues row. Plain, strict and repeated JSON are byte identical; the repeated Markdown equals the checked-in document.
3. Wrote `tests/qa/nx217_gdd_rows.test.mjs` first. It requires at least 24 additions and coverage of every requested section, unique snake_case ids, portable non-null consumers, schema shape, successful real-tree tracing and valid statuses. It compares normalized nine-word windows from every row string against the decompressed GDD. A synthetic boundary check proves that eight words are allowed and nine words with changed case/punctuation are detected. It never pins a live row to OK or MISSING_PRODUCER.
4. Counts below are computed from OUT/trace.json. The evidence table includes every new row; the ranked table includes every authored MISSING_PRODUCER or NO_TEST row, including inherited rows. In-flight assignments distinguish supplied contracts from unverified overlap.

## Results by section

Total: **53 rows — 35 OK, 18 MISSING_PRODUCER, 0 NO_TEST**. Additions alone: 30 OK, 6 MISSING_PRODUCER, 0 NO_TEST. All 17 requested sections have at least one new row.

| GDD | OK | MISSING_PRODUCER | NO_TEST | Total |
|---|---:|---:|---:|---:|
| §2.2 | 1 | 0 | 0 | 1 |
| §4 | 1 | 1 | 0 | 2 |
| §5 | 1 | 0 | 0 | 1 |
| §5.1 | 1 | 1 | 0 | 2 |
| §5.2 | 2 | 0 | 0 | 2 |
| §5.3 | 2 | 0 | 0 | 2 |
| §6.4 | 2 | 0 | 0 | 2 |
| §6.5 | 2 | 0 | 0 | 2 |
| §7 | 2 | 0 | 0 | 2 |
| §8 | 2 | 0 | 0 | 2 |
| §9.3 | 1 | 4 | 0 | 5 |
| §10.1 | 2 | 0 | 0 | 2 |
| §10.2 | 1 | 4 | 0 | 5 |
| §11 | 3 | 5 | 0 | 8 |
| §12 | 3 | 1 | 0 | 4 |
| §13 | 0 | 1 | 0 | 1 |
| §13.1 | 1 | 0 | 0 | 1 |
| §13.2 | 2 | 0 | 0 | 2 |
| §14 | 1 | 1 | 0 | 2 |
| §15 | 1 | 0 | 0 | 1 |
| §16 | 2 | 0 | 0 | 2 |
| §17 | 2 | 0 | 0 | 2 |

The unchanged generic checker reports 50 checks: 29 OK, 21 MISSING_PRODUCER and 0 NO_TEST. These checks have no authored GDD section, so the ranked GDD table covers the 53 authored rows.

OK means matching static code and test witnesses. It does not certify a complete gameplay path, balance, rendering or every clause of a GDD section.

## Authoring evidence for all additions

Each matched producer/test reference was checked at its first regex match and intersects executable code rather than only a comment or string. The audit verified 60 such references. Consumer literals can intentionally name data keys. Full patterns, first-match excerpts, line numbers and blob ids are retained in `authoring-evidence.json` and `trace.json` under OUT.

| New row | GDD | Consumer | Producer | Test |
|---|---|---|---|---|
| club_lifetime_standing | §13.2 | `server/src/game/club_cups.js:258` | `server/src/game/club_cups.js:255` | `server/test/club_cups.test.js:143` |
| daily_job_income_decay | §2.2 | `js/shared/v2/econ.js:65` | `js/shared/jobs3.js:30` | `tests/v2/econ_targets.test.mjs:19` |
| fish_weight_records | §11 | `server/src/game/so.js:136` | `server/src/game/so.js:136` | `server/test/so_v2.test.js:164` |
| fleet_npc_passive | §5.3 | `server/src/game/fleet.js:98` | `js/shared/v2/fleet.js:103` | `tests/v2/g9_fleet.test.mjs:153` |
| fleet_slot_capacity | §5.3 | `js/shared/v2/fleet.js:133` | `js/shared/v2/fleet.js:184` | `tests/v2/g9_fleet.test.mjs:90` |
| home_display_caps | §5.1 | `js/shared/home.js:184` | `js/shared/home.js:82` | `tests/v2/g7_rules.test.mjs:112` |
| home_photo_binding | §5.1 | `content/v2/furniture.json:12407` | `js/shared/home.js`: absent; forward `\bphotoId\b` | none (no authored witness) |
| home_vote_rules | §13.2 | `server/src/game/rep_boards.js:109` | `js/shared/v2/rep/boards.js:55` | `tests/v2/g17a_rules.test.mjs:41` |
| living_housing_fallback | §6.4 | `js/shared/home.js:36` | `js/shared/v2/own.js:226` | `tests/v2/s1_followup.test.mjs:66` |
| living_played_day_charges | §6.4 | `js/shared/v2/needs/daily_costs.js:111` | `js/shared/v2/own.js:38` | `tests/v2/contracts.test.mjs:98` |
| minor_playtime_budget | §17 | `server/src/game/playtime.js:134` | `js/shared/safety.js:38` | `server/test/shared_safety.test.js:60` |
| needs_food_quality_buff | §12 | `js/shared/v2/needs/daily_costs.js:65` | `js/shared/v2/needs.js:22` | `tests/v2/econ_targets.test.mjs:52` |
| needs_offline_freeze | §12 | `js/shared/v2/needs/daily_costs.js:32` | `js/shared/v2/needs.js:8` | `tests/v2/econ_targets.test.mjs:48` |
| needs_rain_recovery | §12 | `js/shared/v2/needs/daily_costs.js:31` | `js/shared/v2/needs.js`: absent; forward `\brainBenchEnergyMul\b` | none (no authored witness) |
| needs_slowdown | §12 | `js/shared/v2/needs/daily_costs.js:63` | `js/shared/v2/needs.js:15` | `tests/v2/econ_targets.test.mjs:46` |
| night_shift_bonus | §15 | `server/src/game/jobs4/task.js:65` | `js/shared/v2/jobs/rank.js:23` | `tests/v2/i1a_weather.test.mjs:37` |
| passive_till_capacity | §6.5 | `js/shared/v2/shop_sim.js:276` | `js/shared/v2/shop_sim.js:65` | `tests/v2/g8_sim.test.mjs:34` |
| passive_total_cap | §6.5 | `js/shared/v2/services.js:60` | `js/shared/v2/own.js:191` | `tests/v2/contracts.test.mjs:97` |
| photo_album_server | §11 | `server/src/game/so.js:216` | `server/src/game/so_album.js:39` | `server/test/so_v2.test.js:297` |
| server_shift_rescore | §17 | `server/src/game/jobs4/verify.js:12` | `js/shared/v2/jobs/host.js:83` | `tests/v2/g2_host.test.mjs:17` |
| service_pair_limits | §8 | `js/shared/v2/services.js:62` | `js/shared/v2/services.js:10` | `tests/v2/g11_property.test.mjs:106` |
| service_separate_payments | §8 | `js/shared/v2/services.js:70` | `js/shared/v2/services.js:71` | `tests/v2/g11_property.test.mjs:71` |
| shop_counter_quality | §5.2 | `server/src/game/shop4.js:260` | `js/shared/v2/shop_sim.js:84` | `tests/v2/g8_sim.test.mjs:25` |
| shop_inactivity_notices | §5.2 | `server/src/game/shop4_reclaim.js:25` | `server/src/game/v2/notices.js:9` | `server/test/nx100_shop_notices.test.js:200` |
| solo_shared_needs | §16 | `js/v2/solo/needs.js:26` | `js/shared/v2/needs/daily_costs.js:31` | `tests/v2/g10_needs_math.test.mjs:44` |
| solo_wallet_merge | §16 | `js/v2/solo/index.js:28` | `js/v2/solo/migrate.js:66` | `tests/v2/g20_migrate.test.mjs:42` |
| street_bench_recovery | §10.1 | `js/shared/v2/needs/daily_costs.js:23` | `js/shared/v2/needs.js:10` | `tests/v2/g10_needs_math.test.mjs:120` |
| street_event_candle_decor | §10.2 | `content/v2/events.json:371` | none (no authored witness) | none (no authored witness) |
| street_event_job_modifiers | §10.2 | `js/shared/v2/jobs/rank.js:27` | `js/shared/v2/events.js:42` | `tests/v2/g15a_street.test.mjs:25` |
| street_event_shelter | §10.2 | `content/v2/events.json:62` | none (no authored witness) | none (no authored witness) |
| street_event_shop_demand | §10.2 | `content/v2/events.json:63` | `js/shared/v2/shop_sim.js`: absent; forward `\beffects(?:\?\.|\.)shopDemand\b` | none (no authored witness) |
| street_event_taxi_delay | §10.2 | `content/v2/events.json:337` | none (no authored witness) | none (no authored witness) |
| street_transit_fares | §10.1 | `js/v2/transit.js:59` | `js/shared/v2/world/objects.js:49` | `tests/v2/g15a_objects.test.mjs:36` |
| vehicle_stall_state | §7 | `content/v2/fleet_running.json:22` | `js/shared/v2/fleet.js:61` | `tests/v2/g9r_parity.test.mjs:128` |
| vehicle_weak_state | §7 | `content/v2/fleet_running.json:21` | `js/shared/v2/fleet.js:61` | `tests/v2/g9r_parity.test.mjs:128` |
| weekly_cup_schedule | §13.1 | `server/src/game/club_cups.js:59` | `js/shared/v2/cups/rules.js:27` | `tests/v2/g17b_rules.test.mjs:19` |

No matched file:line exists for an absent forward reference or a null reference; those cells explicitly record absence instead of inventing a line. Every new consumer matched the checkout.

## Forward patterns and in-flight work

- NX214: `home_photo_binding` points forward to `photoId` in `js/shared/home.js`, using the symbol supplied in the brief. Existing frame capacity is a separate implemented promise.
- NX216: `needs_rain_recovery` points forward to `rainBenchEnergyMul` in `js/shared/v2/needs.js`, using the supplied Provides name.
- NX208 shop_sim: `street_event_shop_demand` points forward to a code read of `effects.shopDemand` (also accepting optional property access) in `js/shared/v2/shop_sim.js`. The effect field and target module are known; an exact NX208 event Provides contract was not supplied, so package overlap remains an inference. The row never treats content declaration alone as production.
- Forward rows currently have null tests because no exact test filename or callable witness for those future APIs was supplied or present. A producer merge can change the row to NO_TEST automatically; a verified test reference can then complete its evidence. No unavailable test API or filename was invented.
- NX212 phone street news and NX213 camera timer/interface hiding are identified as in-flight work in the brief. They are context for planning; this additive set does not claim to be an exhaustive trace of every promise. Their exact future Provides symbols were not supplied, so no speculative API names were authored.
- NX215 scope/Provides were not included in the brief or checkout. An optional clarification was requested while independent work continued. The taxi delay, event shelter and candle flags have no confirmed target assignment in the available scope information. Their null producer entries reflect that known-contract boundary; check NX215 dispatch before creating overlapping implementation packages. This uncertainty does not change their observed missing runtime readers.

The retained searches in `event-readers.txt` and `event-readers.json` audit exact runtime effect tokens. The shelter audit specifically searched event-effect readers, including `effects.shelter`, rather than accepting unrelated shelter identifiers. The present audio, chess, material and weather shelter code does not read the street-event effect flag.

## Ranked authored gaps

Order favors progression blockers and unscheduled behavior, followed by collection unlocks; known in-flight work is placed last to avoid duplicate planning. Priorities and suggested packages are planning judgments. All listed rows currently have MISSING_PRODUCER; there are no NO_TEST rows.

| Rank | Row | GDD | Status | Consumer evidence | Package idea | In-flight coverage |
|---:|---|---|---|---|---|---|
| 1 | venues | §4 | MISSING_PRODUCER | `server/src/game/jobs4/port.js:137` | Populate authoritative venue ownership in the upper job rank context. | No confirmed target among NX208 and NX212–NX216 |
| 2 | reputation | §13 | MISSING_PRODUCER | `js/shared/v2/story/gates.js:55` | Feed persisted player reputation into authoritative chapter facts. | No confirmed target among the listed packages |
| 3 | meetings | §9.3 | MISSING_PRODUCER | `js/shared/v2/npc.js:66` | Persist meeting invitations and implement the timed NPC encounter. | No confirmed target among the listed packages |
| 4 | tri_ky_shop_helper | §9.3 | MISSING_PRODUCER | `js/shared/v2/npc.js:66` | Recruit eligible close NPCs into paid shop helper slots. | NX208 shop simulation may overlap; relationship recruitment is not confirmed |
| 5 | street_event_taxi_delay | §10.2 | MISSING_PRODUCER | `content/v2/events.json:337` | Apply congestion effects to taxi task duration or route progress. | No confirmed target in supplied scopes; NX215 scope was not supplied |
| 6 | street_event_shelter | §10.2 | MISSING_PRODUCER | `content/v2/events.json:62` | Connect the event shelter flag to affected NPC or shop behavior. | No confirmed target in supplied scopes; NX215 scope was not supplied |
| 7 | street_event_candle_decor | §10.2 | MISSING_PRODUCER | `content/v2/events.json:371` | Drive temporary shop candle visuals from the power cut event. | No confirmed target in supplied scopes; NX215 scope was not supplied |
| 8 | goal_nguoi_hai_phong | §14 | MISSING_PRODUCER | `content/v2/story/ch6.json:27` | Implement the resident goal activated by chapter six. | No confirmed target among the listed packages |
| 9 | tri_ky_personal_item_or_dish | §9.3 | MISSING_PRODUCER | `js/shared/v2/npc.js:66` | Grant an idempotent personal recipe or keepsake at the top relationship tier. | No confirmed target among the listed packages |
| 10 | tri_ky_title | §9.3 | MISSING_PRODUCER | `js/shared/v2/npc.js:66` | Grant the relationship title through authoritative reward state. | No confirmed target among the listed packages |
| 11 | kites_dk04 | §11 | MISSING_PRODUCER | `content/v2/so/dieu.json:69` | Add a purchasable or craftable acquisition path for dk04. | No confirmed target among the listed packages |
| 12 | kites_dk05 | §11 | MISSING_PRODUCER | `content/v2/so/dieu.json:90` | Add a purchasable or craftable acquisition path for dk05. | No confirmed target among the listed packages |
| 13 | kites_dk06 | §11 | MISSING_PRODUCER | `content/v2/so/dieu.json:111` | Add a purchasable or craftable acquisition path for dk06. | No confirmed target among the listed packages |
| 14 | kites_dk07 | §11 | MISSING_PRODUCER | `content/v2/so/dieu.json:132` | Add a purchasable or craftable acquisition path for dk07. | No confirmed target among the listed packages |
| 15 | kites_dk08 | §11 | MISSING_PRODUCER | `content/v2/so/dieu.json:153` | Add a purchasable or craftable acquisition path for dk08. | No confirmed target among the listed packages |
| 16 | street_event_shop_demand | §10.2 | MISSING_PRODUCER | `content/v2/events.json:63` | Read event shopDemand when calculating nearby shop traffic. | NX208 shop_sim overlaps the target module; exact event scope is unconfirmed |
| 17 | home_photo_binding | §5.1 | MISSING_PRODUCER | `content/v2/furniture.json:12407` | Validate and persist a personal album photo reference on placed furniture. | Yes: NX214, supplied photoId contract |
| 18 | needs_rain_recovery | §12 | MISSING_PRODUCER | `js/shared/v2/needs/daily_costs.js:31` | Apply rainBenchEnergyMul to weather affected energy recovery. | Yes: NX216, supplied rainBenchEnergyMul contract |

The 17 inherited rows were preserved even where they have null producer/test references. Their gap labels remain static authoring metadata and should be rechecked when planning future implementation work.

## Commands, exits and acceptance evidence

OUT is `/Users/macstudio/hp-world-work/jobs-out/NX217`. Commands run natively on arm64 macOS, with pipefail enabled for validation shells. `run.py` records argv, deadline, exit, duration and output in `commands.jsonl`; every long command has a deadline. No full suite was run.

| Check / command | Exit | Evidence under OUT |
|---|---:|---|
| Capture HEAD, branch and clean worktree before edits | 0 | base.txt; start.json |
| A1: `rg -n` for all 7 REQUIRES and the REQUIRES_NOT before appending rows | 0 for positive matches; 1 for the required absence | requires.txt; requires.json: 8/8 pass |
| A2, first: `node --test --test-concurrency=1 --test-timeout=600000 tests/qa/nx217_gdd_rows.test.mjs tests/qa/nx182_gdd_trace.test.mjs` | 1, intended | base-red-exact.log; test-first-state.json |
| Same first test with `--test-reporter=tap` | 1, intended | base-red.tap: 17 pass / 1 coverage failure / 0 skip / 0 TODO |
| A2, final: same exact two-file command | 0 | final-exact.log: 18 pass / 0 fail / 0 skip / 0 TODO |
| Same final test with `--test-reporter=tap` | 0 | final.tap; final.tap.exit |
| A3: `node tools/qa/gdd_trace.mjs --json "$OUT/trace.json" --md docs/v2/GDD_TRACE.md` | 0 | trace.json; trace-run.log.exit |
| A3: `node tools/qa/gdd_trace.mjs --strict --json "$OUT/strict.json"` | 1, expected while audit gaps exist | strict.json; strict.exit |
| Repeat plain CLI with JSON and Markdown outputs | 0 | trace-repeat.json; GDD_TRACE.md; determinism.json |
| A4: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache` | 0 | selection.json; selection.json.stderr |
| A4: same selector with `--run --no-cache` | 1 | selected-tests.log; literal footer below |
| Initial comparison harness attempt (defined test-context variable caused recursive-run refusal) | 1; child 0 ran no tests | attempt1-base-comparison.log; attempt1-candidate-0.stderr |
| Bounded exact failing-test comparisons: `node "$OUT/compare_base.mjs"` | 0; child failures retained | base-state.json; base-comparison.json; candidate-*.tap; base-*.tap |
| Initial full-report raw brand scan caught one token in a spelled-out count; prose changed to a numeral | 1, corrected | brand-before-fix.log; brand-before-fix.exit |
| Provides, first-match code evidence, inherited-row preservation and changed-file brands: `node "$OUT/verify.mjs"` | 0 | provides.json; authoring-evidence.json; brands.json; verify.log |
| A5: `git diff --stat "$BASE"`; untracked enumeration; `git diff --check "$BASE"` | 0 | scope.txt; scope.json; scope-check.log |
| Local commit on mac/NX217 with Vietnamese subject and the required co-author trailer | 0 | commit.log; commit.log.exit; final-state.json |
| Final TASK/A1–A5 audit | 0 | self_review.md; self-review.log |

The merge-marker contract belongs to the trusted dispatch admission check described in the job. There is no `final_gate.log` in this worktree. Its contents were not independently claimed or synthesized. The local A1 grep evidence covers the checkout contracts, including the required absence of §12 before this job. Provides verification separately requires §12 to be present afterward.

The first red run completed normally and failed only the NX217 section coverage assertion. NX182 passed all 13 tests on the unchanged production rows. The final run has no failure, skip, cancellation or TODO; no assertion was weakened between red and green.

Selection: 37/1460 files, `full=false`. Literal selector footer:

```text
TEST_SELECT pass=521 fail=13 files=37 ms=778531 skip=10
```

## Selected failures compared with the pinned base

Only the selector-reported failing tests were rerun, using exact anchored name filters inside their five files. The per-file names are recorded in `exactFailureNames` in base-comparison.json. Candidate and base used the same files, filters, preload, group concurrency, test deadlines and reporters. During the base run, the four NX217 files were held under OUT, tracked files restored from the pinned commit and new files removed. HEAD, tracked diff and untracked enumeration all proved a clean base before testing. A finally block restored all four candidate files byte for byte. No branch switch or base-ref mutation was used.

The initial comparison harness attempt set an empty NODE_TEST_CONTEXT variable, which Node treated as a nested test invocation and refused to execute. That attempt is retained and supplies no comparison evidence. The corrected harness deletes the variable before spawning independent runners.

Every compared group has identical exit, pass/fail/skip/TODO counts and per-test failure signatures (name, file, error name/message/code/operator/expected/actual). Full commands and diagnostics are retained in base-comparison.json and TAP artifacts.

| Selected failing file | Classification | Base failure count | Cause |
|---|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | base/pre-existing | 1 | An unchanged external host input in tests/npc5/nk1b.test.mjs lacks its census environment contract. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env | 4 | Linux supervisor / process ownership requirements are unavailable on macOS. |
| `tests/pages/build_pages.test.mjs` | base/pre-existing | 2 | Existing runtime text/signage produces the same source-context refusals on candidate and base. |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env | 2 | Linux supervisor / process ownership requirements are unavailable on macOS. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env | 4 | Linux supervisor / process ownership requirements are unavailable on macOS. |

| Comparison group | Candidate pass / fail / skip / TODO | Base pass / fail / skip / TODO | Exit candidate / base |
|---|---|---|---|
| root+net (register) | 0 / 5 / 0 / 0 | 0 / 5 / 0 / 0 | 1 / 1 |
| v2 | 0 / 6 / 0 / 0 | 0 / 6 / 0 / 0 | 1 / 1 |
| pages+wave7+mapdata | 0 / 2 / 0 / 0 | 0 / 2 / 0 / 0 | 1 / 1 |

The existing Pages login-gate test invokes its fixture stub with a dry-run output directory. Its refusal output is retained; no real publication or account login was performed.

Final classifications are in failure-classification.json. NX75 has three direct Linux-host refusals and one indirect startup-held failure: runTarget enters runProcess, whose Darwin guard rejects before the target can emit its held-startup event. That source chain is recorded with file:line evidence.

The base/env results are inherited host limitations under the supplied Mac test rule. The remaining base/pre-existing failures are listed rather than claimed as fixed. None comes from the NX217 regression or its changed data.

## Provides, scope and brands

All five Provides regexes pass: §12, §10.2 and §17 in the row JSON; venues in generated Markdown; traceRows in the new regression. Their behavior is exercised by section coverage, a real-tree trace of every authored row, CLI output generation, deterministic comparisons and the existing NX182 CLI/strict-mode tests.

The write set contains exactly four files: `docs/v2/gdd_trace_rows.json`, `docs/v2/GDD_TRACE.md`, `tests/qa/nx217_gdd_rows.test.mjs` and `docs/NX217_REPORT.md`. The original 17 rows are object-equal and their source prefix is byte-equal to the base. The report copy under OUT is identical to this file. Changed JavaScript is scanned with repository scanBrandText; JSON and Markdown are scanned conservatively with repository brandHits: zero hits.

Runtime code, content, tracer, NX182 tests/fixtures and KNOWLEDGE.md are unchanged. No installs, downloads, paid API, push, deploy, release, server restart, credentials access, sudo or child agents were used. This is a CPU-only static audit; there is no GPU certification claim.

The scanner inspected 2995 files and 39688344 bytes. Producer/test rows stay within its js/, server/src/, content/v2/, tests/ and server/test/ roots. Per-file and total limits, fixture/generated exclusions and non-followed symlinks remain unchanged. Sources skipped by the tracer remain outside this evidence:

| File | Reason |
|---|---|
| `content/v2/npc_index.json` | FILE_TOO_LARGE |
| `js/buildings_real.js` | GENERATED |
| `js/gfx/kits/plan_core_data.js` | FILE_TOO_LARGE |
| `js/herokit_data.js` | GENERATED |
| `js/mapdata.js` | GENERATED |
| `js/world.js` | FILE_TOO_LARGE |
| `tests/net/traffic_cd12c_outer_mesh.json` | FILE_TOO_LARGE |

The read-only tracer can express these rows without changes. Its reference matcher is textual; the separate authoring audit supplies the comment/string distinction for this snapshot. Future changes may rename symbols or close gaps, so the regression only requires a valid status and leaves the live status set free to change.

## NX217 (2026-11-12)

- Add conformance coverage with a regression that is red for missing sections, then preserve inherited rows while appending new paraphrases. Keep section/schema/paraphrase assertions separate from current gameplay gap labels.
- Record the first matching file:line and inspect code context for every producer/test pattern. A content flag or unrelated identifier is not an implemented event effect.
- Use supplied future API names for forward references. Mark inferred package overlap explicitly and recheck dispatch before scheduling duplicate work; an absent test reference should surface as NO_TEST once its producer arrives.
- Reproduce selected failures on the exact clean pinned base with the same preloads and concurrency. Separate Mac environment failures from the new deliverable, and retain original exit codes and diagnostics.

STATUS: GO
