# NX216 — weather and light survival

Source SHA: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. Branch: `mac/NX216`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX216`.

NX216 PROPOSAL rainBenchEnergyMul 0.8, sunnyTeaEnergyMul 1.5, sunnyKinds clear, sunnyHours 6-18

## Implementation

1. Added the proposed weather policy and its metadata to `needs.json`. The strict envelope accepts absent weather and validates every nested field, known weather kinds and an increasing integer hour pair.
2. Shared math scales positive rainy bench recovery and sunny tea from the table. Frozen `needsWeatherFlags` normalizes job weather and applies the half-open daylight window; unknown weather, missing policy and nonfinite hours produce false flags. Invalid boolean flags are rejected.
3. Observations own each interval's rain, including the previous observation after a persisted watermark. Consumption passes trusted sunshine. Flags do not enter returned or persisted needs state.
4. Server registration binds one weather provider, enriches both the context and RAM observer through the same helper, and samples sunshine inside each effect. Solo reads raw weather from its context and holds the preceding interval's rain in a closure, updated after successful transactions. State and receipt intent shapes stay compatible; offline elapsed time stays frozen.
5. Added shared/solo and real migrated server regressions before changing production. Tests cover rates, daylight edges, validation, interval switching, fallback, drink subscriptions, replay and exact server/solo `needsView` parity.

## Validation

The required exact commands, their exit codes and full outputs are retained in the evidence directory. Every test command has an outer wall-clock timeout; the full suite was not run.

| Check | Result | Evidence |
| --- | --- | --- |
| A1: 14 REQUIRES and one REQUIRES_NOT | PASS, 15/15 on unchanged source | `requires.txt` |
| A2: new tests against unchanged production | Expected exit 1, 11 behavioral failures, one pass, no skip/TODO | `tests-first-base-red.tap`, `base-red.tap` |
| A2: final new tests | Exit 0, 12 pass, zero fail/skip/TODO | `final.tap` |
| A3: six named gameplay/contract files | Exit 0, 45 pass, zero fail/skip/TODO | `guards.tap` |
| A3: route census | Exit 0, 11 pass, zero fail/skip/TODO | `route-census.tap` |
| A3: i18n CI | Raw exit 1 on candidate and base; same inherited finding, zero task growth (base/env) | `i18n.log`, `i18n-base.log`, `i18n-ratchet.log`, `inherited-i18n-verified.log` |
| A4: selector JSON and selected run | JSON exit 0; run exit 1; 42 base/env counts, 5 resolved cases, zero unresolved | `selection.json`, `selected.log`, `comparison-resolution.json`, `classification-final.log` |
| A5: scope, Provides and brands | Exit 0: 11 allowed files, 7/7 Provides, zero brand hits, caller edit 1 line, no source drift | `final-audit.log`, `audit-results.json`, `scope.txt` |

The initial regression proof has only the two new test files in the worktree. The final regression files were also replayed against pinned production and remained red for missing behavior. One test oracle was corrected to compare hunger across equal observation partitions, preserving strict equality and avoiding a floating-point partition difference. No existing assertions or fixture rows were changed.

The i18n ratchet fails on an existing finding in unchanged `js/lm/index.js` (reviewed count 3, actual 4). The pinned base fails for the same reason. Full diagnostics match after ignoring source line shifts in `solo/needs.js`; `i18n-output.diff` contains only those shifts. The base/env exception follows the Mac host rule; the baseline and unrelated source remain untouched.

Exact required commands:

```sh
node --test --test-concurrency=1 --test-timeout=900000 tests/v2/nx216_needs_weather.test.mjs server/test/nx216_needs_weather.test.js
node --test --test-concurrency=1 tests/v2/g10_owner10.test.mjs tests/v2/g10_needs_math.test.mjs tests/v2/contracts.test.mjs tests/v2/i1c_solo.test.mjs tests/v2/s1_followup.test.mjs server/test/needs_v2.test.js
node --test --test-concurrency=1 --test-timeout=600000 server/test/nx102_route_census.test.js
node tools/check_i18n_js.mjs --ci
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache
```

Command arrays, timeouts, elapsed times and exits are retained beside each output as `.json`/`.exit` files. The selector JSON output is `selection.json`; `full` is false and 624 of 1,461 files were selected.

```text
TEST_SELECT pass=6874 fail=47 files=624 ms=5479796 skip=20
```

The 47 selector counts consist of 46 individual failures and a DOM parent aggregate. Bounded base controls and a fixed two-pair comparison account for 42 as base/env. The other 5 are resolved: both NX112 cohort cases pass after committing the candidate, both native origin cases pass on base and committed candidate after lease contention clears, and the 1280 px night DOM case passes on both sides. No gameplay assertion, threshold or fixture was changed. `comparison-resolution.json` maps every count to its evidence and has zero unresolved entries.

| Files / checks | Disposition |
| --- | --- |
| `server/test/i1a_economy.test.js`, `i1e_internal.test.js`; `tests/nx86_mackit_negative_fixture.test.mjs`; V2 `i1e_activation`, `nx75_migration_fixture_lifetime`, `nx76_phone_fixture_ownership` | 19 base/env counts: unavailable host paths and process-supervision facilities |
| `tests/e10_hermetic_census.test.mjs`, `tests/i18n/nx131_js_scan.test.mjs` | 2 base/env counts: unchanged host-input census and i18n ratchet |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 base/env counts: existing migration/history fixture failures |
| Pages `build_pages`, `glb_parts`, `nx83_release_fixture_lifetime` | 6 base/env counts: existing content refusals and fixture event barriers |
| Server `nx140_gateway_seq_fuzz`, `nx143_event_relationship`, `nxzcap_port_room` | 11 base/env counts: fault replay / child memory cap, service responses and warning-count expectations |
| V2 `g17b_cups_tab_dom` | 2 base/env counts including its aggregate; 1 resolved transient snapshot case |
| Server `nx112_u18_cohort` | 2 resolved source-versus-HEAD preconditions; both real cohort/reconciliation cases pass on committed sources |
| V2 `fixtures/nxjc/rendered` | 2 resolved lease-contention cases; both committed-candidate native checks pass |

The initial whole-file DOM base control passed 96/96. Subsequent fixed pairs varied in which SVG geometry snapshots failed: candidate 93 pass/3 fail and 92/4; base 93/3 and 94/2. Both sides reject the same flag-off SVG extent assertion, including the same 390 px night case. All outcomes are retained in `paired-results.json`; no timing or comparison margin was added. A child-name filter alone does not exercise this parent, so the classification uses the whole-file controls.

The committed-source command has 2 cohort passes and one inherited child-memory failure. Its raw aggregate exit remains 1 in `candidate-committed-source.tap`; the successful cohort cases are recorded individually. The native follow-up is 2/2 with zero fail/skip/TODO in `candidate-origin.tap`.

One Linux-only smoke cleanup fixture left two idle Node descendants after reporting failure. Only their verified descendants were stopped; the failure remained in the selector result. The matching bounded base replay uses the same cleanup after that test has already reported failure. Evidence is `selector-fixture-cleanup.json` and the corresponding replay `.cleanup.json`.

All bounded replay commands, working directories and exits are in `base-replay-plan.json`, `base-replays.json` and each replay's `.json`/`.exit`. The initial comparison wrapper exited 1 while the follow-ups were unresolved; `classification-final.log` exits 0 after resolving them. Raw replay details are preserved in `base-comparison-raw.json`.

## Provides

`provides.log` and the final audit check every required regex. Behavior is covered by `final.tap` and the named guards:

| Provide | Behavior |
| --- | --- |
| `NEEDS_WEATHER_VERSION = 1` | Export asserted as 1 |
| `needsWeatherFlags` | Frozen function/result; known/unknown weather, policy overrides and hour edges 6, 17.99, 18 |
| `rainBenchEnergyMul` | Exact factor, positive bench only, unchanged other modes and hunger |
| `sunnyTeaEnergyMul` | Table-driven gain, cap, aliases and unchanged night/cloudy/unknown cases |
| JSON `rainBenchEnergyMul: 0.8` | Exact proposal-object equality and strict validation |
| JSON `status: PROPOSAL` | Exact proposal-object equality and required nested text |
| Solo caller `weather:game.weather?.current` | Exact caller plumbing, I1c integration guards and strict raw-weather solo/server parity |

## Numbers from shared functions

`numbers.log` evaluates the shipped table through `evaluateNeeds`, `drinkTea` and `needsWeatherFlags`.

| Scenario | Energy gain | Real minutes from 0 to 100 |
| --- | ---: | ---: |
| Dry bench | 5/min | 20 |
| Rainy bench | 4/min | 25 |
| Clear day tea, game hour 12 | 22.5 | — |
| Clear night tea, game hour 0 | 15 | — |
| Cloudy day tea, game hour 12 | 15 | — |

## Scope and limits

Only the eight allowed production files, two new regression files and this report are changed. The solo integration edit is one caller context line. No incidental fixture edits, database changes, route/event additions, UI changes, quality/pay changes or new Vietnamese JavaScript literals were introduced. Final scope, whitespace and brand checks pass; all added JavaScript is ASCII and contains no SVG text. The implementation/test files were frozen at 09:22 UTC, before the feature stop, and match `frozen-sources.json` after every base-control restoration. Subsequent edits are report-only.

There is no raincoat item, so rainy bench rest always uses the proposed factor. Needs owns an I1 weather instance when no provider is injected; it uses the same deterministic schedule as jobs. Unresolved or failed weather sampling keeps base behavior. No GPU performance or visual-quality certification is claimed. No push, deployment, release, external messaging or paid API was performed.

## NX216 (2026-11-12)

- Weather is an observation fact: integrate rain from the sample that starts an interval, including the sample preceding a persisted timestamp. Keep that fact out of durable needs state.
- Derive sunshine inside the trusted consumption effect and exclude it from receipt intent, so a retry preserves the original result when weather changes.
- Optional rule blocks need all nested fields required when present, plus explicit cross-field range validation. Test the absent block against legacy arithmetic exactly.
- Capture tests that compare worktree sources with Git blobs need committed candidate sources. Preserve the original selector result and use bounded committed-source follow-ups instead of changing their assertions.

STATUS: GO
