# NQOD5 — procedural regalia and student ride checks

STATUS: RIDE_FIX_NEEDED

Base: `bf22b9bdcdaa6a9458b83aba4751bc4c57de1f0e`; branch `mac/NQOD5`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NQOD5`. No push, deployment, model generation or delegated agents.

A0 completed within the first ten minutes. `NQO_MESHY_DONE 8`: every manifest file SHA256 matched, including P2 source `_r1`. Every body has 24 joints including `Head`, `neck`, `Spine02`, and all eight clips (`Idle`, `Walk`, `Run`, `Wave`, `Phone`, `SitDown`, `Sit`, `Stand`). Full SHA256 values and joint lists are in `a0.json`.

| Tag | Rig height m | Rig SHA256 prefix | Joints / clips |
|---|---:|---|---:|
| NQO_P1_nq_hs_m | 1.700000 | `608adfa230d3ed56` | 24 / 8 |
| NQO_P2_nq_hs_f | 1.580000 | `62d1247523226da5` | 24 / 8 |
| NQO_P3_nq_cn_m | 1.700000 | `f63b7ff4f931c1d0` | 24 / 8 |
| NQO_P4_nq_cn_f | 1.580000 | `963526ac7da126bc` | 24 / 8 |
| NQO_P5_nq_le_m | 1.710000 | `60182527f5dd6e20` | 24 / 8 |
| NQO_P6_nq_le_f | 1.600000 | `9dc2fec76487ca7c` | 24 / 8 |
| NQO_P7_nq_hsw_m | 1.700000 | `375e51ee2f4db707` | 24 / 8 |
| NQO_P8_nq_hsw_f | 1.580000 | `ff57daaa823b1c91` | 24 / 8 |

The QA fixture joins each raw rig with its own animation file, matches catalog key prefixes (exact `Idle`, distinct from `Chair_Sit_Idle_*`), and holds Walk/Run Hips X/Z in place. Raw rig files were not copied into asset URLs. The staging helper appends remapped animation accessors to the original rig/PBR bytes; `staged-validation.json` verifies all eight composed files retain PBR maps, clips and stationary root tracks. Both ignored `assets/n2/` and `assets_lite/n2/` receive these composed QA files. **Lite uses the same body pending NQOC exports**; this is not a lite export or body-performance certification. Entries and clips drive the tests; no body topology/vertex count is pinned. Undone keys resolve through the `cong_so` stand-in mapping. Empty manifests fail closed.

**Interface.** The controller registers through the single added `install.js` import after `uniform.js`, and does not wrap rig methods. Callers use `rig.setNqExtras(nqLookExtras(look, gender))` on look/gender change. The D1 table owns the lists: graduation cap; optional female summer bow enabled by `hs_bow`; winter has no sockets. All `NQ_LOOKS.length × 2` combinations pass through real D1 rigs. Remote far instancing remains outside this interface. NQ OFF boots request only `js/nq/flag.js` and zero `js/nq/extras/` modules.

Geometry and the vertex-colour material are shared per tier. Colours round-trip exactly to sRGB navy `#1F2A55` and burgundy `#7A1E2A` with colour management enabled. T0/T1 use Lambert, T2/T3 Standard. Canonical looks use at most two main draws: cap plus tassel, or one bow draw. Shared resources survive wearer disposal; `_disposeShared()` is test-only.

| Tier | Cap tris | Tassel tris | Bow tris | Cap+tassel main delta | Bow main delta |
|---|---:|---:|---:|---|---|
| 0/1 | 20 | 6 | 20 | +2 calls / +26 tris | +1 call / +20 tris |
| 2/3 | 32 | 8 | 40 | +2 calls / +40 tris | +1 call / +40 tris |

Head placement measures head-weighted vertices in actor space and compensates socket scale by actor world scale / Head world scale (centimetre bones). Rear hair is excluded from skull centring. Female fitting moves forward 22 mm, pitches 8°, and raises at most 20 mm. Raw bind poses differ from authored Idle: the first Idle fit is cached, and a constant-size crown support set limits Idle board tilt. The hanging tassel starts outside the board corner, follows world down at T1, and uses a critically damped swing capped at 15° at T3. A 120-frame Node motion probe checks both modes.

Placement is cached by geometry, with an alias for the immutable skin-index attribute shared by helmet cover geometry. Root/gender rebuilds reuse the fit; no unchanged-frame vertex scan occurs. Uncached compressed heads defer measurement until the helmet is off. Cached fits can attach immediately under a helmet, preserving the bow. Four cached skinned collar anchors follow the visible outer blouse surface, 4.2 mm proud; neck drift over 6 mm selects Spine02. Render callbacks account for the D1 mixer running after its extras tick. Board shadows follow N1, including late attachment to a far rig; tassel and bow ignore N1 shadow rewrites. Steady updates reuse scratch vectors/quaternions; initial fitting/rebuilds and D1 status-return objects can allocate.

Fit measurements sample six frames per clip, all eight clips, every available head. Bow gaps use every unique bow surface vertex against the nearest independently skinned body vertex on the wearable female summer look. Other looks do not request a bow. Synthetic stand-ins cover both genders, metre and centimetre bone units, through real D1 methods; adult `cong_so` binaries were not attached.

| Key / gender | Cap penetration % | Idle tilt ° | Raise mm | Bow sink / float mm T1 | Bow sink / float mm T3 | Hand/forearm clearance cm |
|---|---:|---:|---:|---|---|---:|
| nq_hs / male | 0.000 | 11.500 | 0.508 | not worn | not worn | 3.234 |
| nq_hs / female | 0.000 | 11.500 | 0.204 | 4.387 / 10.812 | 4.637 / 11.812 | 0.000 |
| nq_cn / male | 0.000 | 11.500 | 0.204 | not worn | not worn | 6.265 |
| nq_cn / female | 0.000 | 11.500 | 0.204 | not worn | not worn | 0.000 |
| nq_le / male | 0.000 | 11.500 | 0.204 | not worn | not worn | 5.344 |
| nq_le / female | 0.000 | 11.500 | 0.204 | not worn | not worn | 0.000 |
| nq_hsw / male | 0.000 | 11.500 | 0.204 | not worn | not worn | 4.174 |
| nq_hsw / female | 0.000 | 11.500 | 0.204 | not worn | not worn | 0.000 |

**Clearance flags remain visible:** the canonical graduation female cap intersects hand/forearm samples in Wave at 40% of the clip; Phone at 40% has 0.807 cm clearance (<1 cm flag). The all-head diagnostic also flags female summer, áo dài and winter when a cap is explicitly forced on those non-cap looks. `extras-1.json` / `extras-3.json` retain every flagged clip/frame. These are animation-review flags, not a claim that waving is visually certified. The attached animations and N1 pose adapter remain read-only.

Ride method: each key/gender uses the real `setCostumeOverride`, full and lite, scooter/underbone/bigscooter/bike, driver and passenger, steering `0, ±.35, ±.62`; `sit(true)`, `ride(true,{type,steer,passenger})`, twelve 50 ms ticks. Actor translation and pitch/yaw/roll match FIXRIDE test 1. This is 80 cases per body, 640 total. Driver palm targets match FIXRIDE. Passenger wrist is `(side*.15, .86-.08, .14)` in actor space; palm adds `R_y(steer) R_x(π/2) (0,.065,.025)`, giving `(side*.15 + .065 sin steer, .755, .14 + .065 cos steer)`. Foot targets are ankle positions `(side*footX, footY-seatY+.86, footZ-seatZ)`. Knee bend is the angle between thigh and shin; signed bend direction also rejects hyper-extension.

**Two original body variants fail the palm gate.** Tests retain the 3 cm / 5° / 4 cm / 8° limits. The external `ride_fix.patch` is against the pinned base and only lowers the NQ pelvis using body-height ratio plus a 1 cm reach margin. It was trialled in the evidence copy, never in the worktree adapter. The candidate passes all 640 cases. Feet already meet the target, so the minimal patch keeps vehicle foot targets fixed. This patch needs the adapter owner’s review, including seating visuals. Before/after data are `ride-plain/ride.json` and `ride-trial/ride.json`.

| Key / gender | Palm cm before → trial | Hip ° before → trial | Foot cm before → trial | Minimum knee ° before → trial |
|---|---|---|---|---|
| nq_hs / male | 0.000 → 0.000 | 0.169 → 0.169 | 0.000740 → 0.000752 | 74.097 → 82.159 |
| nq_hs / female | 4.134 → 1.069 | 0.737 → 0.737 | 0.000670 → 0.000710 | 56.313 → 82.729 |
| nq_cn / male | 1.414 → 0.000 | 0.171 → 0.171 | 0.000120 → 0.000124 | 79.504 → 86.884 |
| nq_cn / female | 0.875 → 0.000 | 0.362 → 0.362 | 0.000015 → 0.000017 | 68.456 → 90.629 |
| nq_le / male | 2.440 → 0.000 | 0.159 → 0.159 | 0.000230 → 0.000233 | 65.290 → 73.358 |
| nq_le / female | 5.641 → 2.846 | 0.000 → 0.000 | 0.000142 → 0.000144 | 70.395 → 89.848 |
| nq_hsw / male | 0.429 → 0.000 | 0.329 → 0.329 | 0.000558 → 0.000564 | 68.161 → 77.104 |
| nq_hsw / female | 1.451 → 0.000 | 0.000 → 0.000 | 0.000381 → 0.000390 | 61.770 → 86.182 |

Native GPU evidence uses gpulock/openGame serially and ANGLE Metal on **Apple M5 Ultra**. `shots/index.json` holds 116 fixture screenshots (58 per tier) plus four real-game screenshots: front/side/back head views, full Idle, Walk mid-stride, Sit, scooter driver for every body; passenger for graduation female and áo dài female. The real-game player accepts `setCostumeOverride('nq_cn')` and `setNqExtras(['cap']) === true` via the install import. Main deltas compare the same already-posed body/camera with only regalia visibility toggled, avoiding unrelated animated world batches. Direct renderer instrumentation separately records regalia main/shadow passes.

| Boot | __hp.tier | __hp.gpu | Main calls / tris delta | Regalia shadow calls / tris | NQ errors | OFF regalia requests |
|---|---:|---|---|---|---:|---:|
| T1 | 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | +2 / +26 | 0 / 0 | 0 | 0 |
| T3 | 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | +2 / +40 | 1 / 32 | 0 | 0 |

The fixture pages report zero console/page errors. Game boots also record unrelated asset 404s from this binary-light checkout (9 at T1, 10 at T3 in the final pair); all NQ module requests succeed and no page exception occurs. Base adult actor URLs are explicitly mapped to the verified summer body only in the QA server so boot has a body; the NQ override keeps its own staged URL. This does not certify the final published asset catalog.

Self-review covered both tiers’ graduation cap front/side/back for both genders, female bun clearance, summer bow Idle/Sit/ride, and graduation/áo dài riders/passengers. The cap sits on the crown, the low bun remains clear, burgundy tassels hang outside the board, and the bow sits at the collar without observed z-fighting. The fixture `frame` is a normalized clip fraction (0–1). Each capture starts with a fresh N1 rig and a first Idle tick; the controller receives the actual sampled clip without patching rig methods. Sit captures isolate the authored pose without a chair prop. Raw gown/áo dài skinning and animation clearance still require NQOC/animation review. Claude review is a later owner review; no child agent was used.

Validation:

- A0: eight usable bodies, all manifest file hashes and required joints/heights/clips pass; zero skips.
- Extras: 23/23 pass, zero skips, at T1 and T3 both plain `node --test` and with `--import ./tests/net/register.mjs`.
- New failing-on-base regression: 1/1 fails with “regalia factory implementation exists” on the pinned base plus the new test/QA helper; final code passes. The import diff is pinned to the exact base install.js SHA256, without requiring host Git history.
- Ride: 6/8 pass, two failing body variants, zero skips, plain and preload. External trial: 8/8 pass, zero skips, 640 cases.
- Named regression: baseline 484 pass / 0 fail / 3 skip over 37 files. Final: 514 pass / 2 fail / 2 skip over 39 files (the 37 baseline files plus the two new files). A second baseline run with the pinned Git index enabled the history-backed NQ19 case: 485 pass / 0 fail / 2 skip. Existing real-adult-binary fixtures are not supplied; new Meshy tests have zero skips.
- Selector: 423/1772 files selected, `full=no`; one Darwin exclusion leaves 422 executed files. `TEST_SELECT pass=4174 fail=26 files=422 ms=3914186 skip=21`. The 95-minute command timeout included the 214,728 ms slot wait. Final lifecycle refinements were checked by the focused 23-case plain/preload T1/T3 reruns and the final named regression. The full suite was not run.
- Initial E10 additionally caught the new test’s runtime Git dependency. It was replaced with the exact committed base byte digest. Targeted current/base E10 reruns now fail identically only for the pre-existing NQOC box-path declaration.

Inherited selector failures reproduced on the pinned base: E10 NQOC box-path declaration; four NX86 `prctl` failures on Darwin; R1b/R1c stale `js/mapdata.js` inventory digests; SENS1 stale jobs-transport digest. All 24 inherited selector failures have pinned-base evidence; the two deliverable failures are the retained ride checks. The server subset reproduces missing `/work`, missing `/proc`, and NX140 child-memory-ceiling/fault-observation failures (the baseline also fails one additional synchronous resource case). The BASE archive uses the worktree’s existing read-only dependency directories. NX07/NX75 selected failures also reproduce: their supervisor requires Linux `/proc` and `prctl`. The pinned Pages plan produces the same 46 existing text refusals behind the build/glb-parts/deploy dry-run assertions; TXP2b’s three texture refusals are the same subset. Both owned runtime files have zero text refusals. Selected deploy tests use `--dry-run` and `stub_wrangler`, never a Cloudflare account. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env. Selected browser tests ran headless as selected. The I1e Linux-only cleanup assertion left its own interval descendants alive; only selector-fixture PIDs 53943/53944 were stopped after live ancestry to this job launcher and worktree cwd were verified (see `selector-process-audit.json` and `selector-fixture-cleanup.json`). The separate baseline retry timed out at 120 s and orphaned interval fixtures 86867/86871 in the owned BASE cwd; their live launcher ancestry was lost, so they were left untouched under the host rule (`base-process-audit.json`).

Inherited selector breakdown (the initial runtime-Git E10 addition was corrected and rerun separately):

| Group | Selected failed cases | Pinned-base evidence |
|---|---:|---|
| E10, R1b/R1c, SENS1 | 4 | `e10-base.log`, `e10-current.log`, `selector-base.log` |
| NX86 Darwin `prctl` | 4 | `selector-base.log` |
| I1e detached cleanup | 1 | `base-i1e.log`, process audits; same failed assertion and stuck fixture on Darwin |
| NX07/NX75 Linux supervisor | 6 | `base-nx07-nx75.log` |
| Pages and TXP2b existing text refusals | 5 | `base-pages-errors.json` (same 46 refusals; owned runtime files have zero) |
| Server `/work`, `/proc`, NX140 | 4 | `base-server.log` (dependencies linked read-only) |
| **Inherited subtotal** | **24** | |
| **NQOD5 short-body palms** | **2** | `ride-plain.log`, `ride-preload.log`; candidate patch passes |

Incidental edits: none. Exactly the eight WRITE_SET files are staged; the install diff is one import line. No GLB, screenshot or trial adapter edit is staged. A0/staging, final code hashes, reports and screenshots remain under the job evidence root or the explicitly permitted ignored asset paths.

Knowledge snippet for NQO-F (§5 Meshy; eight lines):

```text
NQ regalia registers its factory only through the NQ install import.
Consumers call rig.setNqExtras(nqLookExtras(look, gender)).
Mortarboard and burgundy tassel share the tier material; bow is optional.
Head sockets use actor-world-scale / head-world-scale for cm bones.
Female crowns move 22 mm forward and pitch 8 degrees for low buns.
Idle crown fitting caps board tilt; cached supports avoid vertex rescans.
Collar anchors follow the outer skinned surface; neck drift selects Spine02.
Traffic helmets hide the cap; uncached compressed heads defer fitting.
```

Acceptance remains RIDE_FIX_NEEDED: the untouched adapter fails on two short female bodies. The measured patch candidate and the female graduation Wave clearance flag need owner follow-up.
