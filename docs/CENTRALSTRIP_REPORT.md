# CENTRALSTRIP report

Base: `ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b`. Code commit: `3d46a8ebb25608d8f6b7ce34fdd29c48771677db` on `mac/CENTRALSTRIP`. Task date: 2026-11-14. Report refreshed: 2026-11-14T18:35:42.415168+00:00.

The procedural implementation is committed, but the requested photo match and release acceptance are incomplete. Do not merge this as an accepted CENTRALSTRIP delivery. Every photo view fails at least one required score. Camera calibration, first-hit masks, complete signage proof, native worker/cache success and dispatcher scope/dependency evidence are missing. The square-ground current-source provenance test remains unresolved.

Evidence is private at `/Users/macstudio/hp-world-work/jobs-out/CENTRALSTRIP` (E). No owner photo or crop is included in this repository/report. Only the supplied MAC_ATTACH PHOTOREF files were used. No downloads, image API, GLB generation, installs, push, deployment, server restart, credential access, sudo or child agents were used.

## Scope and integration

Six runtime files implement the data-only `centralstripPlan()` and one `buildCentralStrip()` installation: scoped exact street trees, replacement sidewalk triangles, petrol canopy, ornamental/tall lamps and passive shelter; the existing four landmark builders keep their `build(k)` APIs. Quán Hoa has five flower-only open kiosks, Triển lãm ten static star flags, and Lê Chân one clipped circular hedge. Opera geometry and approved portrait/banners are retained. A final fix joins the fuel supports to the frozen 4.55 m soffit and separates the two flag faces without changing triangle counts.

The original single `await buildProcLandmarks(scene,` hook remains. World edits are inverted by `tools/qa/centralstrip/source_audit.py`; the reconstructed file equals BASE byte-for-byte. Nineteen protected source/data files are unchanged, including NHAKEN2 pavilion/floor/materials, shared kit/trees, map anchors, road/signal producers, V2/transit, main, foot surfaces and opera banners. Exact trees enter the existing shared instancing queue first; original slots/RNG/reservations still run, and normal `dropAt` removal detaches rejected plant colliders. Both outside-tree hashes/counts and all installed NHAKEN2 palms match BASE. New updaters, dynamic lights and shadow casters: zero.

`scope.json` records proposed consumer → prerequisite edges CENTRALSTRIP → NHAKEN2 and CVHKHU → CENTRALSTRIP, without reversing the latter. Dispatcher open scopes/globs/FUs/spec hashes and installed dependency/AFTER records were not supplied. Therefore `DEPS_OK=false`; zero intersections, installed acyclicity and absence of an RGBUILD2 path are NOT certified. Queues/deps/logs remained read-only. Activities/Board APIv1 and fishing/kite sources are unchanged.

`survey.json` was frozen before production edits, in metres, with baseline dimensions explicitly marked as proxies and AI-cleaned photo layout uncertainty. `cameras.json` freezes the supplied poses/FOV55/crop/DPR1/midday/clear/seed1411, with four manually read photo ties per view. **Projected BASE camera calibration was not completed before editing.** No later camera tuning is represented as valid pre-edit calibration.

## Geometry, routes and budgets

A1 uses the SAME test files against `TEST_TARGET_ROOT=E/base` (a detached worktree at the pinned BASE), then the current worktree. The legacy BASE fuel block executes real geometry; missing feature assertions do not become missing-module setup errors.

```sh
D 240 env TEST_TARGET_ROOT="$target" node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_geometry.test.mjs tests/centralstrip_integration.test.mjs
node --test --test-concurrency=1 tests/centralstrip_geometry.test.mjs tests/centralstrip_integration.test.mjs
```

Latest A1: BASE exit 1, K1/K4/K6 feature assertions red; final preload exit 0 and plain exit 0, six parent cases / 56 child cases, no skips or setup errors. Both new tests self-load the register first and import repository modules dynamically. Evidence: `A1-exits.json`, `A1-base-red-latest.log`, `A1-final-green-{preload,plain}.log`.

Actual mesh/collider/installed-plant checks cover ten installed exact h17/r8.8 street crowns and ≥3 complete lane-overlap pairs; all five kiosk approaches from both edges (.35 m capsule, .25 m spacing, 1.5 m width); shelter entry and NHAKEN2 centre/steps; four five-globe posts/four 9.7 m poles; five individual tiled roofs; actual static red flag/star triangles; one 12×25 m fuel canopy with twelve supports/pumps, supported soffit and two clear 4 m driveways; ring normals/chord error; and passive shelter OFF1/ON0 at the unchanged transit pose. Surface partitions preserve area, height and source attributes, retain exclusions, and replace source triangles before flush. These functional checks do not substitute for the missing photographic visibility/mask proof.

Mutation probes (in-memory perturbations, not source edits) remove one kiosk roof, shrink crowns, double the canopy, block a driveway and replace the approved sign helper with a raw brand sink. All five exited 1. The raw-brand probe is a source-policy sentinel, not an OCR/pixel brand test. Logs: `mutation-*.log`, `mutations.json`.

| Landmark | T1 actual tris / cap | T3 actual tris / cap | Calls T1/T3 / cap |
|---|---:|---:|---:|
| nhahat | 6998 / 9000 | 11154 / 24000 | 9/9 / 9 |
| trienlam | 7724 / 7775 | 21710 / 22460 | 6/6 / 7 |
| lechan | 5760 / 6048 | 23604 / 24583 | 6/5 / 7 |
| quanhoa | 1792 / 4000 | 2842 / 10000 | 6/6 / 6 |

Nhahat geometry excludes only the eight existing `nh_banners` triangles. Rendered nhahat totals include them: T1 7006, T3 11162. All registered builder totals include banners: T1 128246/130000, T3 295037/300000; with the existing school flame ledger: 129370/130000 and 297149/300000. HVT remains separate: 58326 triangles, five calls. T0≤T1 and T2≤T3 were measured separately. `lm-touched.json`, `lm-all.json`, `lm-final-T0.json`, `lm-final-T2.json` and corresponding BASE reports/logs are retained. All final checker invocations exit 0.

| Census | BASE T1 → final T1 | BASE T3 → final T3 |
|---|---:|---:|
| Installed vegetation triangles | 4629032 → 4623766 | 9956719 → 9945945 |
| Vegetation draw groups | 22 → 22 | 22 → 22 |
| Whole offline production scene triangles | 30999216 → 30998726 | 39019158 → 39018204 |
| Whole offline scene mesh calls | 4880 → 4859 | 5492 → 5471 |

Installed trees: 8499→8488; outside parcel count 7342 at both tiers, with exact order/shape hashes unchanged. Vegetation calls remain 22. Environment authored triangles/calls: T1 1826/2, T3 3106/2 (within 6000/14000 triangles and six pre-merge calls); replacement paving adds one shared surface bucket. Native post-view scene counts are recorded separately from this uncullled Node census, since instanced LOD visibility changes current instance counts. Native final/BASE N003 scene deltas are recorded in `native-final.json` / `native-base.json`; check the current-source receipt before using them.

| Native settled N003 inventory | BASE tris/calls | Final tris/calls | Δ tris/calls |
|---|---:|---:|---:|
| T1 | 2207794/1409 | 2210322/1411 | +2528/+2 |
| T3 | 4045006/1317 | 4047070/1319 | +2064/+2 |

These current-instance native receipts fit the captured-view +6000/+14000 triangle and +2-call limits; they do not replace the separate uncullled installed census or certify missing-asset completion.

The new/repainted 128² checker canvases and fuel sign total about .21 MiB T1 / .33 MiB T3 including mips; the original flower atlas/materials are reused. `measure-T{1,3}.json` records actual texture dimensions and shared material use. New generic sign colour contrast exceeds 4.5:1. Native total texture bytes, render calls/tris, raw frame/render CPU samples and memory counters are retained. Finite/unit-normal/degeneracy checks pass for new environment geometry and partitioned surfaces; a whole-scene duplicate/z-fighting/first-hit certification is NOT complete.

Actual traffic census at both tiers equals BASE: 83 signals, zero duplicate generated identities, 237 zebra arms; hashes of control/phase/placement scalars, all 61 rendered road-marking buffers and crossing inputs match. V2/transit poses and bytes remain unchanged. Native ON shelter imagery is retained, but exactly one visible merged V2 shelter has not been independently enumerated.

## Photo and signage gates

`facts.json` maps EACH K-row to supplied relative photo paths, production measurements, test cases and T1/T3 raw PNGs. `replacements.json` records one producer for each mesh/plant/collider/surface replacement, including merged spans. `signage.json` lists introduced and retained scoped inscriptions and distinguishes BASE approval from missing current-photo transcription/contrast/legibility proof.

Eleven private photo|BASE|final sheets and 44 raw BASE/final PNGs are retained, plus shelter OFF/ON and night views. N003 is 1600×1200; other desktop views are 1448×1086. Human reviews use layout/scale/colour/silhouette scores 0–5. The two tiers have the same listed scores; every row fails the ≥4-per-criterion rule. No calibration, IoU or ΔE PASS is inferred from visual scoring.

| View | BASE L/S/C/Sil | Final T1 | Final T3 | Result |
|---|---|---|---|---|
| N014 | 2 / 2 / 2 / 2 | 3 / 2 / 3 / 3 | 3 / 2 / 3 / 3 | FAIL |
| N018 | 1 / 2 / 2 / 2 | 2 / 2 / 3 / 3 | 2 / 2 / 3 / 3 | FAIL |
| N020 | 3 / 2 / 3 / 3 | 3 / 2 / 3 / 3 | 3 / 2 / 3 / 3 | FAIL |
| N024 | 0 / 1 / 2 / 0 | 0 / 1 / 2 / 0 | 0 / 1 / 2 / 0 | FAIL |
| N150 | 0 / 1 / 2 / 0 | 0 / 1 / 2 / 1 | 0 / 1 / 2 / 1 | FAIL |
| N155 | 2 / 2 / 2 / 2 | 2 / 2 / 2 / 3 | 2 / 2 / 2 / 3 | FAIL |
| N157 | 2 / 2 / 2 / 2 | 2 / 2 / 3 / 3 | 2 / 2 / 3 / 3 | FAIL |
| N160 | 2 / 2 / 2 / 2 | 2 / 2 / 2 / 3 | 2 / 2 / 2 / 3 | FAIL |
| N163 | 1 / 2 / 2 / 1 | 1 / 2 / 2 / 2 | 1 / 2 / 2 / 2 | FAIL |
| N011 | 1 / 1 / 2 / 2 | 1 / 1 / 2 / 2 | 1 / 1 / 2 / 2 | FAIL |
| N003 | 1 / 1 / 2 / 2 | 1 / 1 / 2 / 2 | 1 / 1 / 2 / 2 | FAIL |

Main mismatches: the prescribed N024/N150 poses see lawn instead of the photographed road corner; N003/N011 pavilion surroundings retain the wrong photographic framing/path placement; N160/N163 boulevard and crown silhouettes differ; N157 has an existing NPC label obscuring a roof; N155 does not prove eight visible flags; fuel form improves but apron/side-building/framing and scale still differ; unchanged opera lacks the required +2 gain. Missing statue assets also prevent gold/figure pixel proof. No required feature was hidden to improve a score.

Four projected ties ≤5% diagonal, focus silhouette IoU≥.70, all photo ratios ±10%, three first-hit palette patches per material and median ΔE76≤15 original /≤20 AI-cleaned are NOT certified. `palette-diagnostic.json` contains RGB/Lab samples for N014/N003 only, explicitly unqualified because calibrated first-hit masks are absent. Whitewash all-pixel L* delta, exact lamp pose tolerance, grey inner paving/pits, full facade visibility and all inscriptions at 390×844 DPR3 remain incomplete. The supplied photos/crops remain private. Approved portrait/banners and public identities are unchanged; no new commercial brand, logo, price, plate or phone was added.

## Native Metal and performance

`tools/qa/centralstrip/native.mjs` uses ephemeral servers, the existing `tools/qa/gpulock.mjs` lease and headless Chromium with ANGLE Metal. Each run logs `__hp.tier` and `__hp.gpu` (Apple M5 Ultra), viewport/DPR/time/weather, runtime source hashes, queues, fades, context state and errors. No SwiftShader/D3D11/software performance claim is made. Both tiers settle lmProc complete/pending0, kit queue0 and fade0; no page exception/context loss was seen. Resource 404s are present on BASE and final, including missing Le Chan/N1/NPC/horizon/audio assets; they are disclosed, not counted as an error-free run.

Worker APIs exist, but native landmark initialisation falls back after a blob module-fetch error on BASE and final. Requested miss/hit probes both have fallback=true and cache hits/misses/errors 0. Actual successful worker/cache publication is NOT proven. Shared worker/cache code is read-only.

Current paired performance receipt: complete=True, status=FAIL; 9/16 timing/noise bins PASS. Noise repeat complete=True.

| Tier/view | Metric | BASE median ms | Final median ms | Paired Δ ms | Allowed Δ ms | Noise / repeat | Result |
|---|---|---:|---:|---:|---:|---|---|
| T1 N160 | frame p50 | 15.700 | 15.800 | 0.000 | 0.314 | 2.50% / 0.61% | PASS |
| T1 N160 | frame p95 | 20.300 | 20.950 | 0.300 | 0.406 | 1.91% / 6.67% | PASS |
| T1 N160 | renderCPU p50 | 2.200 | 2.350 | 0.050 | 0.044 | 13.04% / 4.76% | FAIL |
| T1 N160 | renderCPU p95 | 2.550 | 3.150 | 0.500 | 0.051 | 21.88% / 4.17% | FAIL |
| T1 N003 | frame p50 | 15.900 | 15.850 | -0.050 | 0.318 | 1.27% / 1.21% | PASS |
| T1 N003 | frame p95 | 20.450 | 20.750 | 0.000 | 0.409 | 3.79% / 9.17% | PASS |
| T1 N003 | renderCPU p50 | 2.200 | 2.250 | 0.000 | 0.044 | 4.55% / 42.86% | PASS |
| T1 N003 | renderCPU p95 | 2.800 | 3.000 | 0.000 | 0.140 | 12.90% / 60.00% | FAIL |
| T3 N160 | frame p50 | 16.500 | 16.550 | 0.050 | 0.330 | 1.21% / 0.61% | PASS |
| T3 N160 | frame p95 | 20.100 | 20.150 | 0.100 | 0.402 | 2.76% / 1.49% | PASS |
| T3 N160 | renderCPU p50 | 1.850 | 2.050 | 0.250 | 0.037 | 10.53% / 0.00% | FAIL |
| T3 N160 | renderCPU p95 | 2.200 | 2.450 | 0.300 | 0.044 | 34.78% / 13.64% | FAIL |
| T3 N003 | frame p50 | 16.550 | 16.550 | -0.000 | 0.331 | 0.60% / 0.61% | PASS |
| T3 N003 | frame p95 | 20.000 | 19.650 | -0.350 | 0.400 | 3.64% / 2.06% | PASS |
| T3 N003 | renderCPU p50 | 1.800 | 2.000 | 0.200 | 0.036 | 5.56% / 0.00% | FAIL |
| T3 N003 | renderCPU p95 | 2.100 | 2.450 | 0.350 | 0.105 | 13.64% / 27.27% | FAIL |

Method: three BASE noise repeats plus six interleaved BASE/final pairs EACH T1/T3; 10 s warm + 30 s raw sample per bin; N160 changed view and N003 control, not all eleven views. Inactive context RAFs are paused in QA. Limits use min(5% BASE,max(2% BASE,2×BASE MAD)). Noise >5% triggers one repeat; unresolved noise fails. The earlier geometry version exceeded T1 p95 limits; it and its source-change-rejected noise attempt are preserved under `draft-6644fa39`, separate from current evidence. No timing PASS is claimed from triangle savings.

`D 240 node tools/diag.mjs --port <owned ephemeral port>` ran on BASE and final via the GPU lease: both exit 1 for seven resource 404s, with traffic invariant counters zero. `D 180 node tools/waterbfs.mjs` exits 0; output remains in E. Diagnostic BASE/final matching failures are base/env, not a standalone NO-GO reason.

## Regression selection and release checks

Installed and attached selectors have identical SHA256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Both use the pinned BASE, never the stale local noibo ref. All selector commands have ≥5400 s timeout (Mac slot rule); no full suite was run. Slot wait is not a failure reason.

```sh
D 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --run --no-cache
D 5400 node <attached>/test_select.mjs --base ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b --json --no-cache
```

```text
TEST_SELECT_INFO base=ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b changed=14 selected=798/1816 full=no graph_ms=1410 parsed=5236 reparsed=5236
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
DEADLINE_TIMEOUT 5400.0 ['node', '/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs', '--base', 'ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b', '--run', '--no-cache']
```

The final `TEST_SELECT pass=… fail=…` line has not been emitted. The run remains incomplete; INFO is not substituted for the final result.

Continuation uses the unchanged installed selector exports (`planRuns`, `runTests`, `acquireSlot`) for the remaining selected pages/other/server groups, including the required plain dual runs. It is not a fabricated summary of the original timed-out command. `selector-continuation-manifest.json` records the exact subset; no full suite is selected.

```text
TEST_SELECT_CONTINUATION base=ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b original_selected=800 files=362 full=no
```

Latest preview: full=False, selected=800/1816. `selector-supplemental.log` runs diagnostics/route files added after the first preview plus the two authorized oracle updates and A8. Existing browser-driven selected tests ran headless as selected. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is selector-declared base/env (/proc), rerun on Linux by laptop CI.

Required unchanged release list: A1 release guard, A10 night, A11 budget, REL2 blockers, RG2 policy and traffic signals. Latest combined result: exit 1, 70 cases /69 pass /1 fail /0 skips; BASE is identical. The sole failure is the A10 spire/roseWindow geometry snapshot on this Mac; the shared kit is byte-identical and was not repinned. A8, NHAKEN2, NX142 and RG2 current-source compatibility are separately rerun. A8 has three inherited missing-asset skips; our new tests have none.

Reproduced base/env failures: A10 geometry hashes; E3b missing `audit/herokit_keep_v1.json`; XB5bSL dispatch-tape hash; LTSTADEXT default budget; NX86 Linux `prctl`; WORLD1 ridge vertex hash. Logs: `release-base.log`, `base-static-failures.log`, `base-cpu-failures.log`, `base-ltstadext.log` (if present). Browser health T1/T3 reproduce identically on BASE: their functional cache checks pass, but horizon PNG 404s fail the HTTP/console gate (`base-health-summary.json`). Those existing tests explicitly use headless SwiftShader; they are functional regression evidence, never native GPU/performance evidence. NX188 native evidence passed standalone BASE, so its selected-run failure remains unclassified. Selected NXJc/NXJcc native origin/focus failures remain unclassified. I1e cleanup failure reproduces on BASE as ENOENT scandir `/proc`; its two own interval descendants were verified by ancestry/start identity/cwd and terminated by numeric PID on each run (`selector-owned-processes.json`, `base-i1e-cleanup.json`). The old selector session has no remaining processes (`selector-session-cleanup.json`).

Release-plan errors are exactly equal (44) on current HEAD and pinned BASE (`release-plan-errors.json`); no new sign/text-policy refusal was introduced. Selected deploy-gate tests use `stub_wrangler` and dry-run fixtures, with no real account or deployment. CIFIX76 OPSQ tests fail for the same unresolved current-source provenance. Own unresolved regression: `tests/opsq_square_ground.test.mjs` passes BASE and fails the current composite source-hash provenance after the mandated world/Quán Hoa edits. Fresh current C1–C8 square-ground evidence has not been produced. Historical fixture captures/hashes were not relabelled or repinned; the failing assertion remains.

## Test oracles updated

The user’s binding 14/11 exception permits minimal assertion updates outside WRITE_SET when they pin exactly the behavior this task must change. No test was deleted and no unrelated cap/assertion was weakened.

- `tests/nx142_lm_budget.test.mjs:90` — before: `assert.equal(total,tier===3?298513:129978);` After: `assert.equal(total,tier===3?295037:128246);` Decision: CENTRALSTRIP task K4 flower-only kiosks, K5 static flags, K8 circular ring and section 3 actual geometry budgets; all existing budget, flame and matrix checks retained.

- `tests/nhaken2_integration.test.mjs:29` — before: `assert.equal(sha(current),sha((old.slice(0,a)+old.slice(b)).replace('      else addCollider(bcx, bcz, 5);\n','')),'only the legacy block and reviewed garden collider are removed');` After: `assert.equal(sha(current),'c74f32f4991942a23e73b8c5f6bf6d412a0fc5983cc3b23ae866c5bddabbd4b3','reviewed NHAKEN2 + CENTRALSTRIP world composition; all other bytes protected'); // CENTRALSTRIP scope/K6 authorizes scoped gas/tree/furniture replacement.` Decision: CENTRALSTRIP Scope explicitly authorizes scoped world gas/tree/furniture/garden calls; K6 requires legacy gas geometry/colliders zero. Exact full world SHA replaced; NHAKEN2 anchor, module, collision, worker/cache/packet and mutation assertions retained.

## Incidental

None. Only the six runtime files, two new tests, allowed QA directory and this report are changed, plus the two one-line authorized test-oracle exceptions above. No census assertion outside WRITE_SET was edited.

## Final audit and gaps

`contracts.json` verifies all REQUIRES/Provides and one landmark hook. `source-audit.json` protects world composition and shared files. `self_review.md` records PASS/FAIL/NOT RUN for each gate, commands/exits and evidence. `commands.jsonl` records bounded commands; the deadline helper restricts signalling to verified owned descendants in this worktree/E. Local servers/browser contexts and GPU leases are released by the QA tools; outstanding selector/repro processes must finish or be cleaned by their owned deadlines before completion.

Final diff/stat, WRITE_SET/oracle exception audit, `git diff --check` and `D 180 node tools/ci_brand_grep.mjs` are recorded in E. Exact report copy: `E/CENTRALSTRIP_REPORT.md`. Main remaining work: proper pre-edit camera calibration and photo fit; complete masks/palette/whitewash/signage/mobile proof; native worker/cache success; fresh OPSQ provenance; dispatcher scope/dependency installation proof; complete selected regressions and strict native performance acceptance. Missing proof is a NO-GO, regardless of the passing geometry checks.

## CENTRALSTRIP (2026-11-14)

Calibrate projected BASE features against at least four photo ties before freezing a camera or changing geometry; a plausible supplied pose can land in the wrong lawn/road relation. Treat AI-cleaned layout and baseline sizes as uncertain proxies. Queue deliberate trees first but consume original slots/RNG and use the normal installed-drop path for collider removal. Audit supports touching their canopy, actual roof/star/ring triangles, routes and separate A8 statue reserves before long captures. Keep source hashes frozen during GPU pairs and reject intermediate-version evidence. Do not repin historical visual/provenance fixtures to conceal missing proof.

STATUS: NO-GO: photo gates/calibration and required evidence remain incomplete; current provenance/regression/performance acceptance is not green.
