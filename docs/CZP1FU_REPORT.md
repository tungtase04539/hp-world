# CZP1FU — classifier speed

Pinned BASE: `6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a`, the CZP1 merge.
Pre-CZP1 classifier: its first parent, `dca2e681ced61daac69584470e6bcc69097ea852`.
Branch: `mac/CZP1FU`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CZP1FU`.
Native macOS arm64, Node 24.22.2. No installs, network fetches, push or deployment.

The final classifier meets the 15% target: classification is 8.2% slower than
pre-CZP1, and `planBuild` is 14.3% faster. Both are about 36% faster than merged
CZP1. Findings and complete results remain byte-identical. All required gates
are satisfied; every selected failure is reproduced on pinned BASE.

## Changes and boundaries

Only the classifier and this report change:

- Cache lexical definitions, including misses, by AST node and requested name
  after binding collection. Cached binding objects still reflect mutation.
- Cache parameter positions, pure-return summaries and ordered container
  operations per function, retaining distinct inputs for each call site.
- Snapshot arguments with persistent binding frames. Use a bounded recursion
  stack with push/pop in `finally`, avoiding recursive map/set/array copies.
- Index writes by container identity, retaining write order and empty-identity
  semantics. Discovery updates the index when each write is added.
- Reuse immutable leaf values, resolved container summaries, member leaves and
  origin sets. Literal-tree reuse is keyed by depth and charges its exact
  original work to both budgets. Near a limit, use the original evaluation
  path. Trees with references, calls or functions do not earn this reuse.

The parser still runs once per supplied JavaScript source. All limits remain,
including depth 14, 128 contexts, 4,096 flow operations and 4,000,000-operation
file/discovery worklists. Branches, spreads, cycles, mutated containers,
exported callers and unsupported consumers retain their refusals. No policy
or allowlist changes.

## Performance

`perf.json` records every sample, source hash, milliseconds and maxRSS.
`prepare.py` uses `git show` to extract the pre-CZP1 classifier into E, outside
the repo. All versions retain the same installed parser. Builder copies adapt
only import/URL anchoring to choose a classifier while retaining the original
dependencies and policies. `planBuild` reads the pinned commit with a fixed
date; it does not build or publish a site.

Each sample uses a fresh Node process. Module imports and corpus loading are
outside the timer. Classifier milliseconds sum individual `classifySourceText`
calls; `wallMs` additionally includes serialization/hashing. Plan milliseconds
time `planBuild`. MaxRSS covers the whole process, in KiB. The first historical
pair overlapped profiling and was repeated; superseded samples and the first
optimization attempt remain under `initial-attempt/`. The host is shared;
all three samples are retained.

| Operation | Pre-CZP1 median ms | Merged CZP1 median ms | Final median ms | Final vs pre |
|---|---:|---:|---:|---:|
| All 4,929 source classifications | 32,339.4 | 54,986.8 | 34,988.1 | +8.2% |
| `planBuild` | 56,252.9 | 75,304.0 | 48,230.5 | -14.3% |

| Operation / version | Run ms: 1 / 2 / 3 | Median maxRSS KiB | Peak maxRSS KiB |
|---|---|---:|---:|
| Classifier / pre | 36,509.1 / 32,009.8 / 32,339.4 | 1,098,032 | 1,276,128 |
| Classifier / merged | 51,865.5 / 54,986.8 / 56,899.2 | 1,532,384 | 1,577,728 |
| Classifier / final | 34,988.1 / 36,011.5 / 32,232.2 | 1,721,872 | 1,949,760 |
| Plan / pre | 55,984.4 / 66,666.1 / 56,252.9 | 1,703,408 | 1,728,016 |
| Plan / merged | 67,932.2 / 75,304.0 / 75,357.4 | 1,251,520 | 1,676,032 |
| Plan / final | 48,230.5 / 49,187.8 / 43,691.0 | 1,652,880 | 1,670,144 |

Classification improves 36.4% against merged CZP1; planning improves 36.0%.
Cached metadata increases the classifier's measured peak RSS by 23.6% against
merged CZP1. Plan peak RSS is essentially unchanged. These are process peaks,
not retained-heap measurements.

`baseline.cpuprofile` and `candidate.cpuprofile` use `node --cpu-prof`; their
runs are excluded from medians. Their summaries identify repeated value
creation/evaluation, lexical lookup and complete container-write filtering.
The final diagnostic corpus pass takes 31,874 ms. Intermediate profiles and
focused comparisons remain in `next-*` and `quickbench-*.log`.

## Equivalence

`inventory.json` and `corpus.json` cover all 4,929 tracked JavaScript/HTML
inputs at pinned BASE, including files omitted from the sparse checkout.
Git blobs supply identical inputs and public-place catalogues. Source modules
are parsed, never executed. Findings retain Git path order and the original
per-file error/unknown-sign order, without normalization or sorting.

`equiv.json` records six matching outputs per operation: three BASE and three
final runs.

| Output | Count | Bytes | SHA-256 |
|---|---:|---:|---|
| `(file,line,col,reason)` findings | 1,042 | 90,972 | `c4ae2d298736557f2c074872523f9495ca1746fc5a5ba0ebf3f7376c5e89f761` |
| Complete classifier results | 4,929 files | streamed | `8e22706729ad9828a5af7fb19c1a3410695368b08506ade831819bbbfcb83750` |
| Complete plan error list | 1,036 | 85,287 | `e06ba5a915ac099d56e28b112f1057f14da19b57d6678b60a4913bf50a1a3ff3` |

Complete-result equality also covers records, signs, origins, sinks, HTML
scripts and states. The modified classifier's current source is an additional
identical input to both versions (`changed-source-equiv.json`). Final source
SHA-256: `42f7bbac968f9fcbb8ca754a6d62cf8be3c70c767b6dd002a5137039eb93fa02`.

## Acceptance and regression

The required export and original CZP1 test are present. Existing tests stay
unchanged. `gates.json` records commands, directories and exits.

| Gate | Result |
|---|---|
| A1: CZP1, plain `node --test` | 50/50, three runs |
| A1: CZP1, with `--import ./tests/net/register.mjs` | 50/50, three runs |
| A2: NX17 + NX17F, `--test-concurrency=1` | 18/18 on final and detached pinned BASE |
| A2: HUD, with register | 7/7 on final and detached pinned BASE |
| New regression, plain and preloaded | 2/2 in each mode |
| Synthetic full-result comparisons | 116/116 identical |
| Budget-boundary comparisons | 192/192 identical |
| A3 corpus and plan equivalence | byte-identical |
| Performance target | both operations within 15% of pre-CZP1 |

The NX17/HUD failures anticipated by the task are absent on both sides of this
Mac comparison; this patch is not credited with fixing them.

The new `E/czp1fu_lookup_regression.test.mjs` self-loads the register first and
dynamically imports the real classifier. It checks 96 separate concrete local
call results while observing actual lexical-scope reads. BASE genuinely fails:
one scope is read 581 times against one allowed; final reads it once. Its other
case checks file isolation and unknown flows. The test stays in E because the
WRITE_SET permits no test-file changes. See `regression-base.tap` and final
plain/preloaded TAP files.

`differential.json` covers defaults, closures, cycles, spreads, exports, depths
through 24 and the 128-context boundary. `budget_equiv.json` compares real
production limits plus lower-budget copies in E to exercise fallback at
file/flow boundaries. Production limits are never changed for these probes.

## Selected regressions

Required command, bounded by the evidence runner:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a --run --no-cache --serial /Users/macstudio/hp-world-work/jobs-out/CZP1FU/selection-serial.json --test-timeout 600000
```

Selection is 414/1,630 files, `full=no`. Root/v2/pages concurrency is 1, other
client concurrency 2, server concurrency 6. Existing selected browser tests
run headless through their normal harness and Mac preload. Own new gates and
regressions are Node-only. No GPU performance claim or full-suite run.

```text
TEST_SELECT pass=3897 fail=28 files=414 ms=2282938 skip=8
```

All 28 failures across 17 files match detached pinned BASE and are classified
`base/env`. No deliverable regression remains. The final graph selects exactly
the same 414 files after the final code/report edits (`selection-final.json`).

| Failing file | Failures | Classification |
|---|---:|---|
| `tests/cityx_traffic_data.test.mjs` | 1 | base/env: inherited data assertion |
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env: Linux `/proc` discovery |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 2 | base/env: inherited child assertion and fixture |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: Linux process fixture |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux supervisor admission |
| `tests/v2/sevb_shelter.test.mjs` | 1 | base/env: historical diff text gate |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: unchanged release refusal |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env: unchanged release refusal |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env: scratch/barrier and interruption fixtures |
| `tests/schools/sc03_build.test.mjs` | 3 | base/env: inherited geometry assertions |
| `server/test/i1a_economy.test.js` | 1 | base/env: fixture admission |
| `server/test/i1e_internal.test.js` | 1 | base/env: `/proc/self/task/<PID>/children` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: process fixtures |
| `server/test/nx170_actor_gate.test.js` | 1 | base/env: inherited census |
| `server/test/nx196_platform_gate.test.js` | 1 | base/env: inherited census |
| `server/test/nx197_social_gate.test.js` | 1 | base/env: inherited census |
| `server/test/nx203_safety_routes.test.js` | 1 | base/env: inherited census |

`selected-comparison.json` retains both sides' failure names, source locations,
error types/messages and actual/expected values. `selected-normalization.json`
documents normalization of checkout/temp paths and the numeric Linux task ID.
For NX83 only, compare its structured fixture diagnostics while excluding
run metadata (`pid`, `durationMs`, timing-dependent `tapSha256`) and nested
scratch IDs. Its issue lists, verdicts, exit fields, command, output structure
and assertion suffix remain significant and match. Raw transcripts remain
unaltered. Top-level test durations and stack frames are not compared.

The initial NX83 normalizer failed after both complete four-test transcripts
had been captured (three failures, zero cancellations on each side). Saved
diagnostics were reconciled without rerunning or changing the tests; that row
explicitly marks exit 1 as inferred from completed TAP. The I1e server mismatch
was solely its numeric `/proc/self/task/` ID. Neither discrepancy is hidden as
a changed assertion. Corpus/plan byte equivalence uses no normalization.

Linux `/proc` discovery can reject after launching children and leave polling
timers alive. Every cleanup signal checks current ancestry and cwd inside
this worktree/E; later cleanup records also verify process start times.
Original failed assertions are retained; see `cleanup-*.json` and
`selected-comparisons/*.cleanup.json`.

## Scope

Incidental: none. No tests, content, policies, allowlists, builder, dependencies
or knowledge files change. Commit scope is the two WRITE_SET files on
`mac/CZP1FU`, with the required Vietnamese message and co-author trailer.
The final commit ID is recorded in `E/commit.txt`.

STATUS: GO
