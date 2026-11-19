# WALLGAME — đóng kín ô cầu thang THPT Ngô Quyền

Completed on branch `mac/WALLGAME`, pinned live hotfix base `0e29e30c22e5b8a7ae46668c8583d76c5edd4c20`. Final runtime package: `a19eaead5b2b80e401a54bf4db0ed39a8360167f`. No push, deployment, server restart, production access, or child agents.

## Result and cause

S2, S8 and S9 now have complete full-height side walls and returns joined to their existing back walls and ceilings. The old back walls stopped 2 cm short at each end; the missing side returns exposed city buildings and sky. The left-side defect extended down to the floor/plinth and veranda column. S2/S8 soffits and vertical risers faced inward/upward; the old flight sides did not close the stair-step profile. S9 already had a separate riser/soffit correction.

The shared `stairwell` rule uses the host's yellow stucco and white plinth/storey/cornice bands, 16 cm thick returns, outward-facing sides and downward soffits. Rear trim is offset 6 mm to avoid coplanar overlap. T2/T3 sides follow every tread; T0/T1 use a continuous stringer at most one riser proud, ending flat at the landing. The host plan has no half-landing window opening in these wall spans, so they remain plain masonry; existing veranda shutters and the S2 rear ground passage remain. All plan elements of kind `stair` are covered: S2/S8/S9. Other open access steps retain their original geometry.

`wall.READY` arrived at 20:21:54 +07; `git apply --3way wall.patch` applied WALLFILM `c44584a16` cleanly on the pinned base. Its measured +925 T1 / +930 T3 exceeded the task budget, so this job implemented the lean enclosure above from that patch. HVT1/RIDGE1/GRIP/flower changes remain on the hotfix base. The first packaged S9 pair was published at 20:27 +07, 12 minutes after the 20:15 start, with a line in `PROMO_SHARED/WALLGAME_NOTE.txt`.

## Geometry and movement

| Tier | Base | Final | Added | Owner allowance | Material calls |
|---|---:|---:|---:|---:|---:|
| Phone T1 | 8,847 | 8,967 | **120** | ≤160 | 6 |
| PC T3 | 23,585 | 23,957 | **372** | ≤400 | 6 |

Registry caps remain 9,000/25,000; global budget caps also remain unchanged. Counts are measured from emitted triangles after mesh finishing. Collision/terrace/stair records retain SHA-256 `89852dc7784f4e03dc3ad6f7a3f01d9639e536a9f2ac16339bd9fee6493eacee`. Every walking triangle vertex and normal matches the independent base digest; all original stair triangle positions match after canonicalizing winding and sub-nanometre arithmetic roundoff. Within the original stair/landing features, only vertical riser winding/normals changed; shell soffits and side faces were corrected separately. NQCOLLIDE2/3/6/7/8 tests passed unchanged in both modes. `js/main.js` remains byte-identical at 1,798 lines; plan/collision/runtime files outside the two permitted mesh modules are unchanged.

## Ray regression

[tests/nqwall1_stairwell_closed.test.mjs:1](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/nqwall1_stairwell_closed.test.mjs:1) self-loads registration and dynamically imports repo modules. It reads no pinned Git objects. `TEST_TARGET_ROOT=E/base` points to an archive of the exact pinned commit for red-on-base checks.

Per hall: 174 eyes cover the yard, every tread, landings, and upper veranda. Boundary targets use a 0.45 m grid and 5 mm corner strips (846 S2 / 870 S8 / 903 S9). The actual campus triangles and material culling determine intersections; city/terrain meshes cannot act as witnesses. Each tier checks 455,706 boundary rays, 333 short soffit/step-side/riser/landing probes, and 15 negative controls for real portals: **456,054 checks/tier**. Both final modes are green, both base modes red. This is a finite spatial audit, backed by continuous enclosing faces, not a claim that finite sampling alone proves every possible ray.

The following are base leak counts; every corresponding final count is zero. The local column includes soffits, stepped sides, risers and landing undersides. Existing ceilings already blocked their rays; the fix joins their edges to the new returns.

| Tier | Hall | Back | Left | Right | All plinths | Ceiling | Local failures | Final leaks |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | S2 | 2097 | 35867 | 31050 | 1208 | 0 | 102/111 | 0 |
| 1 | S8 | 2202 | 37198 | 32243 | 1336 | 0 | 102/111 | 0 |
| 1 | S9 | 2066 | 35257 | 27049 | 1000 | 0 | 48/111 | 0 |
| 3 | S2 | 2088 | 34935 | 30211 | 1131 | 0 | 102/111 | 0 |
| 3 | S8 | 2190 | 36232 | 31132 | 1253 | 0 | 102/111 | 0 |
| 3 | S9 | 2061 | 34600 | 25275 | 943 | 0 | 36/111 | 0 |

Full numbers, portals and triangle counts: [harness-results.json](/Users/macstudio/hp-world-work/jobs-out/WALLGAME/harness-results.json). All 15 real-portal controls/tier remain open. Movement hashes stay green on base and final.

## Packaged GPU proof and missing-face audit

[Interactive before/after gallery](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html) has matching-camera full frames and CSS crops. Raw PNGs are unchanged. All six face categories below have before/after views for all three halls. The gallery also offers PC/phone, day/night, square-on yard, drum spot, top landing looking outward and upper veranda.

| Face / result | S9 | S8 | S2 |
|---|---|---|---|
| Back: existing centre wall; close its 2 cm end gaps and continue bands | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=back&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_back.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_back.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=back&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_back.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_back.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=back&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_back.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_back.png) |
| Left: full-height masonry, veranda return, lower flight side | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=left&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_left.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_left.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=left&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_left.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_left.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=left&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_left.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_left.png) |
| Right: full-height masonry and return beside upper flight | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=right&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_right.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_right.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=right&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_right.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_right.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=right&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_right.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_right.png) |
| Soffit: downward faces S2/S8; close every stepped flight side; S9 underside retained | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=soffit&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_soffit.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_soffit.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=soffit&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_soffit.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_soffit.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=soffit&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_soffit.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_soffit.png) |
| Ceiling: existing underside retained; side-to-ceiling junction closed | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=ceiling&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_ceiling.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_ceiling.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=ceiling&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_ceiling.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_ceiling.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=ceiling&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_ceiling.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_ceiling.png) |
| Plinth: both side bases and rear white band, including both S2 passage jambs | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S9&tier=3&time=day&view=plinth&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S9_plinth.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S9_plinth.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S8&tier=3&time=day&view=plinth&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S8_plinth.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S8_plinth.png) | [crop pair](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/index.html#hall=S2&tier=3&time=day&view=plinth&crop=1) · [before](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before_T3_day_S2_plinth.png) / [after](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final_T3_day_S2_plinth.png) |

Build command: `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist` (run with a 1,200 s timeout; final output was staged in `E/dist-complete` then renamed to `E/dist`). The tool built 4,641 files / 1,374.2 MB, wrote the expected source SHA, and returned 2 because its deliberately disabled `/usr/bin/false whoami` auth probe fails. Packaging itself completed; nothing was deployed. Logs are in [build-complete.log](/Users/macstudio/hp-world-work/jobs-out/WALLGAME/logs/build-complete.log).

All real GPU commands ran through `node tools/qa/gpulock.mjs run -- …`; renderer: **ANGLE Metal, Apple M5 Ultra**, no software renderer. Servers used OS-allocated loopback ports and blocked external requests. Final package has 120 screenshots: 3 halls × 10 views × 2 tiers × 2 times (10:00 / 21:00), with **0 page errors**. The matching pinned-base set also has 120 screenshots and 0 page errors. Interior walls are lit and closed; the sky/city visible through the old side gaps is gone. Geometry audits report no invalid vertices/normals, degenerates, duplicate triangles or footprint escapes.

- [Base capture receipt](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/before-capture.json) / [Final capture receipt](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final-capture.json); matrices, hours, tiers and filenames recorded.
- S8/S9 real keyboard/pointer walking: **12/12 routes per tier on both base and final**, inner/centre/outer lanes up/down, zero rescues, page errors or HTTP errors. [PC receipt](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final-walk-T3/capture.json) / [Phone receipt](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final-walk-T1/capture.json). Only route starts are teleported; movement uses real input and production collision.
- Drum: real **E** opens the menu from the surveyed standing point, real button click starts the round, real **J** produces sound and a perfect first note on both tiers; **0 page errors**. [Drum receipt](/Users/macstudio/hp-world-work/jobs-out/WALL_SHARED/final-drum-capture.json). The first capture attempt used the playing spot instead of the approach pose and timed out before opening; the harness was corrected, with no product change.

## Pins changed

Each count change carries a WALLGAME provenance comment. The new regression independently pins the base movement records; [pin-provenance.json](/Users/macstudio/hp-world-work/jobs-out/WALLGAME/pin-provenance.json) contains full old/new feature hashes.

| Location | Before → after | Reason |
|---|---|---|
| [tests/nqcampus4c_detail.test.mjs:120](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/nqcampus4c_detail.test.mjs:120) | T1 8847→8967; T3 23585→23957; historical deltas 832→952 / 8310→8682; T1 assertion cap 8900→9000 | +120/+372 enclosure; unchanged registry cap |
| [tests/nx142_lm_budget.test.mjs:121](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/nx142_lm_budget.test.mjs:121) | T1 campus delta 1059→1179; T3 8619→8991 | Charge measured added triangles |
| [tests/lm/nhaken2g_caps.test.mjs:26](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/lm/nhaken2g_caps.test.mjs:26) | T1 total 134018→134138; T3 314140→314512 | Same addition; checker caps unchanged |
| [tests/nqcampus_geometry.test.mjs:47](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/nqcampus_geometry.test.mjs:47) | T1 installed cap 8900→9000 | Use existing registry cap |

## Test oracles updated

The owner's WALLGAME rule explicitly mandates closing **every stairwell S2/S8/S9**, including side walls and flight sides, within +160/+400 triangles while preserving movement. The host rule **TEST ORACLES OUTSIDE WRITE_SET (14/11)** permits minimal assertions pinning the old mandated behavior. These are the only edits outside the original implementation/test WRITE_SET (apart from the explicitly requested report):

| Location | Before → after | Scope |
|---|---|---|
| [tools/qa/nqcampus/probe.mjs:224](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tools/qa/nqcampus/probe.mjs:224) | T1 cap 8900→9000 | Shared test oracle uses unchanged registry cap; all geometry/mutation assertions retained |
| [tools/qa/nqcampus/probe.mjs:246](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tools/qa/nqcampus/probe.mjs:246) | T1 installed cap 8900→9000 | Same measured campus allocation |
| [tests/trong1_drum.test.mjs:60](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/trong1_drum.test.mjs:60) | T1 cap 8900→9000 | Admit owner-mandated walls |
| [tests/trong1_drum.test.mjs:61](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/trong1_drum.test.mjs:61) | `a.triangles-8502<=350` → `a.triangles-120-8502<=350` | Preserve R1's original 350-triangle allowance, separately charge exactly 120 new wall triangles |
| [tests/trong1_drum.test.mjs:64](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/trong1_drum.test.mjs:64) | S2/S8 lower/upper/shell hashes listed below | Only new walls and vertical riser winding; landing hashes unchanged |
| [tests/nq/nqgate1fufu.test.mjs:107](/Users/macstudio/hp-world-work/macq/wt/WALLGAME/tests/nq/nqgate1fufu.test.mjs:107) | `[8797,8851,20133,23621]` → `[8913,8967,20469,23957]` | Old pin predates RIDGE1; measured pinned base is `[8793,8847,20097,23585]`, then WALLGAME adds `[120,120,372,372]`. Gate shape/UV/font/color assertions unchanged |

| Feature | Old → new hash prefix (full hashes in JSON) | Why |
|---|---|---|
| T1 `S2_lower` | `40147b3540555822…` → `04eba4e76aace4b5…` | vertical riser winding only |
| T1 `S2_upper` | `ee7a9f1d59a072e0…` → `c48594742ea1c248…` | vertical riser winding only |
| T1 `S2_shell` | `4cebe27172295f83…` → `efc78fae18a8d098…` | shell enclosure |
| T1 `S8_lower` | `d1266070ee6bd986…` → `3fdea467dd77d30c…` | vertical riser winding only |
| T1 `S8_upper` | `c708db31bfb68095…` → `20cac177db281ae3…` | vertical riser winding only |
| T1 `S8_shell` | `60e4797977479c5a…` → `1ea00abab28fcbb4…` | shell enclosure |
| T3 `S2_lower` | `40147b3540555822…` → `04eba4e76aace4b5…` | vertical riser winding only |
| T3 `S2_upper` | `ee7a9f1d59a072e0…` → `c48594742ea1c248…` | vertical riser winding only |
| T3 `S2_shell` | `f3567804e6e8612a…` → `086ba9e469a7fa52…` | shell enclosure |
| T3 `S8_lower` | `d1266070ee6bd986…` → `3fdea467dd77d30c…` | vertical riser winding only |
| T3 `S8_upper` | `c708db31bfb68095…` → `20cac177db281ae3…` | vertical riser winding only |
| T3 `S8_shell` | `60e4797977479c5a…` → `da9cae55b51cfaab…` | shell enclosure |

The unchanged TRONG1 atlas assertion is **base/env**, with identical actual `ff94d5b9…` versus expected `12099b24…` on the pinned base and branch, all four tiers, both modes. It is outside this task's changed behavior and was left intact. All changed geometry/count/hash assertions pass. NQGATE1FUFU's stale count also failed on base; its new total is measured, not classified away as environment-only.

## Test execution

Tests ran one file at a time, plain `node --test <file>` and with `--import ./tests/net/register.mjs`; every invocation had a timeout. **34 files × 2 modes = 68 final results: 66 PASS, 2 base/env atlas results**. New regression fails on pinned base in both modes. ESM checks pass for every changed JS/MJS file; `git diff --check` passes; KNOWLEDGE retains the full original byte prefix and only appends.

TEST_SELECT_INFO base=0e29e30c22e5b8a7ae46668c8583d76c5edd4c20 changed=12 selected=719/2204 full=no graph_ms=611 parsed=6023 reparsed=1

`TEST_SELECT_RUN_SKIPPED`: the later, task-specific instruction says **“Do NOT run the 53-minute test selector … run the tests named in the task plus every test that references a file you change”**. Accordingly, the pinned-base selector was run for its plan only; its 719-test transitive run and the full suite were not executed. Every required test and direct file reference was executed in both modes, plus relevant campus/budget integration tests. This explicitly supersedes the earlier generic request for selector `--run`; no selector-run success is claimed. Selector commands used a 5,400 s timeout; no slot wait was treated as a failure. No `TEST_SELECT_DARWIN_SKIP` was emitted by this plan.

| Test | Plain | Preload |
|---|---|---|
| `tests/a14_phone_icons.test.mjs` | PASS | PASS |
| `tests/cifix119_campus_night_oracle.test.mjs` | PASS | PASS |
| `tests/gatesign1_name_board.test.mjs` | PASS | PASS |
| `tests/gfx_gbrhffu_handoff.test.mjs` | PASS | PASS |
| `tests/lm/cifix108_nhaken2g_ledger.test.mjs` | PASS | PASS |
| `tests/lm/cifix93_profile_budget.test.mjs` | PASS | PASS |
| `tests/lm/nhaken2g_caps.test.mjs` | PASS | PASS |
| `tests/nq/hfh_door_entry.test.mjs` | PASS | PASS |
| `tests/nq/nq00_contract.test.mjs` | PASS | PASS |
| `tests/nq/nqdanhnhan1.test.mjs` | PASS | PASS |
| `tests/nq/nqgate1.test.mjs` | PASS | PASS |
| `tests/nq/nqgate1fufu.test.mjs` | PASS | PASS |
| `tests/nqcampus4b_depth.test.mjs` | PASS | PASS |
| `tests/nqcampus4c_detail.test.mjs` | PASS | PASS |
| `tests/nqcampus4m_integration.test.mjs` | PASS | PASS |
| `tests/nqcampus_access.test.mjs` | PASS | PASS |
| `tests/nqcampus_clock_opposite.test.mjs` | PASS | PASS |
| `tests/nqcampus_followup.test.mjs` | PASS | PASS |
| `tests/nqcampus_fufu.test.mjs` | PASS | PASS |
| `tests/nqcampus_geometry.test.mjs` | PASS | PASS |
| `tests/nqcollide2_proof.test.mjs` | PASS | PASS |
| `tests/nqcollide3_certificate.test.mjs` | PASS | PASS |
| `tests/nqcollide3_runtime.test.mjs` | PASS | PASS |
| `tests/nqcollide6_stairs.test.mjs` | PASS | PASS |
| `tests/nqcollide7_natural_stairs.test.mjs` | PASS | PASS |
| `tests/nqcollide7_package.test.mjs` | PASS | PASS |
| `tests/nqcollide8_edge_slide.test.mjs` | PASS | PASS |
| `tests/nqcollide8_paired_proof.test.mjs` | PASS | PASS |
| `tests/nqtribute1_mounts.test.mjs` | PASS | PASS |
| `tests/nqwall1_stairwell_closed.test.mjs` | PASS | PASS |
| `tests/nx142_lm_budget.test.mjs` | PASS | PASS |
| `tests/solo_public.test.mjs` | PASS | PASS |
| `tests/trong1_drum.test.mjs` | base/env: unchanged atlas only | base/env: unchanged atlas only |
| `tests/trong1f_finish.test.mjs` | PASS | PASS |

[Machine-readable final test results](/Users/macstudio/hp-world-work/jobs-out/WALLGAME/test-results.json); all corresponding logs are in [logs](/Users/macstudio/hp-world-work/jobs-out/WALLGAME/logs). Base atlas and gate-count logs are retained alongside final runs.

## Scope, commits and handoff

Runtime edits are limited to `stairwell` enclosure in `js/lm/thptnq_campus.js` and the existing riser/soffit correction in `js/lm/thptnq_r1.js`. No collision, walkable surface, plan, main, CSS, content, protocol or server edits. KNOWLEDGE is append-only. No UI strings added. No Incidental census edits were needed. Evidence lives outside Git in `jobs-out/WALL_SHARED` and `jobs-out/WALLGAME`; `/E/` remains ignored.

Code commits on the job branch:

- `7aa595cf8` — WALLGAME: bịt kín tường và gầm cầu thang Ngô Quyền.
- `ab9278616` — WALLGAME: khép mặt cổ bậc và cập nhật ghim theo phép đo.
- `a19eaead5` — WALLGAME: nối chân chỉ tại lối sau S2 trong ngân sách.
- The final report/oracle commit adds only the gate count pin, append-only knowledge and this report; packaged runtime bytes remain `a19eaead5b2b80e401a54bf4db0ed39a8360167f`.

This report is identical at `docs/WALLGAME_REPORT.md`, `E/WALLGAME_REPORT.md`, and `jobs-out/WALLGAME/WALLGAME_REPORT.md`.

STATUS: GO
