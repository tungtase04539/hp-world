# NX167 — OPS3 memory lane planner

Source/base SHA: `4c58e16e17da549110219462b060181ced63661f`; branch: `mac/NX167`.
Input tar SHA-256: `6416e9bb5eecf58420a5a1f62fc5fd57b03700adf877ed10b9998a32efd85797`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX167/`.

## Implementation

OPS3 now owns a byte-identical copy of the NX89 pure planner, reads `CI_MEMORY_MB` as `CI_MEMORY_MIB` (default 5120), and plans both local and remote runs through the same memory caps. A request of 16/4/2 at 5120 MiB becomes 4/4/2, with serial work at one lane. The uploaded plan carries `memoryMiB` and `memoryLanes`; Docker memory and swap arguments read that plan. The runner validates incoming budgets and reapplies the caps before running phases in normal/server/browser/serial order. Defaults of the injected `runFile`/`exit` and fixture seams retain the production IO paths.

The resource classifier, parsers, classify/cycle logic, groups, bisect/CIFIX handling and remote transport protocol are unchanged. The phaseD runner and its tests, NX89 fixture files and telemetry remain read-only; the new test reads phaseD source without importing its module.

## Inputs and replay

A0 verified the adjacent tar digest, rejected absolute/traversal/link entries, extracted the single `NX167-in/` directory into the evidence directory, and verified all eight manifest hashes and sizes. Evidence: `input-tar-verification.txt`, `manifest-verification.txt`.

The committed builder regenerates both trimmed fixtures from the verified attachment. Entries retain only id/code/signal/why/ms/failures, plus derived `timedOut:true` for SIGKILL at or after the 900-second deadline. Failure fields are restricted to those the resource classifier reads, with long original assertion strings bounded to 4096 characters. All 129 failed rows retain the same classification as their untrimmed source. Hash provenance is embedded in each fixture; `replay-provenance.json` records byte-identical regeneration and zero classification differences.

| Run | Failed rows | Historical rerun ids | OOM among rerun ids | Ordinary among rerun ids | Difference from spec |
| --- | ---: | ---: | ---: | ---: | --- |
| 40289c8 | 62 | 37 | 30 | 7 | None; differing ids: [] |
| 74072bc | 67 | 40 | 31 | 9 | None; differing ids: [] |

`tests/j12b_spots.test.mjs` remains ordinary. `tests/gfx_xb2c_health.test.mjs` becomes TIMEOUT from the restored deadline evidence, and is absent from the historical rerun ids. The cycle replay retains all failed rows, treats failures outside the historical rerun set as previously known, and supplies passing controls to avoid the mass-failure threshold. It asserts a single serial resource rerun, logs every measured OOM id under `CI_OOM`, and admits only the 7/9 ordinary ids to `CI_FLAKY`. Full failed-row OOM totals are 42/43, with one TIMEOUT each; those totals include known failures outside the historical rerun set.

## Validation

All commands ran with `set -o pipefail`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NX167`, `INPUT=$OUT/NX167-in` and a disposable `TMPDIR=$OUT/tmp`. Every long command had an outer timeout. Node's default reporter emitted text, so TAP evidence was also captured with explicit `--test-reporter=tap`.

| Gate | Command | Exit and evidence |
| --- | --- | --- |
| Fixture build | `timeout 30s node tests/fixtures/nx167/build.mjs "$INPUT"` | 0; `fixture-build.txt`; JSON sizes 116258 / 120907 bytes |
| A2 before implementation | `timeout 900s node --test --test-concurrency=1 --test-timeout=600000 jobs-out/OPS3/nx167_lanes.test.mjs jobs-out/OPS3/noibo_ci.resource.test.mjs` | 1; 14 pass / 6 fail, all six missing the planner; `base-red.default.txt`; initial explicit TAP run: `base-red.initial.tap` |
| A2 after implementation | Same two-file command, plus `--test-reporter=tap` for TAP capture | 0; 20 pass / 0 fail / 0 skip; `final.tap` |
| A3 runner regression | `timeout 1500s node --test --test-concurrency=1 --test-timeout=900000 jobs-out/OPS3/noibo_ci.next.test.mjs jobs-out/OPS3/noibo_ci.resource.test.mjs phaseD/noibo_ci.test.mjs` | 0; 72 pass / 0 fail / 0 skip; `regression.tap` |
| A4 selection | `timeout 240s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache` | 0; full=false, 38/1412 files; `test-select.json` |
| A4 selected run | `timeout 6000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache` | 1; 397 pass / 20 base/env fail / 10 skip, zero unclassified failures; `test-select-run.log` |
| A5 final integrity | `timeout 30s node "$OUT/verify_final.mjs"` | 0; `final-verification.json`; five Provides, read-only files, protected runtime, write set, whitespace and brand checks |

Literal selector footer (also retained in `TEST_SELECT.txt`):

```text
TEST_SELECT pass=397 fail=20 files=38 ms=972293 skip=10
```

After strengthening the incoming-plan assertions, the exact final test bytes were also run against a pinned-base OPS3 copy under `$OUT/base-red-final` with the A2 command and `--test-reporter=tap`: 14 pass / 6 missing-planner failures again (`base-red.tap`). `base-red-final-source-hashes.json` proves that these final test bytes match the delivered files and that the control runtime came from the captured base. The earlier before-edit red artifacts remain preserved.

Existing counts remain 23 OPS3 transport tests and 35 phaseD tests. The resource file adds exactly the three requested planner contracts (11 to 14); the new NX167 file has six tests. The new tests also exercise invalid environment/incoming budgets, 1100/8192 MiB plans, re-clamping oversized incoming requests and phase order. Source isolation and every Provides expression pass (`provides-and-integrity.txt`).

| Provides expression | File | Behavior evidence |
| --- | --- | --- |
| `export function planMemoryLanes\(` | `jobs-out/OPS3/noibo_ci.next.mjs` | Byte identity, nine request/budget combinations, invalid-input NX89 contract |
| `CI_MEMORY_MIB` | Same runtime | Environment budgets 1100/5120/8192 and invalid values |
| `memoryLanes` | Same runtime | Local fixture plan, remote uploaded plan and actual runner pools |
| `memory planner validates budgets and clamps requests 1/8/16 independently` | `jobs-out/OPS3/noibo_ci.resource.test.mjs` | Contract executes against OPS3; 14/14 resource tests pass |
| `planMemoryLanes` | `jobs-out/OPS3/nx167_lanes.test.mjs` | New test exercises the OPS3 export; six new tests pass |

The following NX89 contracts were absent from the OPS3 names list and remain outside this port:

- `container fake IO preserves inspect-before-rm and RUNFILE-after-rm on every exit`
- `failed docker run clears absent RUNFILE and permits the next container`
- `failed removal retains RUNFILE for an existing or unknown container`
- `stale absent containers clear RUNFILE while unknown and unowned containers retain it`
- `live stale remote cleanup retains ownership and recovery evidence`

The new memory-argument test uses owned fake process IO and invokes no container engine. All 7 changed files have zero introduced brand findings; the runtime has one unchanged base finding in a legacy server-abbreviation comment (`brand-check.json`). No unrelated comment or CIFIX code was altered to suppress it.

Bounded exact-test comparisons on the pinned base reproduce all 20 selected failures below. These are `base/env`, with the same test names and failure signatures; no assertions or environment guards were weakened. Commands, patterns and exits are preserved in `base-comparison-commands.md`; individual TAP files are `base-env-root.tap`, `base-env-v2.tap`, `base-env-nx75.tap` and `base-env-pages.tap`. `timeout 30s python3 "$OUT/compare_base.py"` exits 0 and records all comparisons in `base-env-comparison.json`, including identical Pages source-context diagnostic sets. No full suite was run.

| Selected file | Cases | Matching base failure |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Existing `tests/npc5/nk1b.test.mjs` host-path census finding |
| `tests/e3b_buildings.test.mjs` | 1 | Missing `audit/herokit_keep_v1.json` |
| `tests/j12b_spots.test.mjs` | 1 | Same checked-in generator output hash mismatch |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Missing Linux `prctl` symbol |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | Missing Linux `prctl` symbol |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux supervisor rejects platform `darwin` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor rejection and migration-startup wait assertion |
| `tests/pages/build_pages.test.mjs` | 2 | Identical existing release source-context errors; login-path test uses a local stub and dry-run |

## Dependency admission and remaining gaps

All 12 source REQUIRES/REQUIRES_NOT checks passed against the captured base (`base-contracts.txt`). Base history includes the actual merges `19ba163d` (NXUaF) and `40289c84` (CIFIX26). The contract assigns REQUIRES_LOG admission to trusted depsd before this job is admitted. The raw `final_gate.log` is not supplied in the archive and is absent from both known local paths, so local attempts are recorded as MISS in `base-contracts.txt`. This job relies on the stated trusted admission check; it does not independently certify the log markers, infer their exact text from Git history, or synthesize them.

Host follow-up: promote this OPS3 runner to live CI and VPS2, then prune `knownFailing` using a real host run. No promotion, container execution, SSH, push, deployment or release occurred in this job.

No required deliverable test remains failing. Native host memory peaks and a real container/remote run were outside this job's authorized validation; the lane budgets remain engineering limits. The existing container/RUNFILE contracts listed above remain a host follow-up scope decision.

## NX167 (2026-11-12)

- A remote concurrency request must pass through the same memory planner as local runs. In a 5120 MiB envelope with 1024 MiB reserved, independent phase caps are 4 normal, 4 server and 2 browser lanes; serial reruns stay at one lane. These are engineering budgets, not measured per-file peak memory.
- A self-contained uploaded runner must own the planner and carry its budget in plan.json through to both Docker limits and runner pools. Protect the duplicate pure function with a text drift test while keeping the telemetry runner import contract intact.
- Historical summaries can omit deadline flags. Reconstruct `timedOut` from recorded SIGKILL and duration/deadline evidence before resource classification; a successful serial rerun does not erase resource evidence or make the original OOM a flaky code failure.

STATUS: GO
