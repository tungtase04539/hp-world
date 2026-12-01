# D6CORE1 - clock-building corridor, classrooms and central stair

Base: `64498e7c743af6537978c7196cd4a4b5567064bb` (live hotfix line). Branch: `mac/D6CORE1`.
Authority: owner 20/11: D6 corridor section and central stair.
No push, deployment, production access, camera-solver change, main-loop change or child agent.

## Section before and after

```
BEFORE, ground:
yard -> numbered classroom door screens on outer wall
     -> largely empty, blocked building interior -> rear shutters

AFTER, both floors (front to back):
yard -> glazed corridor windows / central building entrance
     -> enclosed 2.2 m corridor, continuous to J1 and J2
     -> double-leaf numbered classroom doors + corridor-side room windows
     -> separate classroom shells with existing NQROOMS2 interior layers
     -> rear wall and surveyed rear windows

ALONG D6:
J2 -- P6/P27 -- P7/P26 -- CENTRAL HALL -- P8/P25 -- P9/P24 -- J1
                                |
                   16 treads -> landing -> 16 treads
                   ground 2.08 m -> upper 7.08 m
```

The room order follows the supplied room map. The central stair reserves a
5.6 x 9.2 m return-stair footprint in the existing centre hall, with a 1.8 m
landing. No classroom, roof, stage or boundary wall was removed. The upper
floor and lower ceiling now share the same stair void. Five threshold treads
bridge the retained podium's 0.72 m height difference to the corridor, and its
rear collision strip has the matching doorway gap.

## Photos and private references

All references came through MAC_ATTACH and were used for interpretation only;
no photographic pixels or copied text enter the product.

- Owner screenshots `owner_1345_mat_ngoai_cua_dat_nham.jpg` and
  `owner_1345_ben_trong_chua_co_phong.jpg`: matched outside/inside viewpoints.
- N037: D6 yard elevation and tall upper corridor arches.
- N101, N102, N103: D6 enclosed corridor and inner classroom wall; N108/N118
  support the same section.
- N119, N120: D6 return stair, landing window and solid balustrade. Photo
  metadata places it north of centre; the owner's later explicit instruction
  puts the implementation in the middle behind the stage.
- N047 is D7/P11, not D6: used only for the common surveyed double-leaf door
  type and existing classroom furniture treatment.
- `refs/ngoquyen/SO_DO_PHONG_HOC.md`, owner facts and numeric v2b plan supply
  the room assignments. The other-block photo mapping is committed in
  `tools/qa/d6core/block-audit.json`.

## A - ground floor

Fifteen D6 yard openings are corridor windows, without room plates or room
projections. The four lower numbered doors move to the inner partition;
P6-P9 entry IDs remain unchanged, and their x/z anchors move inward 2.2 m.
Outside chevrons/actions disappear. The corridor has emitted floor, ceiling,
both walls and the existing day/night material lighting. New room shells,
separate corridor windows and existing NQROOMS2 room layers occupy the rear.
Normal E/tap entry still loads the existing classroom interior through the
inner door. The J1/J2 geometry remains intact; new movement coverage closes
the ground-floor loop through the actual corridor.

## B - upper floor

P27-P24 retain their existing inner-wall anchors. The four shallow arched
screens become the same rectangular double-leaf, lower-panel, upper-glass
door type as downstairs. Four room shells and four separate corridor-side
windows are behind the wall. The tall yard arches remain corridor windows.

## C - central stair and camera

Two 16-tread flights, a return landing, solid balustrades, side walls, closed
soffits and a real rear landing window connect both corridors. The matching
deck/ceiling void prevents walking on an invisible slab over the stair.
Passage openings explicitly disable recess caps so no dark panel obscures
the entrance. Rear-pocket collision is clipped to D6, preserving the outdoor
rear lane. D6 recovery points move onto the two supported corridor floors.

The existing S2/S8/S9 registration mechanism emits one `D6_stair` camera hall.
The existing `NQEND1_D6` corridor volume also covers the ground corridor.
`js/cam_stairs.js` and `js/main.js` are byte-identical to base; main remains
exactly 1798 lines. Source provenance for other jobs composes through the
exported exact-hunk `beforeD6CORE1(source,file)` oracle.

## D - other blocks

| Block | Evidence | Result |
| --- | --- | --- |
| D1 | N057/N133/N134 | Direct library/hall/service entries; no classroom-corridor inversion established. Existing shell retained. |
| D2 | N140/N141 | Direct gym portal and gym glazing are correct. |
| D3 | N036/N074/N075/N130 | Direct service/office entrance is correct. |
| D4 | N039/N076/N077/N083 | Doors already occupy the inner office-loggia wall. Existing NQEND1 access retained. |
| D7 | N044/N047/N060/N061/N124 | Outer arcade and inner doors correct; added missing room divisions/lower ceilings for P10-P23. |
| D8 | N039/N085/N088/N089 | Outer arcade and inner doors correct; added room divisions/lower ceilings for P1-P5/P28-P32. |
| J1 | N111-N116 | Connector/lightwell; P22/P23 correctly belong to D7. Junction openings, floors and approach treads retained. |
| J2 | N094/N095/N097-N100 | Connector/hall loggia; A2 entries are behind the arcade. Junction openings, floors and approach treads retained. |

No unsupported room assignments were invented for D1-D4 or the junctions.

## Cost, one shared census and provenance

| Tier | Pinned base | D6CORE1 delta, including D | Final | Calls |
| --- | ---: | ---: | ---: | ---: |
| T0 | 15088 | +578 | 15666 | 8 -> 8 |
| T1 | 15142 | +578 | 15720 | 8 -> 8 |
| T2 | 31345 | +812 | 32157 | 8 -> 8 |
| T3 | 34833 | +812 | 35645 | 8 -> 8 |

Sum: `[15088,15142,31345,34833] + [578,578,812,812] =
[15666,15720,32157,35645]`. Caps are T1 `15720+150=15870` and T3
`35645+500=36145`. Whole-landmark sums are `140313+578=140891` and
`325388+812=326200`. The complete A-D delta fits the A-C allowance.

The shared count/cap rebase ran once. A later generator-preservation check
restored the already-shipped F1/L2 records, leaving counts, caps and all D6
collision/camera pins unchanged; only geometry hashes were refreshed.
Regeneration now requires every non-D6 plan record to equal the pinned base.
Four-tier geometry audits report zero invalid vertices, bad normals,
degenerate/duplicate/outside triangles or coplanar overlaps. All numeric
hashes use `tools/qa/integ2/census.mjs` at 1e-5; Windows verification remains
for shipping.

## Incidental

- `js/lm/registry.js`: one campus budget row plus its provenance comment;
  caps equal measured totals plus the owner's headroom.
- `tools/qa/nqcampus/probe.mjs`: two campus cap expressions plus one provenance
  comment; geometry/access assertions remain intact.
- `tools/qa/i1_offgraph.mjs`: one exact registry hash follows that budget row.

These are six logical changed/additional lines (ten added/deleted diff lines)
outside the ordinary source write set, within the allowed incidental exception.

## Validation and evidence

The direct-reference and required-gate matrix covers **132 distinct files**,
one file at a time in plain and register-preloaded modes: **252 passing runs,
12 base/env runs, zero D6 regressions** across 264 invocations.
The longest green file takes 125.792 seconds, below four minutes.
Plain runs use HP_TIER=1 and preloaded runs use HP_TIER=3; multi-tier campus
tests also exercise their own explicit child tiers. The final ledger is
`validation/direct-validation.json` under the job-output directory.

All six new D6 files pass both modes. The five feature regressions
(`section`, `upper`, `stair`, `stair_edges`, `wings`) each fail on the pinned
base in both modes using their exact final test bytes and TEST_TARGET_ROOT.
`d6core1_provenance` authenticates the source undo, unchanged runtime files,
the generated plan and the one census sum. Base-red receipts are
`validation/new-base-plain/` and `validation/new-base-preload/`.

Required camera, nqcollide, nqenter1, nqwin, nqrooms2, nqend1, NQLINK1,
E10 hermetic-census and gfx-patch-audit gates are green in both modes.
The old S2/S8/S9 camera sweep covers 14,784 poses and 103,296 continuous
frames per tier; D6 adds 2,400 poses per tier. The real corridor loop works
in both directions; all production recovery points have supported routes.
The existing headless NQGATE1 sign-atlas browser test runs through its own
gpulock child and passes both modes (18.085 / 16.518 seconds).

### Base/environment comparisons

No unrelated failing assertion is weakened. The table describes every
remaining direct-matrix red; matched failure signatures and original logs
are retained in `validation/direct-validation.json` and the adjacent folders.

| Existing file | Modes red | Matched base result |
| --- | --- | --- |
| `tests/a11_lm_budget.test.mjs` | plain | Plain Node cannot resolve the existing three import; preload passes. |
| `tests/cvhflag1_runtime.test.mjs` | plain, preload | Older world-source oracle and four inherited whole-world ledger mismatches. |
| `tests/gfx_xb5b8_contract.test.mjs` | plain | Plain Node cannot resolve the existing three import; preload passes. |
| `tests/lm/m2l2_baodai.test.mjs` | plain, preload | Disposable overlay omits content/lm/thptnq_signs.json. |
| `tests/nx20_hermetic_inputs.test.mjs` | plain, preload | Inherited G5b vehicle fixture: T1 material mismatch and T3 floating-point last-bit differences, identical on base. |
| `tests/v2/g4b_isolation.test.mjs` | plain | Plain Node cannot resolve the existing three import; preload passes. |
| `tests/v2/g4c_isolation.test.mjs` | plain | Plain Node cannot resolve the existing three import; preload passes. |
| `tests/v2/i1e_activation.test.mjs` | plain, preload | Unchanged Linux process-tree helper requires /proc; the missing directory causes ENOENT and a 240-second timeout. |

The four CVH ledger mismatches retain exactly the same actual/expected values:
`127248/123540`, `134876/131168`, `307342/298725`, `317430/308813`.
Only the measured D6 increment is subtracted by the revised assertion.
For NX20 the exact emitted G5b error JSON matches base in each tier/mode.

For I1e, both full branch invocations hit the existing `/proc` failure and
240-second timeout. The unchanged failing helper is invoked directly on
base and branch: identical source SHA-256 and identical ENOENT/scandir/path
(`validation/i1e-darwin-proof.json`). The remaining ten base subtests pass
in both modes. Their second file invocation explicitly skips the detached
process case, avoiding additional Linux-only fixture processes on this Mac;
this is not represented as a green end-to-end result for that case.

### Required selector

The unmodified selector runs the six new regression files and their dependency
closure with the pinned base argument, serially, under a 5400-second timeout:

```sh
TMPDIR=/Users/macstudio/hp-world-work/tmp/D6CORE1/tests timeout 5400 \
  node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base 64498e7c743af6537978c7196cd4a4b5567064bb \
  --files tests/d6core1_section.test.mjs,tests/d6core1_stair.test.mjs,tests/d6core1_upper.test.mjs,tests/d6core1_wings.test.mjs,tests/d6core1_stair_edges.test.mjs,tests/d6core1_provenance.test.mjs \
  --run --concurrency 1 --test-timeout 240000
```

```text
TEST_SELECT_INFO base=files changed=6 selected=83/2267 full=no graph_ms=1775 parsed=6248 reparsed=6248
TEST_SELECT pass=1029 fail=15 files=82 ms=1104221 skip=18
```

The selector reports `base=files` because its explicit file list takes
precedence for selection. Every diff, base replay and source authentication
uses the pinned live base above. Its default whole-change planning pass chose
1071/2267 files, `full=no`; that broad run is intentionally omitted under
the explicit ban on the 53-minute selector/full suite:
`SELECTOR_BROAD_SKIPPED: 1071-file closure; required/direct tests run separately`.
This is not a FULL selection, so no SELECTOR_FULL_SKIPPED condition applies.

One file is quarantined by the supplied Mac selector:
`tests/fix2fu_watchdog.test.mjs` (Linux /proc watchdog; DARWIN_SKIP, base/env).
The final line counts 82 executed files and 18 existing case skips.
All six new D6 files pass. All 15 failed assertions in the following seven
older files reproduce on the pinned base in both invocation modes. Their
test and failing helper source bytes are unchanged from base; exact names,
error markers and numeric/hash values are recorded in
`validation/selector-validation.json`.

| File | Matching base failure |
| --- | --- |
| `tests/nqo/nqoc_build.test.mjs` | CPU motion fixture lacks remoteSoleMatrices. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Python supervisor calls Linux prctl; symbol absent on macOS. |
| `tests/pages/build_pages.test.mjs` | Existing portrait byte oracle expects 42648 bytes; built asset is 10650 bytes on both commits. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | Inherited protected-file oracle pins an older tools/build_pages.mjs hash. |
| `tests/pages/rgclean3b_slice.test.mjs` | Same inherited tools/build_pages.mjs hash mismatch. |
| `tests/v2/nx07_migration_scope.test.mjs` | NX75 process supervisor explicitly rejects Darwin. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Same Darwin rejection and consequent unavailable migration-start witness. |

Both base invocations of `build_pages.test.mjs` first report the identical
portrait assertion, then reach the 240-second wrapper limit after their
remaining emitted subtests. The bounded timeout is retained in the ledger.
The initial NX07 base replay also lacked the worktree server dependencies;
linking its task-owned `server/node_modules` to the existing worktree
dependencies and replaying both modes removes that setup-only extra failure.
The matched final replay still has the same two Linux-supervisor failures.
No package installation or test/source change is used for this comparison.
The quarantined watchdog is not rerun. Existing browser selections are
executed as selected; the direct sign-atlas browser gate is headless with
a real gpulock lease. No full suite runs.

### Static and packaging checks

All 51 changed JS/MJS files pass `node --input-type=module --check`.
`git diff --check` passes. `js/main.js` is byte-identical at 1798 lines;
`js/cam_stairs.js` and the other protected runtime files are byte-identical.
`KNOWLEDGE.md` preserves its entire base byte prefix and only appends notes.
No evidence directory is tracked.


### Packaged GPU proof

The accepted runtime is `fd1e339048dc841dfdf882b6246c0ee43b183046`, packaged
from this worktree with `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false` and
`tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run`.
Subsequent commits contain tests, QA records and this report only.
The final `E/dist` package is built from `ce09d8dd41d8bc0d9e0673f062accb8609f49639`.
All 4,664 payload files are byte-identical to the GPU-tested package; only
`version.json` differs among its 4,665 files (`E/package-equivalence.json`).
The final dry-run exits 2 because the mandated `/usr/bin/false` auth probe
is disabled; the package itself is complete. Its first repack attempt found
the superseded output's publication sidecar after archiving that output;
archiving the matching sidecar as well allowed a clean rebuild. Both logs
are retained, and no deploy command runs.
Every GPU run uses `tools/qa/gpulock.mjs`; the real renderer is
`ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/`.
The desktop viewport is 1280 x 960 at T3; phone is 390 x 844, touch-enabled,
with `qaTier=1`. Both tiers have day/night owner-view pairs and 360-degree
views of the ground corridor, upper corridor and stair. All 120 final views
have zero page errors and zero HTTP errors. JPGs are at most 2 MB.

- `pair_T{1,3}_{day,night}_owner_{inside,outside}.jpg`: matched owner's views.
- `strip_T{1,3}_{day,night}_360.jpg`: corridor and landing contact sheets.
- `walk_strip_T{1,3}.jpg`, `continuous-walk.json`: keyboard and CDP touch
  walks. Both complete all twelve legs with zero hidden-avatar stair frames
  and zero page/HTTP errors. One initial yard placement; subsequent movement
  uses actual input and normal classroom entry/exit.
- Route: yard -> S1/podium -> centre threshold -> P6 entry/exit -> central
  stair up -> P27 entry/exit -> J2 out/back -> J1 out/back -> central stair
  down -> yard. The route does not teleport between legs.
- `final-preserved-views.json` is the accepted capture manifest. Baseline
  images use only `base-accepted` rows in `accepted-views.json`.
- `first-pair.json`, `first-after.json`, `first-pair-owner_*.jpg` retain the
  first matched pair, completed around 07:09 UTC within the first 45 minutes.

The final pairs and walk strips were visually reviewed. The ground exterior
has window sills without numbered outer doors or chevrons; the enclosed
corridor has inner numbered doors, room windows and a continuous ceiling.
The landing and two flights have closed walls/soffits and visible avatars.

Quick review links:
[yard before/after](/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/pair_T3_day_owner_outside.jpg),
[corridor before/after](/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/pair_T3_day_owner_inside.jpg),
[PC walk strip](/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/walk_strip_T3.jpg),
[phone walk strip](/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/walk_strip_T1.jpg),
[phone night 360](/Users/macstudio/hp-world-work/jobs-out/D6_SHARED/strip_T1_night_360.jpg).

### Yard timing

`yard-timing-final.json` reports medians of three paired boot medians per
tier/time, 30 warmup plus 150 measured frames per boot. One GPU timer query
encloses the complete frame, avoiding overlapping Metal pass-query totals.

| Mode | GPU base -> final ms | CPU base -> final ms | Whole-frame calls |
| --- | ---: | ---: | ---: |
| T3 day | 2.492625 -> 2.327125 | 2.3 -> 2.3 | 297 -> 297 |
| T3 night | 3.947958 -> 3.911375 | 2.3 -> 2.3 | 320 -> 320 |
| T1 day | 0.898291 -> 0.904500 | 1.9 -> 2.0 | 323 -> 323 |
| T1 night | 0.904166 -> 0.912708 | 2.0 -> 2.1 | 333 -> 333 |

Worst GPU increase: 0.008542 ms. RAF medians remain 16.4-16.9 ms; the largest
paired median shift is 0.3 ms. Campus material calls remain eight.
`yard-paired-repeats.json` retains an interrupted long batch (exit 124);
its incomplete final T3-night row is excluded. `yard-repeat-retry.json`
contains the successful short retry used for that missing third pair.
Earlier intermediate captures are retained but are not acceptance evidence.


## New geometry and collision hashes

All digests use the committed INTEG2 1e-5 canonical census.

| Field | Tier | SHA-256 |
| --- | --- | --- |
| geometryHash | T0 | `0d2eb088c11edabd6846080c6a7bce0c9a08165e42b0b137d9283ed38a196200` |
| preserved | T0 | `11abcba300a6a1c55e284fdff92cef94fc4d481c1b3d4658ca0ff757661b0ce7` |
| rest | T0 | `401d07b84c58134292c99f8af036e9ef9f629604f80f2f29f864435e6ed0a5cd` |
| geometryHash | T1 | `0fd8fecbd6e0d518ce85fb9d3fbd616a124e8b430beeb9823fa4f3207c87befb` |
| preserved | T1 | `5e7fb2d9d86c28f5f6bc7c6c1bb1cf0e92c46d8b757e7d208f6fc6fdd49797c2` |
| rest | T1 | `6fa4fbc51a13d595aac4a63a76762e8ad32634849315a224d9b43dc0970cbbe4` |
| geometryHash | T2 | `2fb5a4c9d919b9497b19dd316357a53293c5f600bbc9a4388f9b22ec18c14821` |
| preserved | T2 | `b604a1562cd62e1a191964607a6393018a386fe624c214f268ac047d5f4588e2` |
| rest | T2 | `cbdb2db158139987c10e9de7b389514e5e54ce91ceb94fe786b2d7dcad08236f` |
| geometryHash | T3 | `f8f07bfe04ee17bfdafe9bf31770355baf0a1fb7fc6d17f7380d10ea4cfea336` |
| preserved | T3 | `9e9c795fbe60cf8f186be8d1f999851715acb617ca816f96919fff14c9f5da69` |
| rest | T3 | `87deaa903af39272d7d8a9882125bc95049cabe5272bbc80c006e1495ce1e108` |
| collisionHash | T0-T3 | `5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4` |
| walking | T0-T3 | `dd56d32a5f84462ce376e4830e913b72762bf86d8d608eb880e15779726d3cf1` |
| physical | T0-T3 | `a33ef8a7d7ff3b6689a2abea5c9fec2bebd1747091996f79c849257cddf8aa01` |
| fullCollision | T0-T3 | `de091c45f1b80b2988461acbae1e6ab38874cd784362dd4ffb8fb7341bc9b0e2` |
| wallgameCollision | all applicable tiers | `16b9d14e3716f5d247e002ecc35d6c676485002a594172023b5074abd1e87e53` |
| flaggameCollision | all applicable tiers | `a4a12dfe6ff27ad0020d199db64224017a8b705ea3d8eba4c84c74ef0947fdad` |

`preserved` follows the historical non-fence feature filter; `rest` follows
the non-flag filter. These filters include the new D6/D7/D8 work, so their
digests change. Their original fixture pins and exact source undo remain
authenticated by the provenance tests. The four complete census receipts
are `E/accepted-restored-T{0,1,2,3}.json`.


## Test oracles updated

Authority for all D6 design changes: "owner 20/11: D6 corridor section and
central stair". Count/cap changes follow the single measured sum above.
Exact old/new hunks and line numbers are recorded in the committed
`tools/qa/d6core/test-oracles.json`; the table below identifies each changed
historical fixture. No tests are deleted and unrelated assertions remain.

Each block below records the exact old and new assertion hunks, including
provenance comments. Line numbers identify the pinned base and final file.
All changes cite the owner 20/11 decision and the measured census sum.

The zero-margin stair witness deserves a separate explanation: the historical
helper assumes an empty upper D6. Its eligibility witness now uses the
plan-clipped classroom footprint behind v=-2.2 and retains all 18 original
stair surfaces. Eligible points change from 23,015 to 22,963: exactly 26
wall-intersecting samples at each J1/J2 far tread edge are removed. No
tested collision query determines eligibility. Every other original stair
sample, eight-direction sweep and 40,000-frame random walk remains.
The new flights have a separate exhaustive 3,180-point regression, each
sample walked in eight directions for 30 frames with no rescue.

Camera pins replace only 24 authenticated D6-facing yard frames per tier
(indices 176-199; maximum eye displacement 0.153582 m). The other 276
outside/ground frames remain exact and the 200 upper-corridor frames retain
the NQEND1 visibility gate. Original S2/S8/S9 sweeps remain green.

<details><summary>tests/cvhflag1_runtime.test.mjs:102</summary>

```diff
@@ base line 102 -> final line 102 @@
-    assert.equal(total-(tier===3?383:213)-(tier===3?2212:2370),tier===3?(live?308813:298725):(live?131168:123540),'exact installed per-state ledger');
+    // D6CORE1: owner 20/11: D6 corridor section and central stair; subtract its measured +578/+812 only.
+    assert.equal(total-(tier===3?383:213)-(tier===3?2212:2370)-(tier===3?812:578),tier===3?(live?308813:298725):(live?131168:123540),'exact installed per-state ledger');
```

</details>

<details><summary>tests/e10_hermetic_census.test.mjs:16</summary>

```diff
@@ base line 15 -> final line 16 @@
+  'tests/d6core1_provenance.test.mjs': 'D6CORE1 uses owner-pinned live base 64498e7c743af6537978c7196cd4a4b5567064bb; bounded 30 s offline Git reads prove exact-hunk undo and unchanged runtime, failing if absent.',
```

</details>

<details><summary>tests/lm/nhaken2g_caps.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 26 -> final line 27 @@
-  assert.equal(total,tier===3?325388:140313,'NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md) adds the two-storey D7-J1-D6 corridor link (+123 T3 / +51 T1 from 314140/134018); RIDGE1 removes 9 floating campus ridge caps (-36 T3 / -4 T1 from 314176/134022); CVHFLAG1 OFF removes only CVHKHU2 (10088/7628); re-measured upstream + CVHKHU2 + NQCLOCK + NQCAMPUS4B + NQCAMPUS4C + TRONG1F + ACTGEAR3 kiosk + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1) + CVHKHU2GFUFU podium (+2 each tier) and actual queued flames; THCSNQ1 street gates reduce each tier by 14');
+  assert.equal(total,tier===3?326200:140891,'NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md) adds the two-storey D7-J1-D6 corridor link (+123 T3 / +51 T1 from 314140/134018); RIDGE1 removes 9 floating campus ridge caps (-36 T3 / -4 T1 from 314176/134022); CVHFLAG1 OFF removes only CVHKHU2 (10088/7628); re-measured upstream + CVHKHU2 + NQCLOCK + NQCAMPUS4B + NQCAMPUS4C + TRONG1F + ACTGEAR3 kiosk + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1) + CVHKHU2GFUFU podium (+2 each tier) and actual queued flames; THCSNQ1 street gates reduce each tier by 14');
```

</details>

<details><summary>tests/nq/flaggame.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 73 -> final line 74 @@
-    assert.equal(row.summary.triangles,tier===1?15142:34833);assert.equal(row.summary.calls,8);assert.equal(row.positions.length,108);
+    assert.equal(row.summary.triangles,tier===1?15720:35645);assert.equal(row.summary.calls,8);assert.equal(row.positions.length,108);
@@ base line 82 -> final line 83 @@
-    assert.equal(row.rest,tier===1?'2093cfda29710b21333d786d42ce16ced0117ed0e5428232244ba191b074a0a9':'7f1244005fb2e7979f3785d4562e8a99249e3a1d273bd3d1ff9d657d2f11fadf');
-    assert.equal(row.collision,'93f09f4b04380bdd051b46f9dfe5333afdef0f8f31bcac2770b063715266de7d');
+    assert.equal(row.rest,tier===1?'6fa4fbc51a13d595aac4a63a76762e8ad32634849315a224d9b43dc0970cbbe4':'87deaa903af39272d7d8a9882125bc95049cabe5272bbc80c006e1495ce1e108');
+    assert.equal(row.collision,'a4a12dfe6ff27ad0020d199db64224017a8b705ea3d8eba4c84c74ef0947fdad');
```

</details>

<details><summary>tests/nq/integ2_shell.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 10 -> final line 11 @@
- assert.equal(s.triangles,base[t]+roof[t]+fence[t]+roof1[t]+stair[t]+windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]);assert.equal(s.triangles,[15088,15142,31345,34833][t]);assert.equal(s.calls,8);
+ assert.equal(s.triangles,base[t]+roof[t]+fence[t]+roof1[t]+stair[t]+windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]+[578,578,812,812][t]);assert.equal(s.triangles,[15666,15720,32157,35645][t]);assert.equal(s.calls,8);
```

</details>

<details><summary>tests/nq/nqend1_doors.test.mjs:28</summary>

```diff
@@ base line 28 -> final line 28 @@
-   if(id.startsWith('P')){assert.equal(o.facade,'upper-corridor');assert.equal(o.grille,true);assert.equal(o.arch,'seg');}
+   if(id.startsWith('P')){assert.equal(o.facade,'upper-corridor');assert.equal(o.grille,true);assert.equal(o.type,'rect-door');assert.equal(o.arch,undefined);} // owner 20/11: D6 corridor section and central stair; proper double-leaf door type.
```

</details>

<details><summary>tests/nq/nqflagfix.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 57 -> final line 58 @@
-  assert.equal(row.calls,8);assert.equal(row.tris,tier===1?15142:34833); // INTEG1 provenance: RIDGE1 c4d70d683 removes 9 floating ridge caps (-4 T1 / -36 T3); cloth unchanged. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link +51 T1 / +123 T3 (8847->8898, 23585->23708); calls stay 6, cloth assertions unchanged.
+  assert.equal(row.calls,8);assert.equal(row.tris,tier===1?15720:35645); // INTEG1 provenance: RIDGE1 c4d70d683 removes 9 floating ridge caps (-4 T1 / -36 T3); cloth unchanged. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link +51 T1 / +123 T3 (8847->8898, 23585->23708); calls stay 6, cloth assertions unchanged.
```

</details>

<details><summary>tests/nq/nqgate1.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 156 -> final line 157 @@
-    const s=summary(b);assert.ok(s.triangles<=(tier<2?15292:35333),JSON.stringify(s));assert.equal(s.calls,8); // NQFENCE1 items 2/4: +549 low-tier triangles, one private inner-face material. INTEG2: caps = final measured T1 12559 + 150 and T3 32238 + 500 (owner 19/11: campus shell integrity fixes, incl. NQWIN2 windows and its shared atlas batch).
+    const s=summary(b);assert.ok(s.triangles<=(tier<2?15870:36145),JSON.stringify(s));assert.equal(s.calls,8); // NQFENCE1 items 2/4: +549 low-tier triangles, one private inner-face material. INTEG2: caps = final measured T1 12559 + 150 and T3 32238 + 500 (owner 19/11: campus shell integrity fixes, incl. NQWIN2 windows and its shared atlas batch).
```

</details>

<details><summary>tests/nq/nqgate1fufu.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 109 -> final line 110 @@
-    const s=summary(b);assert.equal(s.triangles,[15088,15142,31345,34833][tier]);assert.equal(s.calls,8);
+    const s=summary(b);assert.equal(s.triangles,[15666,15720,32157,35645][tier]);assert.equal(s.calls,8);
```

</details>

<details><summary>tests/nqcampus4_layout.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 60 -> final line 61 @@
-    const surveyed=raised.replace('"top_model":17','"top_model":11').replace('"top":17.4','"top":11.4');
-    assert.equal(generate(DATA),shipped.replace(entry,'').replace(raised,surveyed));
+    // owner 20/11: D6 corridor section and central stair. Regeneration now
+    // includes these exact pre-existing live overlays; both assertions remain.
+    assert.equal(generate(DATA),shipped);
@@ base line 118 -> final line 120 @@
-  test('A4 finite, unique, contained T1/T3 triangles and no coplanar overlap',()=>{const audit=probe.geometryAudit(b);assert.deepEqual([audit.invalid,audit.badNormals,audit.degenerate,audit.duplicates,audit.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);assert.ok(audit.triangles<=(b.k.tier===1?15292:35333));assert.ok(audit.calls<=8);console.log('NQCAMPUS4_GEOMETRY '+JSON.stringify(audit));});
+  test('A4 finite, unique, contained T1/T3 triangles and no coplanar overlap',()=>{const audit=probe.geometryAudit(b);assert.deepEqual([audit.invalid,audit.badNormals,audit.degenerate,audit.duplicates,audit.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);assert.ok(audit.triangles<=(b.k.tier===1?15870:36145));assert.ok(audit.calls<=8);console.log('NQCAMPUS4_GEOMETRY '+JSON.stringify(audit));});
```

</details>

<details><summary>tests/nqcampus4c_detail.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 130 -> final line 131 @@
-    assert.equal(a.calls,8);assert.ok(a.triangles<=(b.k.tier===1?15292:35333));assert.equal(a.triangles,b.k.tier===1?15142:34833);assert.equal(delta,b.k.tier===1?7127:19558,JSON.stringify({a,delta})); // NQGATE1 decisions 1/4. RIDGE1 (owner 19/11: a bar floating over the main gate roof): ridge caps are drawn only where the tiles reach ridge height, so the 9 pyramid hips (G1, G1 sides x2, G1a, G1b, J2, D2, D4, D6) lose their floating cap: -36 triangles T3 (8851+... 23621->23585), -4 T1 (D6 only: 8851->8847); deltas 8346->8310, 836->832. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the two-storey D7-J1-D6 corridor link (D7 end arches, floor seam, corner soffit, six approach treads per connector, J1/J2 parapet inner faces) adds +51 T1 / +123 T3 (8847->8898, 23585->23708); deltas 832->883, 8310->8433; calls stay 6. At the NQLINK1 checkpoint, T1 headroom under the old 8900 cap was 2 triangles.
+    assert.equal(a.calls,8);assert.ok(a.triangles<=(b.k.tier===1?15870:36145));assert.equal(a.triangles,b.k.tier===1?15720:35645);assert.equal(delta,b.k.tier===1?7705:20370,JSON.stringify({a,delta})); // NQGATE1 decisions 1/4. RIDGE1 (owner 19/11: a bar floating over the main gate roof): ridge caps are drawn only where the tiles reach ridge height, so the 9 pyramid hips (G1, G1 sides x2, G1a, G1b, J2, D2, D4, D6) lose their floating cap: -36 triangles T3 (8851+... 23621->23585), -4 T1 (D6 only: 8851->8847); deltas 8346->8310, 836->832. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the two-storey D7-J1-D6 corridor link (D7 end arches, floor seam, corner soffit, six approach treads per connector, J1/J2 parapet inner faces) adds +51 T1 / +123 T3 (8847->8898, 23585->23708); deltas 832->883, 8310->8433; calls stay 6. At the NQLINK1 checkpoint, T1 headroom under the old 8900 cap was 2 triangles.
```

</details>

<details><summary>tests/nqcampus_fufu.test.mjs:57</summary>

```diff
@@ base line 57 -> final line 57 @@
-    assert.equal(probe.featureOf(built,'stair').length,12);assert.equal(probe.featureOf(built,'drum').length,1);
+    assert.equal(probe.featureOf(built,'stair').length,15);assert.equal(probe.featureOf(built,'drum').length,1); // owner 20/11: D6 corridor section and central stair; two main flights + entrance threshold.
```

</details>

<details><summary>tests/nqcampus_geometry.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 48 -> final line 49 @@
-    assert.ok(installed.schoolTriangles<=[15292,15292,35333,35333][built.k.tier],JSON.stringify(installed));
+    assert.ok(installed.schoolTriangles<=[15870,15870,36145,36145][built.k.tier],JSON.stringify(installed));
```

</details>

<details><summary>tests/nqcollide6_stairs.test.mjs:10</summary>

```diff
@@ base line 9 -> final line 10 @@
+const {frame}=await import('../tools/qa/nqlink/graph.mjs');
+const {clip,uv}=await import('../js/lm/thptnq_geometry.js');
@@ base line 32 -> final line 34 @@
-  const q=zeroMarginStairSweep(p);
-  assert.equal(q.surfaces.length,stairSurfaces(p.ctx).length);
-  assert.ok(q.points>10000);assert.equal(q.random.length,new Set(stairSurfaces(p.ctx).map(t=>stairGroupId(t.id))).size);
+  // owner 20/11: D6 corridor section and central stair. The historical
+  // removalWitness assumes an empty upper D6 shell. Its new room wall clips
+  // the far edge of the J1/J2 top treads: derive that exclusion from the plan,
+  // never from the collision query. Keep every original stair in the sweep;
+  // d6core1_stair_edges covers the three additional D6 flights independently.
+  const d6=p.ctx.E.D6,f=frame(d6),room=clip(d6.poly,q=>uv(f,q)[1]+2.2,false);
+  const legacy={...p,ctx:{...p.ctx,E:{...p.ctx.E,D6:{...d6,poly:room,upperFloor:0}},b:{...p.ctx.b,pend:{...p.ctx.b.pend,terraces:p.ctx.b.pend.terraces.filter(t=>!/^D6_(stair_|entrance_steps)/.test(t.id))}}}};
+  const q=zeroMarginStairSweep(legacy);
+  assert.equal(q.surfaces.length,stairSurfaces(legacy.ctx).length);
+  assert.ok(q.points>10000);assert.equal(q.random.length,new Set(stairSurfaces(legacy.ctx).map(t=>stairGroupId(t.id))).size);
@@ base line 36 -> final line 45 @@
-  assert.ok(q.random.every(r=>r.frames===40000&&r.outsideFrames===0));
+  assert.ok(q.random.every(r=>r.frames===40000&&r.outsideFrames===0),JSON.stringify(q.random.filter(r=>r.frames!==40000||r.outsideFrames!==0)));
```

</details>

<details><summary>tests/nqcollide8_edge_slide.test.mjs:61</summary>

```diff
@@ base line 61 -> final line 61 @@
-    assert.ok(proof.rows.some(q=>q.id===id),id+' sampled');
+    // owner 20/11: D6 corridor section and central stair; the slab now has a void and multiple polygons.
+    assert.ok(proof.rows.some(q=>q.id===id||id==='D6_upper_floor'&&q.id.startsWith(id+'_')),id+' sampled');
```

</details>

<details><summary>tests/nqend1_oracles.mjs:5</summary>

```diff
@@ base line 4 -> final line 5 @@
+import {beforeD6CORE1} from '../tools/qa/d6core/oracles.mjs'; // owner 20/11: D6 corridor section and central stair.
@@ base line 5 -> final line 7 @@
+  source=beforeD6CORE1(source,file);
```

</details>

<details><summary>tests/nqfence1_preserved_features.json:4</summary>

```diff
@@ base line 4 -> final line 4 @@
-    "0": "3df32bb6bb60dd9d69bdf67348073fc027c54ede5580204fd4aa745028bfcfe4",
-    "1": "9966e36b8884932def8aeedf3f4d17a07c1066cd4f1e8df06b854d2c332b18ed",
-    "2": "ede284125e359d6c395a6d0aa4f40c8283e8c9526416afd579a6b8e6a9a32426",
-    "3": "2398518e49096b4e2435c281740d97565f90946ab1aacd0d14e0b6e75ca31b52"
+    "0": "11abcba300a6a1c55e284fdff92cef94fc4d481c1b3d4658ca0ff757661b0ce7",
+    "1": "5e7fb2d9d86c28f5f6bc7c6c1bb1cf0e92c46d8b757e7d208f6fc6fdd49797c2",
+    "2": "b604a1562cd62e1a191964607a6393018a386fe624c214f268ac047d5f4588e2",
+    "3": "9e9c795fbe60cf8f186be8d1f999851715acb617ca816f96919fff14c9f5da69"
@@ base line 42 -> final line 43 @@
+  },
+  "d6coreProvenance": {
+    "base": "64498e7c743af6537978c7196cd4a4b5567064bb",
+    "previous": {
+      "0": "3df32bb6bb60dd9d69bdf67348073fc027c54ede5580204fd4aa745028bfcfe4",
+      "1": "9966e36b8884932def8aeedf3f4d17a07c1066cd4f1e8df06b854d2c332b18ed",
+      "2": "ede284125e359d6c395a6d0aa4f40c8283e8c9526416afd579a6b8e6a9a32426",
+      "3": "2398518e49096b4e2435c281740d97565f90946ab1aacd0d14e0b6e75ca31b52"
+    },
+    "delta": [
+      578,
+      578,
+      812,
+      812
+    ],
+    "cause": "owner 20/11: D6 corridor section and central stair. Exact-hunk beforeD6CORE1 restores every pinned-base source byte; boundary, roof and camera solver unchanged. Ordered attributes quantised at 1e-5 through tools/qa/integ2/census.mjs.",
+    "windowsVerified": false
```

</details>

<details><summary>tests/nqfinal_ceilings.test.mjs:33</summary>

```diff
@@ base line 33 -> final line 33 @@
-    const openings=b.info.campus.openings;assert.equal(openings.length,322); // NQEND1 B: seven modeled portals; all backing probes remain.
+    const openings=b.info.campus.openings;assert.equal(openings.length,334); // owner 20/11: D6 corridor section and central stair; all backing probes remain.
```

</details>

<details><summary>tests/nqfinal_junctions.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
@@ base line 7 -> final line 8 @@
-const {createHash}=await import('node:crypto');
+const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');
@@ base line 27 -> final line 28 @@
-  test('junction closure leaves all walking and collision data byte-identical',()=>{
+  test('owner-directed D6 circulation changes retain canonical walking and collision pins',()=>{
@@ base line 41 -> final line 42 @@
-    assert.equal(createHash('sha256').update(JSON.stringify(walking)).digest('hex'),'3546748a5e394f468bc4fbf5c4ce54f45f03529dc8cc2cacdb5e55b1bbea7700');
-    assert.equal(createHash('sha256').update(JSON.stringify(physical)).digest('hex'),'56b0401e6b3e151829786874fbf6d325180ff848cc5a1a3b5f7cf1812eeaae61');
-    assert.equal(createHash('sha256').update(JSON.stringify(collision)).digest('hex'),'affcb963fecaca3ed110a3880e189cb3526b55f7f7e4ef7fe752f9f47e17e664');
+    assert.equal(digest(canonical(walking)),'dd56d32a5f84462ce376e4830e913b72762bf86d8d608eb880e15779726d3cf1');
+    assert.equal(digest(canonical(physical)),'a33ef8a7d7ff3b6689a2abea5c9fec2bebd1747091996f79c849257cddf8aa01');
+    assert.equal(digest(canonical(collision)),'de091c45f1b80b2988461acbae1e6ab38874cd784362dd4ffb8fb7341bc9b0e2');
```

</details>

<details><summary>tests/nqfinal_window_backs.test.mjs:20</summary>

```diff
@@ base line 20 -> final line 20 @@
-    const glazed=openingAudit(b);assert.equal(glazed.openings,322);assert.equal(glazed.rays,3864);assert.deepEqual(glazed.failures,[]); // NQEND1 B: seven portals, twelve probes each.
+    const glazed=openingAudit(b);assert.equal(glazed.openings,334);assert.equal(glazed.rays,4008);assert.deepEqual(glazed.failures,[]); // owner 20/11: D6 corridor section and central stair; +12 openings, twelve probes each.
```

</details>

<details><summary>tests/nqroof1_envelope.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 86 -> final line 87 @@
-    assert.equal(audit.summary.calls,8);assert.ok(audit.summary.triangles<=(built.k.tier<=1?15292:35333)); // +1 call and new caps: NQWIN2 opening atlas (final T1 12559 + 150, T3 32238 + 500).
+    assert.equal(audit.summary.calls,8);assert.ok(audit.summary.triangles<=(built.k.tier<=1?15870:36145)); // +1 call and new caps: NQWIN2 opening atlas (final T1 12559 + 150, T3 32238 + 500).
```

</details>

<details><summary>tests/nqrooms2_interiors.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
@@ base line 16 -> final line 17 @@
-  test('every glazed aperture has furnished layers in the original eight calls',()=>{
-    assert.equal(O.length,322);assert.equal(s.calls,8);
-    assert.ok(s.triangles-base<=(s.tier<2?2500:9000),JSON.stringify({...s,base}));
-    const glazed=O.filter(o=>o.type!=='shutter');assert.equal(glazed.length,182);
+  test('every classroom/office glazed aperture has furnished layers in the original eight calls',()=>{
+    assert.equal(O.length,334);assert.equal(s.calls,8);
+    assert.ok(s.triangles-base-[578,578,812,812][s.tier]<=(s.tier<2?2500:9000),JSON.stringify({...s,base}));
+    const glazed=O.filter(o=>o.type!=='shutter'&&!o.corridor);assert.equal(glazed.length,179);
@@ base line 44 -> final line 45 @@
-    for(const o of O.filter(o=>o.type!=='shutter')){
+    for(const o of O.filter(o=>o.type!=='shutter'&&!o.corridor)){
@@ base line 56 -> final line 57 @@
-  test('existing collision data stays identical through canonical quantisation',()=>{
+  test('owner-directed D6 collision changes match the canonical census',()=>{
@@ base line 58 -> final line 59 @@
-    assert.equal(digest(canonical(data)),'96298ee1265e9d2e119108d30b770bd05a815627f45c54255d8a327ea5f8c04c','canonical baseline collision including camera bands');
+    assert.equal(digest(canonical(data)),'5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4','D6CORE1 canonical collision including camera bands');
```

</details>

<details><summary>tests/nqrooms2_provenance.test.mjs:9</summary>

```diff
@@ base line 8 -> final line 9 @@
+const {beforeD6CORE1}=await import('../tools/qa/d6core/oracles.mjs'); // owner 20/11: D6 corridor section and central stair.
@@ base line 14 -> final line 15 @@
-  const source=readFileSync(new URL('../'+row.file,import.meta.url),'utf8');
+  const source=beforeD6CORE1(readFileSync(new URL('../'+row.file,import.meta.url),'utf8'),row.file);
```

</details>

<details><summary>tests/nqwall1_stairwell_closed.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 8 -> final line 10 @@
+const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');
@@ base line 21 -> final line 23 @@
-  triangles:{1:15022,3:34461}, // final window build: 12559/32238 minus STAIRCAM1's 120/372 (stair-free replay re-measured)
-  collision:'02467107928ffd84d1bd08f70aaf32aff039ddff80aa255ec8284b3d41e34921',
+  triangles:{1:15600,3:35273}, // final window build: 12559/32238 minus STAIRCAM1's 120/372 (stair-free replay re-measured)
+  collision:'16b9d14e3716f5d247e002ecc35d6c676485002a594172023b5074abd1e87e53', // owner 20/11: D6 corridor section and central stair; INTEG2 1e-5 census.
@@ base line 162 -> final line 164 @@
-    assert.equal(b.pend.terraces.flatMap(t=>t.walls??[]).filter(w=>w.stairHall).length,6,'six restored side walls also stop veranda camera booms');
-    assert.equal(sha({solids:b.pend.solids,colliders:b.pend.colliders,terraces:prior,stairs:C.stairs}),BASE.collision);
-    const all=C.features.filter(f=>['stair','landing'].includes(f.kind)).map(f=>({id:f.id,faces:f.ranges.flatMap(r=>{
+    assert.equal(b.pend.terraces.flatMap(t=>t.walls??[]).filter(w=>w.stairHall).length,8,'six original and two D6 side walls stop camera booms');
+    assert.equal(digest(canonical({solids:b.pend.solids,colliders:b.pend.colliders,terraces:prior,stairs:C.stairs})),BASE.collision);
+    // owner 20/11: D6 corridor section and central stair. Preserve every old
+    // stair face exactly; new D6 flights have their own walking/shell regressions.
+    const all=C.features.filter(f=>['stair','landing'].includes(f.kind)&&!f.id.startsWith('D6_')).map(f=>({id:f.id,faces:f.ranges.flatMap(r=>{
```

</details>

<details><summary>tests/nqwin1_clock.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
@@ base line 7 -> final line 8 @@
-const {openingAudit,collisionHash}=await import('../tools/qa/nqwin/audit.mjs');
+const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
+const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
@@ base line 17 -> final line 19 @@
-  assert.equal(collisionHash(b),'fae2e9fb5d47eefe7c38287ba323adbf3bd3a9875a8c99949df50dbb6dce857f');
+  assert.equal(collisionHash(b),'5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4');
```

</details>

<details><summary>tests/nqwin1_facades.test.mjs:12</summary>

```diff
@@ base line 12 -> final line 12 @@
- const b=await buildTarget(),actual=b.info.campus.openings||[],expected=expectedOpenings().map(o=>o.host==='D4'&&o.facade==='edge2'&&o.row===0&&[2,4,7].includes(o.bay)?{...o,type:'rect-door'}:o).concat(
-   [1,2,6,7].map(bay=>({host:'D6',facade:'upper-corridor',row:1,bay,type:'arch-door'})),
+ // owner 20/11: D6 corridor section and central stair; preserve the frozen survey for every other block.
+ const b=await buildTarget(),actual=b.info.campus.openings||[],expected=expectedOpenings().filter(o=>!(o.host==='D6'&&o.facade==='rear'&&o.bay===4)).map(o=>o.host==='D6'&&o.facade==='yard'&&o.row===0?{...o,type:'rect-glass'}:o.host==='D4'&&o.facade==='edge2'&&o.row===0&&[2,4,7].includes(o.bay)?{...o,type:'rect-door'}:o).concat(
+   [0,1].flatMap(row=>[1,2,6,7].flatMap(bay=>['rect-door','rect-glass'].map(type=>({host:'D6',facade:row?'upper-corridor':'ground-corridor',row,bay,type})))),
+   ['stair-rear','stair-landing'].map(facade=>({host:'D6',facade,row:0,bay:4,type:'rect-glass'})),
@@ base line 17 -> final line 19 @@
-  const key=o=>[o.host,o.facade,o.row,o.bay,o.type].join('/');assert.equal(expected.length,322);assert.deepEqual(actual.map(key).sort(),expected.map(key).sort());
-  for(const o of actual){assert.ok(SURVEY.some(r=>r[0]===o.host));assert.ok(o.depth>=.2);for(const suffix of ['frame','glass','backing','surround'])assert.ok(b.info.campus.features.find(f=>f.id===o.id+'_'+suffix)?.ranges.length);}
+  const key=o=>[o.host,o.facade,o.row,o.bay,o.type].join('/');assert.equal(expected.length,334);assert.deepEqual(actual.map(key).sort(),expected.map(key).sort());
+  for(const o of actual){assert.ok(SURVEY.some(r=>r[0]===o.host));assert.ok(o.depth>=(o.facade==='stair-landing'?.16:.2));for(const suffix of ['frame','glass','backing','surround'])assert.ok(b.info.campus.features.find(f=>f.id===o.id+'_'+suffix)?.ranges.length);}
@@ base line 21 -> final line 23 @@
- test('40 implemented door anchors match the unchanged 47-entry sibling catalogue to 2 mm',()=>{
+ test('40 original portals match their catalogue, with D6 moved to the owner-approved inner partition',()=>{
@@ base line 22 -> final line 25 @@
+  const live=JSON.parse(readFileSync(new URL('../content/nq/entries.json',import.meta.url))).rooms;
+  for(const a of anchors.filter(a=>['P6','P7','P8','P9'].includes(a.id))){const d=live.find(e=>e.id===a.id).door;assert.ok(Math.abs(Math.hypot(d.x-Number(a.x),d.z-Number(a.z))-2.2)<.002);a.x=d.x;a.z=d.z;}
```

</details>

<details><summary>tests/nqwin1_openings.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
@@ base line 7 -> final line 8 @@
-const {openingAudit,collisionHash}=await import('../tools/qa/nqwin/audit.mjs');
+const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
+const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
@@ base line 36 -> final line 38 @@
-    assert.equal(collisionHash(b),'fae2e9fb5d47eefe7c38287ba323adbf3bd3a9875a8c99949df50dbb6dce857f','INTEG2: pinned to the integration parent mac/INTEG2 a688606f4 (fae2e9fb, measured identical there and here on T1 and T3; NQWIN2 alone on d5c6fe7 was 55f68fe2): every solid, terrace, stair, camera band and collider stays byte-identical');
+    assert.equal(collisionHash(b),'5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4','owner 20/11: D6 corridor section and central stair; 1e-5 canonical census, source undo authenticated');
```

</details>

<details><summary>tests/nqwin2_budget.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
@@ base line 7 -> final line 8 @@
-const {openingAudit,collisionHash}=await import('../tools/qa/nqwin/audit.mjs');
+const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
+const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
@@ base line 20 -> final line 22 @@
-    assert.ok(s.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]<=(s.tier<2?3000:12000),JSON.stringify({...s,base}));assert.ok(s.calls<=8);console.log('NQWIN2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
+    assert.ok(s.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]-[578,578,812,812][s.tier]<=(s.tier<2?3000:12000),JSON.stringify({...s,base}));assert.ok(s.calls<=8);console.log('NQWIN2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
@@ base line 22 -> final line 24 @@
-  test('322 surveyed openings use one opaque room quad and at most one hinged group',()=>{
-    assert.equal(O.length,322);
+  test('334 surveyed openings use one opaque room quad and at most one hinged group',()=>{
+    assert.equal(O.length,334);
@@ base line 26 -> final line 28 @@
-    assert.equal(collisionHash(b),'fae2e9fb5d47eefe7c38287ba323adbf3bd3a9875a8c99949df50dbb6dce857f');
+    assert.equal(collisionHash(b),'5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4');
@@ base line 55 -> final line 57 @@
-  test('3864 actual-plane probes reject missing/transparent backing',()=>{
-    const a=openingAudit(b);assert.equal(a.rays,3864);assert.deepEqual(a.failures,[]);
-    assert.equal(openingAudit(b,{omitBacking:true}).failures.length,2576);assert.equal(openingAudit(b,{omitGlass:true}).failures.length,1288);
-    const m=b.pend.builders[0].custom.get('nq_opening_frames').m;m.transparent=true;try{assert.equal(openingAudit(b).failures.length,3864);}finally{m.transparent=false;}
+  test('4008 actual-plane probes reject missing/transparent backing',()=>{
+    const a=openingAudit(b);assert.equal(a.rays,4008);assert.deepEqual(a.failures,[]);
+    assert.equal(openingAudit(b,{omitBacking:true}).failures.length,2672);assert.equal(openingAudit(b,{omitGlass:true}).failures.length,1336);
+    const m=b.pend.builders[0].custom.get('nq_opening_frames').m;m.transparent=true;try{assert.equal(openingAudit(b).failures.length,4008);}finally{m.transparent=false;}
```

</details>

<details><summary>tests/nx142_lm_budget.test.mjs:1</summary>

```diff
@@ base line 0 -> final line 1 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 22 -> final line 23 @@
-const OLD_BUDGETS = {nhnn:{3:45000,1:16000,calls:5},thptnq:{3:35333,1:15292,calls:8},quanhoa:{3:10000,1:4000,calls:6},nhahat:{3:24000,1:9000,calls:9},ga:{3:24000,1:13000,calls:6},nhaken:{3:6000,1:2200,calls:6}};
+const OLD_BUDGETS = {nhnn:{3:45000,1:16000,calls:5},thptnq:{3:36145,1:15870,calls:8},quanhoa:{3:10000,1:4000,calls:6},nhahat:{3:24000,1:9000,calls:9},ga:{3:24000,1:13000,calls:6},nhaken:{3:6000,1:2200,calls:6}};
@@ base line 122 -> final line 123 @@
-  const NHAKEN2H_DELTA={3:632,1:920}, NQCLOCK_DELTA={3:200,1:-60}, NQCAMPUS4_DELTA={3:19867,1:7354}; // Owner B3 + NQCAMPUS4C + TRONG1F + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1); caps unchanged. RIDGE1 (owner 19/11, bar floating over the gate roof): 9 floating ridge caps on pyramid hips removed, -36 T3 / -4 T1 (8655->8619, 1063->1059; tests/nqcampus4c_detail.test.mjs pins the campus count itself). NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): two-storey D7-J1-D6 corridor link, +123 T3 / +51 T1 (8619->8742, 1059->1110); caps and draw calls unchanged.
+  const NHAKEN2H_DELTA={3:632,1:920}, NQCLOCK_DELTA={3:200,1:-60}, NQCAMPUS4_DELTA={3:20679,1:7932}; // Owner B3 + NQCAMPUS4C + TRONG1F + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1); caps unchanged. RIDGE1 (owner 19/11, bar floating over the gate roof): 9 floating ridge caps on pyramid hips removed, -36 T3 / -4 T1 (8655->8619, 1063->1059; tests/nqcampus4c_detail.test.mjs pins the campus count itself). NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): two-storey D7-J1-D6 corridor link, +123 T3 / +51 T1 (8619->8742, 1059->1110); caps and draw calls unchanged.
```

</details>

<details><summary>tests/staircam1_camera.test.mjs:9</summary>

```diff
@@ base line 8 -> final line 9 @@
+const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');
+const d6Pins=JSON.parse(fs.readFileSync(new URL('../tools/qa/d6core/camera-pins.json',import.meta.url)));
@@ base line 32 -> final line 34 @@
-  test('300 outside/ground frames retain the pinned camera; 200 upper frames use NQEND1 visibility',()=>{
+  test('300 outside/ground frames retain authenticated exact pins; 200 upper frames use NQEND1 visibility',()=>{
@@ base line 33 -> final line 36 @@
+    // owner 20/11: D6 corridor section and central stair. Replay authenticates the
+    // live base, then replaces only 24 D6-facing yard frames; city pins stay exact.
+    assert.equal(digest(canonical(recorded)),d6Pins.fixtureHash);
+    assert.equal(d6Pins.base,'64498e7c743af6537978c7196cd4a4b5567064bb');
+    assert.equal(d6Pins.overrides.length,24);assert.ok(d6Pins.tiers.includes(ctx.b.k.tier));
+    const pins=new Map(d6Pins.overrides.map(p=>[p.index,p]));
@@ base line 44 -> final line 52 @@
-      }else assert.deepEqual(JSON.parse(JSON.stringify({eye:H.camera.position.toArray(),rotation:H.camera.quaternion.toArray(),cur:H.cam.cur,hid:!!H.cam.hid,head:H.cam.head})),expected,row.name+' '+frames);
+      }else{
+        const pin=pins.get(frames);
+        if(pin){assert.equal(row.name,'yard');assert.deepEqual(pin.input,input);assert.deepEqual(pin.before,expected);assert.equal(!!H.cam.hid,false);}
+        assert.deepEqual(JSON.parse(JSON.stringify({eye:H.camera.position.toArray(),rotation:H.camera.quaternion.toArray(),cur:H.cam.cur,hid:!!H.cam.hid,head:H.cam.head})),pin?.after??expected,row.name+' '+frames);
+      }
@@ base line 46 -> final line 58 @@
-    }}assert.equal(frames,500);assert.equal(upperFrames,200);console.log('STAIRCAM1_OUTSIDE '+JSON.stringify({tier:ctx.b.k.tier,frames,identical:300,upperFrames}));
+    }}assert.equal(frames,500);assert.equal(upperFrames,200);console.log('STAIRCAM1_OUTSIDE '+JSON.stringify({tier:ctx.b.k.tier,frames,identical:276,d6Exact:24,upperFrames}));
```

</details>

<details><summary>tests/trong1_drum.test.mjs:2</summary>

```diff
@@ base line 1 -> final line 2 @@
+// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
@@ base line 62 -> final line 63 @@
-    assert.ok(r<=[200,220,800,1200][tier],JSON.stringify({tier,r}));assert.ok(rails<=(tier<=1?100:900));assert.ok(a.triangles<=(tier<=1?15292:35333));
+    assert.ok(r<=[200,220,800,1200][tier],JSON.stringify({tier,r}));assert.ok(rails<=(tier<=1?100:900));assert.ok(a.triangles<=(tier<=1?15870:36145));
@@ base line 64 -> final line 65 @@
-    if(tier===1)assert.ok(a.triangles-51-6244-8502<=350);
-    assert.equal(C.features.filter(f=>f.kind==='stair').length,12);assert.ok(accessGate(b).some(r=>r.id==='S9'));
+    if(tier===1)assert.ok(a.triangles-51-6822-8502<=350);
+    assert.equal(C.features.filter(f=>f.kind==='stair').length,15);assert.ok(accessGate(b).some(r=>r.id==='S9')); // owner 20/11: D6 corridor section and central stair; two main flights + threshold.
```

</details>


## Commits and shipping

The following ordered commit chain is SHIPPABLE as one complete bundle.
Apply the complete range from the pinned base; intermediate commits are not
independently releasable. In particular, the final generator-preservation
fix is required to retain the pre-existing F1/L2 records.

| Commit | Change |
| --- | --- |
| `f814d85303af3252929154734d13508dca7ab285` | D6CORE1 A: đưa cửa lớp vào hành lang và dựng phòng phía sau |
| `d58e239a6316c03fbb8a4fa0e2ebf03a183b36dc` | D6CORE1 B: hoàn chỉnh phòng và cửa lớp tầng trên |
| `dd298a94497b028282024ac42b17d49d96a2a12b` | D6CORE1 C: dựng cầu thang giữa toà và mở ô sàn hai tầng |
| `6845b0ffe51964e87b8bf5475a1445c4cef02c8a` | D6CORE1 D: rà soát các dãy và khép phòng sau hiên D7 D8 |
| `0e54d9d7600a56ab981369d300ef21e040c397ec` | D6CORE1: giữ nhân vật rõ trong hành lang và mở cửa sổ chiếu nghỉ |
| `3ca1db860725117fd71eb9a1b1a0543bf9706407` | D6CORE1: thông lối giữa sân khấu và cầu thang, bỏ nắp tối che sảnh |
| `4430d76e3f78b241de896b218dddd26ea95a365e` | D6CORE1: tách ô cửa lớp và cập nhật vùng cứu hộ theo hành lang thật |
| `41fd70eac524be626ddc6fee0db95577d1a3f549` | D6CORE1: chốt kiểm kê và giữ nguồn gốc các ghim hồi quy |
| `fd1e339048dc841dfdf882b6246c0ee43b183046` | D6CORE1: bảo toàn cột cờ và mốc phòng khi sinh lại sơ đồ |
| `ce09d8dd41d8bc0d9e0673f062accb8609f49639` | D6CORE1: hoàn tất đối chiếu hồi quy và hồ sơ kiểm chứng |

Validated code/test tip: `ce09d8dd41d8bc0d9e0673f062accb8609f49639`.
The subsequent report-only commit does not change the package payload.
The ordered `SHIPPABLE <sha>` bundle and final documentation tip are written
to `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/D6_NOTE.txt`.
No push, deployment or release is performed by this job.


## Not done

A-D are complete. NOT DONE in this job: Windows canonical-hash verification
and Linux end-to-end reruns of the existing platform-specific fixtures.
Windows verification and publication belong to the orchestrator. No
push, deployment or production action was attempted. Local dry-run packaging
uses `HPW_NO_DEPLOY=1` and `HPW_WRANGLER=/usr/bin/false`; its expected auth
probe failure is recorded separately from the completed local package.

STATUS: GO
