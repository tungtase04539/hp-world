# NX184 — QUALITY-8

The weather fix and corrected acceptance barrier are implemented. The mandatory final life2 20/20 load matrix remains incomplete after enforcing a combined ten-minute CPU-load cap. This is a deliverable validation gap, not a base/env exception. The report therefore records NO-GO.

Source SHA and pinned diff base: fcda5958a0339f545bb479ca005f992996956adc. Branch: mac/NX184. Native arm64, Node v24.22.2, 30 available CPUs. Start: 2026-11-12 00:35:08 UTC; feature deadline 02:30:08 UTC; hard deadline 03:05:08 UTC. No attachments, installs, child agents, GPU runs, push or deployment.

## Diagnosis

Class H1: fixture weather predicate mismatch. The base fixture at server/test/life2_http.test.js:15-18 accepted wind >= .25 and precipitation <= .15 without checking the weather state. The real command at server/src/game/life2.js:77 calls kiteSkyOk, whose state check at js/shared/kite.js:27-29 rejects showers and thunderstorm even during a dry transition. The route schedule selection is at server/src/api/life2.js:9-17.

No fix was made until the diagnostic load run and clock sweep completed. The evidence-only copy life2_evidence.test.mjs retains the base flow and adds status/body failure messages; imports resolve to the original worktree. preload.mjs pins only Date.now through --import when requested, records only life2 HTTP responses, and optionally observes route position/weather without changing results. No authentication responses or headers are logged. Raw stdout and stderr are retained in every repeat row.

The unchanged diagnostic copy passed 20/20 under 30 busy-loop sibling processes: stress_base.jsonl. This real-time pass count alone does not exclude the reported flake. The analytical candidate grid covers two real days from 2026-11-12T00:00:00Z at ten game-minute intervals, 3469 points: clock_candidates.json. A frozen regular HTTP grid then covers 2026-11-12T01:13:04.722Z through 2026-11-14T01:13:04.722Z every two real hours, 25 starts. Each start is injected by the same --import preload into a fresh unchanged diagnostic copy. clock_sweep.json and clock-1.jsonl through clock-25.jsonl retain all starts, responses and traces.

Two HTTP starts returned 409 for the first kite request: 2026-11-12T01:13:04.722Z and 2026-11-13T03:13:04.722Z; both returned body.error=kite_weather_required. The other 23 HTTP runs passed. At the first rejected start, the old fixture advances to 1794447844722; the real legacy schedule reports state=showers, wind=0.2521668490110671, precipitation=0.12940329651047489, skyOk=false. The route observes state=active, pending=false, lastAcceptT=1794447844722, x=60, z=80, mode=0 at the same time. These observations identify weather rejection, with no position/session rejection in that failure. v2bus is absent in these baseline runs, so the reproduced mismatch is the predicate, rather than a pho/legacy schedule difference. H2 and H3 were not observed or claimed.

## Change

Only server/test/life2_http.test.js and this report change. The test imports kiteSkyOk and the shared v2 clock, selects pho or the configured legacy schedule exactly as the route does, and finds a valid fixture instant using the canonical predicate. The obsolete wind threshold and worldclock.dayT assignment are removed.

The fixture uses the existing server platformTeleport service to place each player, consumes its real CORRECT packet, sends STATE with that correction epoch, and awaits a matching snapshot with the server validator accepted counter increased exactly once. It also requires pending=false, active state, walking mode, matching position and a fresh accepted timestamp. Every command follows completed server acceptance. No session coordinates, accepted timestamps or validator state are assigned by the test. The teleport service applies its existing target offset; the test follows the returned coordinates and all locations remain within the original activity radii.

The first implementation checked acceptance only after a sequence/epoch snapshot wait. Load exposed an owned fixture bug: server/src/game/sim.js:77 serializes lastSeq=0 before the first STATE, so a real pre-STATE snapshot could complete that wait before acceptance. Three development runs failed the accepted-counter assertion, rather than an HTTP assertion. The corrected predicate includes the accepted-counter condition in the wait itself; the assertion is retained. The first load attempt is preserved in final_load.jsonl and development_load.jsonl, with its source in life2_pre_barrier_fix.test.txt and blob in development_test_blob.txt. It completed 12 runs, nine passing and three failing that new assertion; the aggregate watchdog killed run 13. It is not a successful final-code load validation.

A separate deterministic interleaving holds the first client STATE until the real server has delivered a snapshot with its correction epoch and pre-STATE lastSeq=0. It uses actual WebSocket frames, with no fabricated packet, sleep or retried request. The earlier barrier fails 20/20 at the accepted-counter assertion, and the corrected barrier passes 20/20: barrier_regression.jsonl, barrier_regression_summary.json, interleave.mjs and barrier_regression.mjs. This verifies the correction, while keeping the missing final load matrix explicit.

All original HTTP/result assertions remain in order. The existing 409 for B is additionally checked as gear_required. Status sets are unchanged. There are no fixed sleeps, status retries, skips or removed assertions. Both clients close before app.stop, including failure cleanup.

world_v2_http.test.js and both API files remain untouched. The current world_v2 test is already fixed by NXUe (log:10440); 20-run load evidence is in world_v2_load.jsonl. The corresponding merge in this worktree is 03e62fd1, and docs/NX108_REPORT.md explains the scheduler drain and PONG barriers. No server race was demonstrated, so no API or game fix is authorized or needed.

## Validation

All commands use the supplied dl wrapper: dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }. OUT=/Users/macstudio/hp-world-work/jobs-out/NX184; BASE=fcda5958a0339f545bb479ca005f992996956adc; set -o pipefail. Repeat commands use server as cwd and run one fresh node --test --test-concurrency=1 process per row. Each child has an additional 90-second hard timeout.

| Matrix | Pass | Fail | Evidence |
|---|---:|---:|---|
| Unchanged diagnostic copy, CPU load | 20/20 | 0/20 | stress_base.jsonl |
| Exact base copy, forced clock | 0/20 | 20/20 | base_red.jsonl |
| Fixed life2, same forced clock | 20/20 | 0/20 | final_green.jsonl |
| Life2 development barrier, CPU load; incomplete | 9/13 | 4/13 | final_load.jsonl |
| Unchanged world_v2, CPU load | 20/20 | 0/20 | world_v2_load.jsonl |

The forced condition is clock:1794445984722. The exact base copy was created before code edits with git show "$BASE":server/test/life2_http.test.js > server/test/nx184_base_copy.test.js. Its blob matches 1e888993f9c2e34c9e8fbe40dc9b8e46d3a6e272. base_red.jsonl records 20/20 assertion failures at base line 26, with the first kite response 409/kite_weather_required in every run and no setup failures, timeouts or signals. The same preload/clock condition is used for fixed-test green runs. The temporary base copy is removed before selection and commit; its bytes remain in the output directory.

Commands and process exits:

- dl 1500 node "$OUT/repeat.mjs" --runs 20 --file "$OUT/life2_evidence.test.mjs" --load --trace > "$OUT/stress_base.jsonl" — exit 0.
- dl 1500 node "$OUT/clock_sweep.mjs" > "$OUT/clock_sweep.log" — exit 0; individual HTTP-grid assertion failures remain evidence, not a harness failure.
- dl 1500 node "$OUT/repeat.mjs" --runs 20 --file test/nx184_base_copy.test.js --force clock:1794445984722 --trace > "$OUT/base_red.jsonl" — expected exit 1.
- dl 1500 node "$OUT/repeat.mjs" --runs 20 --file test/life2_http.test.js --force clock:1794445984722 > "$OUT/final_green.jsonl" — exit 0 on the corrected final test.
- dl 1500 node "$OUT/repeat.mjs" --runs 20 --file test/life2_http.test.js --load > "$OUT/final_load.jsonl" — exit 1; incomplete development attempt, not repeated after the correction because the combined load cap was reached.
- dl 1500 node "$OUT/repeat.mjs" --runs 20 --file test/world_v2_http.test.js --load > "$OUT/world_v2_load.jsonl" — exit 0.
- dl 1500 node "$OUT/barrier_regression.mjs" > "$OUT/barrier_regression.log" — exit 0; 20 targeted red and 20 green runs for the additional barrier correction, without busy-loop load.
- dl 300 node --test --test-concurrency=1 test/life2_http.test.js test/world_v2_http.test.js — exit 0; plain.log and plain.exit.
- dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache > "$OUT/selection.json" — selection preflight must have full=false.
- dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache — exit 1; selector.log and selector.exit. Never the full suite.

Literal selector footer:

TEST_SELECT pass=425 fail=3 files=31 ms=1156272 skip=1

Preflight and execution both select 31/1413 files with full=false. The selected life2 test and all other server cases pass. The three selected failures are base/env, verified below; none is used as the NO-GO reason. The one inherited skip is R0_OV not set.

matrix_summary.json contains exact per-group counts, durations, sibling counts, forced conditions, timeouts and signals. load_budget.json records charged aggregate CPU-load wall time 600034 ms against a 600000 ms watchdog, including sibling startup and final reaping. The watchdog stopped the third load group at its remaining allowance; the final stop/reap accounting is 34 ms beyond the watchdog value. All 30 siblings were killed and reaped, and load_processes_after.txt is empty. No further busy-loop load was started. No GPU/browser/renderer/world changes are present; those checks are not applicable.

## Scope and review

git diff --stat "$BASE", git status --porcelain, git diff --check, the per-file brand scan through scanBrandText/brandHits, and all eight source REQUIRES checks are retained in scope.txt and audit.json. Audit state: 8/8 source contracts; 0 brand hits. The external REQUIRES_LOG is the trusted admission gate supplied by dispatch, not a file in this worktree; no marker was synthesized. The real CIFIX28 merge c1d08989 is present in the pinned ancestry.

Selected failures are classified as base/env only after exact bounded comparisons. The extracted base I1e cleanup test has the same blob as the pinned source, with unchanged imported production modules, and fails with the same ENOENT scandir /proc at tools/qa/i1_boot_smoke.mjs:285. Evidence: base_env_i1e.log, base_env_i1e.exit, base-env/i1e_test_blob.txt and base-env/read_only_dependency_diff.txt. The Linux-only census also prevented fixture cleanup; cleanup_i1e.json records termination of only the two parents identified by this job-specific temporary pid-file path and their two children, after the failures were already recorded. No assertion was changed or suppressed. This environment failure is not the reason for NO-GO.

| Selected failure | Base comparison | Classification |
|---|---|---|
| tests/v2/i1e_activation.test.mjs:153, detached-grandchild cleanup | Same extracted base test blob 6604fe97; exit 1, ENOENT scandir /proc at the same production line | base/env |
| tests/pages/build_pages.test.mjs:175, HEAD build plan | Clean pinned-base working tree; same source-context refusals; exit 1 | base/env |
| tests/pages/build_pages.test.mjs:449, guarded deployment CLI fixture | Clean pinned-base working tree; same refused build and expected 2 versus actual 1; exit 1 | base/env |

The bounded exact-base commands are dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='^I1e smoke timeout cleans a real detached grandchild before returning$' "$OUT/base-env/tests/v2/i1e_activation.test.mjs" and dl 660 node "$OUT/compare_base.mjs". The latter reads the two exact case names from base_cases.json and records its complete child argv in base_comparison.json. Its wrapper exits 0 after retaining both expected failing case results. It temporarily restores only the two owned WRITE_SET files to the pinned base, verifies a completely clean git status, runs the two exact Pages cases, and restores/stages both candidate files byte for byte in finally. The test blob 6627ac10 matches the base. base_env_summary.json records identical normalized source-context diagnostic sets: 1583 entries and SHA-256 8ac8fd87cd1b4707ae4a7a0466d096880e8fa5f762319a0c49c759219d4b7297 for both selected and base outputs. Raw output is retained in base_env_pages.log. The deployment case uses the existing dry-run fixture and a stub tool; no real account, deployment or release is used.

The remaining owned gap is the missing final-code 20/20 load result required by TASK 4 and A2. Final self-review maps this as FAIL, even though the exact weather red/green matrix, additional forced-interleaving matrix, world load matrix and plain run pass. Reports in docs/NX184_REPORT.md and the output directory are byte-identical. The final commit contains only WRITE_SET paths, uses a Vietnamese message and the required co-author trailer. No push or deployment is performed.

## NX184 (2026-11-12)

- A schedule sample can already have state=showers while its blended precipitation remains <= .15. A fixture for the kite route must use kiteSkyOk, including state, rather than a precipitation/wind approximation.
- Match the route schedule source: pho plus the shared game clock when v2bus exists; configured dayEpoch/dayLength otherwise. Wall-clock sampling of a different policy can hide or expose flakes.
- A snapshot lastSeq proves STATE processing, not acceptance; sim also emits zero before the first STATE. Include the increased validator accepted counter in the wait predicate alongside the sequence/correction epoch, then assert fresh active position. Use completed production correction/STATE handling instead of assigning live session fields. Close clients before stopping the server.
- A controlled clock grid and a frozen failing point distinguish a time-dependent fixture bug from a two-client transaction race. Keep raw response bodies, red/green counts and the untouched world test evidence.

STATUS: NO-GO: final life2 20/20 load validation incomplete after the combined ten-minute load cap
