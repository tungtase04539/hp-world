# NQCOLLIDE6 - Stair landing collision fix

Pinned integration base: `54d210c19fb966d39e2cbbb269c08a30d0cc8dd7`.
Historical collision comparison: `57cb59fe3c602c21d1eb1fe8c75a18487340520d`.
Branch: `mac/NQCOLLIDE6`.

Runtime fix commit: `7fac25f466d5b16301cb1754d5fff4075d796780`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6`.

The stair trap is fixed with player solids retained. Both complete safety
gates exit 0, the zero-margin sweep has no stuck or rescued states, and all
12 native S8/S9 edge/centre routes complete without jams or rescues.

## Runtime fix

The upper-flight under-stair solid extended into the body disc of a player on
the adjacent return flight. At the reported S9 lower-tread pose
`(-207.09, 3.899583333333333, 310.66)`, 30 production frames toward the landing
advance 0 m on the pinned integration head and 1.5 m after the fix, with zero
rescues. The same movement advances 1.5 m on the historical comparison base.

Only the NQCOLLIDE3 under-flight block in `js/lm/thptnq_campus.js` changes at
runtime. Upper-flight guards are split by tread and their tops are capped
0.45 m below the corresponding adjacent lower-flight tread. The cap includes
the neighbouring risers reached by the 0.45 m player disc. Lower-flight guards
retain their original sloping underside and full footprint. The S8/S9 landing
pockets and the S9 inner ground pocket retain their original data.

This preserves ground-side blocking while clearing the legitimate tread
volume, including the movement code's old/new foot-height checks. There is no
change to movement, rescue, safe-point selection, mesh buffers, camera,
salute, content or UI. `js/main.js` remains 1,798 lines. KNOWLEDGE.md is an
append without rewriting existing bytes. Scope evidence is in
[scope-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/scope-proof.json)
and the exact runtime patch is in
[NQCOLLIDE6_RUNTIME.patch](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/NQCOLLIDE6_RUNTIME.patch).

## New stair gate

`collision_stairs.mjs` uses the production movement functions extracted by the
existing audit harness. It covers all 18 stair/landing surfaces: S1, S2, S6,
S7, S8, S9, both J/A3 steps, D3 steps, the D9 ramp and Y5 step/platform.
The 0.10 m lattice includes exact width endpoints, tread endpoints and the
body-radius wall lines. Eligibility is based on tread support and existing
physical walls/shells; the new under-stair solids cannot exclude their own
failing seeds.

Every eligible point tries eight directions for 30 production frames. Each of
the 11 stair groups also receives 20 seeded random walks of 2,000 frames.
Confinement previews use the actual collision/slide result, reject only moves
outside that stair's domain and record every rescue as a failure. A stopped
random walk gets another full eight-direction check. Reports retain all
stuck states, rescue-only states and every rescued direction.

Schema 5 makes `--require-safe` reject missing or shortened sweeps, stuck
states, rescues, escaped random walks, failed ground guards or incomplete
native stair evidence. The original graph, reverse-reachability, wall, rescue,
room, boundary and non-campus gates remain required. Merge checks remain
required when `--merge-proof` is supplied.

| Tree | Lattice points | All-direction immobile | Rescue-only starts | Rescued directional trials |
|---|---:|---:|---:|---:|
| Historical `57cb59fe3` | 22,938 | 0 | 0 | 0 |
| Integration `54d210c19` | 22,938 | 0 | 255 | 2,040 |
| Fixed implementation | 22,938 | 0 | 0 | 0 |

The head's 255 rescue-only starts split into S2 lower: 116, S8 lower: 71 and
S9 lower: 68. Every coordinate is retained in
[head-rescue-only-points.csv](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/head-rescue-only-points.csv)
and every directional endpoint/hit is in
[stairs-head-verified.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/stairs-head-verified.json).
The two exact supplied poses and all eight production directions on all three
trees are recorded in
[reported-pose-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/reported-pose-proof.json).
On this pinned head the reported S9 pose has some retreat directions; the
landing-directed jam is reproduced. No all-eight-directions immobility is
claimed for that exact pose.

## Final safety gate

Both the original complete gate plus the new stair proof, and the extended
merged-runtime gate, exit **0**. The extended gate reads the corrected
boundary receipt and the final fixed-runtime stair/merge receipts. All native
runtime hashes match the committed implementation.

| Measurement | Final result |
|---|---:|
| Base gate nodes | 171,860 |
| Branch gate nodes / all standable nodes | 119,497 / 119,497 |
| Removed nodes, including closed shell interiors | 52,363 |
| Raw removed public-by-zone nodes | 3,272 |
| Public removals without allowed geometric witnesses | 0 |
| Standable disconnected nodes | 0 |
| One-way nodes | 0 |
| Baked safe points passing on base and branch | 597/597 |
| Upper wall probes, 180 production frames each | 12/12 blocked |
| Additional wall pressure samples across 12 block/floor groups | 75/75 pass |
| S2/S8/S9 up and down, production movement | 6/6 pass |
| Atomic rescue, 20 ground + 20 D7 upper + 20 D8 upper | 60/60 pass |
| Original room-entry/exit eligible lattice poses | 3,405/3,405 pass |
| Non-campus control traces | 3/3 byte-identical, 960 total frames |
| Zero-margin stair lattice | 22,938 points, 0 stuck, 0 rescues |
| Random walks | 11 groups x 20 x 2,000 frames, 0 stuck/rescues/escapes |
| Ground-side low-clearance guards | 1,208/1,208 blocked; no pop-up |
| Native S8/S9 inner/centre/outer, up/down | 12/12, 0 jams, 0 rescues |

The graph retains the original 0.25 m spacing, 0.44 m radius and 1 m boundary
apron. The new stair sweep uses the production 0.45 m radius. Historical and
fixed sweeps execute 5,952,800 and 6,103,040 production frames respectively,
including extra checks when random walks pause against walls. Geometry buffers
are unchanged. The existing occupied flagpole centre exception retains its
approach nodes; J1/D6 and drum lanes remain connected.

Room-pose counts are d1: 688, L1: 1,606 and L2: 1,111. Invalid saved room
poses still recover as intended; the separate legal native L1/L2 exits require
zero rescues. Gate logs, full zone data and command exits:
[final-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/final-audit.json),
[final-audit.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/final-audit.log),
[final-original-gate.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/final-original-gate.json),
[gate-runs.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/gate-runs.json).
Raw byte-identical non-campus traces:
[control-traces/comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/control-traces/comparison.json).

## Native evidence

All captures use the repository gpulock CLI, ephemeral loopback ports,
headless Chrome, TIER 1 and `ANGLE Metal Renderer: Apple M5 Ultra`. After the
initial placement, stair routes use held keyboard input and the production
pointer-steering listener. Inner-edge, centre and outer-wall lines run both
up and down S8 and S9. The full tour additionally covers S2, both upper
verandas, L1/L2, J1 in both directions to D6, bike shed, drum and boundary lane.

The historical edge tour passes 12/12; the pinned integration head jams on
S8 inner up/down and S9 inner up/down (8/12 complete). All comparison captures
have zero page/HTTP errors. Receipt and screenshots:
[historical](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-base-stairs/capture.json),
[integration head](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-stairs-final/capture.json).

The stair-only steering tolerance is 0.04 m. The ordinary tour retains its
0.18 m tolerance. The latter cut a corner across the existing 0.24 m gap
between flights, triggering cliff protection on downward routes on both the
historical base and fixed tree. The corrected steering follows the same
zero-margin line without skipping that waypoint. Failed diagnostic attempts
are retained separately and do not count as passing evidence.

The final boundary capture initially completed and closed its browser/server
but retained an imported timer. The CLI now exits after its awaited cleanup
and saved receipt. Only its owned literal PID 74985 was stopped after fresh
ancestry/cwd/start-time checks:
[boundary-timer-ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/boundary-timer-ownership.json).
The boundary run is repeated with the corrected CLI.

The corrected boundary command exits 0. Its receipt is installed at
`native-final/boundary/capture.json` and verified by the final extended gate.
An intervening attempt timed out waiting for the shared GPU child lease;
it produced no accepted receipt and changed no game code or shared lock.
Native command history and hash checks:
[native-final-runs.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-runs.json),
[native-evidence-summary.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-evidence-summary.json).

| Hash-verified receipt | Coverage | Page / HTTP errors |
|---|---|---:|
| [native-base](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-base/capture.json) | Historical full tour | 0 / 0 |
| [native-base/boundary](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-base/boundary/capture.json) | Historical boundary walk | 0 / 0 |
| [native-base-stairs](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-base-stairs/capture.json) | Historical 12 edge/centre stair routes | 0 / 0 |
| [native-head-walls](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-walls/capture.json) | Integration head wall comparison | 0 / 0 |
| [native-head-stairs-final](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-stairs-final/capture.json) | Negative control: four jams | 0 / 0 |
| [native-final](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/capture.json) | Fixed full tour, 12 walls, L1/L2 | 0 / 0 |
| [native-final/boundary](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/boundary/capture.json) | Fixed boundary walk | 0 / 0 |
| [native-final-merge](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-merge/capture.json) | Signs, acts, idle, exits | 0 / 0 |
| [native-final-stairs](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-stairs/capture.json) | Fixed 12 edge/centre stair routes | 0 / 0 |

The merged head and fixed tree both keep the two floor-2 wall spots blocked:

| Spot | Head before pressure | Head after pressure | Fixed before pressure | Fixed after pressure |
|---|---|---|---|---|
| D7_7 | [before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-walls/D7_7-before.png) | [after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-walls/D7_7-after.png) | [before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/D7_7-before.png) | [after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/D7_7-after.png) |
| D8_7 | [before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-walls/D8_7-before.png) | [after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-walls/D8_7-after.png) | [before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/D8_7-before.png) | [after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final/D8_7-after.png) |

Stair before/after screenshots show the head's blocked route and the fixed
route's completed endpoint:
[S9 before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-stairs-final/S9_inner_up.png),
[S9 after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-stairs/S9_inner_up.png),
[S8 before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-head-stairs-final/S8_inner_down.png),
[S8 after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-stairs/S8_inner_down.png).

## Merge checks

| Check | Result |
|---|---|
| School landmark sign | 19,344 geometry samples; 0 intersections with player solids |
| NQ door plaques | 1,404 samples; 0 intersections |
| Sign-post collider versus safe points | 597 checked; 0 overlaps |
| Camera-only volumes | 94 real volumes; removing camera metadata or injecting canopy volumes leaves player traces identical |
| Legal verandas, Node | 80 points x 200 frames; 0 rescues |
| Legal verandas, native | 80 points x 200 live frames; 0 rescues |
| Wall-adjacent flag salute | 200 frames; salute state/bit active; 0 rescues |
| Wall-adjacent yard applause | 200 frames; clap state active; 0 rescues |
| Native L1 exit | Legal landing/end at y=2.08; 200 frames; 0 rescues |
| Native L2 exit | Legal landing/end at y=6.13; 200 frames; 0 rescues |

There are 20 veranda points per floor per D7/D8 block, each 0.5 m from its
wall. The tree camera-volume check includes a synthetic canopy-only ablation;
the base NQCAM3 report marks the proposed yard-tree camera volumes NOT DONE,
so this job does not claim those unshipped volumes exist. Existing tree player
colliders remain in the real scene. The QA clock selects the 20/11 ceremony;
actual key listeners, player physics, actor state and animations run normally.

Full Node/native proof and the 17-file runtime manifest:
[merge-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/merge-checks.json).
Inspected action screenshots:
[salute](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-merge/wall-flag.png),
[applause](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/native-final-merge/wall-show.png).

## Tests

All five new cases in `tests/nqcollide6_stairs.test.mjs` pass on the fixed tree
and all five fail on the pinned integration base, in both plain Node and
explicit register-preload modes. The first statement self-loads the register;
repository imports are dynamic. The failures cover the exact S9 pose, all
18 inner/centre/outer up/down routes, exhaustive sweep, new gate enforcement
and native receipt validation. Negative controls reject stale runtime hashes,
missing/error receipts, incomplete routes, rescue events and software renderers.
Logs and exits:
[new-regression-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/new-regression-proof.json).

Named collision/camera/sign/interior/salute/yard regressions and every test
directly referencing changed files run individually in both Node modes:
42 files x two modes = **84/84 passing file/mode runs**. E9 additionally passes
all 13 cases with preload; its existing plain-loader failure is classified
below. Final capture-manifest checks also pass in both modes after the CLI
cleanup fix. All eight changed/new ESM files pass syntax checks.
Existing browser regressions run headless. No full suite is run. Direct-run
ledgers:
[regressions.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/regressions.json),
[extra-validation.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/extra-validation.json).

Required selector command (90-minute timeout):

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE6 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54d210c19fb966d39e2cbbb269c08a30d0cc8dd7 --run --concurrency 1
```

```text
TEST_SELECT pass=7735 fail=33 files=696 ms=5329707 skip=24
```

The selector completes without timeout, with exit 1 from 33 pre-existing
failed cases in 17 files. Every failed case is reproduced on the pinned
integration base with matching assertion/error evidence. None belongs to this
deliverable. The initial 697-file selection executes 696 files after the one
Darwin file quarantine. Full selector output and verified failure coverage:
[test-select.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/test-select.log),
[selector-result.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/selector-result.json).

The selector initially chooses 697 of 2,158 files, with `full=false`. The final
diff expands the selection to 700 files; all three additions (`e9_xq_labels`,
`gfx_gbrhffu_handoff`, `solo_public`) are covered individually in both modes.
E9's plain-loader failure matches the base; all other added runs pass.
[selection-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/selection-coverage.json)
records the exact file lists and additional run counts.

The local Pages checks were repeated against implementation commit
`7fac25f466d5b16301cb1754d5fff4075d796780`. They retain exactly one existing
asset-size assertion, reproduced on the pinned base: 10,650 versus 42,648
bytes for `assets/art/cde/D_portrait_man_ga.webp`. No oracle is changed.
[committed-build-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/committed-build-proof.json)
records the matching failed test and numeric evidence. These are local checks;
no artifact is published or deployed.

## Base/env failures

Each failure below is reproduced on the pinned integration base with the same
Node mode. Failed test names and substantive error evidence match. The
comparison also checks that the existing test source bytes are unchanged.
Detailed logs, names, hashes and numeric evidence:
[base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/base-env-comparison.json).

| File | Mode | Matching base failure |
|---|---|---|
| `tests/centralstrip_integration.test.mjs` | preload | 2 cases, whole actual scene triangle budget (T1/T3) |
| `tests/cvhflag1_runtime.test.mjs` | preload | Existing exact release-body assertion for `js/world.js` |
| `tests/gfx_xb5bsl_slices.test.mjs` | preload | Existing dispatch-tape hash assertion; actual/expected hashes match base replay |
| `tests/gfx_xb9_mapping.test.mjs` | preload | Existing `thptnq:thptnq:stucco` mapping assertion |
| `tests/lm/cifix105_oracles.test.mjs` | plain | 2 cases, same whole-scene triangle budget (T1/T3) |
| `tests/nq/nqoe_cert.test.mjs` | plain | Existing `assets/n2/nq_hs_female.glb` literal-hash mismatch; both hashes match base replay |
| `tests/nx86_mackit_negative_fixture.test.mjs` | preload | 4 cases, Darwin lacks `prctl` |
| `tests/v2/i1e_activation.test.mjs` | preload | 1 case, Linux `/proc` unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | preload | 2 cases, supervisor requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | preload | 4 cases, missing Linux startup checkpoint/supervisor |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | preload | 8 cases, missing `/opt/box/game-shot.mjs` fixture |
| `tests/pages/build_pages.test.mjs` | plain | Existing asset-size pin: 10,650 versus 42,648 bytes |
| `tests/nqo/nqoc_build.test.mjs` | plain | Existing extraction error: `remoteSoleMatrices is not defined` |
| `tests/e9_xq_labels.test.mjs` | plain | Existing `three` module-loader error; preload passes |
| `server/test/i1a_economy.test.js` | plain | Existing Linux `/work/i1a-restart-*` scratch path unavailable |
| `server/test/i1e_internal.test.js` | plain | Existing Linux `/proc/self/task/*/children` path unavailable |
| `server/test/m4_settle.test.js` | plain | Existing reward assertion: actual 12,000 versus expected 10,000 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | plain | Synchronous-throw case: `minimizedReplay.verified` is false at line 18 on both trees |

NX140's full base replay also fails its asynchronous replay and resource RSS
ceiling cases, which pass in the selected branch run. The selected synchronous
failure reproduces again by itself using `--test-name-pattern`, at the same
assertion with the same actual/expected values. The comparison uses that
isolated case; both base logs are retained as
[base-nx140_gateway_seq_fuzz-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/base-nx140_gateway_seq_fuzz-plain.log)
and [base-nx140-throw-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/base-nx140-throw-plain.log).

The selector emits `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`
for its Linux `/proc` fixture. This is the required Mac quarantine; Linux CI
re-runs it. No baseline assertion is weakened or removed.

The I1e failure left its own interval fixtures alive on macOS. Only the literal
owned PIDs recorded in
[i1e-literal-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/i1e-literal-cleanup.json)
were stopped, after ancestry/cwd verification. The original test errors remain
red. An initial base replay lacked the local server dependency symlink; after
adding that link inside the owned base checkout, NX07 retains exactly the same
two Linux-only failures as the branch.

## Reproduction

Recreate the historical and integration checkouts under the job's own tmp
directory when needed. Commands and captures use bounded timeouts; test files
run individually. The complete final audit command is:

```sh
NQCOLLIDE6_OUT=/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6
NQCOLLIDE6_BASE=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE6/base
HPW_NO_DEPLOY=1 HP_TIER=1 timeout 900 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQCOLLIDE6_BASE" --frames --capture-base "$NQCOLLIDE6_OUT/native-base" --capture-branch "$NQCOLLIDE6_OUT/native-final" --capture-stairs "$NQCOLLIDE6_OUT/native-final-stairs" --merge-proof "$NQCOLLIDE6_OUT/merge-checks.json" --require-safe --out "$NQCOLLIDE6_OUT/final-audit.json"
```

It exits 0 and emits:

```text
NQCOLLIDE3_AUDIT {"base":171860,"branch":119497,"removed":52363,"protectedRemoved":0,"disconnected":0,"geometryUnchanged":true,"safe":true,"failures":[]}
```

The original complete gate uses the same arguments without `--merge-proof`,
with output `final-original-gate.json`; it also exits 0. Generate merge proof
with `collision_merge_checks.mjs --capture <native-final-merge/capture.json>`.
Capture modes are `--tour`, `--boundary-only`, `--merge-only` and
`--stairs-only`, always through `node tools/qa/gpulock.mjs run -- node
tools/qa/nqcampus/collision_capture.mjs`, TIER 1 and the job's own `--tmp-root`.
Historical captures use `--base 57cb59fe3c602c21d1eb1fe8c75a18487340520d`;
negative head captures use `--base 54d210c19fb966d39e2cbbb269c08a30d0cc8dd7`.
Exact command arrays are retained in the linked native/gate ledgers.

Run the new regression with both:

```sh
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE6 timeout 600 node --test tests/nqcollide6_stairs.test.mjs
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE6 timeout 600 node --import ./tests/net/register.mjs --test tests/nqcollide6_stairs.test.mjs
```

Set `TEST_TARGET_ROOT` to the isolated `54d210c19` checkout for the expected
five-case red result. The diagnostic head sweep uses the current
`collision_stair_sweep.mjs --root <head checkout> --out <json>`; its full
report records every failing start.

## Test oracles updated

None. No existing assertion, pin or unrelated test is changed.

## Incidental

None. The report is explicitly requested; KNOWLEDGE.md is append-only within
WRITE_SET. No evidence under E/ is tracked.

## Limits and handoff

The required selector takes 88.8 minutes; waiting for its complete result
exceeds the job's 90-minute target. All requested deliverables are completed.
The historical, integration and base/env checkouts are removed, along with
this job's scratch root. Evidence remains in the output directory. Cleanup
records: [cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE6/cleanup.json).
The diagnostic sweep CLI creates its requested output parent directory,
including the default E/ path in a clean checkout.

The exhaustive lattice is discrete, with randomized walks providing additional
continuous trajectories. It does not prove every possible moving-actor
arrangement. Native proof is TIER 1; no new TIER 3 or performance claim is made.
The existing J1/A3 cosmetic headroom exception is unchanged.

The delivered runtime keeps the player solids with the minimal under-flight
fix; it does not disable collision. No push, deploy, release, production or
Docker access, credential/auth-home access, sudo, child agent, stash or noibo
rebase is performed. Only this job's branch is committed.

STATUS: GO
