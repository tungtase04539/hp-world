NX160_TIMING_EVIDENCE: baseline-first=3915 ms; paired baseline=4925 ms; final focused runs=4152/4242 ms; matched mean process CPU reduction=17.01%; unchanged runtimeMs<90000.

NX160 preserves all G11 settlements and properties while reducing test-owned deep-copy calls from 91,327 to 8,356 (90.85%). Every final property step passes the deterministic copy budget, both final full-file runs pass, and complete metrics and representative traces equal the measured baseline. Selected integration retains 18 identical base/env failures; those failures are explicitly preserved below.

## Source and inputs

- Branch: `mac/NYGd`; checkout: `/Users/macstudio/hp-world-work/macq/wt/NYGd`.
- Pinned BASE: `77cdb59e00a3552c144a5d836c38abb27dd05b00`. The stale local noibo ref was never a diff target.
- Packet source anchor: `650d82970c16fa174c973dec3b5bd1255a3d68ce`; all seven read-only source-manifest files match both BASE and packet hashes (`unchanged-sources.json`).
- Input TAR SHA-256: `c298363f5f46e47858a8c6b51ccfe115bb719ed1b8f30e3db4562ef19ffdea76`.
- Adjacent SHA file SHA-256: `4c3124bfc9b7cc325f69ac4f8d11942640b868a9ed658498af04167a93720df0`.
- Original property source SHA-256: `871c70ede8e3b463f19da5548f2eb70a81aa8eddb8a95f3c065fb6b3f67fcf00`.
- INPUT: `/Users/macstudio/hp-world-work/jobs-out/NYGd/scratch/NYGd-in`; EVIDENCE: `/Users/macstudio/hp-world-work/jobs-out/NYGd`.
- The transport checksum was verified before a 34-member listing rejected absolute/traversal paths, links, special files and unexpected roots. Only NYGd-in.tar was extracted, outside the repo, under a 60-second alarm. No evidence archive was unpacked. Packet hash validation and base REQUIRES each exit 0 (`inputs.json`, `requires.json`).
- Dependency provenance: `NOIBO_MERGED G11FUFU 2dfe3b14 04:08` is the verified packet dispatch line. Git independently confirms commit 2dfe3b14 is an ancestor of BASE (`requires-log.json`, `dependency-commit.log`). The literal dispatch line is not a Git subject; its empty Git-message search is retained in `merge-line.log`.
- CLAUDE.md and relevant G0/G11/MIG1/testing lessons in KNOWLEDGE.md were read. KNOWLEDGE.md remains read-only; append-ready lessons are below.

## Implementation and preserved behavior

- `tests/v2/fixtures/nx160/state.mjs` performs a complete object walk, even below frozen parents, with reference tracking for cycles/aliases and explicit non-enumerable/symbol traversal. There is no cross-walk frozen-parent shortcut or certification cache.
- Initial state is frozen after the original random setup. Settlement/replay retain input references, verify full frozen graphs, assert retained input identity, and reject all failures outside the original insufficient_funds/wallet_full/rental_active list. A forbidden mutation mapped to invalid_input therefore fails.
- P1 reuses deeply frozen buyer/case fixtures and seller references. New outer proof objects are frozen, and the same full verifier checks their complete inputs before real settlement. Distinct log and rental arrays remain distinct.
- Collect retains a writable copy: new outer/accounts objects and one counted deep copy of the changing seller account. The retained remainder must pass the full frozen walk before sharing. After wallet/till mutation the entire result is frozen again. The original settlement and earnedPassive remain unchanged.
- Replay still compares the returned fresh state structurally with the retained input and compares the complete payment. No replay output reference identity assertion was introduced.
- The original passive bounds remain; one identical passiveCap result is reused for the two assertions on the same account/day. Tables still load once. Production files, engine copies, economy, owner decisions and UI/world/render files are unchanged. Diag is not applicable.
- Seed 20261105, RNG calls/order, all 2000 sequences, every 24/40-step plan, all 3–5 VN days, six kinds, original titles/diagnostics, P1–P5, pure/persisted buyer/price cases, same-device effects, NPC q=1/q=1.25, ride boundaries, wallet/passive/pair/rental bounds, rollback, replay and collect-earned checks remain. No sampling, skipped cases, TODOs, assertion retries or hardware-dependent timing assertion was added.
- The original start/end clock expressions and runtimeMs<90000 gate remain. Reusable fixtures are prepared inside that existing timed body. The edited property file was normalized to LF after Git flagged CR carriage returns on added lines; the initial failing whitespace log is preserved.

## Baseline, profile and final measurements

Native arm64 macOS, Node v24.22.2, test concurrency 1, file test timeout 120000 ms, command deadline 150 s. `observe.mjs` records monotonic full-file elapsed and process.cpuUsage independently of the existing internal runtimeMs. CPU includes user plus system across the process threads and may exceed elapsed. The outer recorder also retains command elapsed and exit. Capture flush/reporting overhead is outside the child exit observation and remains in outer elapsed.

| Run / artifact | Internal ms | Full-file monotonic ms | CPU user ms | CPU system ms | CPU total ms | Exit |
|---|---:|---:|---:|---:|---:|---:|
| baseline-first.tap | 3915 | 3957.724 | 4201.068 | 100.657 | 4301.725 | 0 |
| baseline-instrumented.tap | 4049 | 4093.094 | 4450.692 | 86.571 | 4537.263 | 0 |
| baseline-control.tap | 4925 | 4977.476 | 5486.905 | 88.421 | 5575.326 | 0 |
| focused-1.tap | 4152 | 4204.071 | 4506.294 | 81.968 | 4588.262 | 0 |
| focused-2.tap | 4242 | 4291.340 | 4582.836 | 82.972 | 4665.808 | 0 |

The first observation is preserved unchanged; it was green, not a local reproduction of historical 91991 ms. `--cpu-prof` captured the executing original property body in `profiles/baseline-first/`. Weighted samples attribute 1302.708 ms (33.93% of body samples) to test-owned clones and 1291.836 ms (33.65%) to production clones; total structuredClone samples are 2594.544 ms. This independently confirms removable test-owned cost on Mac. The packet’s prior laptop 62%/32%/31% profile and roughly 1.5x test-only ceiling are historical estimates, not a promised result.

Exactly TWO final focused full property-file runs were executed, sequentially, after an unprofiled original baseline control. `final-config.json` was recorded before this triplet. The control and both finals use the same observer/capture/register imports, concurrency and deadlines; only source checkout and evidence destinations differ. `final-run-sources.json` confirms identical candidate source hashes throughout and exits 0/0/0. Each final file has four passing tests, zero failures, cancellations, skips or TODOs.

The paired final mean CPU is 4627.035 ms versus 5575.326 ms for the original control, a measured 17.01% reduction. Earlier profiled observations were faster in absolute terms than these later finals; all samples are retained. Profile mode and host/time drift prevent extrapolation from the paired observation to another machine or CI. No CI speedup or CI fix is claimed.

Exact commands and every measurement/test/gate exit are in `commands.jsonl` and `COMMANDS.md`. The first profile used:

```sh
node "$INPUT/run-deadline.mjs" 150 node --cpu-prof --cpu-prof-dir="$EVIDENCE/profiles/baseline-first" --import "$EVIDENCE/observe.mjs" --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/g11_property.test.mjs
```

The control/final command core below was run through the owned command recorder, with LABEL baseline-control/focused-1/focused-2; control cwd is `$EVIDENCE/scratch/baseline`, final cwd is the admitted checkout:

```sh
node "$INPUT/run-deadline.mjs" 150 env NX160_CAPTURE="$EVIDENCE/$LABEL-capture" node --import "$EVIDENCE/observe.mjs" --import "$EVIDENCE/capture.mjs" --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/g11_property.test.mjs
```

The earlier instrumented baseline and nine development property-file runs are separately labeled in the command ledger; all exited 0. They are not the two final runs. Slow traversal/cache variants were discarded, and their timings/profiles remain. An early comparison caught an extra capture event from the omitted-step control after the completed property; capture now excludes that control event. It did not change RNG, settlements or assertions. The first JSON selection guard failed because the recorder combined stderr with JSON stdout; both original outputs are retained, and separated output capture plus the unchanged selector/guard subsequently passed.

## Deterministic regression and equivalence

- Measured original main-body copies: 91,327 over 48,640 steps, with 8,356 collect attempts. No approach-writer total is an assertion oracle.
- The local clone wrapper and exact per-step bound allow zero copies without collect and one writable account copy with collect. `counter-red-final.tap` transplants this same assertion onto the original clone sites: exit 1, ERR_ASSERTION, sequence 0/step 0, actual 3 versus expected 0. This is behavioral red proof, not a missing helper/export.
- Both finals pass this bound at every step with 8,356 copies. Step audit also rejects missing, repeated or reordered plans.
- `regression.tap` exits 0 for `NX160: fixture reuse preserves exact settlements and isolated state`. Both mandatory fake settlers fail through the real verifier: frozen-input mutation becomes rejected invalid_input; frozen outer output with a mutable nested account fails the full walk. Shared mutable fixtures, unsafe collect sharing, cycles/aliases/hidden/symbol keys, a changing accessor, omitted/reordered steps and a forbidden copy all have passing detection controls.
- Seven compact, synthetic recorded cases cover all six settlement kinds plus rollback. They came from the executing pinned original baseline before optimization. The test uses real settleRequest/settleWithOwnerBonus and recorded JSON, with no copied production engine or second full property benchmark as oracle.
- `equivalence.json` exits 0: complete metrics JSON equals the original except runtimeMs, all request/outcome event ordering matches, and 568 full step traces from sequences 0/1/2/13/17/50/1999 match exactly, including requests, payments, input/output states, receipts, replay and collect states.
- Complete request/outcome digest: `a1c0eb30f82c56c66942da41054592985bdd7ffea3317f6e6b620db736c0e4f7`.
- Exact trace digest: `bf187f8c76c2de655c9f9feccf57038d0769b3cb95ecfb99af1f959dfb027a7f`.

Complete equal metrics, excluding runtimeMs:

```json
{"seed":20261105,"sequences":2000,"stepsPerSequence":"24 or 40","minVnDays":3,"maxVnDays":5,"settlements":41775,"replays":10331,"collects":8274,"maxSellerToNpcRatio":{"eat":1.2,"ride":1.1,"repair":1,"photo":1,"tour":1,"fleet_rental":1}}
```

Original owner bonuses remain +20% food/+10% ride above the 1.25 quality cap with existing caps/room/rounding. At q=1.25 the original tests still assert NPC 39583, food 47499 and ride 43541. NX84 port-income work is separate.

## Required selected integration and base/env evidence

Inputs and REQUIRES passed before work. Post-edit selection and its guard passed with full=false, pinned BASE, 39/1387 selected files and G11 included (`selection.json`, `selection-guard.json`). No full suite or expanded test set was run. The packet and explicitly required native selectors have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` (`selector-hashes.json`). Both required paths were executed under 1800 s deadlines with concurrency 1 and test-timeout 150000.

`selected.log`, exit 1; additional full G11 integration run runtimeMs=3720 (all metrics equal except runtimeMs):

```text
TEST_SELECT pass=349 fail=18 files=39 ms=601248 skip=10
```

`selected-native.log`, exit 1; additional full G11 integration run runtimeMs=3710 (all metrics equal except runtimeMs):

```text
TEST_SELECT pass=349 fail=18 files=39 ms=593109 skip=10
```

Neither selector was killed or cancelled, and both literal TEST_SELECT lines are complete. The 18 selected failures remain failures, classified base/env by the binding Mac rule. `base-env-comparison.json` exits 0 and compares both runs against pinned BASE: all 18 test names, full messages and assertion values are identical after replacing only checkout-root prefixes and CR characters.

| Selected file | Existing failures | Base/env cause |
|---|---:|---|
| tests/e10_hermetic_census.test.mjs | 1 | Existing ungated host-path census entries in two unrelated files |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl unavailable on darwin |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | Linux prctl unavailable on darwin |
| tests/pages/build_pages.test.mjs | 2 | Existing release source-context refusals and the same stubbed guard assertion |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Explicit Linux /proc/prctl host requirement |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux supervisor requirement and its dependent startup-hold assertion |

Only these already-selected failing tests were compared on BASE. `base-env-root-v2.tap` exits 1 with 16 identical failures; `base-env-pages.tap` proves the HEAD-plan failure. Its first CLI check used a symlinked entry that did not execute the main guard and is explicitly not counted as matching evidence. The unchanged CLI entry was then materialized from pinned Git bytes; `base-env-pages-cli.tap` exits 1 with the identical remaining assertion. This correction and the first output are preserved in `base-cli-correction.json`. No failures were retried to obtain green, and no timeout/cancellation is called green or an assertion flake.

## Contracts, scope and completion

FINAL_GATE: PASS — 14 REQUIRES, 3 Provides, 3 original titles, 4 changed-file brand scans and 4 allowed files; contracts/scope/brands exit 0 and diff --check exit 0. The staged diff contains exactly four WRITE_SET files; see diff-stat.txt.

The final intended write set is exactly four files: `tests/v2/g11_property.test.mjs`, `tests/v2/fixtures/nx160/state.mjs`, `tests/v2/fixtures/nx160/settlements.json`, and this report. Pre-final contracts, Provides, original titles, changed-file brand parsing and scope all pass. The final diff/stat and report scan are recorded after staging, including the new files. All other files are read-only; no economy, generated content, package/config, CI, live state, render or owner-facing API change is present.

`self_review.md` maps every acceptance item to commands, exits and evidence. `commit.json` records the resulting implementation commit after committing the report, avoiding a self-referential commit hash in this file. The native status copy is byte-identical to this report. Work stayed in the admitted checkout and owned evidence/scratch. No push, deploy, release, server restart, browser, install/download, credential-home access or child agent was used. The configured Git hooks are outside admitted paths, so the commit uses an empty owned hook directory and disables signing for that command only; all required checks already ran and no Git/CI configuration is written.

## Contention facts and proposed next CI action

The SHA-verified contention-facts.md/contention.json describe 34 mirrored runs. Concurrency 8 lasted through 433f29fb3 at 2026-11-10 05:37Z; concurrency 16 began at f849c84a7 at 14:53Z. imageId changed at the same switch, c14a9349… to 18762ad2…. G11 medians were 9508 ms (14 runs) versus 23628.5 ms (20 runs). Within concurrency 16 and the later image, G11 drifted from about 18–24 s to 118558/94741 ms, then 49854 ms. Historical internal 91991 ms and 115891 ms are CI observations, not Mac red proof. These correlations do not isolate concurrency as the cause.

Non-live proposal: the orchestrator should capture post-merge Linux CI on the resulting source, recording imageId, concurrency and load. Hold image/host constant when comparing concurrency 8 and 16, and consider a serialOnly G11 lane if contention persists. Preserve the 2000-sequence 90 s assertion and bounded outer lifetimes. CI_CONCURRENCY, serialOnly and host changes belong to the orchestrator; none was applied here. Post-merge CI remains the proof of any CI-fix claim.

## Append-ready lessons

- A frozen parent is not evidence that nested objects are frozen. Test-owned verification must walk the complete graph; forbidden mutation must remain distinguishable from an allowed settlement failure.
- An immutable input reference can replace a deep snapshot only after full frozen verification. Replay output still needs deep structural/payment equality; its reference is fresh.
- Collect can copy its writable account path while sharing a verified frozen remainder. Keep log/rental containers distinct and prove prior-state isolation with negative controls.
- Count copies per deterministic action before optimization, transplant the same bound to original sites for red proof, and compare complete metrics plus exact step traces. Do not turn observed totals or hardware speed into test thresholds.
- Frozen-walk bookkeeping can consume the saved cloning cost. Retain first samples and discarded measurements, record CPU independently of elapsed, and use a predeclared matched configuration for final pairs.
- A symlinked ESM CLI may miss its main-entry guard. Materialize the unchanged pinned entry when proving a base failure, and retain any invalid first comparison explicitly.
- Concurrency/image changes and later within-concurrency drift are confounded. Native passes and local headroom do not establish a CI fix.

STATUS: GO
