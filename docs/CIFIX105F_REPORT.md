# CIFIX105F / CIFIX105FB — platform-independent outside-tree identity

GO using the task’s Docker-unavailable fallback: native and portable-pow
inputs now produce identical canonical T1/T3 hashes, with integer-only hash
inputs and measured nonzero rounding margins. All 10 targeted cases pass in
each mode; the selector’s 12 failures reproduce on the pinned base.

Pinned base: `8870591ecdaf0713b3014f2e1ea01595e4980a78`.
Branch: `mac/CIFIX105FB`. Evidence E:
`/Users/macstudio/hp-world-work/jobs-out/CIFIX105FB`.
This report supersedes the original Mac-only CIFIX105 GO claim.

## Prerequisite and scope

`git merge --no-ff fix/CIFIX105` returned “Already up to date”: that local
ref was still `eb1f3e8ab...`, whereas `mac/CIFIX105` held the completed
`ad31751b7` change. Merged `mac/CIFIX105` into this job's branch with
`--no-ff`; did not move another job's branch. The prerequisite merge adds
its original metadata oracle correction, regression, baseline and report.
Per-worktree `core.worktree` is pinned to this checkout; shared config is
unchanged. No installs, network fetches, assets, runtime, tools/ai, push or
deployment changes.

## Cause and correction

The old census hashed `JSON.stringify` of raw numeric records. Node v24.22.2
uses `--use-std-math-pow` by default. Tree sizing evaluates `u ** 1.25`
(`js/trees.js:2391`), with results propagating into crown dimensions and
fit transforms. Native and `--no-use-std-math-pow` census runs on the same
Mac change 1,662 numeric fields at T1 and 1,644 at T3; the maximum absolute
deltas are 8.881784197001252e-15 and 7.105427357601002e-15. First changed
field: outside record 19 `sxz`, 0.8129763171396911 → 0.8129763171396909.
Coordinates, order, count and discrete species remain identical in that
comparison. Raw hashes differ, establishing math-library sensitivity
without changing source, key insertion order, or locale.

`tools/qa/centralstrip/tree_hash.mjs` now hashes versioned canonical UTF-8
JSON: `["centralstrip-outside-trees/1",10000,records]`. Each record is a
list of key/value pairs sorted by UTF-16 code units, without locale calls.
Every numeric field becomes `Math.round(value * 10000)`, a safe integer.
Length precision is 0.0001 m (0.1 mm), maximum rounding error 0.05 mm;
angles, scales and other numbers use 0.0001 of their original units.
Negative zero becomes zero; non-finite/unsafe numbers fail. Field presence
and scalar types remain hashed. Only the pre-existing timing field `ms`
is excluded. The outer list preserves publication order so tree-order
mutations still fail. Runtime records remain untouched.

`tree_hash.mjs:7` defines the canonical payload; `world_fixture.mjs:7,38`
wires it into the census. `baseline.json:8,59` holds the new digests;
`tests/lm/cifix105_oracles.test.mjs:120,130` adds the regression cases and
`KNOWLEDGE.md:2610` records the rule in §8e.

`world_fixture.mjs` uses this hash for outsideTrees only; traffic and other
census outputs retain their existing checks. Regenerated exactly the T1/T3
hashes in baseline.json and documented the algorithm. Both counts remain
7,346; all cost caps, protected palms, traffic and updaters remain fixed.
The original integration test is unchanged.

## Platform comparison

Abbreviations below are prefixes; full new hashes follow the table.
“Unavailable” is not a claim of a successful Linux run.

| Platform / evidence | Legacy raw T1 / T3 | Canonical T1 / T3 | Count per tier |
|---|---|---|---:|
| Mac native arm64, Node 24.22.2 | bd06ebfa… / aa9e71c0… | 52296913… / a2e4084b… | 7346 |
| Mac native, portable pow flag | d6132a01… / 598fa9af… | 52296913… / a2e4084b… | 7346 |
| Linux-container hp-box:3 on this host | Unavailable: Docker daemon socket absent | Not run; fallback proof below | — |
| Linux CI raw attachment, historical | b2bd4135… / 077a2226… | Not present in supplied logs | 7346 |
| Windows historical, task finding | 1f13f508… / 02fe6399… | Not run | 7346 |

New T1: `52296913717b731aaca0fee369f783711ffbe66b0ede9f61518a20a79f69df2a`.
New T3: `a2e4084b51ed21e79572059a875779449dfbe4701494eeca4e4c280c6c4f7290`.
Both math implementations produce these same hashes.

CI attachment `logs/tests_centralstrip_integration.test.mjs.log:146,325`
contains full raw hashes:
T1 `b2bd4135f87d120996a9dd81cf25b82a6bba72af146b41d47d908ab967a2a8a9`,
T3 `077a222639b2ff6bfbe57975437051e9e4f319a572fdfb8e1fa497031d1e10b3`.
The log supplies diagnostics and the final digest, not all 7,346 hash-input
records, so those legacy CI hashes cannot be reconstructed/normalised from
the attachment alone. The portable-pow run is a controlled Mac diagnostic,
not a Linux run. A fresh canonical Linux/Windows measurement is not claimed.

## Docker-unavailable fallback and rounding margins

`timeout 20 docker version --format '{{json .Server}}'` failed because the
configured local Docker daemon socket does not exist. The task explicitly
permits integer-only canonicalisation plus a margin analysis in this case.
`E/hash-audit.mjs` rechecks saved full input records, serialises the exact
canonical inputs and verifies every numeric node is a safe integer:

| Measurement | T1 | T3 |
|---|---:|---:|
| Numeric nodes including schema scale | 323808 | 323824 |
| Largest integer in hash input | 10000000000000 | 10000000000000 |
| Smallest coordinate distance to a half-step boundary | 1.9322149455547333e-9 m | same |
| Smallest distance for any numeric field | 1.3565258996095509e-10 units | same |
| All-field margin / observed portable-pow max delta | 15273.12384 | 19091.4048 |

The nearest coordinate is outside record 258, x=-218.3225500019322;
nearest half-step -218.32255. The nearest numeric field is record 5571,
Rf=2.7804500001356525; nearest half-step 2.78045. Subtracting a conservative
multiplication-rounding allowance gives lower bounds 1.9321664682103717e-9
and 1.356519725770333e-10 respectively. No measured value sits on a rounding
boundary at the selected 0.1 mm precision. A 1 mm quantum was rejected
because x=-271.6955 is exactly on its half-step boundary (record 84). These margins describe these inputs, not a proof for arbitrary
future world changes. The minimum relative margin across all numeric fields
is 225.18 × Number.EPSILON × abs(value), including the large distance sentinel.

Adding +1e-11 or -1e-11 to every numeric input, adding either sign of
64 × Number.EPSILON × max(1,abs(value)) to each input, and reversing every
record's key insertion order all preserve each canonical hash. The payload contains
only schema/key strings and integer numeric values below 2^53, so its JSON
number formatting and SHA-256 input do not depend on floating-point decimal
formatting or host locale after quantisation. Exact inputs and results:
`native-T{1,3}.json`, `portable-pow-T{1,3}.json`,
`canonical-input-T{1,3}.json`, `hash-audit.json` and associated logs.

An additional artificial stress advances every Math.hypot return by one ulp
before world generation. It also changes discrete facade-fit decisions and
a distance sentinel; canonical hashes correctly differ. This is a damage
control, not a simulated Linux certificate. Its unfiltered evidence remains
in `hypot-next-up-T{1,3}.json`. No baseline derives from that stress.

## Tests and before/after counts

Direct task gates run only the three task files. The mandatory regression
selector and its selected-failure base comparisons are recorded below. Every long command has a timeout. Before means the pinned base plus the required CIFIX105 merge, before
this fix round. The fails-on-base cases separately use the exact pinned
base census. All new test
code remains in tests/lm/cifix105_oracles.test.mjs, whose first statement
self-loads the register and whose repo imports are dynamic.

| Check | Before (pass/fail/skip) | After (pass/fail/skip) |
|---|---:|---:|
| centralstrip_integration, each file invocation | 2/0/0 on Mac | 2/0/0 plain and preload |
| cifix105_oracles | 4/0/0 on Mac | 6/0/0 plain and preload |
| cifix93_profile_budget | 2/0/0 | 2/0/0 plain and preload |
| New CIFIX105F cases against exact pinned-base census | 0/2/0 plain and preload | included in 6/0/0 above |
| Three allowed files combined | 8/0/0 | 10/0/0 in each mode |

New controls require last-ulp/key-order stability, negative-zero/timing
stability, retained 0.2 mm changes to position/height/other numeric fields,
field-presence sensitivity, and rejection of NaN/infinity/unsafe integers.
Existing real-world controls still reject height/position/order/count and
all four cost-cap mutations. No existing test assertion was removed or
loosened. Original metadata controls remain intact.

Fails-on-base uses a sparse Git archive of the exact pinned base's census,
fixture and Node register/loader, plus only the new test file, under
E/pinned-base-regression. Both failures are the intended assertions
(different hashes; missing RangeError), not import/setup failures. Logs:
`pinned-base-regression-{plain,preload}.log`. Archive files match Git blobs.
Candidate logs: `after-allowed-{plain,preload}.log`.
Before log: `before-allowed.log`. The two new cases were also first run
against the unmodified prerequisite census, 0/2/0 in both modes.

Commands (from checkout unless an absolute path is shown):

```sh
CIFIX105_E=/Users/macstudio/hp-world-work/jobs-out/CIFIX105FB
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_integration.test.mjs tests/lm/cifix105_oracles.test.mjs tests/lm/cifix93_profile_budget.test.mjs
timeout 1200 node --test --test-concurrency=1 tests/centralstrip_integration.test.mjs tests/lm/cifix105_oracles.test.mjs tests/lm/cifix93_profile_budget.test.mjs
timeout 600 node --test --test-concurrency=1 --test-name-pattern=CIFIX105F "$CIFIX105_E"/pinned-base-regression/tests/lm/cifix105_oracles.test.mjs
# Repeat the base regression with --import "$CIFIX105_E"/pinned-base-regression/tests/net/register.mjs.
# For each tier 1 and 3, capture native and portable-pow inputs:
timeout 600 env HP_TIER=1 node "$CIFIX105_E"/capture-trees.mjs "$CIFIX105_E"/native-T1.json
timeout 600 env HP_TIER=1 node --no-use-std-math-pow "$CIFIX105_E"/capture-trees.mjs "$CIFIX105_E"/portable-pow-T1.json
timeout 60 node "$CIFIX105_E"/hash-audit.mjs
```

CIFIX93 costs retain T3 raw/flames/total=303847/1056/304903 and
T1=132551/562/133113, below 340000/142000. Before/after values are identical.
The actual full-world census also remains identical before/after apart
from the outside-tree digest (`E/before-after-counts.json`):

| Tier | Outside / all trees | Vegetation tris / calls | Scene tris / calls | Updaters |
|---|---:|---:|---:|---:|
| T1 | 7346 / 8496 | 4624966 / 22 | 31002923 / 4866 | 18 |
| T3 | 7346 / 8496 | 9953125 / 22 | 39025628 / 5478 | 18 |

Traffic remains 83 signals, zero duplicate IDs and 61 road-marking meshes;
all traffic digests and protected palms still pass the original exact
comparisons. The larger historical vegetation/scene caps are unchanged.

## Test oracles updated

CIFIX105F changes only baseline.json:8 (T1) and :59 (T3) outsideTrees hashes from
bd06ebfa… / aa9e71c0… to 52296913… / a2e4084b…, plus algorithm documentation.
This is expressly required by CIFIX105F finding 1 (platform-independent
canonical hash, regenerate both baselines). Count-only acceptance is not
used. Added regression cases strengthen the census contract.

The prerequisite merge also brings the original CIFIX105 metadata expected
object correction in tests/lm/cifix93_profile_budget.test.mjs:66:
`before.info` → `{...before.info,frontage:29,columnHeight:12.3-3.6,columns:4}`
for nhahat only. Authority: CENTRALSTRIP K7 in attached culprit.diff,
which publishes those existing dimensions. No further edit to that file
is made in this fix round. The predecessor's full historical proof is
retained in Git at ad31751b7:docs/CIFIX105_REPORT.md.

## Regression selector

```sh
timeout 6600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8870591ecdaf0713b3014f2e1ea01595e4980a78 --run --test-timeout 180000
```

`TEST_SELECT_INFO base=8870591ecdaf0713b3014f2e1ea01595e4980a78 changed=9 selected=92/1894 full=no graph_ms=516 parsed=5379 reparsed=0`

`TEST_SELECT pass=1153 fail=12 files=91 ms=1052302 skip=18`

Exit 1. Complete log: `E/test-select.log`; exit file: `test-select.exit`.
All 12 failures reproduce on the exact pinned base, as detailed below.
No task-owned failure; no full suite. The 92 selected files include the
provided `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` quarantine
(`/proc`, base/env, WDMAC), leaving 91 executed files. Reporter skip=18 means
17 existing skips plus one existing todo; no skip was added. Initial slot
wait was 1 ms. Final preview still selects exactly the same 92 files with
full=false: `selector-final-preview.json`.

| Group | Pass | Fail | Skip/todo |
|---|---:|---:|---:|
| root + net | 222 | 4 | 3 |
| V2 | 159 | 7 | 0 |
| pages | 237 | 1 | 0 |
| other | 507 | 0 | 15 |
| server | 28 | 0 | 0 |

| Failing file / count | Exact pinned-base comparison | Classification |
|---|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs / 4 | 2/4/0; same Python `prctl` symbol unavailable, `base-nx86.log` | base/env |
| tests/v2/i1e_activation.test.mjs / 1 | Same `ENOENT scandir /proc`, `base-v2-env.log` | base/env |
| tests/v2/nx07_migration_scope.test.mjs / 2 | Same `unsupported platform: darwin`, same base V2 log | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs / 4 | Same held-startup assertion after 35 s plus three unsupported-Darwin errors, same base V2 log | base/env |
| tests/pages/build_pages.test.mjs:263 / 1 | 0/1/0 for the exact selected failing case: `assets/art/cde/D_portrait_man_ga.webp`, bytes 10650 !== 42648 on both trees, `base-build-pages.log` | base/pre-existing asset provenance; outside this task |

The base V2 comparison totals 13/7/0 over its three files. The comparison
checkout is a local/shared clone at exactly the pinned base under
E/selector-base, with audit/assets working directories omitted; all Git
objects remain available. It links only the provided server/tools/qa
node_modules, with no install/fetch. Byte-identity of the failing tests,
relevant cleanup helpers and CDE provenance manifest is recorded alongside
the matching failures in `base-env-comparison.json`. The asset assertion
reads Git blobs, so omitting its working directory does not cause it.
No asset, provenance record, test expectation or outside-scope code was edited.

Base comparison commands (cwd E/selector-base):

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout 600 node --test --test-concurrency=1 --test-name-pattern='kế hoạch dựng từ HEAD' tests/pages/build_pages.test.mjs
```

The I1e detached-child cleanup test failed on `/proc` in both candidate and
the exact pinned base, then left its own infinite fixture alive. After
recording the identical original failures, stopped only the four fixture
PIDs created by these two runs (4649,4648,6052,6051), grandchild first.
Immediately before each SIGTERM, verified its expected parent, full
ancestry to this job's shell 80826, and cwd inside this worktree or E.
No process group or test runner was signalled. Both runners then resumed.
Ownership and signal evidence: `owned-process-tree.json` and
`owned-fixture-cleanup.jsonl`. No other job's process or files were touched.

The selector's existing browser tests were run headlessly as selected:
`tests/v2/fixtures/nxjc/rendered.test.mjs` passes both cases;
`NXJ_ORIGIN phase=after pass=true rows=15` is in the selector log. Its
existing runner acquires gpulock and launches headless Chromium with Metal
(`tools/qa/nxj_origin_viewports.mjs:452,455`). Direct task gates remain Node-only.

Syntax checks for tree_hash/world_fixture/cifix105_oracles and final
`git diff --check` pass. The GO uses the task's explicit Docker-unavailable
integer/margin alternative; it does not claim a fresh Linux run. Both
measured math implementations have identical new hashes, and every
selected failure is independently reproduced on the pinned base.

## Incidental

None.

STATUS: GO
