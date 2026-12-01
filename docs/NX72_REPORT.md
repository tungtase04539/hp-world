# NX72 — Food normals follow the current deformation

Dispatch NXQd only; Mac arm64 lane, GPU=1. Implementation commit: f6e61215db4ada224d48acda15437c5a0ac2a20b on mac/NXQd. Dispatch base: ecdbef7d36c5d8f77ef90c174ec63075f58a217f.
The report-only delivery commit is recorded in the external NXQd_REPORT.md after commit, avoiding a self-referential Git hash in this file.

Source facts were supplied from noibo 4086f6d160fbf68dad3c782334b84e17abaf2f8b and revalidated at a4e24dac265285d2ceb3507b4b8fc94fd50a1465. The untouched dispatch source was checked directly before editing.

| Pin | SHA-256 |
| --- | --- |
| Input NXQd-in.tar | 28093631d9161ab406bf6cbb2c5b973abff6d84a5fa2855212f6c04689bd78e9 |
| Base servings.js | 18844a94242ee4056a9f0870b40921c5b2fe6f54c9db2352ec47a4c1b2e76bfa |
| Result servings.js | d974c4958b796cb9950f140c15559ce430a7bcb740d6b425e9c873247d055236 |
| Vendored THREE module | 9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea |
| Authored look table | 4a183025f339b1da4cccf88ab25624ab9725c5d54690fabe368b06c17ef44508 |

Archive digest, safe-entry extraction, sidecar and all six manifest digests passed. All 7 REQUIRES source contracts passed on the pinned base; the supplied checker records the G4fF NOIBO_MERGED admission gate as host verified. Source presence was not used as a replacement for admission. Evidence: [input-integrity.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/input-integrity.json), [contracts-before.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/contracts-before.log).

## Change and geometric evidence

Only servings.js changes production behavior. It saves originalNormals beside the original positions/colors, resets normals on every accepted state, applies the positive diagonal inverse-transpose direction inside ingredient ranges, normalizes unless length is below 1e-12, and marks the existing normal attribute for upload. Raw uses (0.9,0.85,1), cooking (1,0.94,1), overdone (1,0.85,1), and eaten kept triangles (0.8,0.2,0.8). Translation and identity states retain the originals. Removed solid triangles, garnish and chopsticks retain their authored normals, including when collapsed. sideColours classifies from originalNormals.y.

The production change adds no mesh/material/renderer, frame hook, API, asset or dependency, and setState does not call computeVertexNormals. Authored builders, validation, ownership tail, look data, budgets and the entire existing G4b test remain byte-identical to base. [source-audit.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/source-audit.json) records those checks and confirms that the final test/helper are unchanged since base-red and the result source matches native rendering.

The new consumer regression uses real buildFoodServing, authored jobs_food_look.json and vendored THREE through tests/net/register.mjs. Its geometric oracle uses general inverse-transpose matrix math independently of production's component division. Planar triangles with three equal authored normals are tested against UNIT deformed edges, skipping edges shorter than 1e-6; smooth normals are not equated with faceted face normals. Normals must keep their authored side.

Before editing production, eaten banh_ran sphere normals failed by 30.9637567916 degrees. Raw chao_ca includes the Math.PI/3 side boxes and failed the planar direction assertion at |dot|=0.0526146672, above 1e-4; its maximum direction error was 3.1174164712 degrees. These were direction failures, not import errors. The untouched source equality and test hashes are retained in [base-red-sources.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-red-sources.json); [base-red.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-red.log) exited 1 as required.

After the fix, all 7 tests pass, with zero skip/TODO/cancellation and no unhandled rejection. All 30 foods × 4 authored looks × 5 FOOD_PROFILES × all 9 states from states.order produce 5,400 numeric rows. States: raw, prepped, cooking, done, overdone, burnt, plated, served, eaten. Coverage includes solid, liquid, layer and side ranges; finite/unit noncollapsed normals; original collapsed/outside normals; original top/bottom sideColours even after deliberately corrupting the mutable normal buffer; raw→plated→raw and eaten→cooking; byte-identical vessel prefixes; attribute/geometry/material identity and counts; normal.version +1; invalid/dead state rejection; updated bounds; and dispose twice with each resource released once.

Worst result direction error is 0.0000022831467590590828 degrees (<0.1), planar |dot| is 0.000004709927178464524 (<1e-4), and unit-length error is 4.501510908472284e-8. Both initial and post-restoration raw runs and full matrices are retained: [regression.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/regression.log), [regression-after-base.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/regression-after-base.log), [normal-matrix.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/normal-matrix.json), [normal-matrix-final.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/normal-matrix-final.json).

## Native paired rendering

The bounded native_probe.mjs ran under tools/qa/gpulock.mjs with the inherited Mac GPU lease, installed PW_PATH/CHROME_PATH and --use-angle=metal. assertAppleGPU accepted the actual WebGL2 renderer: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version); vendor Google Inc. (Apple). Chrome 157.0.8103.51, THREE r186. One Chrome lifetime, one renderer, one explicit WebGL2 context, one directional light, no second world or production hook.

Base git-show source was written privately (0600) under OUT/native and served by an explicit base-module route. Both versions used the same importmap (/lib/three.module.js), camera, projection, exposure and light, rendered sequentially with each serving disposed before the next capture. The 36 captures cover banh_ran (solid), chao_ca (liquid/solid/rotated side), and tra_da (layer/ice) × T0/T3 × raw/cooking/eaten × base/candidate.

Camera position (0.36,0.34,0.49), target (0,0.04,0), FOV 35°, near/far 0.01/10, viewport 800×640, DPR 1, ACES exposure 1, sRGB. The white directional light has intensity 3, position (0.25,0.6,0.4), target (0,0,0). Every capture records full matrices, source/attribute/pixel/screenshot hashes, numeric normals and render/resource counts.

All 18 pairs have identical positions, vertex colors, vessel bytes and counts. Native base errors exceed 1° on the required solid/side cases. All result geometric assertions pass. All 36 servings dispose; retained geometries/textures/programs are 0/0/0; browser/server close and nested lease release succeed; browser/request errors are empty. All paired contact sheets and four full-resolution solid/side originals were inspected. Eaten T3 sphere correction changes 567 pixels, raw T3 chao_ca 2,707. T0 chao_ca eaten is pixel-identical because changed surfaces are occluded; cooking layer changes can quantize to one RGB level. Images demonstrate normal correction, not aesthetic approval or performance certification.

Evidence: [native-probe.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/native-probe.log), [native/native.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/native/native.json), [image-review.md](/Users/macstudio/hp-world-work/jobs-out/NXQd/image-review.md), [native/contact-sheets.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/native/contact-sheets.json).

diag N/A: no assets on Mac, food not on diag's path; integration gate

GLBs are ignored and no assets_lite tree is tracked/attached. Food loads through v2-gated integration/jobs.js. Per binding APPROACH_NXQ, diag/waterbfs/tour remain integration-gate work; no world/asset/performance acceptance is claimed here.

## Selected tests and inherited failures

The staged selector is byte-identical to the host primer. JSON was inspected and checked full=false before --run: 178/1294 files. The completed run used the requested pinned base and an external serial config: root/v2/server=1, pages/other=4. No full suite or --full ran.

TEST_SELECT pass=2293 fail=17 files=178 ms=880403 skip=11

Selector exit 1 is fully accounted for by the following 17 base/env failures. Each selected candidate diagnostic matches a bounded same-command pristine-BASE reproduction after normalizing only ephemeral loopback ports, random NX08 output-directory names and line endings. No numerical assertion values or repository tests were changed. The pristine context, exact commands, exits, raw outputs and diagnostic hashes are in [base-reproduction-context.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-reproduction-context.json), [failure-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/failure-comparison.json), [failure-parity.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/failure-parity.json) and [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/NXQd/commands.jsonl).

| File | Exact selected failed test | Classification | BASE raw evidence |
| --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract | base/env; BASE exit 1 | [base-full-failure-01.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-01.log) |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env; BASE exit 1 | [base-full-failure-02.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-02.log) |
| tests/pages/build_pages.test.mjs | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env; BASE exit 1 | [base-full-failure-02.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-02.log) |
| tests/pages/glb_parts.test.mjs | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env; BASE exit 1 | [base-full-failure-03.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-03.log) |
| tests/sensitive_sites.test.mjs | SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base/env; BASE exit 1 | [base-full-failure-04.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-04.log) |
| tests/v2/g17b_cups_tab_dom.test.mjs | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | base/env; BASE exit 1 | [base-full-failure-05.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-05.log) |
| tests/v2/g17b_cups_tab_dom.test.mjs | 1280 px day | base/env; BASE exit 1 | [base-full-failure-05.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-05.log) |
| tests/v2/g17b_cups_tab_dom.test.mjs | 1280 px night | base/env; BASE exit 1 | [base-full-failure-05.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-05.log) |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | base/env; BASE exit 1 | [base-full-failure-06.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-06.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority setup fault is asserted and all owned disposers run | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 real authority dispose fault is asserted and all owned disposers run | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env; BASE exit 1 | [base-full-failure-07.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/base-full-failure-07.log) |

Every corresponding candidate-full-failure-NN.log also remains available. E10 reports the existing nk1b host-input contract; SENS1 the unchanged crane source pin; Pages the inherited plan/release-guard failures; I1e the Linux /proc scan; NX76 the NX08 session-startup hook failure. The deployment-guard test uses stub_wrangler and dry-run, not an account or real deployment.

G17 is variable: a focused rerun shifted from desktop failures to a phone failure. A predetermined three-repeat BASE/candidate matrix reproduces 390 px day/night and 1280 px day/night at the same CSS flag-off assertion on both sources. All six runs retain exit 1; some full DOM snapshots differ in timing-dependent values, explicitly marked in the supplemental parity fields. Selected-run desktop diagnostics themselves match BASE exactly. See [g17-fixed3-rerun.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/g17-fixed3-rerun.log) and [failure-comparison-g17-fixed3.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/failure-comparison-g17-fixed3.json). The 11 selected skips are existing fixture/input gates, never counted as a pass for the owned regression or native requirement.

## Verification, scope and timing

| Acceptance | Verdict | Evidence / exit |
| --- | --- | --- |
| A1 substantive untouched-base red then green | PASS | base-red.log 1; regression.log 0; unchanged test hashes |
| A2 lifecycle, compatibility, all profiles/states | PASS | regression-after-base.log 0; 5,400 rows; existing G4b unchanged and selected |
| A3 bounded real Apple/Metal pairs and inspection | PASS | native-probe.log 0; 36 captures; no retained GPU resources |
| A4 impacted selection and inherited-failure audit | PASS | test-select.log 1 (17 base/env); comparison controller 0; parity review 0; committed-HEAD Pages review recorded separately |
| A5 final self-review, brand, allowlist, Provides and commit | PASS | self_review.md; brand/scope/provides/whitespace logs; implementation commit above |

Exact commands and every recorded test/check exit are in commands.jsonl and each raw log's COMMAND/EXIT_CODE header/footer. Mandatory invocations use the supplied deadline.mjs: regression 300s; native 3600s; selector JSON 120s/check 30s/run 1800s; brand/provides/scope 60s; diff-stat 30s. Focused old-file comparisons use 180s, or 600s for slow Pages files. Four selected Pages files are also rerun after the implementation commit because their plan checks consume Git HEAD, rather than unstaged source.

Interrupted/diagnostic attempts are retained: initial selector exit 124 before uncapped groups (restarted with the CPU limit); I1e timeout diagnosis exit 124; initial full Pages reproduction exit 124 at 180s, controller exit 1, with successful candidate restoration, followed by the completed 600s-bound comparison; preliminary parity checks exit 1 exposed the G17 timing variants. I1e's inherited /proc failure left inert fixture children; cleanup verified this worktree's cwd/command/process identities before closing only those children. Its original assertion and asynchronous errors remain in raw logs.

After Pages verification, 12,441 excluded audit index entries had lost their skip-worktree flags. The unchanged declared sparse rule is /* then !/audit/; audit remained absent and index contents matched BASE. Restoring only those index flags recovered the original checkout view. No audit payload was materialized or changed. [sparse-side-effect-before.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/sparse-side-effect-before.json), [repair-sparse-index.log](/Users/macstudio/hp-world-work/jobs-out/NXQd/repair-sparse-index.log) and [sparse-side-effect-after.json](/Users/macstudio/hp-world-work/jobs-out/NXQd/sparse-side-effect-after.json) retain the evidence. Final scope must contain only the six implementation/test files plus docs/NX72_REPORT.md. KNOWLEDGE.md stays read-only; lessons are below.

Changed-file brand scanning uses repository scanBrandText, validateAllowlist and the unchanged allowlist. New code hits are zero; prose/data matches are reviewed as technical evidence, with no user-facing brand/shop text added. No push, merge, deployment, release, download, dependency, child agent, runtime asset, artwork or credential access is part of this delivery.

Start: 2026-11-11 01:52:38 UTC. Untouched-base red: 01:58:15. Production fix green: 01:59:01. Code/test/probe authoring ended before native capture at 02:01:47 (about minute 9); native ended 02:01:51. Remaining work was focused verification, self-review and reports. Feature cutoff 05:22:38; hard cutoff 05:52:38. Report generated 2026-11-11T03:01:36.868Z.

## Lessons

For a smooth non-indexed batch, transform saved authored normals by the current inverse transpose instead of rebuilding face normals. Reset all state buffers before each transition and classify side colors from immutable authored normals. Degenerate triangles have no new surface direction, so retain their original normals. Paired native images need identical scene state and source/attribute hashes; quantization or occlusion can hide a numerically real correction. Host-only fixture failures need exact BASE evidence, not assertion edits or an unsupported full-world claim.

STATUS: GO
