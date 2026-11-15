# LTSTADEXTG2F — Lạch Tray exterior review fix round

**NO-GO for art/photo acceptance.** The facade has closed slabs and a curved soffit, the lamps retain width edge-on, and the final V1 visibility gate passes at both tiers. The dark V3 wedge remains, and V2–V10 do not reach four visible photo ties. Passing geometry tests do not override those failures.

Pinned BASE: `4746314ce3fe4b95b14b75af214ab4ea7a51c8aa`. Branch: `mac/LTSTADEXTG2F`. Worktree: `/Users/macstudio/hp-world-work/macq/wt/LTSTADEXTG2F`. Evidence **E**: `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F`. CLAUDE.md, relevant KNOWLEDGE entries and the PHOTOREF README were read. MAC_ATTACH photos are private references; no photographs, photo textures or GLBs were added.

## Review items

| Item | Result | Delivered change and evidence | Remaining limitation |
|---|---|---|---|
| 1. Facade slabs, awning and V-support spikes | **FAIL overall; slab/cap subchecks PASS** | Three closed, full-depth storey beams replace thin cards; a closed curved soffit joins the V legs; the portico has a closed fascia and downward-facing wood underside. Flat triangular V caps replace the shard-shaped tips. Geometry checks require watertight slab/soffit edges and physical underside ray hits. Compare the PC day before/after frames below. | The prominent dark wedge is still visible in the PC day/night images. A ray at V3 image position (0.30, 0.44) hits `facade.backing.5`, flat triangle 10, at (660.11147, 7.67503, 663.69684). That backing is authored at protected `js/lm/svd_lachtray.js:304`; changing the new awning shell did not remove it. [wedge-part.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/wedge-part.json) records vertices and attribution. |
| 2. Lamp pole and head | **PASS** | T1 uses two opaque, double-sided 0.18 m blades at 90° and a closed triangular-prism head; T3 uses a 0.18 m four-sided pole and closed box head. Both lamps pass 36 physical azimuth/ray checks per tier. Native Metal raster reproduces the reviewed T1 disappearance and verifies the final edge-on width; details below. | The V3 screenshots do not frame both plaza lamp heads. The edge-on claim comes from the production-part raster diagnostic, not from the unrelated thin central pole in the V3 view. |
| 3. A5 / four visible ties in every view | **FAIL** | V1 sign widens from 15.6 to 16.8 m, with its original lower/upper edges retained; projected sign/arch span is 0.478789. Piers gain a modest tapered profile. A closed concrete stair cheek is attached to actual frozen V6 treads; net lines/poles become clearer. V1 passes four ties at both tiers. | **V2, V3, V4, V5, V6, V7, V8, V9 and V10 FAIL at both tiers.** V8 obstruction culling is not delivered: the normal tree/car suppression hooks are in protected world/index/stadium code. V6 still lacks the broad photographed landing; its stair cheek is a partial improvement. V3/V4/V10 still fail the silhouette/correspondence requirement. No retained objects were hidden in QA to make a view pass. |
| 4. Night read | **PASS for the requested slight soffit-emission adjustment** | Atlas emission rises from 0.55 to 0.60. The narrow light strips sit 3 mm below the actual curved underside, rather than inside it. The native PC 21:00 frame shows the modest strips. Worker/cache tests preserve 0.60 and no emission outside the soffit atlas region. | There is no paired before-21:00 screenshot within the four-frame allowance, so no measured night before/after improvement is claimed. Glazing remains dark and no additional lit cells or runtime lights were added. |

## Merge and ordered commits

The required first `git merge --no-ff fix/LTSTADEXTG2` returned “Already up to date”: that local ref did not contain the reviewed G2 changes. The reviewed branch `mac/LTSTADEXTG2` contained `0db41ee9888341d0e5fe2b801c319efc96bee362`; it was merged with `--no-ff` as `986f4e00a`, retaining the pinned-base side and the nine incoming files within WRITE_SET. No stale noibo ref was used as a base or diff target.

Fixes were committed in the requested order:

1. `76257574e` — closed facade slabs, curved soffit and V caps.
2. `d75810b4a` — poles and closed lamp heads.
3. `432f2f7c5` — concrete stair cheek, wider gate sign/pier profile and net clarity.
4. `6ec252c2a` — modest soffit emission and visible underside strips.
5. `177a3ba51` — preserve the original vertical sign edges while retaining the wider panel. The initially taller panel intermittently buried a bottom-edge tie and then clipped sign ink against the arch; the final correction passes the unchanged native visibility thresholds.

The code changes relative to the G2 merge are limited to the two exterior modules, the two owned geometry/integration tests, the new eight-case review regression, and the four-shot QA runner. The final report is updated in place. All 11 paths changed relative to pinned BASE are inside WRITE_SET. No outside census or oracle edit was made.

## Four captured native frames

Exactly four screenshots were saved; [native-frames.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/native-frames.json) records the ledger. All use native Chrome through `node tools/qa/gpulock.mjs run -- …` and report `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. There are no D3D11 or software-renderer GPU claims.

| Frame | Tier | CSS viewport / DPR | Time | Evidence |
|---|---|---|---|---|
| Reviewed G2 before, V3 | T3 | 1280×720 / 1 | 13:00 | [before-V3-PC-day.png](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/before-V3-PC-day.png) |
| After, V3 PC day | T3 | 1280×720 / 1 | 13:00 | [after-V3-PC-day.png](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/after-V3-PC-day.png) |
| After, V3 PC night | T3 | 1280×720 / 1 | 21:00 | [after-V3-PC-night.png](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/after-V3-PC-night.png) |
| After, V3 phone day | T1 | 390×844 / 3; PNG 1170×2532 | 13:00 | [after-V3-phone-day.png](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/after-V3-phone-day.png) |

The frozen G2 camera poses were retained; no V1 or other camera was re-frozen. The runner sets the actual viewport aspect (16:9 PC, 390:844 phone) and records publication, camera matrices and source hashes before/after each capture. The before image is the reviewed merged G2 source, not the older pinned BASE geometry. The after images are from `6ec252c2a`. The only subsequent production edit is `gate.name`; all of its vertices lie behind the frozen V3 camera (camera-space z +30.528…+39.165 m), so it cannot alter those V3 views. [post-capture-scope.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/post-capture-scope.json) records that check. Final V1/all-view diagnostics use `177a3ba51`.

Every full-world screenshot has nine resource-console 404 messages and 14 failed HTTP responses. [asset-availability.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/asset-availability.json) lists each resource: all are absent in both the final checkout and the pinned-base archive. These are local base/environment asset gaps, not clean-load claims. The isolated native raster and worker audits report no page errors. No asset fetch/install was attempted.

## Native lamp visibility

[lamp-native.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/lamp-native.json) renders the actual production lamp ranges/materials at 0°, 45°, 90° and 135°, at 256 pixels per metre horizontally. Both lamp bodies are cropped below their heads so a housing cannot conceal a disappearing pole. No screenshot is saved.

| Tier | Reviewed G2 centre-row pole pixels, min–max | Final pixels, min–max | Result |
|---|---|---|---|
| T1 | 0–38; both poles disappear edge-on | 32–46; no zero sample | PASS |
| T3 | 33–47 | 46–66 | PASS |

The Node regression additionally checks every 5° over 180°, requires ≥0.12 m projected physical width and a real ray intersection at every angle, and requires a closed volumetric housing. This is a visibility/geometry check; no timing/performance claim is made on the shared host.

## Final visible photo ties

The final native diagnostic uses all ten frozen G2 views at 1600×1200. A counted tie must be visible through actual opaque and transparent draws, retain ≥50% of its two-colour 0.12 m witness and ≥4 pixels, and fall within 5% of the photo diagonal. Hidden projections are not accepted. Complete coordinates, residuals and pixel counts are in [final T1 ties](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/final-ties/visible-ties-T1.json) and [final T3 ties](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/final-ties/visible-ties-T3.json). These diagnostics save no PNGs.

| View | T1 visible /surveyed | T3 visible /surveyed | Largest counted error T1 /T3 | Four-tie result T1 /T3 |
|---|---|---|---|---|
| V1 | 4/13 | 4/13 | 4.5210% /4.5210% | PASS /PASS |
| V2 | 0/5 | 0/5 | — /— | FAIL /FAIL |
| V3 | 0/5 | 0/5 | — /— | FAIL /FAIL |
| V4 | 1/4 | 1/4 | 2.4463% /2.4463% | FAIL /FAIL |
| V5 | 0/4 | 0/4 | — /— | FAIL /FAIL |
| V6 | 0/5 | 0/5 | — /— | FAIL /FAIL |
| V7 | 3/4 | 3/4 | 0.5437% /0.5437% | FAIL /FAIL |
| V8 | 1/5 | 1/5 | 2.4929% /2.4929% | FAIL /FAIL |
| V9 | 3/4 | 2/4 | 4.0894% /4.0894% | FAIL /FAIL |
| V10 | 0/4 | 0/4 | — /— | FAIL /FAIL |

Counted tie IDs and diagonal errors (the same at both tiers unless stated):

- **V1:** left pier foot 4.1300%, left spring 4.0523%, sign left bottom 4.5210%, nameplate lower centre 1.8825%.
- **V2:** no counted visible ties.
- **V3:** no counted visible ties.
- **V4:** kerb vanishing point 2.4463%.
- **V5:** no counted visible ties.
- **V6:** no counted visible ties.
- **V7:** dugout near front foot 0.0927%, dugout near crown 0.1819%, dugout far crown 0.5437%.
- **V8:** right spring 2.4929%.
- **V9:** stair left foot 4.0894%, stair right top 2.6865%; T1 only: stair left top 0.2087%.
- **V10:** no counted visible ties.

Only V1 meets the required four ties. This round does not establish an all-view A5 pass or a new visual score; the explicit failures above remain. The lower V2/V3 counts also show why changed solids and old surveyed points cannot be treated as successful photo evidence merely because their numeric projections are close.

## Frozen contracts and physical checks

- Raw triangles remain **exactly 3,577 T1 /14,899 T3**, in five mesh/material buckets and five actual isolated WebGL draws. Closed slab work is funded by simpler hidden detail and redundant splits; no NX142 ledger or protected kit/registry/index change.
- Terrace/seat/stand-zone/camera-slab descriptors are unchanged. The original terrace pin remains `210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b`; the rounded combined descriptor pin remains `cac37d24e4554c3651de1ac60df20d586a94b37a75c6c10c308cb8a7b45c9f99`.
- The inherited route-clear corridor remains PASS: 50 actual triangle/floor samples, 0 missing floor samples, minimum extra clearance **0.673432355 m**, standing height 1.65 m, body radius 0.35 m and clearance 0.45 m. This does not certify removal of retained cars on the absolute street-entry route.
- The inherited T1 waiver remains explicit: all 14,244 slots /28,488 feet /28,488 body poses retain **2,352 T1 contact misses**, signature `a106aa14`, and zero exterior body clips. T3 has zero misses (`811c9dc5`) and zero clips. No terrace tessellation or descriptor was repinned to hide the T1 misses.
- The three legacy objects /ten colliders suppression result, 810 seat rows, 12 polygon solids, four stadium terraces and existing fence/neighbour retention remain unchanged in production worker/cache tests.
- Activities labels “Đời sống phố / Câu cá & diều / Bàn cờ”, chess Board host API v1 and fishing/kite hold separation are preserved: no files implementing them changed. [preservation.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/preservation.json) verifies the protected sources; KNOWLEDGE.md is byte-identical to pinned BASE.

## Verification

| Check | Result | Evidence |
|---|---|---|
| Final owned geometry + integration + new review regression, plain Node | **35 PASS /0 FAIL** | `timeout 900s node --test tests/ltstadext_geometry.test.mjs tests/ltstadext_review.test.mjs tests/ltstadext_integration.test.mjs`; [final-owned.tap](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/final-owned.tap) |
| Final geometry + review with explicit preload | **15 PASS /0 FAIL** | `timeout 240s node --import ./tests/net/register.mjs --test tests/ltstadext_geometry.test.mjs tests/ltstadext_review.test.mjs`; `final-preload.tap` |
| New review regression on pinned BASE | **0 PASS /8 expected FAIL** | `LTSTADEXT_ROOT=E/base timeout 240s node --test tests/ltstadext_review.test.mjs`; `fails-on-base-final.tap`. Failures are physical-feature assertions, not missing loaders/helpers. The new test self-loads the register as its first statement and dynamically loads repo modules. |
| Native V1 Playwright gate on final code | **PASS T1/T3** | `final-owned.tap`, [final-gate.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/final-gate.json); table below. Native launch is wrapped in gpulock even when invoked by the selector. |
| Explicit native Metal raster audit | **PASS T1/T3** | `timeout 600s node tools/qa/gpulock.mjs run -- node tools/qa/ltstadext/run.mjs --raster --gpu`; `raster-native.json`. Actual draw counts/tris, net holes, official glyph ink, atlas emission, transparent ordering and no page errors. |
| Explicit native worker/cold/warm cache audit | **PASS T1/T3** | Same wrapper with `--worker --gpu`; `worker-native.json`. No fallback, five draws, exact tris, identical cold/warm atlas digests, retained suppression/descriptors and 0.60 emission. These audits precede only the gate vertex correction, which leaves counts/materials/atlases unchanged. |
| Scope and whitespace | **PASS** | All changed files within WRITE_SET; protected byte comparison and `git diff --check`. |

| Tier | Final visible ink /projected | Visible fraction | Restored fraction | Visible ties | Result |
|---|---|---|---|---|---|
| T1 | 414/479 | 86.4301% | 86.2213% | 4 | PASS |
| T3 | 377/449 | 83.9644% | 81.5145% | 4 | PASS |

Both tiers also reject an opaque foreground blocker (0 visible ink /0 ties), reject the erased sign (0 projected ink), pass the restored-sign threshold and preserve the live atlas bytes. The initial larger/taller panel failed during the selector; that raw failure is retained. The final dedicated gate and complete 35-test owned rerun pass after `177a3ba51`.

## Selected regressions

The pinned-base selector initially requested FULL because the changed survey fixture has 78 test readers (>40). **SELECTOR_FULL_SKIPPED**: the task forbids the full suite. The exported selector graph/reach/name logic was applied per changed file, plus the named geometry/integration checks and new fails-on-base regression. The explicit 497-test union expands to 530 selected files out of 1,867; `full=no` in the actual run. Plans and per-file mapping are retained in E. After fixture cleanup, `final-selection-coverage.json` rechecks all 11 changed paths against the current graph: 497 required files, 497 manifest entries, zero missing. Existing browser-driven selected tests run headless.

Actual command:

`timeout 9000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4746314ce3fe4b95b14b75af214ab4ea7a51c8aa --files-from /Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/selector-files.txt --run --test-timeout 180000`

It waited for the shared slot (`TEST_SELECT_WAIT 3 slot=4/6`) and then ran. No full suite was executed. The fallback manifest re-enabled the quarantined I1e case; no `TEST_SELECT_DARWIN_SKIP` line was emitted. Its `/proc` failure and held-open fixture are retained in the raw result. Only the two exact fixture PIDs started by this selector were signalled after checking live ancestry to this session's command, PID start identity and cwd inside this worktree; [i1e-owned-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/i1e-owned-cleanup.json) records each check. The pinned-base reproduction uses the same safeguards and reproduces the same `/proc` error.

`TEST_SELECT pass=5088 fail=44 files=530 ms=4129594 skip=27`

The run exits 1; the original raw failures remain recorded.

The 44 raw failures comprise 43 cases reproduced on pinned BASE (including the documented Mac sampling/replay flakes) and one owned V1 failure corrected by the final sign commit. The complete final owned rerun is 35/35 PASS.

| Failed selected file | Classification | Pinned-base/final control |
|---|---|---|
| `server/test/i1a_economy.test.js` | **base/env** | Pinned BASE reproduces the durable-reopen ENOENT mkdtemp /work/i1a-restart-XXXXXX on Darwin; the other economy cases pass. Evidence: `base-server-controls.tap`. |
| `server/test/i1e_internal.test.js` | **base/env** | Pinned BASE reproduces the rejected-options/startup-cleanup ENOENT opening `/proc/self/task/<pid>/children`. The remaining six internal cases pass. Evidence: `base-server-controls.tap`. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | **base/env** | Selected and BASE repeat both fail minimized replay verification false versus true at line 18; the first BASE synchronous run passed, so both outcomes are retained. The seeded clean-run case fails child-rss-ceiling at resource-baseline on both trees with the same arm64 runtime flags. The first BASE asynchronous failure is also retained; that selected case passed. Evidence: `base-server-controls.tap; base-nx140-sync-repeat-1.tap`. |
| `tests/centralstrip_integration.test.mjs` | **base/oracle** | Both tiers fail the same outside-parcel tree order/shape/count assertion on pinned BASE. The initial archive-only missing-Git control is superseded by the Git-aware control. Evidence: `base-centralstrip-git.tap`. |
| `tests/lm/nhaken2g_caps.test.mjs` | **base/oracle** | BASE reproduces exact whole-landmark ledgers 302795 versus 301807 at T3 and 133011 versus 132771 at T1. Lạch Tray raw triangles remain unchanged. Evidence: `base-nhaken2g.tap`. |
| `tests/lm/nx142_wave3_register.test.mjs` | **base/oracle** | All fifteen registry-activation cases reproduce on BASE: actual registry includes hoanbien, which the historical OLD array omits. Protected NX142/registry sources are unchanged. Evidence: `base-nx142-flags.tap`. |
| `tests/ltstadext_integration.test.mjs` | **owned, corrected** | The selector ran the initially taller sign and failed V1. Commit 177a3ba51 restores the surveyed vertical edges. The final native gate and all 35 owned tests pass; this raw failure is not called base/env. Evidence: `final-owned.tap; final-gate.json`. |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | **base/env** | The first isolated BASE run passes; its next repeat and the final candidate repeat both reproduce the selected failure: Darwin ps samples only one owned process although IPC reports three. Cleanup survivors remain empty. Evidence: `base-nx188.tap; base-nx188-repeat-1.tap; final-nx188.tap`. |
| `tests/nx20_hermetic_inputs.test.mjs` | **base/env** | The same g5b arm64 last-bit transform mismatch, e.g. -0.7253087079993067 versus -0.7253087079993069, fails the child and its parent on BASE. Evidence: `base-nx20-nx86.tap`. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | **base/env** | The same four cases fail on BASE before target startup because Darwin has no Linux prctl symbol. Evidence: `base-nx20-nx86.tap`. |
| `tests/pages/build_pages.test.mjs` | **base/oracle** | Both cases reproduce the same four unresolved facade_atlas member-t findings at 417:16, 417:64 and twice at 1207:26. The authentication/deployment guard uses stubbed refusal; no real login or deployment occurs. Evidence: `base-pages-1.tap`. |
| `tests/pages/glb_parts.test.mjs` | **base/oracle** | The same four facade_atlas source-context findings fail the BASE build-plan assertion. Evidence: `base-pages-1.tap`. |
| `tests/pages/rgclean3b_slice.test.mjs` | **base/oracle** | BASE reproduces 4 versus 33 residuals and the missing historical tests/lm/cifix93_baseline.mjs blob at c189e81ceb28a6e4f6498526b72524ed6d7530d2. Evidence: `base-pages-1.tap`. |
| `tests/pages/rgclean3c_slice.test.mjs` | **base/oracle** | BASE reproduces the same 4 versus 36 residual count assertion. The combined four-file page control is 55 pass /6 fail. Evidence: `base-pages-1.tap`. |
| `tests/v2/i1e_activation.test.mjs` | **base/env** | The same ENOENT scandir /proc and held-open fixture reproduce on BASE. Both controls stop only exact owned fixture PIDs after live ancestry/start/cwd verification, preserving the original failure. Evidence: `base-i1e.tap; base-i1e-cleanup.json; i1e-owned-cleanup.json`. |
| `tests/v2/nx07_migration_scope.test.mjs` | **base/env** | Both migration target cases fail identically on BASE: NX75 supervisor requires Linux /proc and prctl; unsupported platform darwin. Evidence: `base-nx07.tap`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | **base/env** | BASE reproduces the same four failures: startup-held timeout and the three Linux-supervisor refusal paths (2 pass /4 fail). Evidence: `base-nx75.tap`. |

All 16 external failed test files are byte-identical to pinned BASE; `selector-outcome.json` records their hashes and control map. The sole changed failed test file is the owned V1 integration test, corrected and rerun as described above.

The selector's own V1 failure was corrected and rerun on final code; it is not relabelled base/env. Other environment/oracle controls are kept separate from the art/photo acceptance decision. The raw selector log is [test-select-run.log](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2F/test-select-run.log).

## Test oracles updated

None outside WRITE_SET. Within the owned files, `tests/ltstadext_geometry.test.mjs:111` and `:112` replace the old per-bay floor-card expectation (T3 100 /T1 60 triangles) with the actual three closed beams (T3 60 /T1 36), while watertightness, underside rays and exact whole-stadium budgets are independently checked by the new regression. `tests/ltstadext_integration.test.mjs:84` changes only the worker emission expectation from 0.55 to 0.60, matching review item 4. No sign-ink threshold, four-tie threshold, contact waiver, descriptor pin or protected feature assertion was weakened.

## Incidental

None. No census/registry/count/snapshot fixture outside WRITE_SET was edited. No push, deploy, release, server restart, installation, network fetch, sudo, credential access or child agent was used.

## Handoff

The changes and their limitations are committed for review. A further exterior acceptance pass needs the protected backing/wedge and V8 tree/car integration addressed through their owners, plus the broad V6 landing and the remaining physical correspondences at the frozen views. This report grants no release or merge approval.

STATUS: NO-GO: V3 dark wedge remains and V2–V10 fail four visible photo ties at both tiers
