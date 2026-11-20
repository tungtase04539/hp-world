# NQROOMS2 - furnished rooms through glass, night doors and phone frames

Pinned live base: `c56fea63b2c73df179fdf26025cb42eb161b53e4`. Branch: `mac/NQROOMS2`. The runtime in the tested package is `72e725c626625645277db5e378a30132814c9bd9`; later acceptance changes affect QA, provenance comments, narrowly updated old-behaviour assertions and documentation only. The report names the final cumulative shippable commit below. No push, deployment, release, server restart, production access or child agent was used.

## A - representation and room agreement

All **182 glazed openings** in the actual live catalogue now contain visible room artwork. The remaining 140 of the catalogue's 322 openings are opaque shutters. The task's historical 315 figure predates the seven doors added by NQEND1.

The representation uses five recessed atlas faces and, at high tiers or door openings, one alpha-tested furniture layer, all merged into the existing `nq_opening_frames|core` batch. There are no per-room scene objects, new materials or draw calls. The physical pocket is 0.44 m deep; the original canvas artwork projects a full classroom into that pocket. Moving sideways produces real relative parallax between the foreground, side walls and back layer. This is an economical exterior representation, not a new navigable interior mesh.

T0/1 use the existing 1024-square atlas and 126-pixel classroom tiles; T2/3 use the existing 2048-square atlas and 252-pixel tiles. Large classroom back tiles occupy two vertical atlas slots. Low-tier rectangular glazing now has actual wall cutouts, emitted as aligned bands to keep the low-tier geometry cost within the allowance. Stable lit flags select the same room ink in the emission map at night.

Classroom artwork includes a teacher's platform and desk, a blackboard on the right-hand teaching wall, rows of desks with benches, ceiling fans, a cabinet, portrait-shaped artwork and slogan-board shapes. No copied photo pixels, new historical claims or new user-facing strings are shipped. The room ID, number, layout class, right-hand blackboard and two-/three-column choice use the same entry catalogue and `roomVariation` as the enterable cells. P11 and the namesake classrooms use two columns. The supplied N047/N048/N050 photographs establish the furniture and wall direction; the comparison cameras are approximate, not photogrammetric matches.

| Room type | Glazed openings | Room-map/entry assignment | Visible furniture |
|---|---:|---|---|
| Classroom | 64 | D6/D7/D8, P1-P32 | Desks/benches, teaching wall, platform, desk, fans, cabinet, portrait/board shapes |
| Hall | 35 | D1/J2, D1-3/4/5 and A2-1/2 | Stage, curtains and chair rows |
| Library | 14 | D1-1/2 | Book shelves and reading tables |
| Office/staff | 48 | D3/D4/G1a/G1b; D4-1 through D4-6 and service rooms | Desk, cabinet/shelves, wall board and fans |
| Gym | 20 | D2 | Court markings and basketball apparatus |
| Health | 1 | East end of D7 | Bed, desk and cabinet |

The supplied `SO_DO_PHONG_HOC.md` assigns no physical lab or tradition room. Those locations have not been invented. A lab/tradition-room-specific representation remains NOT DONE pending an authoritative room assignment. Khu B/P33-P46 is outside the supplied main-campus plot and this change.

## B - night state

Window leaves and classroom doors close at 18:30 inclusive and reopen at 06:00 exclusive. Hall/gym event rooms keep their existing opening state. The existing stable room-light flag is preserved. The material codec carries small leaf descriptors; after worker/cache publication, one campus callback uses position, normal and UV arrays prepared once. Only a state transition uploads those attributes. There is no per-frame builder work, added triangle or added draw call. The existing door quad becomes a two-leaf closed-door atlas at night.

The packaged check probes `[18.499, 18.5, 5.999, 6]` and obtains `[false, true, true, false]` in both tiers. The regression also verifies event-room vertices stay unchanged, day arrays restore bit-for-bit, repeated stable-state calls do not upload buffers, and installation is idempotent.

## C - phone frame colour

Phone frame paint is calibrated to its lighting path with a darker green palette, higher timber roughness and lower environment intensity. The clock facade has a fixed vertex-colour correction in the same opening batch; room artwork remains white-modulated. PC palette and response are unchanged. Kick-panel beading falls from 1.2 to 0.55 logical atlas pixels, using a subdued turquoise on the phone tier.

Four world-projected 3x3 patches per view are compared at the same camera, light and 1280x960 viewport. The final worst channel difference is 6, below the required 8. These are real Metal captures of `qaTier=1`, not a claim of testing physical phone hardware. The builder foundation is 2 m; the walking deck's 2.08 m must not be used to project these material patches.

## D - narrow doors

All 27 narrow D1/D4/D6/gate-lodge doors swing 90 degrees inward with their hinge plane at least 3 cm behind the jamb. Wide veranda leaves retain their folded arrangement. The actual production-camera near-plane audit samples 1,350 poses per tier, in both walking directions, with zero intersections. The pinned base gives 48 intersections at T3 and puts leaves into the walking half-space. Walking/collision geometry is unchanged. Night closure uses the recorded inside-jamb plane.

## Budgets and shared totals

Shared totals were rebased once after runtime geometry was final. All counts come from the emitted campus buffers; all new geometry/collision digests use `tools/qa/integ2/census.mjs` with 1e-5 canonical quantisation. The geometry audit reports zero invalid values, bad normals, degenerates, duplicates, out-of-lot triangles and coplanar overlaps. Caps are exactly measured plus 150 at T1 and plus 500 at T3. Windows cross-platform hash verification is left to the orchestrator at ship time.


| Tier | Base | Final | Delta | Calls base/final | Hard allowance |
|---:|---:|---:|---:|---:|---:|
| 0 | 12718 | 15088 | +2370 | 8 / 8 | +2500 |
| 1 | 12772 | 15142 | +2370 | 8 / 8 | +2500 |
| 2 | 29133 | 31345 | +2212 | 8 / 8 | +9000 |
| 3 | 32621 | 34833 | +2212 | 8 / 8 | +9000 |

Sum check: `[12718,12772,29133,32621] + [2370,2370,2212,2212] = [15088,15142,31345,34833]`. Caps: `15142+150=15292`, `34833+500=35333`. Whole-landmark totals: `137943+2370=140313` (T1), `323176+2212=325388` (T3). The named shared-total tests and registry row use these values. No later runtime change required a second rebase.

## GPU timing and packaged proof

The required command was run locally with a 900-second timeout: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. `build-final.log` records the 4,661-file / 1,374.5 MB package for `72e725c62`, the deliberately unavailable Wrangler authentication check and the unexecuted dry-run command. Its exit 2 is not a deployment. The same local packager also produced the package directly (`build-local.log`). Base is the separately built pinned commit in `E/dist-base`. No real Wrangler/authentication was invoked.

All GPU commands use gpulock, an ephemeral loopback server and native ANGLE Metal / Apple M5 Ultra. T3 uses 1280x960 and phone qaTier=1 uses 390x844, with traffic disabled, frozen 12:00/21:00 time, fixed seed/cameras, service workers blocked and external requests blocked. Each run has 30 warmup and 150 measured frames. Three fresh paired base/candidate boots were used for every tier/time. All 24 final boots have zero page, console and HTTP errors.

### Timer correction, retained failed result

The initial NQWIN2-style sum of per-render queries reported a failing +2.020792 ms at the T3 night veranda (`rooms2_accept_timing.json`); it is retained as rejected evidence. Shadow exclusion, room draw ordering and simpler room shading did not recover it, and none of those experiments entered the runtime. Per-pass instrumentation then showed repeated overlapping Metal command-buffer intervals: the same base veranda measured 30.494906 ms by adding pass queries but 5.053124 ms by one query enclosing all scene/post passes. Candidate measured 31.845365 versus 5.236541 ms in that diagnostic (+0.183417 ms for the frame). Receipts: `rooms2_passes_*` and `rooms2_frame_*`.

The final measurement keeps EXT_disjoint_timer_query_webgl2 and rejects disjoint results, but uses **one query spanning the complete frame** so overlapping pass intervals are counted once. Each receipt retains the old pass-sum result and individual pass measurements. This is a disclosed correction to aggregation on Metal, not a change to the +0.4 ms gate or a selection of successful runs from the old series. Runtime is unchanged throughout the diagnostic and final series.

| Tier / time / camera | Base ms | Candidate ms | Delta ms | Base run range ms | Candidate run range ms |
|---|---:|---:|---:|---|---|
| 3 / day / yard_west | 2.202749 | 2.383749 | +0.181000 | 2.189458 - 2.342083 | 2.378958 - 2.418541 |
| 3 / day / D7_veranda_0 | 3.254041 | 3.386124 | +0.132083 | 3.100749 - 3.609000 | 3.274500 - 3.653541 |
| 3 / night / yard_west | 3.719541 | 3.699624 | -0.019917 | 3.703249 - 4.879041 | 3.650583 - 3.704874 |
| 3 / night / D7_veranda_0 | 5.255999 | 5.284999 | +0.029000 | 5.084791 - 6.262666 | 5.210125 - 5.308833 |
| 1 / day / yard_west | 0.862833 | 0.879374 | +0.016541 | 0.862249 - 0.865250 | 0.876124 - 0.888208 |
| 1 / day / D7_veranda_0 | 1.209458 | 1.223708 | +0.014250 | 1.203374 - 1.215458 | 1.221499 - 1.239791 |
| 1 / night / yard_west | 0.872083 | 0.880958 | +0.008875 | 0.869166 - 1.073999 | 0.879624 - 0.990166 |
| 1 / night / D7_veranda_0 | 1.220958 | 1.232666 | +0.011708 | 1.214416 - 1.423124 | 1.230666 - 1.464333 |

All eight whole-frame medians pass +0.4 ms. Exact three-run values, retained legacy sums and full-frame draw calls: `ROOMS2_SHARED/rooms2_final_timing.json`. Campus draw calls remain eight on all tiers.

## Colour measurements

| View | Time | T3 median RGB | T1 median RGB | T1 minus T3 |
|---|---|---|---|---|
| N047 | day | [16.0, 52.0, 42.0] | [18.0, 48.0, 38.0] | [2.0, -4.0, -4.0] |
| colour_D6 | day | [14.0, 50.0, 40.0] | [13.0, 49.0, 35.0] | [-1.0, -1.0, -5.0] |
| N047 | night | [12.0, 23.0, 17.0] | [13.0, 17.0, 16.0] | [1.0, -6.0, -1.0] |
| colour_D6 | night | [13.5, 28.5, 22.5] | [13.0, 28.0, 21.0] | [-0.5, -0.5, -1.5] |

Four colour sheets and zero-error receipts are `rooms2_colour_final-colour-{N047,colour_D6}-{day,night}.jpg`, `rooms2_colour_final-colours.json` and `rooms2_colour_final_capture.json`.

## Entry agreement and evidence index

Real keyboard E and touch-context actions enter P11, P6, P24, P28, D1-1, D4-4, gym and A2-1 on both tiers. The packaged entry receipt records the prompt, nearest entry ID, entered cell/room ID and successful exit for each. It has zero page errors, console errors and failures: `ROOMS2_SHARED/entries/rooms2_enter.json`. Entry PNGs are converted to same-name JPG evidence under 2 MB.

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/ROOMS2_SHARED/`. The 78 fixed cameras cover each veranda, three selected room views per floor where rooms exist, the clock from the yard and its two corridor floors, the yard at noon/night, and narrow doors/gate lodges. J1 is a connector with no assigned rooms. Both the first accepted visual capture pair and the final timing pair use the same packaged runtime.

- First A sheets: `first-after-sheet-N047-T{1,3}-day.jpg`, noted at 2026-11-20T05:01:40.280Z with 15,219 / 34,900 prototype triangles and eight calls; branch creation was 04:50:49Z, so the first pair arrived in 10m51s (within 40 minutes). These are early evidence, not the final census.
- Final three-panel photo/base/candidate sheets: `rooms2_final_candidate_r1-sheet-{N047,N048,N050}-T{1,3}-{day,night}.jpg` (12).
- Paired contact sheets: `rooms2_final_candidate_r1-contact-T{1,3}-{day,night}-{group}.jpg` (64), indexed by the matching `-contacts.json`.
- Individual views: `rooms2_final_{base,candidate}_r1_T{1,3}_{day,night}_{camera}.jpg`, indexed by their capture JSON.
- All JPG sheets are at most 2 MB. Owner photo pixels stay only in private evidence. `E/` is untracked and not committed.

## Tests and selector

New tests self-register first and import repository modules dynamically. A/B/C/D regressions are green on branch and red on the pinned base in both plain `node --test` and `node --import ./tests/net/register.mjs --test` modes. A checks every tier; B/C/D have explicit T1 and T3 runs. A covers all 182 glazed openings, parallax, room/layout agreement, calls/triangles and unchanged canonical collision. D uses the production camera. Base receipts are `{A,B,C,D}-base-{plain,preload}.log`; the refined final paint test is also red in `C-final-base/`. Final branch receipts: `regressions/`, `final-new-T1/`, `browser-final/`, `stair-final/` and `stair-T0/`. The additional S2 tessellation/provenance regression is also red on base in both modes (`stair-base/`).

The direct-reference/mandated matrix runs 107 non-browser test files one at a time in both modes (214 file-mode results), with a 240-second bound per file. The existing browser-driven `tests/nq/nqgate1.test.mjs` also runs headless under gpulock in both modes. The full suite is not run. `gfx_patch_audit` and `e10_hermetic_census` pass both modes. New exact-source provenance, NQEND1 and STAIRCAM1 provenance, shared counts, geometry/access/door and camera checks pass. `js/main.js` remains byte-identical and exactly 1,798 lines. Changed ESM files pass the requested stdin syntax check.

To reconcile the explicit ban on the broad 53-minute selector with the mandatory selector run, the selector was bounded to the new fails-on-base regression and supplemented by the direct-reference matrix. Command: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c56fea63b2c73df179fdf26025cb42eb161b53e4 --files tests/nqrooms2_interiors.test.mjs --run`. It did not select FULL. Exact lines:

```text
TEST_SELECT_INFO base=files changed=1 selected=78/2252 full=no graph_ms=1632 parsed=6214 reparsed=6214
TEST_SELECT pass=1008 fail=15 files=77 ms=502117 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env under the host rule. All seven failing selector files are replayed on the pinned base in both modes; exact receipts are `selector-base/results.json` and the targeted Pages replays.

### Base/env failures retained

| Test file(s) | Branch and pinned-base result | Classification |
|---|---|---|
| `tests/a11_lm_budget.test.mjs`, `tests/gfx_xb5b8_contract.test.mjs` | Plain mode cannot resolve package `three`; preload mode passes on both | base/env: existing tests need their loader |
| `tests/v2/g4b_isolation.test.mjs`, `tests/v2/g4c_isolation.test.mjs` | Plain mode cannot resolve `three` from the food presentation modules; preload passes on both | base/env: existing loader dependency |
| `tests/lm/m2l2_baodai.test.mjs` | Its disposable overlay omits existing content JSON, beginning with `content/lm/thptnq_signs.json`; ten other subtests pass on both | base/env: incomplete fixture, both modes |
| `tests/cvhflag1_runtime.test.mjs` | Same inherited `js/world.js` source mismatch and installed-ledger actual/expected pairs: 127248/123540, 134876/131168, 307342/298725, 317430/308813 | base/env: pre-existing source/ledger mismatch, both modes; branch subtracts only this job's measured campus delta |
| `tests/nqo/nqoc_build.test.mjs` | `remoteSoleMatrices` is undefined on the pinned base too | base/env, both modes |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Linux supervisor cannot obtain Darwin `prctl` | base/env, both modes; exact selector file path is recorded in `selector-base/results.json` |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Same Linux `/proc`/subreaper host requirement and NX75 held-startup assertion | base/env, both modes |
| `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs` | Both base and branch have `tools/build_pages.mjs` SHA `18909a43196c4ae9954ee852de834f91f47c98785256e1951b176f0c6de63032`, while the old oracle expects `8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f` | base/env: inherited source pin, both modes |
| `tests/pages/build_pages.test.mjs` | The HEAD-plan subtest expects 42,648 bytes for `assets/art/cde/D_portrait_man_ga.webp`, but the unchanged asset is 10,650 bytes | base/env; full base file hits the 240-second bound, so the failing HEAD-plan subtest is also replayed alone in both modes |
| `tests/v2/i1e_activation.test.mjs` | The same detached-child cleanup subtest fails; pinned-base TAP shows `ENOENT: scandir '/proc'`. All other subtests finish; the dangling Linux cleanup timer reaches the 240-second bound in both modes on both trees | base/env: Linux-only cleanup; nonzero wrapper exit codes differ with reporter/termination, not with an application assertion |

No base/env failure is used to relax a new room assertion. Detailed mode results and exact output are in `selector-base/`, `regression-base/`, `pages-target-base/` and `pages-target-branch/` under the job report directory.

Three branch-only failures were **fixed**, not classified as base/env: `nqwin1_openings` pinned every leaf outward, contradicting item D; `trong1_drum` pinned the old low-tier S2 wall tessellation. The former now checks narrow leaves behind the jamb, and the latter uses the mandated canonical digest with an independent zero-symmetric-difference proof. `nq/nqgate1` also banned every `drawImage` call in the shared material file; it now permits exactly one copy from the authored diffuse canvas to the night-emission canvas, while preserving its external-image ban. The original gate test passes on the pinned base in both modes. All three corrected tests pass final reruns in both modes. The original failures remain in `regressions/` and `browser-initial/` for audit.


## New hashes

All following geometry digests are ordered emitted attributes or named census subsets, canonicalised at 1e-5 by the existing INTEG2 tool. They are not Windows-verified.

### Tier 0

- geometryHash: `4b50e4130249ce9408a2a5da7b3cf73ea777fb9781f04f3fc509042d7a85bf0a`
- preserved: `3df32bb6bb60dd9d69bdf67348073fc027c54ede5580204fd4aa745028bfcfe4`
- rest: `2426c12a7d8edf3b901d49bc54c05e3a0c69aaab0773416be39aa4a2b00e99e7`
- collisionHash: `96298ee1265e9d2e119108d30b770bd05a815627f45c54255d8a327ea5f8c04c`
### Tier 1

- geometryHash: `d3ba03f9fa50f57587d90c18e0dc0a6c5b2344ed18bce9fd60ec76b4c8740f5f`
- preserved: `9966e36b8884932def8aeedf3f4d17a07c1066cd4f1e8df06b854d2c332b18ed`
- rest: `2093cfda29710b21333d786d42ce16ced0117ed0e5428232244ba191b074a0a9`
- collisionHash: `96298ee1265e9d2e119108d30b770bd05a815627f45c54255d8a327ea5f8c04c`
### Tier 2

- geometryHash: `c5f7c363681a6db3723f02d204bcf17c38f28e97ec2e142d675c099f6645f623`
- preserved: `ede284125e359d6c395a6d0aa4f40c8283e8c9526416afd579a6b8e6a9a32426`
- rest: `69fb169549575fdd9a4fc84d292d93831fd92a2dbac44472ae2a70933f3b1b28`
- collisionHash: `96298ee1265e9d2e119108d30b770bd05a815627f45c54255d8a327ea5f8c04c`
### Tier 3

- geometryHash: `bcb55da6bcc931ce84c386bfd175697743846965bd1bd6997819b10db08b2468`
- preserved: `2398518e49096b4e2435c281740d97565f90946ab1aacd0d14e0b6e75ca31b52`
- rest: `7f1244005fb2e7979f3785d4562e8a99249e3a1d273bd3d1ff9d657d2f11fadf`
- collisionHash: `96298ee1265e9d2e119108d30b770bd05a815627f45c54255d8a327ea5f8c04c`

The collision hash includes solids, colliders and camera bands; tier-dependent stair-camera metadata is excluded. It equals fresh base measurements at T1 and T3. Full receipts: `tools/qa/nqrooms2/census.json`, `E/nqrooms2-final-T{0,1,2,3}.json` and `final-T*.log`. The registry source-byte SHA (not a geometry digest) is `01ef825cab8f8f3aef4ffe5d056cf601dbf799bbddc13472ea27f0530b7234a1`.

S2 low-tier canonical subfeature hash: `58fc184366156100550d83d51f1794420b1ae9c562f1e62e436521281550d15e` (base `902502425d8f18fa195e3fe88a9b9ca75b437b161f24ed3448145977fd8969db`). Five of 74 coplanar passage-wall triangles are retriangulated by the aligned-band rule; `nqrooms2_stair_shell` proves zero symmetric surface difference and authenticates its baseline fixture with the original TRONG1 raw hash. S8 canonical hash remains `3fb96a6fa4ef48c21773b38d5f8694556551a562ec97d055ea689a5c648f12c4`. No runtime correction or second total rebase was needed.

## Test oracles updated

Owner decisions cited: task A requires furnished visible rooms and the hard budgets; C requires phone paint calibration; D requires narrow leaves to clear camera/walking space; Rules explicitly require one final shared-total/cap rebase and every geometry/collision hash through the canonical census. The host rule "TEST ORACLES OUTSIDE WRITE_SET" permits minimal old-behaviour assertion changes for those mandated changes. No unrelated assertion is weakened. `beforeNQROOMS2(source,file)` reverses exact reviewed hunks in both runtime files and the registry, checks every anchor occurs once, and composes before NQEND1. The new provenance regression proves exact reconstruction of the pinned source and rejects altered hunks.

The following is the exact before/after receipt, including line locations. Shared-total changes use the sum above; paint/leaf changes follow C/D; preserved/rest geometry pins use the canonical census. NQEND1 composition preserves the older source oracle, and the offgraph registry pin changes only with the authorised cap row. The machine-readable copy is `tools/qa/nqrooms2/oracle_changes.json`.

### js/lm/registry.js:65 (base line 65)

Before:
```text
  thptnq: { 3: 33121, 1: 12922, calls: 8 },
```
After:
```text
  // NQROOMS2 A-D: +2370 T1 / +2212 T3; measured 15142/34833, caps = measured +150/+500.
  thptnq: { 3: 35333, 1: 15292, calls: 8 },
```

### tests/cvhflag1_runtime.test.mjs:102 (base line 102)

Before:
```text
    assert.equal(total-(tier===3?383:213),tier===3?(live?308813:298725):(live?131168:123540),'exact installed per-state ledger');
```
After:
```text
    assert.equal(total-(tier===3?383:213)-(tier===3?2212:2370),tier===3?(live?308813:298725):(live?131168:123540),'exact installed per-state ledger');
```

### tests/e10_hermetic_census.test.mjs:16 (base line 16)

Before:
```text
(no line)
```
After:
```text
  'tests/nqrooms2_provenance.test.mjs': 'NQROOMS2 uses owner-pinned live base c56fea63b2c73df179fdf26025cb42eb161b53e4; bounded 30 s offline Git reads prove exact-hunk undo and unchanged main.js, and fail if absent.',
```

### tests/lm/nhaken2g_caps.test.mjs:26 (base line 26)

Before:
```text
  assert.equal(total,tier===3?323176:137943,'NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md) adds the two-storey D7-J1-D6 corridor link (+123 T3 / +51 T1 from 314140/134018); RIDGE1 removes 9 floating campus ridge caps (-36 T3 / -4 T1 from 314176/134022); CVHFLAG1 OFF removes only CVHKHU2 (10088/7628); re-measured upstream + CVHKHU2 + NQCLOCK + NQCAMPUS4B + NQCAMPUS4C + TRONG1F + ACTGEAR3 kiosk + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1) + CVHKHU2GFUFU podium (+2 each tier) and actual queued flames; THCSNQ1 street gates reduce each tier by 14');
```
After:
```text
  assert.equal(total,tier===3?325388:140313,'NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md) adds the two-storey D7-J1-D6 corridor link (+123 T3 / +51 T1 from 314140/134018); RIDGE1 removes 9 floating campus ridge caps (-36 T3 / -4 T1 from 314176/134022); CVHFLAG1 OFF removes only CVHKHU2 (10088/7628); re-measured upstream + CVHKHU2 + NQCLOCK + NQCAMPUS4B + NQCAMPUS4C + TRONG1F + ACTGEAR3 kiosk + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1) + CVHKHU2GFUFU podium (+2 each tier) and actual queued flames; THCSNQ1 street gates reduce each tier by 14');
```

### tests/nq/flaggame.test.mjs:73 (base line 73)

Before:
```text
    assert.equal(row.summary.triangles,tier===1?12772:32621);assert.equal(row.summary.calls,8);assert.equal(row.positions.length,108);
```
After:
```text
    assert.equal(row.summary.triangles,tier===1?15142:34833);assert.equal(row.summary.calls,8);assert.equal(row.positions.length,108);
```

### tests/nq/flaggame.test.mjs:82 (base line 82)

Before:
```text
    assert.equal(row.rest,tier===1?'1a53de71954ab3872790d891d70b0ba14ab10d8ca545b7ce966488878f173547':'fb9adf527f234404943b9889ebf1b58f131b278fc83623035dcfcc149384c839');
```
After:
```text
    assert.equal(row.rest,tier===1?'2093cfda29710b21333d786d42ce16ced0117ed0e5428232244ba191b074a0a9':'7f1244005fb2e7979f3785d4562e8a99249e3a1d273bd3d1ff9d657d2f11fadf');
```

### tests/nq/integ2_shell.test.mjs:10 (base line 10)

Before:
```text
 assert.equal(s.triangles,base[t]+roof[t]+fence[t]+roof1[t]+stair[t]+windows[t]+[213,213,383,383][t]);assert.equal(s.triangles,[12718,12772,29133,32621][t]);assert.equal(s.calls,8);
```
After:
```text
 assert.equal(s.triangles,base[t]+roof[t]+fence[t]+roof1[t]+stair[t]+windows[t]+[213,213,383,383][t]+[2370,2370,2212,2212][t]);assert.equal(s.triangles,[15088,15142,31345,34833][t]);assert.equal(s.calls,8);
```

### tests/nq/nqflagfix.test.mjs:57 (base line 57)

Before:
```text
  assert.equal(row.calls,8);assert.equal(row.tris,tier===1?12772:32621); // INTEG1 provenance: RIDGE1 c4d70d683 removes 9 floating ridge caps (-4 T1 / -36 T3); cloth unchanged. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link +51 T1 / +123 T3 (8847->8898, 23585->23708); calls stay 6, cloth assertions unchanged.
```
After:
```text
  assert.equal(row.calls,8);assert.equal(row.tris,tier===1?15142:34833); // INTEG1 provenance: RIDGE1 c4d70d683 removes 9 floating ridge caps (-4 T1 / -36 T3); cloth unchanged. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): D7-J1-D6 corridor link +51 T1 / +123 T3 (8847->8898, 23585->23708); calls stay 6, cloth assertions unchanged.
```

### tests/nq/nqgate1.test.mjs:103 (base line 103)

Before:
```text
    const source=fs.readFileSync(path.join(b.root,'js/lm/thptnq_campus_materials.js'),'utf8');assert.doesNotMatch(source,/drawImage|\.jpg|new Image\(/);
```
After:
```text
    const source=fs.readFileSync(path.join(b.root,'js/lm/thptnq_campus_materials.js'),'utf8');
    // NQROOMS2 A: the night atlas copies only its own procedural canvas; external image inputs remain forbidden.
    const selfCopy='m.e.drawImage(m.g.canvas,';assert.equal(source.split(selfCopy).length,2,'one procedural diffuse-to-emission copy');
    assert.doesNotMatch(source.replace(selfCopy,'m.e.copyOwnCanvas('),/drawImage|\.jpg|new Image\(/);
```

### tests/nq/nqgate1.test.mjs:156 (base line 153)

Before:
```text
    const s=summary(b);assert.ok(s.triangles<=(tier<2?12922:33121),JSON.stringify(s));assert.equal(s.calls,8); // NQFENCE1 items 2/4: +549 low-tier triangles, one private inner-face material. INTEG2: caps = final measured T1 12559 + 150 and T3 32238 + 500 (owner 19/11: campus shell integrity fixes, incl. NQWIN2 windows and its shared atlas batch).
```
After:
```text
    const s=summary(b);assert.ok(s.triangles<=(tier<2?15292:35333),JSON.stringify(s));assert.equal(s.calls,8); // NQFENCE1 items 2/4: +549 low-tier triangles, one private inner-face material. INTEG2: caps = final measured T1 12559 + 150 and T3 32238 + 500 (owner 19/11: campus shell integrity fixes, incl. NQWIN2 windows and its shared atlas batch).
```

### tests/nq/nqgate1fufu.test.mjs:109 (base line 109)

Before:
```text
    const s=summary(b);assert.equal(s.triangles,[12718,12772,29133,32621][tier]);assert.equal(s.calls,8);
```
After:
```text
    const s=summary(b);assert.equal(s.triangles,[15088,15142,31345,34833][tier]);assert.equal(s.calls,8);
```

### tests/nqcampus4_layout.test.mjs:118 (base line 118)

Before:
```text
  test('A4 finite, unique, contained T1/T3 triangles and no coplanar overlap',()=>{const audit=probe.geometryAudit(b);assert.deepEqual([audit.invalid,audit.badNormals,audit.degenerate,audit.duplicates,audit.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);assert.ok(audit.triangles<=(b.k.tier===1?12922:33121));assert.ok(audit.calls<=8);console.log('NQCAMPUS4_GEOMETRY '+JSON.stringify(audit));});
```
After:
```text
  test('A4 finite, unique, contained T1/T3 triangles and no coplanar overlap',()=>{const audit=probe.geometryAudit(b);assert.deepEqual([audit.invalid,audit.badNormals,audit.degenerate,audit.duplicates,audit.outside],[0,0,0,0,0]);assert.deepEqual(overlapAudit(b),[]);assert.ok(audit.triangles<=(b.k.tier===1?15292:35333));assert.ok(audit.calls<=8);console.log('NQCAMPUS4_GEOMETRY '+JSON.stringify(audit));});
```

### tests/nqcampus4c_detail.test.mjs:130 (base line 130)

Before:
```text
    assert.equal(a.calls,8);assert.ok(a.triangles<=(b.k.tier===1?12922:33121));assert.equal(a.triangles,b.k.tier===1?12772:32621);assert.equal(delta,b.k.tier===1?4757:17346,JSON.stringify({a,delta})); // NQGATE1 decisions 1/4. RIDGE1 (owner 19/11: a bar floating over the main gate roof): ridge caps are drawn only where the tiles reach ridge height, so the 9 pyramid hips (G1, G1 sides x2, G1a, G1b, J2, D2, D4, D6) lose their floating cap: -36 triangles T3 (8851+... 23621->23585), -4 T1 (D6 only: 8851->8847); deltas 8346->8310, 836->832. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the two-storey D7-J1-D6 corridor link (D7 end arches, floor seam, corner soffit, six approach treads per connector, J1/J2 parapet inner faces) adds +51 T1 / +123 T3 (8847->8898, 23585->23708); deltas 832->883, 8310->8433; calls stay 6. At the NQLINK1 checkpoint, T1 headroom under the old 8900 cap was 2 triangles.
```
After:
```text
    assert.equal(a.calls,8);assert.ok(a.triangles<=(b.k.tier===1?15292:35333));assert.equal(a.triangles,b.k.tier===1?15142:34833);assert.equal(delta,b.k.tier===1?7127:19558,JSON.stringify({a,delta})); // NQGATE1 decisions 1/4. RIDGE1 (owner 19/11: a bar floating over the main gate roof): ridge caps are drawn only where the tiles reach ridge height, so the 9 pyramid hips (G1, G1 sides x2, G1a, G1b, J2, D2, D4, D6) lose their floating cap: -36 triangles T3 (8851+... 23621->23585), -4 T1 (D6 only: 8851->8847); deltas 8346->8310, 836->832. NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): the two-storey D7-J1-D6 corridor link (D7 end arches, floor seam, corner soffit, six approach treads per connector, J1/J2 parapet inner faces) adds +51 T1 / +123 T3 (8847->8898, 23585->23708); deltas 832->883, 8310->8433; calls stay 6. At the NQLINK1 checkpoint, T1 headroom under the old 8900 cap was 2 triangles.
```

### tests/nqcampus_geometry.test.mjs:48 (base line 48)

Before:
```text
    assert.ok(installed.schoolTriangles<=[12922,12922,33121,33121][built.k.tier],JSON.stringify(installed));
```
After:
```text
    assert.ok(installed.schoolTriangles<=[15292,15292,35333,35333][built.k.tier],JSON.stringify(installed));
```

### tests/nqcampus_geometry.test.mjs:57 (base line 57)

Before:
```text
    const source=probe.readTarget('js/lm/thptnq_campus_materials.js');assert.ok(built.paintOps.some(o=>o.method==='arc'&&o.args[2]===.11));assert.deepEqual(built.atlasSize,built.k.tier<=1?[512,1536]:[1024,3072]);assert.doesNotMatch(source,/drawImage|fetch\(|\.jpe?g|Image\(/);
```
After:
```text
    const source=probe.readTarget('js/lm/thptnq_campus_materials.js');assert.ok(built.paintOps.some(o=>o.method==='arc'&&o.args[2]===.11));assert.deepEqual(built.atlasSize,built.k.tier<=1?[512,1536]:[1024,3072]);assert.doesNotMatch(source.replace('m.e.drawImage(m.g.canvas,','m.e.copyAuthoredCanvas('),/drawImage|fetch\(|\.jpe?g|Image\(/); // NQROOMS2 A: allow only the exact authored-canvas-to-emission copy, never external photos.
```

### tests/nqend1_oracles.mjs:4 (base line 4)

Before:
```text
(no line)
```
After:
```text
import {beforeNQROOMS2} from '../tools/qa/nqrooms2/oracles.mjs'; // NQROOMS2: undo only its approved source hunks first.
```

### tests/nqend1_oracles.mjs:6 (base line 5)

Before:
```text
(no line)
```
After:
```text
  source=beforeNQROOMS2(source,file);
```

### tests/nqfence1_preserved_features.json:4 (base line 4)

Before:
```text
    "0": "80030f71dd4668b5593cbff24be76291dbaa3296da028b8cce8793eb0f25aeb6",
    "1": "127fdd1168f47435a3d505096eef1bfb2f27537d75964dae557323656970e050",
    "2": "3585b1452bf9616421ba594f91b760d069eb229b371c641b2c392767c396048d",
    "3": "6f25b08f7f3c80d05cb2d31e014d6d0bfaec06a412d7579983da34ae09c37503"
```
After:
```text
    "0": "3df32bb6bb60dd9d69bdf67348073fc027c54ede5580204fd4aa745028bfcfe4",
    "1": "9966e36b8884932def8aeedf3f4d17a07c1066cd4f1e8df06b854d2c332b18ed",
    "2": "ede284125e359d6c395a6d0aa4f40c8283e8c9526416afd579a6b8e6a9a32426",
    "3": "2398518e49096b4e2435c281740d97565f90946ab1aacd0d14e0b6e75ca31b52"
```

### tests/nqfence1_preserved_features.json:26 (base line 26)

Before:
```text
(no line)
```
After:
```text
  },
  "nqrooms2Provenance": {
    "base": "c56fea63b2c73df179fdf26025cb42eb161b53e4",
    "previous": {
      "0": "80030f71dd4668b5593cbff24be76291dbaa3296da028b8cce8793eb0f25aeb6",
      "1": "127fdd1168f47435a3d505096eef1bfb2f27537d75964dae557323656970e050",
      "2": "3585b1452bf9616421ba594f91b760d069eb229b371c641b2c392767c396048d",
      "3": "6f25b08f7f3c80d05cb2d31e014d6d0bfaec06a412d7579983da34ae09c37503"
    },
    "delta": [
      2370,
      2370,
      2212,
      2212
    ],
    "cause": "NQROOMS2 furnished opening layers, phone frame colours and inward narrow leaves. Exact-hunk beforeNQROOMS2 restores every pinned-base source byte; boundary, roof and stair-camera source unchanged. Ordered attributes quantised at 1e-5 through tools/qa/integ2/census.mjs.",
    "windowsVerified": false
```

### tests/nqroof1_envelope.test.mjs:86 (base line 86)

Before:
```text
    assert.equal(audit.summary.calls,8);assert.ok(audit.summary.triangles<=(built.k.tier<=1?12922:33121)); // +1 call and new caps: NQWIN2 opening atlas (final T1 12559 + 150, T3 32238 + 500).
```
After:
```text
    assert.equal(audit.summary.calls,8);assert.ok(audit.summary.triangles<=(built.k.tier<=1?15292:35333)); // +1 call and new caps: NQWIN2 opening atlas (final T1 12559 + 150, T3 32238 + 500).
```

### tests/nqwall1_stairwell_closed.test.mjs:21 (base line 21)

Before:
```text
  triangles:{1:12652,3:32249}, // final window build: 12559/32238 minus STAIRCAM1's 120/372 (stair-free replay re-measured)
```
After:
```text
  triangles:{1:15022,3:34461}, // final window build: 12559/32238 minus STAIRCAM1's 120/372 (stair-free replay re-measured)
```

### tests/nqwin1_openings.test.mjs:51 (base line 51)

Before:
```text
    for(const o of openings)for(const l of o.leaves){const a=l.turn*l.side*Math.PI/180;for(const x of [l.x0,l.x1])assert.ok(o.planeZ-(x-l.pivot)*Math.sin(a)>=o.planeZ-.00001,'NQWIN2 leaf remains visible in front of the opaque room term');}
```
After:
```text
    for(const o of openings)for(const l of o.leaves){const a=l.turn*l.side*Math.PI/180;for(const x of [l.x0,l.x1]){
      // NQROOMS2 D owner rule: narrow 90-degree doors swing behind the jamb to clear the production camera and walking line.
      if(o.door&&l.turn===90)assert.ok(l.planeZ-(x-l.pivot)*Math.sin(a)<=-.03+.00001,'narrow leaf stays inside the jamb');
      else assert.ok(o.planeZ-(x-l.pivot)*Math.sin(a)>=o.planeZ-.00001,'NQWIN2 leaf remains visible in front of the opaque room term');
    }}
```

### tests/nqwin2_budget.test.mjs:10 (base line 10)

Before:
```text
(no line)
```
After:
```text
const {openingPaintForTier}=await import('../js/lm/thptnq_campus_materials.js'); // NQROOMS2 C: compare the emitted tier-specific ink.
```

### tests/nqwin2_budget.test.mjs:20 (base line 19)

Before:
```text
    assert.ok(s.triangles-base-[213,213,383,383][s.tier]<=(s.tier<2?3000:12000),JSON.stringify({...s,base}));assert.ok(s.calls<=8);console.log('NQWIN2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
```
After:
```text
    assert.ok(s.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]<=(s.tier<2?3000:12000),JSON.stringify({...s,base}));assert.ok(s.calls<=8);console.log('NQWIN2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
```

### tests/nqwin2_budget.test.mjs:52 (base line 51)

Before:
```text
      assert.equal(l.side,-1);assert.ok(l.door&&o.facade==='veranda'?l.turn===180:l.turn>0&&l.turn<=90); // INTEG2: veranda door leaves are folded flat (180); other doors and window casements unchanged.
```
After:
```text
      assert.equal(l.side,l.door&&l.turn===90?1:-1);assert.ok(l.door&&o.facade==='veranda'?l.turn===180:l.turn>0&&l.turn<=90); // NQROOMS2 D: only narrow door leaves swing inward; window and folded-leaf rules stay fixed.
```

### tests/nqwin2_budget.test.mjs:62 (base line 61)

Before:
```text
    const ops=m.map.image.nqPaintOps;for(const color of ['#245b43','#153d2d','#39765a'])assert.ok(ops.some(o=>o.fillStyle===color),color);
    assert.ok(ops.some(o=>o.strokeStyle==='#36b9ad'));assert.ok(ops.some(o=>o.method==='createLinearGradient'));
```
After:
```text
    const ops=m.map.image.nqPaintOps,paint=openingPaintForTier(b.k.tier);for(const color of [paint.frame,paint.shade,paint.edge])assert.ok(ops.some(o=>o.fillStyle===color),color);
    assert.ok(ops.some(o=>o.strokeStyle===paint.bead));assert.ok(ops.some(o=>o.method==='createLinearGradient'));
```

### tests/nx142_lm_budget.test.mjs:22 (base line 22)

Before:
```text
const OLD_BUDGETS = {nhnn:{3:45000,1:16000,calls:5},thptnq:{3:33121,1:12922,calls:8},quanhoa:{3:10000,1:4000,calls:6},nhahat:{3:24000,1:9000,calls:9},ga:{3:24000,1:13000,calls:6},nhaken:{3:6000,1:2200,calls:6}};
```
After:
```text
const OLD_BUDGETS = {nhnn:{3:45000,1:16000,calls:5},thptnq:{3:35333,1:15292,calls:8},quanhoa:{3:10000,1:4000,calls:6},nhahat:{3:24000,1:9000,calls:9},ga:{3:24000,1:13000,calls:6},nhaken:{3:6000,1:2200,calls:6}};
```

### tests/nx142_lm_budget.test.mjs:122 (base line 122)

Before:
```text
  const NHAKEN2H_DELTA={3:632,1:920}, NQCLOCK_DELTA={3:200,1:-60}, NQCAMPUS4_DELTA={3:17655,1:4984}; // Owner B3 + NQCAMPUS4C + TRONG1F + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1); caps unchanged. RIDGE1 (owner 19/11, bar floating over the gate roof): 9 floating ridge caps on pyramid hips removed, -36 T3 / -4 T1 (8655->8619, 1063->1059; tests/nqcampus4c_detail.test.mjs pins the campus count itself). NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): two-storey D7-J1-D6 corridor link, +123 T3 / +51 T1 (8619->8742, 1059->1110); caps and draw calls unchanged.
```
After:
```text
  const NHAKEN2H_DELTA={3:632,1:920}, NQCLOCK_DELTA={3:200,1:-60}, NQCAMPUS4_DELTA={3:19867,1:7354}; // Owner B3 + NQCAMPUS4C + TRONG1F + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1); caps unchanged. RIDGE1 (owner 19/11, bar floating over the gate roof): 9 floating ridge caps on pyramid hips removed, -36 T3 / -4 T1 (8655->8619, 1063->1059; tests/nqcampus4c_detail.test.mjs pins the campus count itself). NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): two-storey D7-J1-D6 corridor link, +123 T3 / +51 T1 (8619->8742, 1059->1110); caps and draw calls unchanged.
```

### tests/trong1_drum.test.mjs:9 (base line 9)

Before:
```text
(no line)
```
After:
```text
const {canonical,digest}=await import('../tools/qa/integ2/census.mjs'); // NQROOMS2: canonical low-tier S2 retriangulation, surface proof below.
```

### tests/trong1_drum.test.mjs:62 (base line 61)

Before:
```text
    assert.ok(r<=[200,220,800,1200][tier],JSON.stringify({tier,r}));assert.ok(rails<=(tier<=1?100:900));assert.ok(a.triangles<=(tier<=1?12922:33121));
```
After:
```text
    assert.ok(r<=[200,220,800,1200][tier],JSON.stringify({tier,r}));assert.ok(rails<=(tier<=1?100:900));assert.ok(a.triangles<=(tier<=1?15292:35333));
```

### tests/trong1_drum.test.mjs:64 (base line 63)

Before:
```text
    if(tier===1)assert.ok(a.triangles-51-3874-8502<=350);
```
After:
```text
    if(tier===1)assert.ok(a.triangles-51-6244-8502<=350);
```

### tests/trong1_drum.test.mjs:71 (base line 70)

Before:
```text
    for(const [id,hash]of Object.entries(hashes))assert.equal(createHash('sha256').update(JSON.stringify(probe.tris(b,get(id)))).digest('hex'),hash,id+' equals pinned BASE triangle bytes');
```
After:
```text
    for(const [id,hash]of Object.entries(hashes)){
      const faces=probe.tris(b,get(id));
      // NQROOMS2 A: five S2 wall triangles use aligned bands. nqrooms2_stair_shell proves the original 6656d0d0 fixture and zero symmetric surface difference; camera/walking geometry is unchanged.
      if(id==='S2_shell'&&tier<=1)assert.equal(digest(canonical(faces)),'58fc184366156100550d83d51f1794420b1ae9c562f1e62e436521281550d15e');
      else assert.equal(createHash('sha256').update(JSON.stringify(faces)).digest('hex'),hash,id+' equals pinned BASE triangle bytes');
    }
```

### tools/qa/i1_offgraph.mjs:37 (base line 37)

Before:
```text
  'js/lm/registry.js':'e799efeb4b7c3d7f6c8c548be8b2711d77288afe5de8dbc91a144d5013a000ac',
```
After:
```text
  // NQROOMS2: campus cap row only; beforeNQROOMS2 restores the e799efeb base above.
  'js/lm/registry.js':'01ef825cab8f8f3aef4ffe5d056cf601dbf799bbddc13472ea27f0530b7234a1',
```

### tools/qa/nqcampus/probe.mjs:225 (base line 225)

Before:
```text
  const s=summary(built),a=geometryAudit(built);assert.ok(s.triangles<=[12922,12922,33121,33121][s.tier]);assert.ok(s.calls<=8);assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
```
After:
```text
  const s=summary(built),a=geometryAudit(built);assert.ok(s.triangles<=[15292,15292,35333,35333][s.tier]);assert.ok(s.calls<=8);assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
```

### tools/qa/nqcampus/probe.mjs:247 (base line 247)

Before:
```text
  assert.ok(schoolTriangles<=[12922,12922,33121,33121][built.k.tier]);return {rows,triangles:plantTriangles,schoolTriangles,installedTotal:schoolTriangles+plantTriangles}; // INTEG2 final, same measured campus cap as geometryGateV4.
```
After:
```text
  assert.ok(schoolTriangles<=[15292,15292,35333,35333][built.k.tier]);return {rows,triangles:plantTriangles,schoolTriangles,installedTotal:schoolTriangles+plantTriangles}; // INTEG2 final, same measured campus cap as geometryGateV4.
```

## Incidental

One census allowlist line in `tests/e10_hermetic_census.test.mjs` records the new bounded offline, pinned-base provenance test. It exists solely because that new test exists; no census assertion logic changes. The registry cap row is an explicitly requested rebase, not an unrelated registry edit. No other unrelated incidental fixture adjustment is made.

## Commits

- `f915b4acd17ab61e3a4919f1467d70e8e95ed12e` NQROOMS2 A: dựng lớp nội thất atlas để kiểm tra qua kính
- `7d4af895f8cc852642bf72bc88ebf33210d1f62e` NQROOMS2 A: nội thất theo sơ đồ phòng trong cùng lô atlas
- `2aab7c970a2ce46950a0111f3e49a7850ad062e2` NQROOMS2 B: khép cửa theo giờ bằng thuộc tính lô hiện có
- `4c6e721244febe7afbd1aae1bdaa05979d2d9a0d` NQROOMS2 C: cân màu khung điện thoại và thu mảnh nẹp cửa
- `e0b88b2ad8b93146ffdeb5289de9085389732a68` NQROOMS2 D: mở cửa hẹp vào trong để tránh cắt camera hành lang
- `b629a6bf2e436f8741320ddbb00d565bda86492b` NQROOMS2 C: hiệu chỉnh phản sáng khung và mảng màu cùng ánh sáng
- `72e725c626625645277db5e378a30132814c9bd9` NQROOMS2: chốt tổng hình học và oracle hoàn tác nguồn theo base phát hành
- `65612e2bbdb96a9f6f44dd66c52f92c989e741ab` NQROOMS2: hoàn tất nghiệm thu GPU và chứng minh các oracle kế thừa

**SHIPPABLE 65612e2bbdb96a9f6f44dd66c52f92c989e741ab** is the validated cumulative A-D + acceptance change. Prototype/intermediate commits are not claimed independently shippable. The shipping note is `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/ROOMS2_NOTE.txt`. The separate report commit adds documentation and an evidence receipt only.

## NOT DONE and practical limits

- No lab or tradition-room location was invented; the supplied map provides neither assignment. A dedicated mapped version needs that information.
- Physical phone hardware and Windows hash verification are not tested on this Mac. The phone proof is qaTier=1 on real Metal.
- The exterior rooms are shallow layered projections; E/touch still opens the existing separate furnished cell. This is intentional and stays within both budgets.
- Photo camera alignment is approximate. Owner photos are used only as private comparison evidence.
- The original summed-pass GPU figure is retained as a failed diagnostic; acceptance uses the disclosed whole-frame timer correction.
- The unrelated base/env failures remain for Linux CI; no full-suite, push or deployment result is claimed.

STATUS: GO
