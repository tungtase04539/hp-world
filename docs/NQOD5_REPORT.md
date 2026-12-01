# NQOD5 — procedural regalia and student ride checks

NQOD5FUFU follow-up: the female board is enlarged and dense clearance passes. Final ART acceptance is NO-GO for the two findings recorded in the latest follow-up below.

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

Original NQOD5 acceptance was RIDE_FIX_NEEDED: the untouched adapter failed on two short female bodies. The following NQOD5FU section supersedes that acceptance and its clearance flags.

## NQOD5FU — short-body ride and female cap clearance (14 November 2026)

Pinned base: `d116abd522f9d34fa8ddd62a8717f8ceb788e408`; branch `mac/NQOD5FU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQOD5FU`. The preconditions were verified from file contents: regalia exists, install imports it, and the original adapter has no `riderHeightRatio`. No child agents, push, deployment, release or Meshy animation changes. The eight-line knowledge snippet above is unchanged.

**Staging.** All 32 attached manifest file hashes match; eight bodies have their required joints, declared heights and eight clips. `a0-staging.json` records the results. `NQOD5_MESHY=/Users/macstudio/hp-world-work/jobs-out/NQOD5FU/meshy/nqoc_in`; the helper also reads sibling `nqocw_in`. The existing staging helper composed all eight rig/PBR + animation files into the evidence root's `staged/assets` and `staged/assets_lite`, without changing the attached inputs or committing binaries. Lite still uses the full QA body pending NQOC exports.

**Ride fix.** `js/n1_character.js` contains exactly the attached `ride_fix.patch`: the overridden body's height ratio lowers the pelvis, with a 1 cm reach margin for ratios below one. Vehicle grip/foot targets and all existing numeric gates remain unchanged. No override uses ratio one regardless of height; an overridden body at least 1.75 m tall also uses one. The new regression checks the short override, the adult control, and clearing the override through the real rig API.

Each original test still exercises 80 cases: full/lite × four vehicles × driver/passenger × five steering values. All eight body tests pass, **640/640 cases, zero skips**, plus the new regression (9/9 total), both plain Node and with the register preload.

| Body / gender | Palm maximum cm, before → after | Driver-to-grip maximum cm, before → after | Foot maximum cm after | Minimum knee ° after |
|---|---:|---:|---:|---:|
| nq_hs / male | 0.000013 → 0.000013 | 0.000013 → 0.000013 | 0.000752 | 82.159 |
| nq_hs / female | 4.134164 → 1.068733 | 4.134164 → 1.068733 | 0.000710 | 82.729 |
| nq_cn / male | 1.413885 → 0.000020 | 1.013848 → 0.000020 | 0.000124 | 86.884 |
| nq_cn / female | 0.874947 → 0.000021 | 0.000020 → 0.000021 | 0.000017 | 90.629 |
| nq_le / male | 2.439639 → 0.000021 | 0.000021 → 0.000021 | 0.000233 | 73.358 |
| nq_le / female | 5.641492 → 2.845740 | 5.641492 → 2.845740 | 0.000144 | 89.848 |
| nq_hsw / male | 0.429156 → 0.000017 | 0.000015 → 0.000017 | 0.000564 | 77.104 |
| nq_hsw / female | 1.451258 → 0.000018 | 1.451258 → 0.000018 | 0.000390 | 86.182 |

Maximum hip heading remains 0.737°; the largest foot error is 0.000752 cm, and signed knee bend checks still pass. `before-ride/ride.json` and `after-ride/ride.json` retain per-body failures and separate driver/passenger measurements. The new regression fails on the pinned base with “short override lowers the pelvis enough to recover hand reach” (`regression-pinned-base.log`). It passes after the patch. Rebuild comparisons allow only 1e-6 matrix-element rounding; an independent fresh-process base/current probe is **byte-identical** over 480 unoverridden/adult-override poses and 184,320 bone-matrix scalars (payload SHA256 `f29130ed93c8649201621154571483384908c6b0c7b2866a1376ec5917e6ea51`). These controls use the attached skeletons scaled to 1.58/1.80 m; real adult asset binaries are absent. The unchanged `fixride`, `helmets_n1`, and `helmets_rig` files give 8 pass / 0 fail / 2 existing binary-dependent skips on both base and current.

**Cap clearance.** A placement probe tried 225 board-size/raise/forward/pitch combinations on the original six samples per clip. Denser sampling rejected the apparent fixes that retained the original footprint: raising the 24.5 cm board by 15–19.7 mm still lets both gestures intersect it between the original sample frames. Raising alone by 30–80 mm also leaves a Wave intersection. This supports trimming the board's overhang instead of floating the crown above the head (`clearance-probe.json`, `clearance-probe-dense.json`).

The female board is now **19.5 × 19.5 cm**, while the male board stays 24.5 × 24.5 cm. The 17 cm crown diameter, female 22 mm forward offset, 8° pitch, and 20 mm raise ceiling are unchanged. Its cord and tassel pivot follow the smaller board corner. Cap geometry is shared by tier and head fit; material, bow and hanging tassel geometry remain shared across both fits. Triangle counts and draw counts are unchanged. Shared disposal now releases each resource once.

| Canonical graduation female | Original six-sample clearance | Original dense clearance | Final dense clearance | Final closest frame |
|---|---:|---:|---:|---:|
| Wave | 0.000 cm at 40% | 0.000 cm | **1.169 cm** | 41.5% |
| Phone | 0.807 cm at 40% | 0.000 cm | **1.746 cm** | 49.0% |

The final gate uses 201 samples per gesture (0–100% in 0.5% increments), measures against the actual solid board geometry, and requires at least 1 cm. All eight clips retain zero sampled cap penetration; Idle tilt is 11.500° and the canonical female auto-raise remains 0.204 mm. All 23 existing extras tests pass with zero skips at T1 and T3, plain and preloaded. The strengthened canonical test fails on the pinned base with “Wave cap clearance 0 cm” (`clearance-pinned-base.log`). A separate T3 probe runs that same canonical assertion at **1,001 samples per gesture**: Wave remains **1.169211 cm** at 41.5%; Phone reaches **1.734418 cm** at 48.9%, with zero penetration and no flags (`clearance-dense-final.log`, `final-dense/extras-3.json`). These are geometric samples, not continuous collision or visual certification. No Meshy animation edit or weakened threshold was needed.

**Owner-frame look check.** `jobs-out/NQOD5/owner/phone_cn_female_ride.png` is absent from both the named host path and the MAC_ATTACH tree. Consequently the exact owner's frame cannot be classified from its pixels. The available capture source is unambiguous: `extras_shots.mjs` labels `ride` with `ride=true`, and `extras.html` makes that a scooter **driver**; only `ride='passenger'` selects the passenger pose. If the missing PNG came from that unchanged `ride` case, it is a driver image. This is a source-based conditional finding, not visual confirmation.

The grip gate does target the handlebars: `handlebar()` builds each rubber grip from `gx-.02` to `gx+.08`; its physical midpoint is `(±.30, 1.06, .395)` for the scooter. The shared gate targets `(±.30, 1.06, .397)`, only 2 mm forward of that midpoint. An independent Node probe reproduces the capture's seat transform and twelve ticks and measures the actual morphed/skinned hand vertices as well as the palm anchor (`look-base.json`, `look-after.json`).

| Body / gender | Scooter driver palm anchor → physical left/right grip, cm (before and after) | Final nearest left/right hand surface → grip, cm |
|---|---|---|
| nq_hs / male | 0.200 / 0.200 | 0.650 / 0.635 |
| nq_hs / female | 0.200 / 0.200 | 0.386 / 0.894 |
| nq_cn / male | 0.200 / 0.200 | 0.664 / 0.543 |
| nq_cn / female | 0.200 / 0.200 | 1.311 / 0.784 |
| nq_le / male | 0.200 / 0.200 | 0.465 / 0.540 |
| nq_le / female | 0.200 / 0.200 | 0.865 / 1.072 |
| nq_hsw / male | 0.200 / 0.200 | 0.433 / 0.767 |
| nq_hsw / female | 0.200 / 0.200 | 0.518 / 0.468 |

Graduation female **passenger** palm anchors are 85.406 / 85.401 cm from the physical grips on base, and 85.395 / 85.395 cm after the patch. The passenger's seat-side target is intentionally separate from the driver gate. These measurements reproduce no driver hands-on-seat defect in the available capture code, including before this follow-up; they cannot identify the missing PNG's provenance. Owner review of that original frame remains necessary. The requested new T1 seated screenshot was **skipped** under this job's explicit GPU=0 / Node-only gate constraint. No GPU image or visual approval is claimed.

**Final selector.** The required pinned-base command ran with a 7,200-second timeout, including slot waiting. Plan: 472/1779 files, `full=no`; the Darwin quarantine leaves 471 executed files. The full suite was not run. Existing browser-capable tests retained their selected headless harnesses and declared environment skips; the authored gates remain Node-only.

```text
TEST_SELECT pass=4537 fail=24 files=471 ms=3202651 skip=46
```

No deliverable test fails. Twenty-one selected cases reproduce the exact assertions on pinned base: E10/NQOC declaration and stale R1b/R1c/SENS1 pins (4); NX86 Linux `prctl` (4); I1e `/proc` cleanup (1); NX07/NX75 Linux supervisor (6); Pages build/GLB/deploy dry-run checks with the same 46 pre-existing text refusals (3); Schoolpack literal drift (1); server I1a `/work` and I1e `/proc` (2). These are recorded as base/env. The owned runtime files have zero source-text findings. NX265's synthetic subprocess exceeded its 20-second limit in the combined run, then passed in isolation on current and base.

The other two selector failures are NX140's synchronous minimized replay and seeded pre-client `child-rss-ceiling`. Its asynchronous case passes in the selector. Isolated current replay fails all three; pinned base passes synchronous/seeded and fails asynchronous minimized replay, and a second base seeded-only probe passes. This is varying unchanged Darwin harness behavior; it is **not** claimed to fail identically on base. Backend, harness and shared bytes are unchanged, and neither edited frontend module is imported by the backend. All assertions/resource limits remain unchanged. Exact failure tables and logs are in the evidence root's `NQOD5FU_REPORT.md`.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env; laptop CI runs it on Linux. The existing I1e failure left two idle fixture descendants holding the selector open. Only verified owned PIDs 2782/2781 and the base replay's 12454/12453 were stopped after live ancestry to this job and allowed cwd were checked; every original failure remains in its log. The process audits and cleanup records are retained in the evidence root. No unowned process was signalled. Selected deploy tests use dry-run/stub Wrangler only.

Incidental: none. Exactly the five authorized files changed. The knowledge snippet and `KNOWLEDGE.md` are unchanged. No push, deployment, release or child agents. Acceptance is GO for the code and Node measurements, with the absent owner image and skipped GPU seating shot explicitly unverified.

STATUS: GO


## NQOD5FUFU — female board proportions and Metal ART review (14 November 2026)

Pinned base: `2ffd4c2ea81f0f3f13aa6da496d54e832fa1bf70`; branch `mac/NQOD5FUFU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQOD5FUFU`. The `.195` female board and `riderHeightRatio` preconditions were verified before editing. All 32 attached file hashes match, and all eight bodies, declared heights, required joints and eight clips pass staging (`a0-staging.json`). `NQOD5_MESHY` is the evidence root's `meshy/nqoc_in`; its sibling winter directory is loaded too. Composed QA GLBs remain in `staged/` outside Git; lite still uses the full QA body. No child agents, push, deployment, restart, release or asset generation.

**Cap result.** The phone comparison showed a noticeably narrower female square at 19.5 cm. The final board is **21.5 × 21.5 cm**, with the original 17 cm crown: nominal overhang grows from 1.25 to **2.25 cm per side**. Male remains 24.5 cm. Female placement uses 15 mm forward offset, 6° pitch, a fixed **40° local yaw**, and **12 mm extra raise**. Automatic fitting adds at most the observed 0.204 mm on the reviewed female bodies. The turn directs an edge toward the raised hand while preserving a broad four-corner silhouette. The crown retains visible hair overlap; no gesture-dependent cap resizing, hand correction or animation edit is used. Material sharing, exact sRGB colours, triangle counts and shadow rules remain unchanged.

A straight size increase to 21.5–22.5 cm failed the 1 cm clearance gate, including the 0–12 mm raise trials. A 30° candidate passed 201 samples but failed at 40.3% of summer Wave with 0.995 cm. The checked-in gate now samples **1,001 fractions for both Wave and Phone on both nq_cn/female and nq_hs/female**, retaining the strict >=1 cm assertion. The geometry regression also requires the 21.5–22.5 cm square and unchanged crown; it fails on the pinned base with “female board side 19.499999… cm must read as a mortarboard”. All repo tests retain register import as their first statement.

| Female body | Wave minimum / fraction | Phone minimum / fraction | Sampled penetration |
|---|---|---|---|
| nq_hs | **1.107478 cm / 40.3%** | **3.711343 cm / 27.0%** | 0% |
| nq_cn | **3.472454 cm / 41.5%** | **4.700763 cm / 48.9%** | 0% |

Exact fractions are retained in `final-T3-plain/extras-3.json`. An additional 241-point check across 40.0–40.6% of summer Wave, in 0.0025 percentage-point increments, measures **1.104579 cm at 40.275%** (`micro-clearance.json`). These are sampled geometry measurements, not a continuous collision proof. Idle tilt remains <=11.5°; all existing head, bow, ownership and disposal limits pass. Forcing a cap on winter remains a noncanonical diagnostic; winter looks still request no cap.

**GPU evidence.** Every browser used gpulock and headless native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, GPU=1. `before/frames.json` indexes 32 T3 comparisons. `after/frames.json` indexes **76 final frames**: 64 cap comparisons, covering PC 1280×720/DPR1 and phone 390×844/DPR3 touch, nq_cn/nq_hs, female/male, Idle/Wave, side/three-quarter, 10:00/21:00 illumination; plus 12 T1 driver/passenger frames. `ride-side/frames.json` adds 12 seat-detail side views. Phone PNGs are verified **1170×2532**. Fixture lighting isolates the material comparison; `boot/index.json` separately records **16 real game frames** across both devices, T1/T3, cap/bow and the real 10:00/21:00 clock. Rotate/coach prompts are dismissed through their controls before clean captures. All final image/measurement indexes pin the same regalia source SHA256.

Cap/tassel use 2 main draws and 26/40 triangles at T1/T3; bow adds 1 draw and 20/40 triangles. The forced cap+bow summer diagnostic therefore has 3 draws; canonical looks retain their previous budgets. Fixture pages have zero console/page errors. Real boots have zero page errors and seven unrelated missing local-asset 404s each; NQ module requests succeed. The QA server maps the absent adult boot body to the staged summer body, and the actual NQ override retains its own staged URL. No published binary catalogue is certified here. Material review confirms opaque matte navy/burgundy, T1 Lambert and T3 Standard with roughness .85; no new glare, crown/bun clipping or z-fighting was observed.

`motion/index.json` records **16 native GPU cases**, 241 moving samples each, plus 30 frozen checks per case after settling. Frozen cap matrices have **zero delta**, frozen rendered PNGs are identical, and maximum measured head-relative angular variation is **0.007335°**, below the observer's 0.05° bound. The final cap has no frame-dependent pose branch. This checks motion stability, not GPU throughput.

**Ride classification and ART blocker.** The owner explicitly identifies `phone_cn_female_ride.png` as **passenger / seat-rest**, with helmet and hands beside the cushion. `frame-report.json` now contains that classification and a new passenger recreation. This supersedes the previous follow-up's conditional driver interpretation; the original PNG was not supplied in this job's two Meshy input directories.

The new T1 nq_hs/female and nq_le/female driver views confirm hands at the grips. Their 1.069/2.846 cm palm maxima are maxima over all four vehicles and steering cases, not the straight scooter shot. However, side views show the pelvis **forward of and below the black cushion**, so correct seat contact is **not approved**. World Hips positions are `(0, .816457, -.05)` m and `(0, .826286, -.05)` m; the cushion front starts around z=-.12 m and rises toward y=.86 m. See `ride-side/pc_nq_hs_female_driver_10.png` and `ride-side/pc_nq_le_female_driver_10.png`. Palm reach alone does not certify seating. `js/n1_character.js` and `js/models_kit.js` are byte-identical to pinned base. A seat/arm IK correction belongs to the adapter, which is outside this job's WRITE_SET; no correction is hidden in the cosmetic module.

**Contrast blocker.** `contrast.json` records actual boot DOM foreground/background luminance checks against **4.5:1**. The T1 controls pass (minimum **4.807581:1**); the PC T3 day `lean-guide-distance` label measures **3.661784:1**, on both reviewed looks. A separate native Metal UI frame confirms **3.901047:1** from the rendered foreground RGB(27,122,128) and modal local background RGB(228,226,215), below 4.5:1 (`contrast-native/pixel-proof.json`). Night controls pass (minimum **6.362489:1**). The light-theme teal token and HUD CSS are unchanged from pinned base (`unchanged-ride-ui-sources.json`) and outside WRITE_SET. This pre-existing text defect remains open. Decorative cap/background pixel samples are retained separately and are not claimed as text contrast passes.

**Owner packet.** Four final frames and matching SHA256s are indexed in `owner-index.json`, under both `jobs-out/NQOD5FUFU/owner/` and the explicitly requested `jobs-out/NQOD5FU/owner/`: `phone_cn_female_cap_day.png`, `pc_cn_female_cap_night.png`, `phone_hs_female_driver_day.png`, `pc_le_female_driver_night.png`. The driver selections use side views so the seat finding is visible. `frame-report.json` classifies every final fixture/ride frame and records both ART blockers.

**Ride-height regression.** The existing named `RIDER_REF_HEIGHT` is untouched. Real-rig fixtures now cover 1.55, 1.58, 1.75, 1.80 and 1.90 m, with measured pelvis heights .751714286, .766457143 and .86 m for all three heights >=1.75 m. Tall overrides never raise the pelvis above the control; clearing the override restores every bone matrix within the existing 1e-6 tolerance. These are scaled skeleton fixtures, not claims about unavailable adult assets.

**Focused validation.** T1 extras: 24/24 plain and 24/24 preloaded; T3 extras+ride: 33/33 plain and 33/33 preloaded — **114 pass, zero failures/skips**. The full/lite ride matrix runs at T3 so both LODs are available: 640 cases remain green. T1 deliberately forces lite and is exercised by extras and the requested native rider frames. The new geometry regression fails on pinned base and passes in the final focused runs. `owned-text-context.json` has zero errors, signs or UI-text sinks. `git diff --check` passes. Final test-only refinements were rechecked with four geometry subsets and both nine-case ride runs.

**Final selector.** The required pinned-base `test_select --run` completed with a 7,200-second timeout. Plan 422/1790, full=no; the final four-file plan selects the same set. Darwin quarantine leaves 421 executed files; the full suite was not run. Slot waiting completed normally. Existing browser-capable tests retained their selected headless harnesses and declared skips. Selected deployment coverage uses dry-run/stub Wrangler only.

```text
TEST_SELECT pass=4224 fail=23 files=421 ms=3172578 skip=21
```

All 23 failed assertions reproduce on pinned base: root NX86/pins 7; V2 /proc/Linux supervisor 7; Pages existing text/build/dry-run refusals 4; Schoolpack drift 1; server /work and /proc 2; NX140 asynchronous minimized replay and seeded child-rss-ceiling 2. The first base NX140 run passes seeded memory, but paired current/base seeded-only runs fail identically with child-rss-ceiling at resource-baseline; do not infer that it fails on every invocation. Backend sources are unchanged. Exact logs and normalized evidence are in the job report and `base-env-proof.json`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env and reruns on Linux. No deliverable test fails.

The I1e Linux-only fixture required cleanup of verified owned descendants 13431/13430 and base 68499/68490; live launch ancestry and allowed cwd checks are retained in the process audits. No unowned process was signalled. Incidental: none; exactly four WRITE_SET files changed. The selected failures do not cause the ART verdict. Cap proportion/clearance, materials, motion, height-clamp coverage and frame classification are complete; seat contact and PC day text contrast remain unapproved because their correction requires files outside WRITE_SET.

STATUS: NO-GO: driver seat contact and PC day text contrast require changes outside WRITE_SET
