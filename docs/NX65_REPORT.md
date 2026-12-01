# NX65 — return the food camera without overwriting a newer owner

Dispatch base: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`. Branch: `mac/NXPb`; the worktree was clean before edits. The supplied facts use `a4e24dac265285d2ceb3507b4b8fc94fd50a1465`; all cited current sources were re-read. The base presentation SHA-256, `efde94aa0b2da26585ca24a99a375cbe955bc5ed4a3ac2d27b825c2c9765a2ac`, agrees with the supplied facts. Input validation passed for all 13 files after the native, bounded, regular-file-only archive bootstrap. No evidence archive was unpacked.

The camera implementation, new tests and dedicated native GPU capture pass. Overall acceptance is NO-GO because three intermittent Pages test failures in the host-primer run did not reproduce on the exact base. Confirmed inherited failures and the Linux-only fixture failures are excluded from that decision under the Mac test rule. The variable SVG parity diagnostics are retained and are not represented as an exact error-text match.

## Root cause and change

The base snapshots the whole camera at construction and restores it unconditionally at disposal. It also writes pose and projection on every update. A newer camera owner therefore loses its pose, FOV, aspect and view offset, while the main camera writer can fight the food writer between task updates.

Only `js/jobs4/food/presentation.js` changes in production. Pose is one value unit comprising position and quaternion, compared with preallocated last-write copies using their real equality methods. FOV and the seven view-offset fields are independent units. Each original is captured at the first write; view snapshots are independent flat value copies or null. A mismatch suspends a unit, and matching the saved values resumes ownership. Identical external writes are intrinsically indistinguishable under this value contract and are explicitly tested.

Aspect does not revoke view ownership. An external aspect change while view is owned triggers one refit and is remembered, including a final check at disposal. Disposal restores aspect only with owned view, using the latest observed external aspect or the original aspect. Owned FOV and pose restore independently. Projection/world methods run only for restored projection/pose units. The presentation never writes up or zoom, and disposal before a camera write performs no camera writes.

Destination position and quaternion are calculated once in cameraPlan. updateCamera has no per-update vector, quaternion or matrix construction. A completed transition settles after its final pose write, including when pose is suspended. Projection refits use the numeric FOV, work rectangle and root bounds; replacing a layout object with equal values does not refit. A suspended unit retains a pending fit when layout changes. D5 distance/frustum fit, asymmetric T-WORK mapping, bezier x inversion, station/accessibility replanning, reduced motion and time validation remain covered.

No caller API, arbiter, integration, HUD, camera helper, content, CSS, manifest, economy or other owner module changed. The existing G4b tests and private G4f stage remain byte-identical. Three text/code fixtures occupy 20,043 bytes, below the 128 KiB fixture limit; images and logs are outside the repository.

## Red/green and focused checks

All evidence paths below are relative to `/Users/macstudio/hp-world-work/jobs-out/NXPb`.

| Check | Result / true exit | Evidence |
| --- | --- | --- |
| Initial regression before production edits | Named assertion `newer camera owner survives dispose exactly` fails behaviorally / 1 | base_fail.txt, base_source_sha256.txt, commands.json |
| Exact final regression file on unchanged tracked base | 34 tests: 6 pass, 28 fail / 1 | base_final_regression.tap, base_final_regression.json |
| Final candidate regression | 34 pass, 0 fail, 0 skip / 0 | regression.txt, candidate_final_regression.tap |
| Unchanged G4b HUD + geometry pair | 19 pass, 0 fail, 0 skip / 0 | focused.txt, source_review.json |
| Selected-test scope JSON | full=false, 181/1294 files / 0 | selection.json, selection.stderr.txt, selection.exit.txt |

The regression uses the real perspective camera/math and production presentation with an exact copy of foodEnvironment from G4b. It covers coherent pose takeover from either component, FOV/view independence, every in-place view field, partial/null replacement, tray-style return including original null/disabled views, lazy snapshots, up/zoom write spies, repeated disposal and equal-value writes. A host-style per-update pose writer gets zero presentation pose writes or restore across ten updates, while owned view and FOV restore.

After settling, ten stable setState/update cycles make zero setViewOffset, updateProjectionMatrix, updateMatrixWorld or Matrix4.lookAt calls. Other checks cover one aspect refit, the latest external aspect on disposal, layouts replaced between updates, root bounds changes, normal/instant transitions, station/handedness/reduced-motion changes, three viewports and cooking/coffee/tea D5 fits. Invalid and non-monotone times do not advance the camera. Owned resources/listeners dispose once.

Commands used the supplied native deadline helper: regression 180 seconds; G4b pair 300 seconds; selection JSON 120 seconds; each selector 1800 seconds. All Node tests use the unchanged tests/net register and concurrency 1 where specified. The same final regression source was run against the base and candidate. For base comparisons, only the permitted presentation file was temporarily restored from the immutable Git blob; tracked files matched the base, HEAD stayed fixed, and the candidate was restored in finally with SHA-256 verification. There was no checkout/reset of another checkout.

## Native GPU evidence

The dedicated NX65 runner owned one loopback server and launched one Chromium session through tools/qa/pw.mjs under one outer native gpulock lease:

`node "$INPUT/deadline.mjs" 900 node tools/qa/gpulock.mjs run -- node tests/v2/fixtures/nx65/run.mjs --out "$OUT"`

Exit 0; Chromium 157.0.8103.51; native arm64. Recorded renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The runner rejects software rendering and requires ANGLE/Metal. Existing selected DOM tests have their own browser sessions; those are separate from this one-session A3 capture and do not supply its GPU evidence.

Six 390×844 screenshots were captured and viewed: ordinary-cooking.png, tray-open.png, tray-restored.png, external-takeover.png, external-disposed.png and reduced-motion.png. The page imports the actual presentation, v2kit and jobs_food_look table, and exposes its real camera only in the new QA namespace. Tray return resumes ownership and disposal restores original null view. External takeover survives subsequent updates and disposal with exact camera values, projection matrix and world matrix. Reduced motion writes its destination immediately.

browser.json records eight snapshots, renderer, source and served-byte SHA-256 values, and all console/page/request errors (each zero). browser_matrix_review.json records the exact matrix comparisons. browser.txt and chromium.log retain raw execution evidence. The stage owned no HUD/food objects after cleanup; browser, child process, loopback server and temporary profile were closed/removed in finally with deadlines. The existing private G4f stage stayed untouched. No full-game, GPU performance or public-release claim is made.

## Selected runs and foreign failures

The input and required host primer scripts have identical SHA-256 (selector_sha256.txt). JSON was inspected before execution; neither full selection nor a truthy top-level reason was present. No full suite or full fallback ran.

Input primer, exit 1 (selected.txt):

`TEST_SELECT pass=2332 fail=17 files=181 ms=841169 skip=11`

Required host primer, exit 1 (host_selected.tap; the filename contains its raw spec output; host_selected.json records the actual child exit):

`TEST_SELECT pass=2330 fail=19 files=181 ms=584100 skip=11`

| File / exact failure family | Classification and evidence |
| --- | --- |
| tests/e10_hermetic_census.test.mjs — E10 every pinned Git, host or box input declares its environment contract | base: ungated host path in tests/npc5/nk1b.test.mjs; exact name/type/code/error text matches base and candidate |
| tests/sensitive_sites.test.mjs — SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base: historical js/jobs4/port/crane.js pin mismatch; exact name/type/code/error text matches |
| tests/v2/i1e_activation.test.mjs — I1e smoke timeout cleans a real detached grandchild before returning | base/env: ENOENT scandir /proc on this Mac; exact error matches |
| tests/v2/nx76_phone_fixture_ownership.test.mjs — eight NX76 cases | base/env: shared NX08 bootstrap fails before each case; its fixture uses Linux box helper/browser paths. All eight exact names and normalized error text match |
| tests/pages/build_pages.test.mjs — HEAD release-plan assertion and guarded dry-run expected-exit assertion | base: both exact errors match; release-plan refusal is inherited |
| tests/pages/glb_parts.test.mjs — HEAD OVERSIZE release-plan assertion | base: exact error matches |
| tests/v2/g17b_cups_tab_dom.test.mjs — G17bF DOM parent and 390/1280 px day/night cases | base/flaky: all four named viewport cases fail on base. SVG use-element measurements and the number/position of failed subtests vary; full error text is not identical. Raw base/candidate diagnostics are retained |
| tests/pages/glb_parts.test.mjs — buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần | unclassified host-only intermittent failure: builder command used a deleted foreign dispatch-base path; absent from the initial selected run and all base/candidate follow-ups |
| tests/pages/nx17_text_context.test.mjs — NX17 selected commit A and B own catalogues; dirty source and catalogues cannot change either plan; NX17 line hash exceptions stay exact, stale, scoped and shrink-only | two unclassified host-only intermittent failures with the same deleted foreign dispatch-base error; base/candidate follow-ups pass |

base_comparison.json records the clean tracked base, immutable HEAD, candidate restoration and all real exits. base_selected_failures_0/1/2.tap and candidate_selected_failures_0/1/2.tap retain grouped checks using the selector's group preloads/concurrency. foreign_comparison.json records 14 identical failure texts and the remaining SVG differences; it intentionally does not claim full equality. It lists every exact NX76 name. The G17 parent is variable because its subtests are variable.

The host-only three cases referenced `jobs-out/NXJcc/private/dispatch-base`, which was not a Git repository. No file in that foreign path was read or changed by this job. A current builder-root probe returned this job's correct worktree. The three exact cases passed in a fixed three-run base probe and fixed three-run candidate probe, in addition to passing their grouped follow-ups (pages_probe.json and base/candidate_pages_probe_0/1/2.tap). These passing probes do not establish a failing same-base reproduction, so those failures remain unclassified under A4 rather than being relabelled base/env. No foreign code/test was changed and no passing result erases either selected-run log.

The Linux /proc failure kept the first selected test module open after its assertion failed. Only identity-checked descendants of that owned test process were terminated, allowing the original selector to finish. Subsequent comparison runners applied bounded cleanup after the same error. selected_i1e_cleanup.json and the grouped run JSON files retain the process ownership/signals; cleanup_review.json checks no matching owned process identity remains. This cleanup does not convert that test to PASS.

## Contracts, scope and final review

The supplied checker passes all 10 REQUIRES and both Provides, unchanged export/signature, the six-file write allowlist, and strict changed-code brand scans. The merge-log gate is a host admission/precheck responsibility, as explicitly printed by the supplied checker; no host log is invented in this report.

The runtime brand scan reports 0 hits, 77 allowed and 0 stale. Final changed-file/prose results, diff/stat, fixture-byte audit and status are saved in contracts.txt, brand.txt, diff_stat.txt, scope_review.json and status_before_commit.txt. The hardware vendor words in the required renderer quote are explained individually in self_review.md; no runtime brand content was added. Existing encoded-literal diagnostics are scanner inventory.

self_review.md maps A1–A5 and Provides to actual commands, exits and evidence. A1/A2/A3 and the implementation checks pass. A4 is not fully satisfied because the three intermittent Pages failures lack failing same-base evidence; variable SVG diagnostics are also retained without an equality claim. A5 and Provides pass. The completed code is committed on this job's branch; OUT/commit.txt records its identity. No push, deployment, install/download, release, production server restart or child-agent work occurred. No credential/auth-home access occurred. Cleanup and the final clean worktree status are recorded outside the repository.

## Append-ready lessons

- A camera value lease must be reversible: temporary tray ownership can return the presentation's saved view. Derive current ownership from the last written values, rather than permanently retiring a mismatched unit.
- Treat position and quaternion as one pose. Restore FOV and view independently; aspect changes while view is owned are resize/refit signals, and view restoration must carry the latest observed host aspect.
- HUD setState/resize can replace layout between updates. Cache numeric fit inputs and settle completed pose transitions to avoid repeated projection and lookAt work.
- The main camera writes pose every frame, while food updates arrive through the one-second jobs sampler and job input. The presentation must suspend its pose writes after external takeover. The ten-update host-writer regression records that behavior; integration arbitration requires a separate owner change and was outside this task.
- Linux /proc and box-only QA fixtures need native platform support. Preserve their base/environment evidence and child cleanup without weakening their assertions or treating them as food-camera regressions.

STATUS: NO-GO: three intermittent Pages failures lack failing same-base evidence; SVG parity remains variable
