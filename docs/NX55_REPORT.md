NX55_HOME_LOOK_V1

NXMb connects the real Home controller to the material library already published by I1. The controller/lifecycle delivery passes its tests, but the real Metal probe finds night- and rain-dependent visual differences with `gfx2=1`. This delivery is NO-GO until the shared material composition preserves the local home appearance in that configuration. No graphics code, flags, adapter mapping or wetness values were changed to conceal the result.

Immutable BASE_SHA: `3e918412356fb0cc23f0ee6d36028f9a87964caf` (noibo after NXMa). Branch: `mac/NXMb`. Host: native arm64 macOS. OUT: `/Users/macstudio/hp-world-work/jobs-out/NXMb`. Inputs: `OUT/input/NXMb-in`, verified by the supplied checker (`INPUTS_OK NXMb files=9 bytes=864832`). Only the supplied input tar was unpacked, with a 60-second subprocess bound; evidence archives were not unpacked.

Dependency ancestry:

```text
NOIBO_MERGED NXMa 3e918412356fb0cc23f0ee6d36028f9a87964caf
NOIBO_MERGED I1hF e49425e9ce72e9dd02e1c6e6e319ccd85a96b5b5
```

Both commits are ancestors of BASE. The supplied facts describe an earlier noibo (`0ed513bc...`); the actual admitted BASE above already contains NXMa. Read: CLAUDE.md, relevant KNOWLEDGE.md G7/G7FFU/8e/MIG1 sections, the supplied D3 specification/data and `docs/NX54_REPORT.md`. G7's committed material and lighting fixes remain authoritative.

Production changes are limited to `js/home.js` and new `js/interior/home_look.js`. The bridge reads `game.i1Materials` and requires a shared library, a current I1 client, a matching profile/tier (T2M maps to tier 2), and a non-disposed published snapshot when available. It lazily imports NX54's adapter and uses that producer's default frozen `HOME_MATERIAL_IDS`, exactly metal → flat:metal. It never imports integration, creates or installs a library, changes its configuration, warms extra roots, drains uploads or disposes the handle/library.

`createHomeLook(game,{signal})` returns version 1, the ready material port or null, availability, live adapter stats and idempotent disposal. Local reasons are `materials_disabled`, `gfx_profile_unavailable`, `unavailable`, `no_session`, `profile_tier_mismatch`, and `adapter_failed`. Import/readiness/acquisition failures remain optional. Missing boot ownership is local for that entry; the next entry retries.

The v2 enter path acquires one entry-local look immediately after the existing Home client await and epoch check, before publishing a room. Every awaited result is checked before assignment. Leave aborts the entry signal; delayed results release without mounting or affecting a newer entry. The mounted Home retains its port through cell/level changes and solo house replacement. The old view is disposed before replacement. Leave/catch dispose the view before the look, and stale catches never dispose a newer mounted view. The look does not subscribe to I1's signal, pagehide or teardown: withdrawing the I1 handle alone does not dispose entered Home materials.

A constructor bind failure disposes the look and constructs once locally with `bind_failed`; replacement uses the same fallback. NXMa still owns update/render recovery. Refresh now checks both the entry epoch and competing refresh sequence after each await, including stale solo room/house results. Audio switches indoors before the awaited fade. Existing controller, phone, identity, Activities, Board API v1 and fish/kite APIs are preserved.

`game.home.materialStats()` combines live scene and adapter counts, profile, availability and reason, including constructor/internal `bind_failed` fallback. It exposes no account data. Unsupported material classes and actors keep their G7 routes; no descriptor or mapping was widened.

Validation:

| Check | Evidence / result |
| --- | --- |
| Real-controller BASE red, before production edits | `OUT/base-red.log`: 0 pass / 1 fail. Actual first interior scene lacks converted meshes; imports and setup succeed. |
| Immutable archive BASE red | `OUT/base-red-final.log`: same intended behavioral failure with only the new test/loader overlaid. |
| New controller/shader/lifecycle/analysis suite | `OUT/final-green.log`: 24 pass / 0 fail / 0 skip. |
| Required unchanged compatibility tests | `OUT/unchanged-final.log`: 27 pass / 0 fail / 0 skip. |
| Host selector | `OUT/test-select-host.log`: full=false, 70 files; literal result below. |
| Supplied selector | `OUT/test-select-verified.log`: full=false, 74 files; literal result below. |
| Final selection scope | `OUT/test-select-verified-plan.json`: full=false, same 74 selected files after the analysis fixture was added. No full-suite fallback. |
| Named BASE reruns | `OUT/base-selected-failures.log`, `base-pages-failures.log`, `base-i1e.log`: selected failures reproduce on BASE. |
| Page refusal identity | `OUT/page-error-comparison.json`: candidate/BASE each have 2,038 errors, identical multisets, zero new or removed refusals. |
| Real GPU | ANGLE Metal Renderer: Apple M5 Ultra; raw rows, actions, material/program identity, leases, resources and images in `OUT/gpu/`. 16/16 action/lifecycle rows and 48 state captures are complete; visual comparison fails in the three cases listed below. |

Literal host selector:

```text
TEST_SELECT pass=725 fail=20 files=70 ms=583300 skip=13
```

Literal supplied selector:

```text
TEST_SELECT pass=754 fail=20 files=74 ms=516303 skip=13
```

The selector binaries have the same SHA256, `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The final selected run includes the completed 24-test suite and final QA sources; its selected file set remains 74 files. The earlier supplied run is retained as test-select-final.log.

Selected failures are `base/env`, not new deliverable failures:

| File / failed behavior | BASE evidence |
| --- | --- |
| E10 input census | Same `tests/npc5/nk1b.test.mjs: host path`; `base-selected-failures.log`. |
| SENS1 approved scenery hash | Same existing crane source/hash mismatch; `base-selected-failures.log`. |
| G3a/G3c and NX21 consumers/positive controls/aggregate | Same `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`; `base-selected-failures.log`. |
| I1e detached smoke cleanup | Same ENOENT/scandir `/proc` on macOS; `base-i1e.log`. Owned fixture children were stopped after the failure was recorded; cleanup receipts retain the action. |
| Pages HEAD/oversize planning and guarded login fixture | Same existing source-context refusal set; `base-pages-failures.log` plus complete error multiset comparison. The fixture never deploys. |

The BASE tree is a `git archive` under OUT, with no Git worktree registration. Read-only dependency links are inventoried separately. BASE tests needing Git use a private metadata/index directory in OUT, detached at BASE, with read-only object alternates; no shared refs were changed. Existing tests were not edited, skipped, weakened or rebaselined.

The new suite exercises the real `initHome`, independent DOM/state, real T1/T2M libraries with capacities 8, actual mesh/library identity before the first draw, real ShaderLib.standard clone compilation, every local reason, pre-ready leave, late acquire/rejection, delayed optional imports and Home-client import, stale online/solo room and refresh/house results, mount/replacement fallback, active/stale fade failures, I1 cleanup, levels, repeated entry and double cleanup. A NON-flat sibling lease keeps its place after Home release; refs/resources return to baseline and flat source keys remain stable. CPU shader checks are not GPU approval.

GPU methodology: fixed seeded storage, clock/hour, camera, viewport and tier/profile; T1 and T3; `?v2=1&gfx2=materials` and `?v2=1&gfx2=1`. Each materials-disabled control retains every other flag and profile. Browsers run sequentially under the repo gpulock/Metal preload and close in finally. The real phone registry supplies the actual game context; the real `__hp.home` controller and its movement, switch and stair buttons perform the actions. The probe observes renderer entry and borrows a real NON-flat unpublished catalog row through the page library's existing token route for its sibling check. It does not create a substitute page library or fetch missing assets from outside the local server.

The first QA harness also acquired an unnecessary nested lease, which blocked diagnostic re-entry. That acquisition was removed; final code uses only the runner-owned parent lease, and unchanged launch.mjs re-enters it for diagnostics. Earlier attempts are preserved in `OUT/gpu-before-final/`. The final exact 2400-second invocation returned exit 124 after nine completed rows, before its inner deadline; `gpu/results-long-final.json` and `gpu/long-final-cleanup.json` preserve the partial result and confirm closed ports/no surviving recorded browser PIDs. Two bounded resume batches completed the remaining seven rows and diagnostics without changing the browser fixture or production code. All 12 final candidate shared-view PNGs are byte-identical to the earlier captures. Resume history remains in the final JSON; every batch uses one runner lease and sequential browsers. The final result has `browsersClosed:true`, `serversClosed:true`, and zero new diagnostic problems.

Raw mask whites follow current renderer exposure (148 at night, 188 in rain at T1); black occluders remain zero. The original 240-level analysis missed dark masks. The corrected analyzer uses an 8-level floor and has its own regression; all 12 comparisons retain 959 actual metal pixels. Raw `.rgba` files preserve the measured values, and diff PNGs use gain 8 for inspection. All camera matrices match exactly, every disabled-control full-frame diff is zero, and all disabled geometry signatures match BASE.

Final metal comparison (RGB byte levels, 0–255; each mask has 959 pixels):

| Tier | gfx2 | State | Mean absolute difference | p95 | Disabled BASE full frame / geometry / camera |
| --- | --- | --- | ---: | ---: | --- |
| T1 | materials | day | 0.000000 | 0.000000 | 0 / equal / equal |
| T1 | materials | night | 0.000695 | 0.000000 | 0 / equal / equal |
| T1 | materials | rain | 0.001043 | 0.000000 | 0 / equal / equal |
| T1 | 1 | day | 0.000000 | 0.000000 | 0 / equal / equal |
| T1 | 1 | night | 0.000695 | 0.000000 | 0 / equal / equal |
| T1 | 1 | rain | 12.222802 | 21.666667 | 0 / equal / equal |
| T3 | materials | day | 0.000000 | 0.000000 | 0 / equal / equal |
| T3 | materials | night | 0.000695 | 0.000000 | 0 / equal / equal |
| T3 | materials | rain | 0.001043 | 0.000000 | 0 / equal / equal |
| T3 | 1 | day | 0.000000 | 0.000000 | 0 / equal / equal |
| T3 | 1 | night | 63.022941 | 139.000000 | 0 / equal / equal |
| T3 | 1 | rain | 12.222802 | 21.666667 | 0 / equal / equal |

Materials-only composition matches to at most one byte in a few night/rain channels. All-flags composition fails at T1/rain, T3/night and T3/rain, with identical camera/geometry. The raw shader metadata records the registered XB4 sky/light/weather chunks. Rain/wetness are 0.85; puddleFill and sheen are zero in these fresh-rain states, so this delivery does not certify a saturated-puddle state. No particular XB4 chunk is claimed as the sole cause. Shared graphics and the NX54 adapter are read-only in this job; the bridge was not disabled or retuned to hide the result.

| Candidate shared view | Programs after leave ×3 | Geometries / textures after leave | Sibling refs after leave / final own leases | Library keys |
| --- | --- | --- | --- | --- |
| T1 / materials | 173/173/173 | 1328 / 256 | 1 / 0 | 4 |
| T1 / 1 | 105/105/105 | 1534 / 310 | 1 / 0 | 4 |
| T3 / materials | 216/216/216 | 1172 / 336 | 1 / 0 | 7 |
| T3 / 1 | 184/184/184 | 1371 / 409 | 1 / 0 | 7 |

Counts are stable within each warmed run. Page-world totals are not compared across independent browser warm-ups. Every shared candidate captures seven first interior draws with converted meshes already prepared by the exact published library. Converted materials are distinct clones with that library's wet uniform identity and real compiled program IDs. Every view completes legal movement, the reachable switch, townhouse stairs, a 25% WC cutaway, pending entry/leave and three re-entries. Home lease refs return to the sibling-only baseline; the final probe-owned sibling release returns tracked own leases to zero. No page-library disposal, upload draining, growing warmed programs/resources or new JS/GLSL errors is observed.

| Unchanged diagnostic | Exit | Problems | New problems | GPU |
| --- | ---: | ---: | ---: | --- |
| candidate | 1 | 7 | 0 | Apple M5 Ultra / ANGLE Metal |
| base | 1 | 7 | 0 | Apple M5 Ultra / ANGLE Metal |

Both diagnostic problem multisets and named HTTP-error path sets match. Missing local resources are: `/assets/lechan.glb`, `/assets_lite/N1_Nam.glb`, `/assets_lite/audio/ambience/ambience-street.ogg`, `/assets_lite/horizon/land.png`, `/assets_lite/lechan.glb`, `/assets_lite/npc4_P1_l0_f0.glb`, `/assets_lite/npc4_P2_l0_f0.glb`, `/assets_lite/npc4_P2_l0_f1.glb`. These inherited city/model/audio inputs do not certify full-world asset completeness. No assets were downloaded. Commands/exits/problems and server-side HTTP observations are in `gpu/results.json`; raw output is in `gpu/candidate-diag.log` and `gpu/base-diag.log`. Both diagnostics run after probe browser closure, using their own unchanged launcher/browser under the inherited parent lease.

Inspected screenshots, masks and diffs are listed in `OUT/image-review.md`; key failures are `gpu/T1-1-rain-converted-diff.png`, `gpu/T3-1-night-converted-diff.png` and `gpu/T3-1-rain-converted-diff.png`. `OUT/self_review.md`, `final-audit.json`, `contract-audit.json`, `brand-audit.json`, `borrowed-ownership.json`, `deliverable-hashes.json` and `git-diff-stat.txt` contain the final acceptance/scope/ownership review.

Reproduction commands, from the worktree unless specified BASE:

```sh
node "$INPUT/deadline.mjs" 60 node "$INPUT/check-inputs.mjs"
node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx55_home_look_binding.test.mjs
node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_qa.test.mjs tests/v2/i1e_proof.test.mjs tests/home_audio_transition.test.mjs tests/pol1_ui.test.mjs tests/a14_phone_icons.test.mjs tests/ui3_q_phone_c.test.mjs
node "$INPUT/deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --json
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run
node "$INPUT/deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --run
node "$INPUT/deadline.mjs" 2400 node tools/qa/gpulock.mjs run -- node tests/v2/fixtures/nx55/probe.mjs --base "$BASE_SHA" --out "$OUT"
node "$INPUT/deadline.mjs" 120 node tests/v2/fixtures/nx55/analyze.mjs --out "$OUT"
```

The bounded resume argv, diagnostic commands/exits/problem lists, cleanup and final scope/hash/contract/brand audit are retained in OUT and the final self review. No push, deployment, release, server restart, dependency/asset download, credential-home access or child agent was used. KNOWLEDGE.md remains read-only as required.

Append-ready KNOWLEDGE note:

> NX55/NXMb: the real Home controller can borrow the published I1 page-library handle through one lazy v1 look/adapter lease per entry, without importing integration or changing page-library ownership. Entry/refresh epochs reject late rooms and competing house results; view disposal precedes look disposal; optional acquisition/constructor failures preserve local G7 entry. I1 handle cleanup alone does not dispose entered Home materials. Metal hardware evidence must exercise both materials-only and all gfx flags: the page library carries XB4 chunks, and this delivery observes excess night/rain response in converted Home metal under gfx2=1. Keep NO-GO until the shared composition preserves the local appearance; CPU shader/lease success does not certify that visual contract.

STATUS: NO-GO: converted home metal has excess night/rain response with gfx2=1 (T3 night; T1/T3 rain).
