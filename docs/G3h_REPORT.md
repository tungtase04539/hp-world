# G3hF report — port client composition and lossless G2 runner

Baseline is `g3-base` / `4c9e15f`. The original G3h report is retained in Git history as the pre-fix NO-GO record. This fix round was allowed to make the minimal upstream runner change required by the task. No dependency, asset, control file, symlink, generated file, Activities code, chess host, or fishing/kite code was changed.

The runner contract is now lossless. `js/jobs4/runner.js` keeps `now() - started` as a finite fractional millisecond value, while retaining the non-negative and strictly increasing checks. `tests/v2/g2_client.test.mjs` checks the full event envelope plus equal, backward, negative, NaN and Infinity timestamps. The original G3h client and PGlite round-trip assertions remain unchanged and pass.

The delivered client composition contains the frozen four-plugin `portMiniGames` map, real G2 `createRunner`/`createJobHost` ordinary mounts, real G14 kit adaptation, reference-counted CSS, the six-round synchronous solo ca_tau adapter, and the authenticated lobby transport. `ca_tau` is excluded from `portPlugins`. Lobby polling is single-flight at 3 seconds while open and 1 second while running, uses generation/revision guards, exact retry bodies, abort disposal and nonleader cancel-to-leave. The stage exercises all four ordinary jobs and ca_tau.

The client-focused final command was:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3h_contract.test.mjs tests/v2/g3h_acceptance.test.mjs tests/v2/g3h_solo.test.mjs tests/v2/g3h_ui.test.mjs
```

It passed 18/18. The G2 regression passed 6/6. The server focused command was:

```text
cd server && node --test --test-concurrency=1 test/g3h_roundtrip.test.js test/g3h_acceptance.test.js
```

It passed 3/3: the original PGlite envelope gate and positive PGlite `lai_cau`/`hoa_tieu` runs through the real runner, wallet and per-job XP. The solo acceptance passed all four ordinary jobs through the real runner with positive money/XP, replay idempotence and the shared G2 wallet. The six-round solo ca_tau test passed with real settlement, durable receipts, slot reservation/release, reload replay and positive wallet/XP.

Two positive online jobs remain blocked by an upstream persistence contract. After PGlite JSONB round-trips, G3b `boc_xep` and G3e `tho_han` compare regenerated tasks with order-sensitive `JSON.stringify` and return `task_substitution`; this is reproducible in `/work/evidence/g3h/acceptance-online.log` and the order probe. The probe also shows the behavior on the base implementation, so G3h does not rewrite task evidence or edit the owning scorer. The focused online attempt and all red diagnostics are retained; no red acceptance test is left in the repository.

The final CPU Chromium run used `/opt/box/game-shot.mjs` through `tools/qa/g3h_shots.mjs`, with the installed utility owning the default game boot and the same browser carrying the labelled stage. `stage-summary.json` reports 11 captures, no page errors, no failed requests, one real G14 frame/timer/meter per mount, in-bounds controls, and `pass: true`. It covers portrait 390×844 DPR3, desktop 1280×720, and landscape/reduced motion, plus T3/T2/T2M/T1/T0 scene count snapshots. The installed game-shot default page entered the game with zero JS errors and zero same-origin JS/GLB failures. The final run took about 476 seconds on SwiftShader. This is functional evidence only; no FPS or frame-time claim is made. There were earlier custom shooter attempts that failed before this final run (context-close race and an illegal timer invocation); those logs remain and are not counted as a second PASS.

The full shared suites were not completed after feature work before the hard cutoff. An earlier full-v2 run recorded inherited G3c layout and other base failures, and the later attempt was stopped while the unchanged root suite was still running. The required `run_base_red.mjs` helper could not run because this box has no root `node_modules`; manual base-red copies of the new tests show the expected missing-feature/import failures. The full brand command retains its pre-existing `js/gfx/profile.js:4: iPhone` hit; changed-file brand scanning is clean. `tools/waterbfs.mjs` passed 5/5. `tools/diag.mjs` was not run because it requires the unsupported GPU/launch path; this is recorded for H1.

The final self-review is `/work/evidence/g3h/self_review.md`. Raw focused logs, browser provenance, stage summary, screenshots, task-order probe, isolation report and base-red diagnostics are under `/work/evidence/g3h/`.

Handoffs: I1 must connect the dormant modules, authenticated online transport, phone/FEATURES and Pages manifest, and provide surveyed port anchors/event modifiers. G3g remains the online authority owner. G6g consumes `planMixedSettlement` for human groups. H1 must review real-GPU budgets and clearance. G3f's documented `chang_buoc` UNLOAD ordering mismatch remains intentionally untouched. Full rank/role and same-job group acceptance, ordinary→ca_tau same-wallet positive flow, lost-submit UI proof, and minor midnight planner parity remain open.

STATUS: PARTIAL: lossless runner, client composition, focused G2 gates, solo acceptance and final CPU stage are delivered; full shared suites, all online ordinary jobs, all ranks/roles/groups and the upstream JSON task canonicalization issue remain open.
