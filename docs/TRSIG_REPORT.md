# TRSIGFUFU — stable CITYX sidecar and verified driver frames

Pinned base: `2d17603bd4b81b83f7f41777b71cb845db30990b` (post-TRSIGFU). Branch: `mac/TRSIGFUFU`. Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU`. Host: macOS arm64, Node 24.22.2. No install, external network, fetch, push, deploy, release or child agents.

The source-content preconditions pass: `shots_regression.mjs` exists, `shots.mjs` contains `driver-near`, and KNOWLEDGE contains TRSIGFU. The local noibo ref is not used. Original attachments remain read-only; hashes and frozen production source checks are in E/preconditions.json.

## Sidecar float contract and Windows paths

The generator's wire version 2 rounds geometric metadata to ten decimal places before hashing and serialization, retaining exact Float32 values, graph storage, and authoritative plan timings. Geometric plan context (coordination coordinates/distance and corridor origin) is normalized separately from timing. Graph source arclength and junction metadata are normalized before dependent sidecar calculations so validation reconstructs the same inputs. The validator rejects noncanonical float payloads. Gzip still pins MTIME=0, level 9 and OS=255.

The independent oracle retains strict equality; public metadata expectations use the specified decimal representation, without tolerance assertions. Every graph field and node, Float32 array byte, elevated edgeY result and plan timing remains checked exactly. The two derived probe-coordinate expectations use that same wire representation. The scratch-output path uses `fileURLToPath`; E5a uses native-safe URL inputs and no file-URL pathname remains in the test.

The reported ARM `26.71043655769337` and Windows x64 `26.710436557693374` both serialize to exactly `26.7104365577`. Native ARM generation, repeat generation, and a complete regeneration with the precise reviewed Windows value injected at the roadnet output boundary produce byte-identical gzip. E/x64-oracle.mjs observes four replacements; no production JS file is modified. The full 11-test sidecar file passes with this x64-value replay as well as on ordinary Mac execution. E/x64-value-replay.json, E/x64-value-replay.log and E/cityx-x64-value.tap retain the proof. This is a replay of the verified x64 discrepancy, not native Windows/x64 execution; native x64 remains a CI check.

The committed sidecar SHA-256 is `43edd5ca1d4267b3944d2fa1dbc8d506644eea0142989a3e719119eb0b392dcf`. E/generate-ship.log and E/generate-repeat.log retain source/raw input hashes and sizes. Only the project generator writes the sidecar; no cell or manifest is edited.

## Explicit 26/29 signal contract

This task adopts the review's documented-gap option. Cloning drops non-enumerable `OSM_SIGNALS.owner`; the sidecar deliberately retains 26 core signal junctions and direct runtime has 29. The new Node regression pins the counts and verifies that exactly the three OWNER_SIGNALS junctions are absent. No owner authorization is invented or silently inherited. Integrating the owner evidence later must pass OWNER_SIGNALS explicitly through generator and oracle and include it in the input hash; full cell-data ownership and its existing input hash remain outside this follow-up.

The inherited cell geometry mismatch remains **148,693 manifest vs 148,707 live triangles**. Across all thirteen `tests/cityx*.test.mjs` files, pinned base and final each have **86 pass / 1 fail**, with the same `tests/cityx_data.test.mjs` triangle assertion. E/cityx-comparison.json records the match. The licensed original Overture CSV and a full cell/manifest rebuild remain a separate data-owner task. No assertion or cell snapshot is patched.

## Authoritative native evidence

The authoritative directory for this job is the existing absolute path **`/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU/verified`**. Earlier references to TRSIGFU's missing verified directory are superseded. E/verified/final-shots.json and E/verified/final-contact.html index twelve original-resolution frames over four boots, and E/shots-native.log retains GPU and sightline diagnostics. Frames use leased Apple Metal GPU, serial headless browsers and ephemeral loopback ports. External requests are blocked.

Host copy (review 14/11): the four near frames are saved on the host as `C:/Users/Admin/hp-world-work/jobs-out/TRSIGFUFU/owner/{t3-12,t3-21,t1-21}-driver-near.png` (+ `t3-12-driver-25m-entry682-still-occluded.png`); the Mac path above stays the authoritative original.

The four requested driver-near frames use the neighbouring approach at the same junction (runtime entry 868), 8 m upstream of its actual stop stripe and 0.5 m into the approaching half of the road from its centre. Both complete vehicle housings are clear in all four images; upper and repeater active discs each have 5/5 clear rays. The original approach (entry 682) remains the 12/25 m obstruction diagnostic, not a claimed placement fix:

| Mode | Real PNG path |
| --- | --- |
| T3 day | `/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU/verified/shots/final-t3-12-j4-driver-near.png` |
| T3 night | `/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU/verified/shots/final-t3-21-j4-driver-near.png` |
| T1 day | `/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU/verified/shots/final-t1-12-j4-driver-near.png` |
| T1 night | `/Users/macstudio/hp-world-work/jobs-out/TRSIGFUFU/verified/shots/final-t1-21-j4-driver-near.png` |

Before every screenshot the runner verifies coach enabled=false, lessonPaused=true and both coach/lesson elements invisible. It waits for the resident lesson control, disables the pointer coach, pauses the independent lesson through Later and applies a QA stylesheet. The record includes UI state, camera eye/look, pole entry, phase, tier/GPU, and upper/repeater visibility. Native visual review, all PNG hashes and the 12/25 m blocker table are recorded in E/visual-review.json. Both upper and repeater heads are unobstructed in every final near image, with no lesson pill. The four native boots have zero JS errors. E/sidecar-contract.json independently verifies unchanged core/extension graph storage, Float32 array digest, plan timing/assignments and all audit counts against pinned base.

The QA runner also reports head visibility at the required 12 m (`driver-check`) and 25 m (`driver`) poses in all four modes. Five rays sample each active vehicle disc against rendered environmental triangles; zero-width inactive aspects and the shader-positioned sky are excluded. Blocker mesh and instance IDs are retained. Alpha foliage and shader displacement require PNG review as well; these diagnostics do not certify world placement clearance.

**Open handoff to TRJAM/world owners:** J(357.5,-261.1), Opera, still needs an 8–25 m driver clearance cone. Trim/relocate the interfering canopy and review the first parked SUV/van slot. Keep 12/25 m diagnostic views for day/night T1/T3. This job changes only QA camera/checks and does not change trees, parking, signal placement, traffic logic or plans. The inherited central admitted-movement/unsignalised-yield jam remains a separate TRJAM investigation; the prior 15/30-minute figures are historical TRSIGFU evidence, not rerun in this job.

## Validation and scope

New Node-only regressions pass plain and with `--import ./tests/net/register.mjs`. The new sidecar contract test fails on the pinned base artifact (wire version 1); the updated camera regression fails on the pinned runner's missing lesson-state/8 m behavior. Logs: E/base-artifact-regression.tap, E/shots-regression-red-base.log, E/sidecar-plain.tap, E/cityx-green.tap, E/shots-regression-green.log. Environmental ray coverage uses actual THREE meshes with a controlled canopy blocker and checks that hiding it restores visibility.

The required pinned-base selector finished with 154/1720 selected, full=false; one Darwin-only file is skipped explicitly and 153 files execute. No full suite ran. Existing browser-capable selected tests used their headless runners; the new tests are Node-only. TEST_SELECT_DARWIN_SKIP is base/env.

```text
TEST_SELECT pass=1547 fail=64 files=153 ms=2104592 skip=27
```

All 64 failures match pinned base across 20 files, retaining error code/message, actual/expected/operator and nested cause; only checkout roots and TAP/spec timing fields are normalized. The final sidecar and camera adjustments also pass the focused tests on final source. E/TRSIGFUFU_REPORT.md has the per-file table, E/regression-comparison.json and E/replays/ retain the proof, and E/selection-coverage.json records the final selection and five executed groups. The two failing Pages cases were replayed without repeating unrelated heavy memory tests. Base uses the already supplied worktree server modules via a local symlink, without installation.

J9 and NX78 were additionally compared as CITYX-named files: 22 pass / 1 identical base/env failure on both trees (missing Linux prlimit). The selected I1e cleanup failure left two owned fixture processes alive; both were closed only after live ancestry, PID/start identity and worktree cwd verification, retaining the failed test. E/selector-owned-processes.json, E/selector-owned-cleanup.json and E/replays/owned-cleanup-*.json contain the proof. No other job was signalled.

Scope: generator float serialization; regenerated traffic sidecar; native path conversion and exact wire expectations in the existing sidecar oracle; QA capture, environmental visibility and Node regressions under tools/qa/trsig; this report; append-only KNOWLEDGE. Production js/traffic*.js, signal_plan*.js, roadnet.js, roadmarks.js and text/build scanners remain byte-identical to the pinned base.

Incidental: none.

STATUS: GO
