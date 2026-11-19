# HVT1 - school gates and Hoang Van Thu bridge

Pinned hotfix base: `2ad7c1c94708a2f899273c500fe476edf90c0589`.
Branch: `mac/HVT1`. Production commit: `91881da90e78af351b15157beaf7d6c85ad8e788`.
Date: 2026-11-19, Asia/Ho_Chi_Minh.

Items 1 and 2 are complete. Item 3 delivers the explicitly permitted minimum:
a supported median opening, marked return pocket, pedestrian crossing, visible
construction boundary and supported rescue. NPC routing and map/minimap display
are NOT DONE. Existing NPC routes still extend beyond the new physical barrier.
This report does not certify the full item-3 NPC acceptance gate.

Evidence paths below are relative to the worktree's ignored `E/` directory.
The compact evidence copy is in `/Users/macstudio/hp-world-work/jobs-out/HVT1/evidence/`.
Before/after image pairs were also copied to
`/Users/macstudio/hp-world-work/jobs-out/HVT_SHARED/` as each item finished.
No evidence directory, packaged distribution or experimental NPC patch is committed.

## Item 1 - gate approaches

Cause: the old road/landmark exclusions did not reserve the actual street-facing
gate openings or the name-board sightline. The THCS frontage therefore retained
five ordinary trees around gate A, including the tree directly obscuring the gate.

Rule: `js/gate_clearance.js` defines 23 entrance zones from the two live school
plans and procedural landmark entrance metadata. Each zone reserves the opening
width plus 1.5 m on each side, 8 m towards the street and 4 m inside. Trees also
respect a 6 m setback from the name-board's projected footprint. The shared
clearance and final support tests cover lamps, poles, bins, benches, parked cars
and motorcycles. Authored parked cars have their rejected body colliders detached.
Legitimate entrance information boards retain the original `clearDisc` behavior.

Trees are filtered after their original placement/shape decisions. This preserves
every retained record and its order and removes each rejected trunk collider.
There are 14 ordinary tree removals: 8502 -> 8488. No tree is relocated.

The deterministic placement census is below. Prop columns count changed placement
records, including associated ground/overhead markings, rather than unique physical
objects or a claimed one-to-one relocation. Detail: `item1-counts.json`.

| Entrance | Trees removed | Prop records removed | Prop records added |
| --- | ---: | ---: | ---: |
| THCS Ngo Quyen A | 5 | 0 | 0 |
| THCS Ngo Quyen B | 0 | 0 | 0 |
| THPT Ngo Quyen G1 | 0 | 0 | 0 |
| THPT Ngo Quyen G2 | 0 | 0 | 0 |
| THCS Tran Phu | 0 | 0 | 0 |
| Den Nghe main | 1 | 7 | 5 |
| Den Nghe side | 0 | 0 | 0 |
| Den Tam Ky | 0 | 0 | 0 |
| Dinh Hang Kenh | 0 | 0 | 0 |
| Chua Du Hang | 0 | 0 | 0 |
| Museum | 2 | 1 | 0 |
| Cathedral | 0 | 0 | 0 |
| Post office | 0 | 0 | 0 |
| Railway station | 0 | 0 | 0 |
| State Bank | 2 | 0 | 0 |
| Opera house | 0 | 0 | 0 |
| Exhibition hall | 0 | 0 | 0 |
| Lach Tray stadium | 4 | 19 | 2 |
| Market | 0 | 0 | 0 |
| City hall | 0 | 0 | 0 |
| Viet Tiep hospital main | 0 | 0 | 0 |
| Viet Tiep hospital parking | 0 | 0 | 0 |
| Viet Tiep hospital south | 0 | 0 | 0 |
| Total | 14 | 27 | 7 |

Den Nghe's removed records include two lamps, one transformer and four markings;
its added records include a stool, pole, transformer and two markings. The museum
loses one parked car. The stadium loses one stool, three cars, nine bikes, one
lamp, two poles and three markings; two pole/lamp records are added at valid slots.
The shared rule rejects bad candidates and the existing deterministic spawners
may choose later candidates. This is not a promise that all other prop/actor
positions remain byte-identical: the live GPU comparison has 30 changed records,
including six added static people outside the 5 m gate padding
(`item1-prop-deltas.json`). The preservation guarantee is exact for retained trees.
The Node census explicitly disables seasonal campus flags; it is not an identical
census of the seasonal browser scene.

Proof: `before-gate-A.png` / `after-gate-A.png`,
`before-gate-B.png` / `after-gate-B.png`, and `gate-clear-zones.svg`.
Both street views were reviewed on the packaged build, TIER 3, ANGLE Metal Apple
M5 Ultra, with zero page/HTTP errors (`after-gpu.log`). The entrance information
board, school name and 20/11 banner remain visible. The new production-placement
and collision regression fails behaviorally on the pinned base in plain/preload
modes and passes on the branch at TIER 1 and 3.

Commits, in order: `dfab3085d3c22d21a17772e918c2f601f6023ea2`,
`b1c715d7863e19059d62960a1dcd4daea3845c93`,
`19ef901c6f63442d867667f18f01950d23de0ca8`.

## Item 2 - bridge/ramp planting and collision

Cause: ground-road clearance omitted elevated ribbons; the ordinary-tree height
test missed low ramp starts; island planting checked only the highest deck, so
an upper ramp could hide a lower-road planting conflict. Vegetation circles at
low ramp elevations could block the player even when the planting was below or
intersected the road surface.

Rule: `js/bridge_clearance.js` indexes every HVT span/ramp projection with a 1 m
structure margin. Ordinary trees, static props and the procedural island use the
same envelope. Island cells use a 1.5 m whole-cell radius. `js/world.js` has only
two marked additions: the import and cell rejection. Ground building footprints,
terrain heights and the actual bridge parapets remain unchanged. The audit found
no building-footprint, water, height-drop or real-parapet defect on the tested
carriageways/sidewalks, so there is no speculative footprint trimming.

Changes relative to item 1:

| Planting | Before | After | Removed |
| --- | ---: | ---: | ---: |
| Ordinary trees | 8488 | 8486 | 2 |
| Clipped island trees | 114 | 82 | 32 |
| Shrubs | 134 | 86 | 48 |
| Hedge runs | 189 | 151 | 38 |
| Lawn cells | 2926 | 2045 | 881 |
| Street greenery prop records | 10 conflicting | 0 conflicting | 10 |

The two ordinary-tree origins are `(-178.43023414261052, -940.980517504095)`
and `(45.94409922246205, -948.8324466778173)`; all 8486 retained ordinary-tree
records remain exact. TIER 1 also gains one seated-person placement at an existing
valid slot; TIER 3 has no such addition. See `item2-prop-counts-1.json` and
`item2-prop-counts-3.json`.

`bridge_probe.mjs` executes the actual `tryMove` and `resolveAll` source from
`js/main.js`, without changing those functions. It samples all six sections in
both directions, the pedestrian margins and lane paths. The pedestrian sweep is
70768 steps: 36 blocked -> 0. Its 36 blocked steps match five vegetation circles.
The foot/motorcycle/car-radius sweep is 155692 steps: 220 blocked -> 0.
The final item-3 build intentionally excludes the visible terminal barrier from
through-passage expectations: 154264 samples, zero blocked steps. Real parapet
and outer-drop negative checks still pass. Evidence: `bridge-before.json`,
`bridge-after.json`, `bridge-blocked-map.svg`, and the HVT1 regression logs.
The logs classify collision sources; they are not a per-triangle visibility
measurement of every rendering layer within a 0.6 m sphere.

Packaged before/after clusters:
`bridge-{before,after}-east-approach.png`,
`bridge-{before,after}-west-approach.png`,
`bridge-{before,after}-east-loop.png`,
`bridge-{before,after}-west-loop.png`.
All are copied to HVT_SHARED; captures use real Metal with zero page/HTTP errors.
Continuous real keyboard/mouse input after initial staging completed a car run
of 215.049 s (2235 pose samples, 2120 input events) and a walking run of 421.905 s
(4386 samples, 256 events), on packaged item-2 commit `643ae6a`, TIER 3.
Receipts: `item2-car-T3-trace.json`, `item2-foot-final-T3-trace.json` and
`item2-walk-final.log`. Both have zero page/HTTP errors. Earlier walking attempts
were cut off by the Mac GPU wrapper's default 300 s child timeout; the successful
run supplies an explicit longer child timeout. Those interrupted logs are retained.

`tools/diag.mjs`: 132 vehicles, 18 walkers, all reported traffic invariants zero,
zero JS errors, Metal TIER 3 (`diag.log`). `tools/waterbfs.mjs`: 5/5 destinations
reachable (`waterbfs.log`, `water/water_debug.png`). New bridge behavior tests are
red on base and green on branch, both modes and both tested tiers.

Commit: `643ae6a799ca39a837cfb8089859794bdd8d30f4`.
Final gate/bridge census proof: `48a76ef229be6f9149dc42446fb7e8cb6a9a17c0`
(tests only; 15 of the 16 removed records are outside the central-strip rectangle).

## Item 3 - minimum physical turnaround

The old two carriageways had no supported median crossing before the playable
boundary. The delivered geometry derives from their existing surveyed profiles:

| Element | Geometry |
| --- | --- |
| Median opening | z=-1536 to -1575, 39 m long |
| Supported infill | About 3 m across the median, with overlap on both decks |
| Return curve | Starts at z=-1556, radius about 6.506 m |
| Pocket guides | Dashed 3.2 m lane guides |
| Pedestrian crossing | z=-1568, 2.7 m longitudinal width, joins both outer margins |
| Visible boundary | z=-1573, 1.2 m high, 0.6 m deep, red/white blocks and reflectors |
| Sign | 6 x 3 m, original Vietnamese/English construction and turn-back copy |
| Rescue | Supported beyond-boundary poses within 70 m return to inbound z=-1551 |

Only inward parapets open; outer rails remain. The sign uses
`content/traffic/hvt_turnaround.json` through `contentTable`, `contentText` and
`drawUiText`. The shared support and collision helpers serve walking and vehicle
movement without editing `js/main.js`. Ground below the bridge is not rescued.
This is a bounded beyond-boundary safety net, not a claim that every possible
stuck pose anywhere on the deck is rescued.

The NPC candidate was withheld. A direct multi-lane connector queued; a revised
single-lane pocket exposed an existing `walkerLimit` height issue: a pedestrian
at ground y=2.25 could stop a motorcycle at deck y=11.10. The required two-line
controller guard is in `js/traffic.js`, outside WRITE_SET. A static map hook also
requires `js/map2/render.js`, outside WRITE_SET. Optional scope requests were sent;
no approval has been inferred. The candidate and proposed patches remain in
ignored evidence only. Experimental NPC runs are not delivered acceptance proof.

The final `js/roadgraph.js`, `js/traffic.js` and entire parsed CITYX traffic payload
match the pinned base. The generated gzip changes from 1798972 to 1847339 bytes
because source provenance is refreshed; payload SHA-256 remains
`eb9a01e1003330cb5e117aa8185313143555a8e52ddde420a5fe417033f50a5c`.
No hand edit of generated `js/mapdata.js` occurred.

A final compatibility check found that the new renderer's bare Three imports
broke the server's narrowly scoped, plain-Node deck loader. The renderer now
receives the existing Three/merge objects from `bridges.js`; no server file is
changed. The real NX151 HTTP/geometry test passes 6/6 in both plain/preload modes.
All 17 bridge meshes retain exactly identical geometry buffers, material values
and transforms (`turn-loader-parity.json`); only measured construction time is
excluded from that equality. The new turnaround itself is 1305 triangles / 8
meshes. A child-process regression checks the production server sidewalk query
without inheriting the parent's test preload.

Images: `turn-before-street.png`, `turn-before-overhead.png`,
`turn-shipped-street.png`, `turn-shipped-overhead.png`. Final captures are from
`E/dist-final`, production commit `91881da9`, with zero page/HTTP errors and
Metal TIER 3 (`turn-shipped-gpu.log`). Street and overhead images have been
visually reviewed and copied to HVT_SHARED. The final package's diag reports
132 vehicles / 18 walkers, all traffic invariants zero and zero JS errors
(`diag-final.log`). An earlier GPU-lock wait timed out before browser launch
while the matrix held the lease; the sequential retry passed without touching
the lock or any other job (`final-package-proof-wait-timeout.log`).

<!-- HVT1_MATRIX_BEGIN -->
All six complete city -> far end -> turn -> city scenarios use real keyboard/mouse
events after initial staging, on packaged distributions under gpulock/Metal.
Every scenario has zero page errors and zero HTTP errors. East -> west means
climb from the east approach and descend via the west approach; west -> east
exercises the reverse approach direction. Receipts and package commits are in
`matrix-final-summary.json`; raw input/pose histories are the named trace files.

| Mode | Tier | Time | Approach -> return | Seconds | Input events | Pose samples |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| Car | 3 | Day | East -> west | 432.902 | 4106 | 4460 |
| Motorbike | 1 | Day | East -> west | 424.510 | 6258 | 4512 |
| Foot | 3 | Day | East -> west | 373.250 | 542 | 3767 |
| Car | 1 | Night | West -> east | 421.794 | 4198 | 4524 |
| Motorbike | 3 | Night | West -> east | 427.690 | 6128 | 4386 |
| Foot | 1 | Night | West -> east | 373.129 | 563 | 3829 |

The final car receipt is `item3-car-T3-day-final-trace.json`, from production
commit `91881da9`. The other five use `item3-<mode>-T<tier>-<day|night>-trace.json`
from the minimum package `a187a13`. `final-package-proof-results.json` records
successful final capture, diag and complete car run.
<!-- HVT1_MATRIX_END -->

The phone configuration is a 390 x 844 touch-capable browser with `qaTier=1`;
the scripted input is keyboard/mouse, not a claim of touch-joystick acceptance.
Coverage across mode, tier, time and direction is reported by scenario, not as
the full Cartesian product. A bicycle-specific real-input run is not included.
The five minimum-package scenarios use the exact same 12 packaged movement,
support, exclusion, world, map and NPC-controller files as the final package
(`turn-matrix-source-parity.json`). The bridge renderer's 17-mesh equivalence is
checked separately, and the final package receives its own capture, diag and car
round trip after the loader fix.

NOT DONE: NPC route integration and the five-minute packaged no-pile-up/no-barrier-
crossing gate; map/minimap representation; complete Cartesian scenario matrix;
touch-control proof; rescue of arbitrary stuck deck poses outside the bounded
beyond-boundary case. Existing NPCs may follow their old route through the visible
barrier. These limits are part of the owner-permitted minimum, not full item-3 GO.

Commits, in order: `71f87184e966b3a437702e8ba90265d0648b2dff`,
`59e54a687e0291b99f9cb89663780df8abb4d69e`,
`a187a13c0a89bf2cc81cccd627764d5c337f37f7`,
`cc8de5cfce7b3004ee75141bb1349022bc12d3d1` (exact manifest oracle),
`91881da90e78af351b15157beaf7d6c85ad8e788` (plain-Node loader compatibility),
`5aac720d7aa2442aace6d55a1f18cd3e2877ec6b` (exact sign-row guards and bounded
provenance input contract; tests only).
Do not ship the intermediate NPC candidate commit alone; item 3 includes the
final minimum-scope commit that restores the original NPC payload.

## Packaging and regression

The required packaging command was used with `HPW_NO_DEPLOY=1`,
`HPW_WRANGLER=/usr/bin/false`, `--project phocang --commit HEAD --dry-run`.
Item 2 is in `E/dist`; the initial minimum is in `E/dist-minimum`; the final
loader-compatible package is in `E/dist-final` (4617 files, 1369.1 MB).
The wrapper exits 2 at the intentionally disabled Wrangler/auth check after
successfully constructing the package. No deployment occurred and no login was
attempted. See `item3-minimum-package.log` and `item3-final-package.log`.

Seven new HVT1 test files pass in plain and preload modes; the three behavior
files also pass at TIER 1: 20 final invocations, zero failures
(`final-hvt-results.json`). All new tests self-load the register first and import
repo modules dynamically. The current minimum turnaround test fails all three
behavior assertions on the pinned base in both modes
(`item3-minimum-base-results.json`). Gate/bridge base-red receipts are retained.
The final six-file focused run has 12/12 successful invocations, including the
original CITYX payload and provenance oracles (`item3-focused-results.json`).
The final count correction is checked at TIER 1 and 3 in both modes, and the
unchanged PARK1/CIFIX105 mutation guards pass both modes
(`final-central-results.json`). The remaining central-strip failure is the old
19-vs-18 updater count, reproduced on the proper pinned-base checkout in both
modes (`final-reference-results.json`); tree identity/count and cost checks now
pass without changing the old performance budgets.

The original required selector command was run with a 90-minute timeout:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2ad7c1c94708a2f899273c500fe476edf90c0589 --run
TEST_SELECT_INFO base=2ad7c1c94708a2f899273c500fe476edf90c0589 changed=4 selected=702/2182 full=no graph_ms=705 parsed=5969 reparsed=1
```

Its root+net group completed: 1513 tests, 1492 pass, 14 fail, 7 skip. The HVT1-
caused early failures were subsequently fixed and rerun. The v2 group reaches
the inherited I1e detached-grandchild cleanup failure and does not finish;
the same failure/hang is recorded on base in `item1-base-i1e.log`.
The 90-minute wrapper ended with exit 124. There is no terminal
`TEST_SELECT pass=...` summary, and the unfinished selected groups are not counted
as passed (`test-select-outcome.json`).
`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env under the
host rule. Waiting for the test slot was not treated as a failure.
The eight inherited root-group failures belong to
`tests/gfx_xb5bsl_slices.test.mjs` (old dispatch/source pin),
`tests/gfx_xb9_mapping.test.mjs` (old builder/stucco mapping),
`tests/ring_a_ne.test.mjs` and `tests/ring_a_sw.test.mjs` (old inventory pins),
and the four tiers of `tests/trong1_drum.test.mjs` (old atlas/geometry fixture).
Pinned-base receipts are `item1-base-xb5bslfu.log`, `item1-base-xb9.log` and
`item1-base-other-oracles.log`.

<!-- HVT1_SELECTOR_BEGIN -->
Final selection after the completed code and oracle commits:

```text
TEST_SELECT_INFO base=2ad7c1c94708a2f899273c500fe476edf90c0589 changed=39 selected=2189/2189 full="tests/fixtures/SENS1_preservation.json được 85 test dùng (> 40)" graph_ms=725 parsed=5980 reparsed=2
```

`SELECTOR_FULL_SKIPPED`: the shared SENS1 fixture triggers FULL, while the owner
explicitly forbids the full suite. Required focused regressions and tests directly
referencing the changed source/oracles run individually in plain/preload modes.
The unfinished groups of the original selector are not counted as passed.
<!-- HVT1_SELECTOR_END -->

Existing selected browser tests run headless as selected. Their software-backend
results are functional regression only; all visual claims here use real Metal
through gpulock. The initial extra batch has 153 files / 306 plain/preload
invocations; the item-3 reference batch has 44 files / 88 invocations. These
batches overlap and are not added together as a unique test count.

<!-- HVT1_REGRESSION_BEGIN -->
Latest per-file/per-mode receipts cover 596 invocations across
298 files: 549 pass and 47 remaining red/timeout invocations,
all matched to an inherited base/env failure. This count deduplicates repeated
file/mode runs; extra tier checks and the original selector's grouped results
are recorded separately. All 214 directly referencing test files have both
plain and preload receipts. No HVT1-owned failure remains.

The direct-reference completion batch has 82 files / 164 mode invocations;
the final registry/input follow-up has 20 invocations. Exact latest receipt paths
are in `regression-final.json`, and every remaining failure's branch/base pair is
in `regression-classification.json`. `base-comparison-inventory.md` lists all
affected files and modes. The inherited browser cache tests fail in the same
second-load renderer phase on both versions; dynamic timing/cell counters are
not claimed to be byte-identical. The Pages builder reruns complete 34 tests,
33 pass / 1 old portrait-asset size failure in both modes on both versions.
I1e is the only per-file timeout: both modes reproduce the missing `/proc`
cleanup failure and 240 s timeout on branch and base.
<!-- HVT1_REGRESSION_END -->

Base/env includes missing plain-mode Three registration, old unrelated source or
asset pins, missing base fixture assets, and the inherited I1e cleanup failure.
Current payload, sign-manifest, prop identity, source-closure and PARK1 failures
caused during this task were fixed; their earlier red logs remain for audit.
The initial nqclass2 base run lacked school-photo fixture assets and was not an
identical comparator; its real HVT1 manifest failure was fixed and both final
nqclass2 modes pass. No such failure is relabeled base/env to hide it.
Likewise, the first NX151 base comparison lacked the server dependency symlink
and failed earlier on `ws`; it was not an identical comparator. The introduced
Three-import regression was fixed in the HVT renderer, and the unchanged NX151
test now passes both modes. One CITYX check started before source regeneration
finished, recorded the old source hash, and passed both modes on the completed
artifact (`loader-generated-final-results.json`).

Final ESM syntax checks use `node --input-type=module --check < file`: all 33
changed JS/MJS files pass. `git diff --check` passes. `js/main.js` is unchanged
and remains exactly 1798 lines. No production, server, water, campus collision,
CSS, auth-home or credential change is part of the delivery.

## Test oracles updated

Authority: the owner's HVT1 item-1 rule mandates gate/crown exclusions and calls
out the old 8490-tree pin; item 2 mandates bridge/ramp planting exclusions; item 3
permits the physical minimum. The task permits exact pin changes with provenance,
and the 14/11 orchestrator rule permits minimally updating old-behavior assertions
outside WRITE_SET. No unrelated assertion or budget is weakened.

| File:line | Before -> after | Decision/proof |
| --- | --- | --- |
| `tests/fixtures/SENS1_preservation.json:48` | Props SHA `b2eb6af2...950aa` -> `fab56cae...91e426e` | Gate/bridge prop exclusion; full source reversal in `hvt1_props_provenance.test.mjs` |
| `tests/thcsnq1_world.test.mjs:48` | Outside-PARK1 count 8490 -> 8474; T1 `6038b1a0...f201ff` -> `f9c88c0c...5f3`; T3 `15aba78c...9757c` -> `5ef7a9c0...3028d` | Exactly 14 gate + 2 bridge records restored by `hvt1_tree_provenance.test.mjs` |
| `tests/thcsnq1_oracles.mjs:17` | Older world normalizer -> exact two-addition HVT reversal, then older normalizer | Item-2 world-owned planting rule; full base SHA and negative controls |
| `tests/thcsnq1_provenance.test.mjs:31` | Read current world directly -> undo exact HVT additions before the unchanged historical hash | Same exact provenance chain |
| `tests/gfx_street_hook.test.mjs:48` | GS-only reconstruction -> exact HVT props reversal, then GS reconstruction | Owner-required prop changes; all unrelated source bytes remain checked |
| `tests/gfxn3_props_identity.test.mjs:32` | Old optimization path lacks new exclusion -> both paths share mandated gate/bridge predicate | Preserve optimization equivalence under the new behavior |
| `tests/park1_world.test.mjs:70` | Raw props compared to old commit -> exact HVT props reversal; world uses chained normalizer | Owner gate/bridge rule; original historical hashes remain |
| `tests/centralstrip_integration.test.mjs:16` | T1 outside-tree hash `8bbf2e53...b036` -> `bda070ad...bddc`; T3 `e738dad9...3b5d` -> `2b691d55...9a57` | Exact 16-record restoration; vegetation/call/triangle budgets unchanged |
| `tests/centralstrip_integration.test.mjs:81` | Outside-parcel tree count 7350 -> 7335 | Of the same 16 authorized removals, 15 are outside the central-strip rectangle; `hvt1_tree_provenance.test.mjs` checks the subset and recovers 7350 at both tiers |
| `tests/ltstadafu_artifacts.test.mjs:25` | Current bridge source directly hashed -> exact reviewed bridge hunks undone before historical ring pin | Item-3 physical bridge change; entire base bridge SHA recovered; original traffic payload pin unchanged |
| `tests/pages/entry_manifest_replay.mjs:13` | No sign table registry row -> one exact `content/traffic/hvt_turnaround.json` row | New bilingual sign packaging; assertion logic unchanged |
| `tests/lmsign1_manifest_provenance.test.mjs:16` | Exact historical manifest plus reader row -> exact historical manifest plus the same reader row and the literal HVT1 sign row | Item-3 bilingual sign; complete comparison still rejects missing, duplicate, widened or unrelated changes |
| `tests/pages/rgclean3b_slice.test.mjs:335` | Historical manifest normalization has no HVT1 row -> removes exactly one literal HVT1 row at its approved position | Item-3 sign table; all other protected bytes and mutation guards remain checked |
| `tests/pages/rgclean3d_slice.test.mjs:225` | Same old manifest normalization -> same exact HVT1 row/position guard | Same owner decision; existing CRLF/LF bytes preserved outside the two edited lines |

Full recovered source hashes: props
`b2eb6af2241097f432d70a38c810ba47224f50ca0808f03c11d63d1f374950aa`,
world `12ff0eb4f64c78f1fb5b6e203e24fc5facc223d000451d77ff76d30852f03eea`,
bridges `ef8c5d11538d43b72ec7e90c2f4fcb4adc80220c4c1ad4cc9fd6a47a9aac20e0`.
The source tests reject missing/duplicated approved hunks and unrelated edits.
`tests/cityx_traffic_data.test.mjs` has no final diff; the whole NPC payload is
independently compared to the base, not just accepted with a replacement pin.

## Incidental

Nine registry/inventory lines outside the main write set, allowed by the host's
10-line census exception: five new static-source rows at
`js/gfx/street_qa/plans.js:115`; one Pages include at
`tools/pages_manifest.json:4`; its one-row exact replay fixture at
`tests/pages/entry_manifest_replay.mjs:13`; one CITYX provenance source row at
`tools/gen_cityx_traffic.mjs:28`; one exact external-input contract at
`tests/e10_hermetic_census.test.mjs:16` for the new pinned-payload proof. The Git
read has a 30 s timeout, uses the test's repository root and fails if the required
base is absent. These rows exist solely because the new modules/table/test
exist. No registry assertion logic changes. Generated CITYX size/provenance changes
are documented separately above.

## Delivery limits

No push, deployment, release, server restart, production container access or child
agent was used. Work is on the job branch; `KNOWLEDGE.md` is append-only.
The append-only log retains an intermediate NPC design followed by an explicit
correction describing the delivered minimum. `E/PROGRESS.txt` records each commit.
Item 3's unshipped NPC/map patches must not be mistaken for completed work.
The owned pinned-base comparison worktree and `tmp/HVT1` were removed after
testing; no other job's process or temporary files were touched
(`cleanup-final.json`). `production-parity-final.json` confirms that the final
test-only follow-ups leave the packaged production source unchanged.

STATUS: GO
