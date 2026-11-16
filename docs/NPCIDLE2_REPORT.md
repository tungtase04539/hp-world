# NPCIDLE2 — Natural male standing Idle

C3 is the default male standing pose. The owner can select C1, C2 or C3 by changing only `MALE_IDLE_VARIANT` at `js/npc_idle_variant.js:4`. C4 Pocket failed eligibility; runtime rejects it and the owner grid labels it **ĐÃ LOẠI**. Female clips remain identical to base.

- Branch: `mac/NPCIDLE2`.
- Only base/diff target: `2d971731e5d553a2c8fa40e8f2f037a32c7eae5b`.
- Final runtime/evidence commit: `9e77413313b4a6f777cb27e2aeb0a75a39dfa7af`. Earlier implementation commits: `9acda9e0c`, `675339f15`, `b2e3e83d5`.
- E: `/Users/macstudio/hp-world-work/jobs-out/NPCIDLE2`.
- Read-only references: attached NPCIDLE1 report, IDLE_SURVEY MD/JSON and FK scripts through MAC_ATTACH; project CLAUDE.md and relevant KNOWLEDGE.md notes.

## Candidates and routing

| Candidate | Implementation and assessment |
|---|---|
| C1 | Unchanged NPCIDLE1 baseline: no replacement or pose layer. Original male player clips and seams are retained. |
| C2 | Closed female N1 Idle retargeted onto male rests. Raw female hips turn about 7.91°, so the male candidate limits yaw to ±1.8° from its initial reference and solves both planted legs. A 10° forward upper-arm correction clears bulky male clothes. Hands remain together in front: softer/demure and somewhat feminine on the male body. Available for comparison; not the default. |
| C3 | Closed male N1 Idle plus a reversible post-mixer layer: pelvis ±3.5 cm before P3's cosmetic x scale; nominal 3.5° roll balanced to measured leg lengths; opposite shoulder drop about 2° and spine counter-roll; 8° upper-arm abduction; about 11° elbow flex; relaxed wrists; ±0.6° breathing over 4 s. Weight swaps every 14 s through a 1.2 s smooth blend. Glance amplitude 2.5°, 3 s eased envelope, 11 s spacing, identity-derived phase. |
| C4 | Pocket diagnostic only. Source right-foot yaw range 12.837° and all-bone loop seam 8.760° exceed the 2°/1° gates. Retarget probes also fail: P3 right foot 10.026°, P4 14.760°. Dropped as permitted; C4 requests throw `male_idle_unavailable:C4`. |

The physical pelvis roll is balanced around each rig's own rest rather than forcing an extra 3.5° onto every exported skeleton. Forcing that raw angle made P3's free knee about 27°. The final solver preserves segment lengths and anchors while targeting support/free knees of 3°/8°. Vertical pelvis correction follows measured reach: a fixed ±3 cm cap left the short worker uniform at 13–16° knee flex and was removed. This calibration is part of C3.

Only P3/P4/P5 and canonical male player rigs receive candidates. Standing selects a separate clip; sitting/riding keep their authored Idle/Rest, including P4's seated Rest. Held props, phone/work actions, walking, custom player rigs and synthetic fixtures retain their existing paths. Female P1/P2/P6/P7/P8 and female player loading do not select the layer.

Scratch vectors/quaternions are allocated per actor at construction, with no explicit object allocation in apply/restore. The layer restores mixer output before updates and before low-cadence reapplication, preventing accumulation. It fades over 0.25 s and carries phase/influence across LOD replacement. IK solves beneath a temporarily uniform root, then restores cosmetic scale: directly solving under P3's x=0.93 shear caused millimetre drift. NPCIDLE1 crossfades and eased player-facing behavior remain covered.

Standing male players align soles after the pose and retain their settled root height until leaving Idle. Aligning each unposed source frame first introduced about 1 mm of vertical bob despite locked ankle IK. A Node regression with skinned sole triangles fails before this correction (0.407 mm drift) and passes after it (`E/player-shoe-regression-before.log`, `player-shoe-regression-after.log`). A native browser probe of the real adapter/GLBs over 32 s, bare/shared male, student and worker uniforms, reports ankle drift below 0.0002 mm after settling (`E/player-runtime-probe.json`). Female, C1, seated, riding and held paths retain their original sole-alignment order.

## FK and geometry

The NPCIDLE1 numeric harness samples complete pinned skeletons at 60 Hz over 32 s, including actual mixer wraps, both weight states and low-cadence operation. Yaw uses Head→headfront, hip and toe/foot world vectors. All-bone continuity uses physical matrix axes: quaternion decomposition of P3's sheared matrix can jump branches without a physical jump.

All three eligible variants run on 18 rig/tier combinations: P3/P4/P5, N1_Nam, N1_body_male and all four male NQ complete uniforms, each full/lite. C1 is measured unchanged; new limits apply to C2/C3. Raw rows: `E/fk.json`; aggregate: `E/fk-summary.json`; source/retarget probes: `E/source-probe.json`.

Worst cases across all 18 rigs, angles in degrees; reversals require >3° excursion:

| Candidate | Head yaw range | Hips yaw range | Left / right foot range | Head reversals / 32 s | Max head speed °/s | Max clip seam, any bone |
|---|---:|---:|---:|---:|---:|---:|
| C1 | 243.795 | 93.368 | 3.077 / 52.170 | 31 | 628.370 | 2.396 |
| C2 | 3.596 | 1.934 | 1.758 / 1.429 | 0 | 17.380 | 0.000 |
| C3 | 6.578 | 1.337 | 0.946 / 0.568 | 1 | 9.738 | 0.000 |

C1's aggregate includes unchanged authored NQ complete-uniform clips, some of which turn substantially. Direct canonical comparisons: P3 C1 head range 1.352°, seam 0°; shared male N1 C1 head range 1.695°, max head speed 93.297°/s at wrapping, all-bone seam 2.396°. C1 retains those original outputs.

C3's intrinsic glance is ±2.5°; total head range including the base clip is 6.578°, within the ±6° envelope. C2 range is 3.596°, below 10°. Hips stay below 4°, feet below 2°. After a 1 s settle, max ankle displacement is C2 0.000362 mm and C3 0.000162 mm, below the 0.1 mm gate. Pelvis travel is 65.1–70.0 mm peak to peak with feet anchored. Max all-bone step: C2 0.841°, C3 0.189° per 60 Hz frame; clip seam 0° for both. Fixed-root idle FK excludes intentional player-facing response.

Steady C3 measurements at 3/17/31 s: knees 3.000–8.373°, arms 7.447–8.000°, elbows 10.425–10.883°. Regressions distinguish support knee 2.5–4° and free knee 6–10°, and enforce 6–8° arm abduction and 10–15° elbow flex.

Independent CPU skinning/ray parity checks actual hand vertices against torso/leg triangles on P3 named and all four male NQ uniforms, full/lite, C2/C3 at 1/3/13/17/27/31 s: **120 pose samples, zero penetration beyond 2 mm**. Supplementary full-mesh sampling covers every second through 32 s (`E/arm-geometry.json`). This is a hand/body geometry gate; front/side visual inspection supplies the broader arm/clothing check. No visible hand/forearm penetration was found in final full-quality views. Pinned lite P3 has coarse/open mesh edges, also documented by attached NPCIDLE1; no asset changed.

## Female parity

All **22 female clip-output hashes** equal pinned base: five NPC bases, canonical/shared female players and four female NQ uniforms, each full/lite. `js/n1_assets.js` is byte-identical to base. Original male fields in idle_n1.json are deep-equal to base; only the female numeric candidate was added.

Full/lite hashes are identical for each profile below. UUIDs are excluded; all clip names/order/tracks/values remain in the hash.

| Female profile | SHA-256, equal to base |
|---|---|
| `N1_Nu.glb` | `f59e681503a54e9e8e22586aedbe9e6a21cfa7fc40d9423cde699a81a3bb5f62` |
| `n2s/N1_body_female.glb` | `ba5da6e0830f6a7ad3194382d19a40c2b9aa1dcbcd7048b6f1012c218a094ae6` |
| `n2/nq_hs_female.glb` | `ebdf675f62d3c36157a6f87a03c1b3ad0e0d3dcb9ddfa8c01f9eb669ba651c81` |
| `n2/nq_hsw_female.glb` | `cb054e99c4d1ebe98cfefb618d6dffaf6887dfcba67c560b2186095be2c86538` |
| `n2/nq_cn_female.glb` | `6b470602826f5eb3bb0a3701d97ff99b6887dda0eb90d4a5583311641393122d` |
| `n2/nq_le_female.glb` | `6ad00b01aa62ccc06d4d573da8df818bdaf0f8808c226308b749b9c705377dc4` |
| `npc4_P1_l0_f0.glb` | `b0247d8ddaf733355888a23cf62b1e25b67aa6b17b3bf8a202942f1c88abd9a3` |
| `npc4_P2_l0_f0.glb` | `8f7c6c82de154eca06dfb1383b1b018f6308ddd224731badb847223b7f113013` |
| `npc4_P6_l0_f0.glb` | `6983a2523b5e28b3f79f46d8b594c4523bf8f024dd929cdf8cae6094e43a1d2a` |
| `npc4_P7_l0_f0.glb` | `248cd0ebd3b8d4fd953a61d4911fb47e8316b391dc90cbe10da0ff548842a1eb` |
| `npc4_P8_l0_f0.glb` | `d5de00034687afd7d4a47945ba50295524fa44e2189be37898f6c40c1dd214aa` |

## Owner package

Captured headless on native Apple GPU under `tools/qa/gpulock.mjs`: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Studio quality is tier 3 with explicit pinned full/lite URLs for clothing views. The actual game diagnostic records `__hp.tier=3` and the same Metal GPU. Software-renderer functional tests are not GPU evidence.

| E/owner artifact | Contents |
|---|---|
| `nam_4_kieu/00000.jpg` … `00239.jpg` | Same Anh Hiển/P3, fixed front 3/4 camera, 2×2 C1/C2 over C3/C4; 1280×720 q85, 15 fps, 16 s. |
| `nam_nguoi_choi/00000.jpg` … `00239.jpg` | Same grid/camera/rate/duration for male player in NQ student uniform. |
| `nam_4_kieu.jpg` | 1280×1440 contact sheet: front and side for every variant. |
| `arm_*.jpg` | 160 front/side views: P1/P3 and all eight NQ male/female uniforms × full/lite × C2/C3 × 3/17 s. Female poses unchanged. |
| `tom_tat.txt` | Seven Vietnamese lines explaining choices and rejected Pocket. |
| `frames-manifest.json` | Dimensions, bytes and SHA-256 for all 641 JPEGs, 70816145 bytes. |

Vietnamese captions use HTML, no SVG text. Four 60 Hz simulation steps per JPEG; no real-time FPS claim. Fixed comparison camera [1.65,1.32,3.7], target [0,1,0]. `E/capture.json` records commit, source/asset hashes, camera, tier/GPU, frames and `errors=[]`. E retains capture.mjs, studio.html, pocket.json and logs. Laptop encodes MP4s as requested.

## Regression checks

- Focused plain and `--import ./tests/net/register.mjs`: **264 tests, 263 pass, 0 fail/cancel, 1 existing skip** (gltfpack 1.3 library.js/WASM unavailable). Files: npcidle1, npcidle2, linh_seat, net/economy_review, npc4_seated, npc4_lod_regression, npc4_npcqfix, a2g_npc4_geom. Logs `E/focused-plain-final.log`, `E/focused-register-final.log`.
- Fails-on-base, both modes: **83 tests, 43 pass, 40 fail**, no skip. `NPCIDLE2_BASE=1` supplies base behavior (original clips/no layer) for the FK control. Failures include real FK, sliding, wrapping and absent weight shift, not just missing exports. Logs `E/fails-on-base.log`, `E/fails-on-base-register.log`.
- Selected player/helmet/preload/NQ LOD regressions: **36/36** in selector preload mode after the final correction (`E/selector-retry-player-final.log`); supported plain player/NQ cases **26/26** (`E/selector-retry-player-plain-supported-final.log`). A broader optional plain retry also included two pre-existing net files that require register: both head/base fail package-three resolution without it (`E/selector-retry-player-plain-final.log`, `E/base-player-plain-mode.log`); both pass in their selected preload mode.
- `tools/diag.mjs`: native Metal game, all entities OK, 0 JS errors. Traffic wrong-side/off-road/wrong-way/overlap/outside/underwater counters all zero. `E/diag.log`, `E/diag-result.json`.
- `tools/waterbfs.mjs`: 5/5 destinations reachable; `E/waterbfs.log`, `E/water_debug.png`.
- `planBuild` default/phocang at `9e77413313b4a6f777cb27e2aeb0a75a39dfa7af`: both `errors=[]`, both include variant module and Idle JSON. `E/plan-build.json`, `E/plan-build.log`. Planning only.

## Required selector versus pinned base

```text
timeout 5400s node --import E/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2d971731e5d553a2c8fa40e8f2f037a32c7eae5b --run --test-timeout 180000
```

E-only wrapper adds `--test-force-exit` to spawned Node test commands, following NPCIDLE1's treatment of leaking Linux /proc fixtures. It changes no assertion or selector source. **No full suite ran.** Existing selected browser checks ran headless.

```text
TEST_SELECT_INFO base=2d971731e5d553a2c8fa40e8f2f037a32c7eae5b changed=10 selected=567/1912 full=no graph_ms=574 parsed=5444 reparsed=5
TEST_SELECT pass=5689 fail=24 files=566 ms=2930502 skip=75
```

First raw run: `TEST_SELECT pass=5627 fail=62 files=566 ms=3059608 skip=75` (`E/test-select-run.log`). It exposed mounted/custom-fixture and NPC fixture regressions; those were fixed and retried. Final raw log is `E/test-select-final-run.log`; it is not relabeled as a green selector.

The final selector client groups loaded versions before the last narrow worker/player-grounding corrections and extra joint/female-parity assertions. The complete focused set reran in both modes against final bytes, and all affected extra player tests were retried in their selected modes. Final plan and coverage: `E/test-select-report-plan.json`, `E/selector-coverage.json`.

### Base/env classifications

Detached E/base is the exact pinned SHA. Its server dependencies link to this worktree's existing dependency directory; no package installed. Replays use selector cwd/preload where applicable. Every final failed file is classified in `E/selector-classification.json`.

| File | Matching base result | Evidence under E |
|---|---|---|
| `tests/npc4_gpulock.test.mjs` | base/env — Mac preload changes default polling from 3000 ms to 250 ms; same assertion on base. | `base-register-env.log` |
| `tests/nx20_hermetic_inputs.test.mjs` | base/env — g5b consumer and parent fail the same float deep-equal (-0.7253087079993067 vs -0.7253087079993069). | `base-register-env.log`, `base-root-env.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env — Four Linux prctl/subreaper fixtures fail identically on macOS libc. | `base-root-env.log` |
| `tests/v2/i1e_activation.test.mjs` | base/env — Smoke timeout reads /proc; ENOENT on this Mac, same base failure. | `base-v2-selector-mode.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env — Two migration targets require Linux /proc and prctl; negative mutation still passes on both. | `base-v2-selector-mode.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env — Four same lifetime failures: startup cannot be retained and supervisor explicitly rejects darwin. | `base-v2-selector-mode.log` |
| `tests/pages/build_pages.test.mjs` | base/env — Existing asset byte assertion: D_portrait_man_ga.webp is 10650 bytes, expected 42648 on both; planner errors remain empty. | `base-pages-final.log` |
| `tests/pages/rgclean3g_slice.test.mjs` | base/env — Two full-file cases cancel with promise pending/event loop resolved on both head/base. | `head-pending-selector-mode.log`, `base-pending-selector-mode.log` |
| `tests/nq/nqname_identity.test.mjs` | base/env — Two full-file cases cancel with the same pending-promise/event-loop message on both. | `head-pending-selector-mode.log`, `base-pending-selector-mode.log` |
| `server/test/i1a_economy.test.js` | base/env — Same ENOENT mkdtemp /work/i1a-restart-XXXXXX; other cases pass. | `head-server-selector-mode.log`, `base-server-selector-mode.log` |
| `server/test/i1e_internal.test.js` | base/env — Same ENOENT /proc/self/task/<pid>/children; other boot cases pass. | `head-server-selector-mode.log`, `base-server-selector-mode.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env — Same replay-verified false assertions and seeded child-rss-ceiling/resource-baseline failure on native arm64; both selector-mode replays have the same three failures. | `head-server-selector-mode.log`, `base-server-selector-mode.log` |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is selector-supplied base/env (/proc watchdog); laptop CI reruns Linux. Existing fixture/input skips remain in raw counts. No assertion was weakened to hide a Mac failure.

## Test oracles updated

`tests/npcidle1.test.mjs:89`: SHA-256 from `68610a0d2919d608926fb910ca381ed00cff252b8deecdfb80e52c9f305b9e63` to `7f832fb3b37d720ad34960ad6f7d24805d0897968ccc8ea40a3c6b29f4b4bb0d`.

Cited decision: NPCIDLE2 C2 requires the seam-fixed female Idle retargeted the same way as NPCIDLE1, runtime only/no new asset; WRITE_SET includes NPCIDLE1's numeric data/extractor. Adding female numeric tracks changes the whole-file hash. Deterministic extraction, source pin, 24 male tracks and original male values remain asserted; new tests independently deep-compare male data to base. No unrelated assertion changed.

## Incidental

`tests/e10_hermetic_census.test.mjs:32`: one registry row for the new test's bounded offline immutable-asset/base reads. Allowed incidental caused solely by the new test; no assertion logic changed. Total incidental edit: one line.

## Scope and handoff

Writes stay within NPCIDLE1's allowed set plus the variant module, male Idle path of n1_character.js, tests/npcidle2 and requested docs. n1_assets.js, female assets, GLBs, ASSETS_SHA and Pages manifest are unchanged. KNOWLEDGE has one scoped NPCIDLE2 paragraph about reversible layers, planted feet and leg calibration.

All code is committed on the job branch. Docs/E reports are identical. Owner preference remains pending; C3 is the authorized default. No push, deployment, release, product server restart, new asset, credential read, package install or child agent. No manual process signal was sent.

STATUS: GO
