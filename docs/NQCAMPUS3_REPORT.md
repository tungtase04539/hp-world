# NQCAMPUS3 — 2026-11-14

The inward campus replacement and the owner-mandated budget/pin corrections are implemented on `mac/NQCAMPUS3`. **Acceptance is NO-GO**: none of the 26 photo/tier rows reaches 16/20, most lack four matching structural ties, cream tiles fail the palette test, and the original survey estimates were amended beyond 5%. This report does not waive any C feature because geometry tests are green.

Pinned base: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`. Worktree: `/Users/macstudio/hp-world-work/macq/wt/NQCAMPUS3`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3`. Report generated at 163.1 minutes of the 180-minute job. Dependency proposal remains `NQCAMPUS3: []`, post-release-1, outside RGBUILD2. No push, deployment, installation, release or child agents. Commit provenance is in E/commit.json to avoid a self-referential report hash.

## Delivered

One production `thptnq` module now calls `campusPlan()` through `buildCampus()`. The clock courtyard elevation has two storeys, a real red-tile hip roof with opposing slopes and hip ends, and one clock gable above its ridge. The street-facing north block retains three storeys. The inward eastN elevation is two storeys from N124; its street bar remains unchanged. Raised ochre beds, eight installed trees, the tile/court canvas, open verandas, supported stairs and landings, one red drum/stand, the rear wall/shed and the cheap classroom are present at all tiers. Short dark red/cream clock brackets remain below the eave.

The original capped inward faces and whole-block collision are replaced, not overlaid. The existing pole, .4 m interaction and trailing cloth-buffer contract survive. Only the recorded side-gate leaves open; their blocker is split into piers. A measured legacy 7.6 m collision circle in the north body is suppressed in addition to the unchanged original suppression names/masses. Walls, piers, curbs, support decks and steps remain separate. Existing Activities/Board/hold behaviour is not edited; NQ-on smoke verifies the single visible optional cloth and all routes.

The procedural atlas is deterministic and cached by TIER; it shares the existing sign material rather than adding per-bay materials. Standard emissiveMap/facadeMats provide the courtyard night fill through the existing day/night controller and survive material JSON hydration. No new frame callback is installed. The street/sign page receives a black emissive mask. No photo pixels or new sign strings enter runtime assets.

## Scope and frozen survey

[scope.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/scope.json) was recorded before initial edits: 11 queued/running metadata entries, 628 closed jobs, zero expanded intersections. Some FU records have no explicit globs, so this is the available scheduler census, not a claim to infer missing scopes. Queues/dependencies/logs were read only. KNOWLEDGE.md remains read only as requested.

The original WRITE_SET contains the three school files, two new tests, tools/qa/nqcampus/** and this report. The owner explicitly overrides the denied registry scope for **only** LM_TOTAL_BUDGETS (142000/340000); the thptnq module caps remain 9000/25000 and six calls. Exact old test pins outside WRITE_SET are listed below under the orchestrator's 14/11 exception. No other world/index/shared-kit/tree/terrain/physics/NQ/content/asset/server/traffic file changes.

[survey.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/survey.json) preserves the initial metre estimates. [survey-amendments.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/survey-amendments.json) records the later roof-depth 6.5→12.5 m, pitch .37→.35, gable rise 2.4→3.2 m and eastN inward 3→2-storey corrections. They were driven by owner facts/roof continuity, but exceed the frozen +/-5% estimate gate. **Frozen-survey fidelity: FAIL.** All BASE/final images use the unchanged calibrated world eye/target/FOV in [cameras.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/cameras.json); cameras were not moved after scoring.

## Geometry and access

| Measurement | T1 | T3 |
|---|---:|---:|
| Whole school buffers | 7,818 | 13,888 |
| Installed eight-tree geometry | 1,152 | 7,132 |
| Installed school total | 8,970 / 9,000 | 21,020 / 25,000 |
| School actual calls, including flat | 6 / 6 | 6 / 6 |
| Extra shared vegetation call delta | 1 | 0 |
| All-module geometry | 128,846 / 142,000 | 296,818 / 340,000 |
| Classroom furniture | 90 / 300 | 256 / 800 |
| Invalid vertices/indices/normals | 0 | 0 |

T0 matches T1 school buffers; T2 matches T3. HVT is separate: 58,326 triangles/five calls. The new aggregate caps are the owner's explicit NQCAMPUSF rejection decision; they do not hide school/vegetation excess. [lm-thptnq.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/lm-thptnq.json), [lm-all.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/lm-all.json), [lm-thptnq-T0.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/lm-thptnq-T0.json), [lm-thptnq-T2.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/lm-thptnq-T2.json) and [lm-base-all.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/lm-base-all.json) preserve checker output. Trees are measured after the real installer; the installed T1 school has only 30 triangles spare.

Protected street **triangle attributes** (material/band key, world position at 1 mm, normal, colour and original-atlas UV): T1 1619/1619 and T3 2787/2787 retained; zero missing, zero exact old/new duplicates and zero positive-area coplanar overlaps. Protected roof triangles 37/37, measured drift 0 m. Full buffers, ownership and signatures: [ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/ownership.json), [geometry-audit-T1.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/geometry-audit-T1.json), [geometry-audit-T3.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/geometry-audit-T3.json).

**Material preservation limitation:** the street shutter material side changes DoubleSide→FrontSide to stop inward-facing backs floating above the lowered courtyard roof. Outward triangle attributes are preserved, but the audit does not prove byte-identical Three.js material properties. The shared sign atlas also grows to three pages and gains an emissive map with the original street page masked black. Preserved texel sampling is an appearance argument, not byte-identical texture/material data. These strict material-data limitations are not presented as authorized opened-leaf changes.

Capsule sampling uses .25 m intervals and .45 m required clearance for r=.35 m. The minimum measured clearance is .50 m; doors are >=1.4 m, veranda clear width 1.93 m, and maximum support rise is 1/6 m. Both main entries, centre, steps, both verandas, side gate, rear yard and stair landing connect; negative wall/bed crossings block. Collision/plants/surfaces/routes have the same layout hash across T0..T3. NQ-on/off live route sweeps have zero blockers. Night W-input climbs 2.0 m over 5.36/5.30 m in T1/T3 and reaches within .24/.30 m of the landing. No role-specific spawn exists on the traced pinned-base picker/install/main path; existing entry anchors are verified instead. [role-trace.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/role-trace.json), [nq-enabled.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/nq-enabled.json), [native.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/native.json).

## C1–C10 and A1

[facts.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/facts.json) maps all ten owner rows to measurements, thresholds, originals/cleaned-photo labels, emitted ranges, installed plants/decks, tests and final shots. Feature metadata is retained beside emitted-buffer bounds; a feature-count assertion is not a complete visual proof.

| Gate | Measured forms | Remaining acceptance |
|---|---|---|
| C1 | One 32.5×38.5 m rectangular yard, two authored motifs, one 15×28 m court, .05 m lines, no tile meshes | T1 ground ΔE 15.93 >15; photo match fails |
| C2 | Two 5.5×2.2×.4 m beds, three trees each, >=1.2 m gaps; ochre curb passes | N065 row direction/continuous bed composition differs |
| C3 | One 2.6 m square corner bed and 7 m tree; perpendicular inward wings | L-corner framing/tree silhouette differs |
| C4 | Two courtyard clock floors; north street three; white piers/cornice/divisions | Frozen metre/storey survey amendments; colonial relief/proportions incomplete |
| C5 | Open arcades, upper rails, green doors/fanlights/louvres, existing/new hip roofs and brackets | Fine trim/arch/door fidelity and all-wing photograph ratios not certified; original corner flat street roof retained |
| C6 | One round clock above ridge; 7.2 m steps; two .55 m front planters; one SITE pole, 11 m, r=.4 | Gable/window and steps/planter framing differs |
| C7 | Original arch/red-tile side gate and both main entries; opened leaves, clear routes | N135 portal/roof proportions differ |
| C8 | Connected rear route, 2.4 m wall, 7 m tree, one open 9×2.5 m corrugated shed | Shed orientation/rear composition differs |
| C9 | Cream corridor, two supported 12-tread flights, >=4 rail motifs, one .85 m drum/stand; HSL passes | Cream palette fails; exposed stair/drum enclosure differs |
| C10 | Four dark-wood desk/bench places, one green board, one static fan, zero added school calls | Room/furniture/ceiling composition differs; no classroom budget deferral |

`D240 node --import ./tests/net/register.mjs --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs`: exit 0, seven parent gates and 38 child checks, zero skips. Plain node --test also exits 0; each new file self-loads the register first and dynamically imports repo code. SAME latest files against TEST_TARGET_ROOT=E/base-tree: exit 1 at the pre-import campusPlan export assertion for the missing yard/clock/drum/access replacement, with no module-resolution or setup errors. The prior BASE run also preserves emitted-feature/access assertion failures; the final helper now checks both required exports before importing production code. Blocked-veranda, duplicate-pole and removed-planter mutations all fail as expected. [a1-final-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/a1-final-preload.log), [a1-final-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/a1-final-plain.log), [a1-base-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/a1-base-final.log).

## A3 selected regressions

Delivery manifest: `full=false`, 734/1816 files. Its 12462 changed paths consist of 21 deliverable paths and 12,441 unstaged absent audit paths. The authorized pinned-base run began with 726 files before that unrelated state appeared. The later CPU facts tool adds NX90, and the absent audit paths add seven more tests. The supplemental runner uses the attached selector's own exported runTests, grouping, Mac test semaphore and quarantine APIs for these exact eight files; it does not silently prune the new selection. NX90 also passes in required-extra.log. No full suite is run. Every selector invocation requests a >=5400 s outer timeout, clamped only by the total job deadline. The final selected run uses a 300000 ms per-file timeout. That Node option did not close the completed I1e file after its inherited /proc error left open handles. The owned I1e descendants were stopped only after verifying the PID chain to this session's shell and cwd within this task; the same selector runner then continued, with I1e still recorded as a failure. The older duplicate run and a queued redundant continuation were cancelled; neither is counted as completed coverage. [owned-process-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/owned-process-cleanup.json) records the checks and a partial cleanup-log limitation. The final selector waited 507204 ms for Mac slot 4/6; waiting is not a NO-GO reason. Existing selected browser tests run headless as selected, including their fixed software profiles; no GPU/performance claim comes from those profiles.

```text
TEST_SELECT pass=6251 fail=32 files=725 ms=4891379 skip=24
TEST_SELECT pass=76 fail=1 files=8 ms=10694 skip=9
```

First selected run: cancelled after 4083 s while retained handles in tests/v2/i1e_activation.test.mjs; exit -15 in commands.jsonl.

[test-select-final-run.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/test-select-final-run.log), [test-select-delivery.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/test-select-delivery.json), [selector-extra.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/selector-extra.log), [selector-extra.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/selector-extra.json), [selector-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/selector-coverage.json), [test-select-run.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/test-select-run.log). The supplemental runner waited 1200009 ms, then used the selector's official fail-open path; it completed with 76 pass, one fail and nine existing sparse/environment fixture skips. Its E3b failure is ENOENT for the unstaged absent audit/herokit_keep_v1.json; the pinned BASE replay passes 1/1 in base-selector-e3b.log. This is recorded as a worktree-only missing fixture outside the commit, not an identical-base failure. Required regression files not selected (NQ role and schoolpack drift) and the additional NX90 test pass 44/44 in [required-extra.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/required-extra.log). Exact cap/source-hash oracles pass 38/38 in [oracles-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/oracles-final.log); the affected offGraph integrations pass 33/33 in [offgraph-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/offgraph-final.log).

The main wrapper exited 124; its timeout interrupted server/test/quest3_review.test.js after quest3_metrics was terminated. A3 is INCOMPLETE despite the emitted footer. The server group was not fully executed; no base/environment exemption is claimed for that interruption.

Main/supplemental selector failed-file footer: [server] node thoát 1, tests/a10_lm_night.test.mjs, tests/gfx_xb10ardy_street.test.mjs, tests/gfx_xb2c_health_world_t1.test.mjs, tests/gfx_xb2c_health_world_t3.test.mjs, tests/gfx_xb5bsl_slices.test.mjs, tests/ltstadext_integration.test.mjs, tests/nx86_mackit_negative_fixture.test.mjs, tests/pages/build_pages.test.mjs, tests/pages/czp2_release_refs.test.mjs, tests/pages/glb_parts.test.mjs, tests/v2/i1e_activation.test.mjs, tests/v2/nx07_migration_scope.test.mjs, tests/v2/nx75_migration_fixture_lifetime.test.mjs, tests/v2/nx76_phone_fixture_ownership.test.mjs, tests/world1_ridge_dragons.test.mjs, tests/e3b_buildings.test.mjs.

Classification is in [regression-classification.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/regression-classification.json); unresolved failures are never silently treated as pass. Confirmed base/environment cases include unchanged a10 helper/ridge/dispatch hashes on arm64, both XB2c cache-health fixtures (worker fallback/no hits), NX86 prctl supervisor fixtures, NX07/NX75 unsupported-darwin supervisor fixtures, NX76 missing /opt/box/game-shot.mjs I1e /proc ENOENT/open handles, server I1a /work and I1e /proc/self/task, and all three NX140 fault/replay/RSS assertions. NX140 BASE/final focused assertion tuples match exactly in nx140-base-comparison.json; timing is not compared. The correct NX07/NX75/NX76 BASE replay uses the same preinstalled server dependency link and is preserved in base-selector-v2-deps.log (14 identical failed cases, three pass); the first replay before linking those dependencies is not used to classify its extra package-resolution error. LTSTADEXT's global terrace pin also fails on base (7 !=4), while final has 34 because this campus adds 27; the numeric result differs and is disclosed as inherited, not claimed identical. That unrelated stadium test is untouched. GBRc is recorded as transient/unresolved, not identical base/env: the selected injected-CLI case failed, focused final and Git-backed BASE replays passed, and a full final replay failed a different deadline case while a full BASE replay passed 23/23. An isolated-output full final replay now passes 23/23 (gbRc-isolated-final.log). Its concurrently launched BASE replay collided on the existing fixture's fixed port18270; that replay is invalid for classifying the original failure and is retained transparently in gbRc-isolated-base.log. The original failures remain disclosed; no unrelated assertion was weakened. HEAD-only page cases ran before the scoped commit while HEAD was the pinned BASE; [post-commit-release.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/post-commit-release.json) records the separate read-only comparison of the final committed tree and admission of all three production modules. Existing global release refusals remain blocking; no deployment is performed.

## A4 private photo evidence

All 13 required views have BASE/final T1/T3 images: 52 frozen-camera PNGs, 1600×1200, DPR1, FOV55, daylight10:00. Thirteen private original/BASE/final sheets and contacts are in E/A4. Cleaned images are labelled **AI-cleaned (small details may differ)** and are layout only. Originals and owner facts govern metres/colours. No people/plates/brands/slogans are reproduced. Four desktop T3 owner views day/night and three phone T1 views day/night (390×844 DPR3, buffer1170×2532), plus two real night stair walks, are retained. [Private comparison sheets](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/A4/sheets), [Owner frames](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/owner), [scores.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/scores.json), [68-image SHA/dimension manifest](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/capture-manifest.json).

Scores are conservative manual ordinal P/D/Pa/G assessments (/5), with arithmetic in score.mjs. Each row requires >=16/20, each category >=3 and four ties within 5% of the 2000 px diagonal (100 px). Coordinates are approximate manual correspondences, not survey-grade registration; null landmarks fail. Only N037 in both tiers has four approximate passing ties. No row reaches 16. The current score range is 9–13/20.

| Photo | T1 P/D/Pa/G | T3 P/D/Pa/G | Passing ties T1;T3 | Main mismatch |
|---|---|---|---|---|
| N037 | 3/2/3/4 = 12 | 3/3/3/4 = 13 | 4/4; 4/4 | Clock wing has two floors and a pitched tile roof; gable and window widths remain too large. |
| N041 | 2/2/3/4 = 11 | 2/3/3/4 = 12 | 0/4; 0/4 | Clock gable fills too much of the frozen view. |
| N042 | 2/2/3/3 = 10 | 2/3/3/3 = 11 | 0/4; 0/4 | Square bed and large tree exist; canopy species, trunk position and stair silhouette differ. |
| N065 | 2/3/3/4 = 12 | 2/4/3/4 = 13 | 0/4; 0/4 | Both raised beds and tree rows are visible, but their direction/length on the image differs. |
| N083 | 1/2/3/3 = 9 | 1/3/3/3 = 10 | 0/4; 0/4 | Rear wall, tree and corrugated shed exist; the shed presents its length down the view rather than across it. |
| N124 | 2/2/4/3 = 11 | 2/3/4/3 = 12 | 0/4; 0/4 | Two courtyard storeys and white segmental trim are retained. |
| N043 | 3/3/2/3 = 11 | 3/3/2/3 = 11 | 0/4; 0/4 | Corridor connects and has green fanlights/louvres and patterned tiles. |
| N049 | 3/2/3/3 = 11 | 3/3/3/3 = 12 | 1/4; 1/4 | Four desk/bench places, green board and static ceiling fan are present. |
| N050 | 3/2/3/3 = 11 | 3/3/3/3 = 12 | 0/4; 0/4 | Board and classroom furniture are visible from the prescribed view. |
| N081 | 1/2/3/3 = 9 | 1/3/3/3 = 10 | 0/4; 0/4 | Exactly one red drum/stand is present, but it sits too far left and under an exposed landing. |
| N086 | 2/2/3/3 = 10 | 2/3/3/3 = 11 | 0/4; 0/4 | Accessible red stair and connected veranda are present. |
| N087 | 2/2/3/3 = 10 | 2/3/3/3 = 11 | 1/4; 1/4 | Red treads and open iron rectangular motifs are present. |
| N135 | 3/3/3/3 = 12 | 3/3/3/3 = 12 | 0/4; 0/4 | Side gate arch and red roof are preserved and both leaves are opened. |

Three unoccluded original 5×5 patches per class are recorded with xy/RGB/Lab. D65 Lab, scalar linear exposure normalized using white trim, no per-class colour fit or AI colour oracle. Invalid initial white/model patch coordinates and the reason for correction are preserved in [palette-corrections.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/palette-corrections.json) and the previous result; original class samples are unchanged after build. Cross-photo illumination remains an uncertainty, especially N116's amber-bounced tile shade versus N043's model floor. This is not a perfectly frozen colour-audit claim.

| Class | T1 median ΔE76 | T3 median ΔE76 | <=15 |
|---|---:|---:|---|
| ochre | 6.34 | 4.65 | PASS |
| trim | 4.69 | 5.06 | PASS |
| curb | 14.40 | 13.29 | PASS |
| green | 6.52 | 4.41 | PASS |
| roof | 5.52 | 4.32 | PASS |
| ground | 15.93 | 13.52 | FAIL |
| cream | 51.84 | 46.69 | FAIL |

[palette-original.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/palette-original.json), [palette-final.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/palette-final.json). Drum/tread/wood/board owner-only HSL gates pass on emitted colours. Cream and T1 ground are not waived.

## A5 real Metal and inventory

Every native run records actual __hp.tier and __hp.gpu. Renderer: ANGLE Metal, Apple M5 Ultra; gpulock owns one Apple lease, ephemeral loopback ports, headless Chrome. No D3D11 or SwiftShader is used for this job's native claims. Timing is reported, not gated; PHOTOPERF owns certification.

Same-boot BASE/final 60-frame inventory from native.json (calls and triangles constant in these bins):

| Tier/bin | BASE/final calls | BASE/final triangles | BASE/final textures | Final CPU p50/p95 ms | >100 ms stalls |
|---|---:|---:|---:|---:|---:|
| T1 yard | 403/404 | 1028012/1028024 | 262/263 | 2.90/3.30 | 0 |
| T1 street | 279/280 | 906518/906530 | 262/263 | 2.40/2.80 | 0 |
| T3 yard | 356/356 | 1957638/1963075 | 275/276 | 2.70/3.10 | 0 |
| T3 street | 252/252 | 1677453/1682890 | 275/276 | 2.30/2.70 | 0 |

All-tier final inventory from inventory.json:

| Tier | Yard/street calls | Yard/street median triangles | Scene texture bytes estimate |
|---|---:|---:|---:|
| 0 | 381 / 270 | 1003884 / 904230 | 198,011,613 |
| 1 | 404 / 280 | 1028012 / 906518 | 198,011,613 |
| 2 | 353 / 249 | 1939300 / 1666944 | 633,890,699 |
| 3 | 356 / 252 | 1963063 / 1682878 | 633,890,699 |

Texture figures are resident dimensions × RGBA8 plus generated mips, not driver VRAM. The separate all-tier pass has up to 46 global scene triangles of yard-frame variation; street counts and calls are stable. School/plant buffers and layout are deterministic; all-tier whole-scene triangle determinism is not certified because of that observed variation. Added atlas/albedo+emissive estimates are reflected in +6,990,506 T1 / +27,962,026 T3 scene texture bytes against the paired base. These totals are not a wall-clock performance certificate.

Page exceptions and shader errors are zero. Console/HTTP errors are not zero: 27 distinct requested asset paths are absent in both roots, including final-only footstep/voice events. [boot404-base-files.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/boot404-base-files.json) records their exact existence checks. Both BASE and final also take the same blob-module-worker fallback; full-page persistent worker/cache success is therefore not certified. Node production-installer/structured-clone/JSON parity proves equal eight plants, colliders and 27 surfaces for the serialized plans, and the material properties survive the existing JSON loader. Source hashes match before/after each final native run. Native browser/server/lease resources close in finally.

## Test oracles updated

Authority: owner MUST FIX “cap raise 142000/340000 + nx142 re-pin”, attached NQCAMPUSF-REJECT.md, and the 14/11 orchestrator rule allowing minimal old-behaviour assertion updates outside WRITE_SET. No test is deleted; unrelated cloth, activation, stadium budget and graph assertions remain.

| File:line | Before → after | Decision |
|---|---|---|
| tests/nx142_lm_budget.test.mjs:89 | T3/T1 298513/129978 → 296818/128846 | Mandated geometry totals, measured across all modules |
| tests/nx142_lm_budget.test.mjs:92 | caps 300000/130000 →340000/142000 | Explicit owner cap decision |
| tests/nq/nqflagfix.test.mjs:56 | T1/T3 8950/15583 →7818/13888 | Mandated school replacement changes only the triangle total; six calls/cloth tail remain |
| tests/ltstada_stadium.test.mjs:181 | exact aggregate caps 300000/130000 →340000/142000 | Same owner global cap decision, no stadium-feature assertion change |
| tests/nhaken2_integration.test.mjs:36 | raw BASE registry equality → same equality with only the two mandated cap literals substituted | Same owner global cap decision; every other byte still compared |
| tests/lm/m2l5_ben_nghieng.test.mjs:14 | registry SHA d6a3ca0e… →474a419c… | Exact source-hash oracle changes only because of the mandated cap line |
| tools/qa/i1_offgraph.mjs:34 | registry SHA d6a3ca0e… →474a419c… | Exact test-oracle pin used by eight offGraph integrations; no graph logic changes |

Full old SHA: `d6a3ca0ea65dc56afd5d1ac64c2b4cc3fe0c4f6f4bea14d7a49ffb725f63c05c`. New SHA: `474a419c31ca51dfb443a5e87471c81c761d04b249f464e7f2494b0716c1a2c8`. Registry runtime edit is only js/lm/registry.js:76. The offGraph pin is an explicit outside-WRITE_SET test-oracle edit, not an incidental census exception.

## Incidental

None. No census/count/registry fixture edits are hidden under the <=10-line incidental rule.

## A6 and review

[self_review.md](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/self_review.md) records C/A status, command exits, scope, mutations and limitations. Provides/REQUIRES all 12 pass in [provides.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/provides.json). git diff --check passes. `D180 node tools/ci_brand_grep.mjs` exits 0 with zero content hits in [brand.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/brand.log); encoded legacy literals are diagnostics. The staged diff below includes only the allowed paths and disclosed owner/oracle exceptions. Commit is restricted to that allowlist and the current branch, with a Vietnamese message; no push follows.

The raw worktree also reports 12441 absent audit/** paths outside this task, first observed when collecting the full diff. They are unstaged and are not restored, opened or included in the commit. [worktree-status-all.txt](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS3/worktree-status-all.txt) and E/diff-stat-host-all.txt retain the complete metadata listing; the table below uses git diff --cached against the pinned base so the deliverable remains reviewable. Their cause is not established by this job.

```text
 docs/NQCAMPUS3_REPORT.md           | 221 +++++++++++++++
 js/lm/registry.js                  |   2 +-
 js/lm/thptnq.js                    | 123 ++++++--
 js/lm/thptnq_campus.js             | 567 +++++++++++++++++++++++++++++++++++++
 js/lm/thptnq_campus_materials.js   |  96 +++++++
 tests/lm/m2l5_ben_nghieng.test.mjs |   2 +-
 tests/ltstada_stadium.test.mjs     |   2 +-
 tests/nhaken2_integration.test.mjs |   2 +-
 tests/nq/nqflagfix.test.mjs        |   2 +-
 tests/nqcampus_access.test.mjs     |  62 ++++
 tests/nqcampus_geometry.test.mjs   | 134 +++++++++
 tests/nx142_lm_budget.test.mjs     |   4 +-
 tools/qa/i1_offgraph.mjs           |   2 +-
 tools/qa/nqcampus/audit.mjs        |  67 +++++
 tools/qa/nqcampus/facts.mjs        |  51 ++++
 tools/qa/nqcampus/native.mjs       | 302 ++++++++++++++++++++
 tools/qa/nqcampus/palette.mjs      |  44 +++
 tools/qa/nqcampus/photos.mjs       |  49 ++++
 tools/qa/nqcampus/probe.mjs        | 212 ++++++++++++++
 tools/qa/nqcampus/score.mjs        |  29 ++
 tools/qa/nqcampus/sheets.mjs       |  33 +++
 21 files changed, 1971 insertions(+), 35 deletions(-)
```

```text
A  docs/NQCAMPUS3_REPORT.md
M  js/lm/registry.js
M  js/lm/thptnq.js
A  js/lm/thptnq_campus.js
A  js/lm/thptnq_campus_materials.js
M  tests/lm/m2l5_ben_nghieng.test.mjs
M  tests/ltstada_stadium.test.mjs
M  tests/nhaken2_integration.test.mjs
M  tests/nq/nqflagfix.test.mjs
A  tests/nqcampus_access.test.mjs
A  tests/nqcampus_geometry.test.mjs
M  tests/nx142_lm_budget.test.mjs
M  tools/qa/i1_offgraph.mjs
A  tools/qa/nqcampus/audit.mjs
A  tools/qa/nqcampus/facts.mjs
A  tools/qa/nqcampus/native.mjs
A  tools/qa/nqcampus/palette.mjs
A  tools/qa/nqcampus/photos.mjs
A  tools/qa/nqcampus/probe.mjs
A  tools/qa/nqcampus/score.mjs
A  tools/qa/nqcampus/sheets.mjs
```

## NQCAMPUS3 (2026-11-14)

Replacing a three-storey inward mass requires removing its back faces, returns, roof half and large collision together; overlaying a smaller clock facade leaves the wrong silhouette. Keep the original street attributes independently auditable. Measure trees after their installer and include them in the whole-school cap. Standard emissiveMap plus facadeMats survives worker/cache hydration; onBeforeCompile closures do not. Freeze trustworthy survey/colour patches before modelling, and distinguish geometry/route proofs from actual photograph fidelity. This lesson is reported here because KNOWLEDGE.md is owned by NQOE and read only.

STATUS: NO-GO: A4 scores/ties and cream/T1-ground palette fail; frozen survey, strict street material preservation and full-mode/scene certification remain unmet.; A3 selected run incomplete
