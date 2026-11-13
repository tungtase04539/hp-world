# TRSIGFU — Mac follow-up of TRSIG

Regenerated the CITYX traffic sidecar, extended QA captures past the parked SUV, and investigated the inherited Opera congestion without changing production traffic or plan code. The disposition below concerns this scoped Mac follow-up; the inherited congestion remains a TRJAM item.

- Pinned Git BASE: `35f7005f8ab3305ea7126ab2e4c3a51d706ba183` (post-TRSIG). Branch: `mac/TRSIGFU`. No comparison uses the local noibo ref.
- Code commit: `a25147e186056349d97854fbf639246338381220`. The report-only commit follows it; its SHA is recorded externally in `commits.json`.
- Evidence E: `/Users/macstudio/hp-world-work/jobs-out/TRSIGFU`. This report is identical to `E/TRSIGFU_REPORT.md`.
- Host: macOS arm64, Node 24.22.2. No install, network fetch, push, deploy, release or child agents.
- Preconditions are source content and SHA-256 evidence in `preconditions.json`: all 17 frozen production/generator/observer files are byte-identical to BASE; the existing palette walk uses `fileURLToPath(root)` imported from `node:url`. `KNOWLEDGE.md` preserves its entire BASE prefix and appends one section. MAC_ATTACH inputs were read only and hashed there.

## Signal acceptance and fails-on-base regression

`node --test tests/net/trsig_signals.test.mjs`: **9 pass, 0 fail, 0 skip**. The preload run of trsig_signals + traffic_heads + traffic_cd9_signals: **17 pass, 0 fail, 0 skip**. Both runs include the new Node-only QA regression. Existing geometry checks still exercise 29,960 pedestrian-driver rays and 6,420 vehicle-driver poses; traffic_heads checks 83 poles × 200 times.

The same new regression, pointed at the unmodified pinned `basewt/tools/qa/trsig/shots.mjs`, fails with the assertion `disable the coach before world boot` (`undefined !== off`); it passes on the final runner. It executes the actual runner with in-memory page/server/file-output boundaries and the real roadnet/THREE camera calculations, verifying all 56 original frames plus four 12 m lane frames, coach disable/pause and overlay suppression. Evidence: `shots-regression-red-base.tap`, `shots-regression-green.tap`, `signals-plain.tap`, `signals-preload.tap`. There is no browser in this new test.

Task 1 was already fixed in file content on dispatch; the existing palette test passes on Mac. An explicit Windows drive + escaped-space URL check returns `C:\Users\QA signal\hp-world\js\` using `fileURLToPath(url,{windows:true})` (`plan-audit.json`). **Native Windows execution was unavailable in this Mac lane and is not claimed.** The three native Windows test commands remain a Windows/CI verification item.

## CITYX regeneration and remaining cell-data scope

Used the unchanged project generator, never hand-edited gzip JSON or a manifest:

```sh
node tools/gen_cityx_traffic.mjs --out "$E/traffic-candidate.json.gz"
node tools/gen_cityx_traffic.mjs --out "$E/traffic-repeat.json.gz"
```

Both outputs and the committed sidecar match byte-for-byte: SHA-256 `efa6ace13ab88a8db59c407c06343c94b19e0fd5abd39ce12ea4fefc92428574`, 2,178,526 bytes. Generator source and all original cell/raw-input hashes remain unchanged. Regenerated provenance updates js/bridges.js, js/roadmarks.js and js/roadnet.js; bridges had also changed by this dispatch. `tests/cityx_traffic_data.test.mjs` now passes **11/11**, including E5a, actual source provenance and the negative validator cases. The inherited ARM strict-float mismatch also clears after native regeneration. Exact floating-point serialization is platform-dependent, so this Mac result does not assert a Windows/Linux strict-float pass. Evidence: `cityx-final.tap`, `cityx-regeneration.json`, `cityx-generate.json`, `cityx-repeat.json`.

`tests/cityx_data.test.mjs` remains **3 pass / 1 fail**, identically on pinned BASE: retained core triangles are **148,707 live vs 148,693 in the existing cell manifest**. `cityxInputsHash()` still equals the manifest pin `295bb68ac535c1545bca3fd3f9a6fe6cbc345b30bb28e3d702730bc17929b8ad`; this is a geometry-count failure, not a remaining sidecar provenance failure. A complete cell/manifest regeneration is outside the sidecar-only scope and requires the original 80,994-row licensed Overture CSV (SHA-256 `83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`). It is not in the supplied attachments or tracked checkout, and network fetches are forbidden. No assertion, cell or manifest was patched. Evidence: `baseline-acceptance.tap`, `cityx-final.tap`, `cityx-cell-blocker.json`.

`cloneDeps` drops non-enumerable `OSM_SIGNALS.owner`, so the unchanged CITYX sidecar contract still has **26 core signals**, while runtime direct callers have **29**. The cell input hash likewise omits this property. A future CITYX integration must pass `OWNER_SIGNALS` explicitly through generator and independent oracle, and hash it; those generator/oracle edits are outside this job. This limitation is documented rather than silently changing frozen CITYX semantics.

## Central T1 jam replay and TRJAM handoff

Ran the unchanged observer with `--assert`, 15/30 minutes at -5,72 and 15 minutes at 0,0, T1, seeds 1–3, maximum two CPU workers, with `--junctions` spatial diagnostics. All 18 cells were measured. BASE is the pinned post-TRSIG source tree; base/final numeric outcomes match. Observer failures are retained even when the relative comparison passes. Each row averages seeds; stuck and >150 are sums.

| Centre | Minutes | Cross BASE → final | Stopped % BASE → final | Stuck sum | >150 sum | Wait mean s | Wait p90 s | Relative gate |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| -5,72 | 15 | 1058.333 → 1058.333 | 14.234 → 14.234 | 61 → 61 | 55 → 55 | 19.3 → 19.3 | 36.533 → 36.533 | PASS |
| -5,72 | 30 | 1973.667 → 1973.667 | 20.796 → 20.796 | 68 → 68 | 63 → 63 | 19.2 → 19.2 | 35.7 → 35.7 | PASS |
| 0,0 | 15 | 1261 → 1261 | 0 → 0 | 1 → 1 | 0 → 0 | 17.2 → 17.2 | 33.433 → 33.433 | PASS |

These exactly reproduce the former TRSIG final values; they do not claim the old pre-TRSIG jam gates have been repaired. At -5,72, seeds 1/2 have zero stuck episodes and seed 3 supplies all 61/68 episodes and 55/63 >150 episodes. At 0,0 the inherited mean/p90 remain 17.2/33.433 s. Evidence: `ab.json`, `jams/*.json`, `jam-central.log`.

The roadnet-side investigation found no inbound arm without service and no outbound pole to remove. All seven owner-controlled entries get green every cycle through unchanged `buildSignalPlans` inputs:

| Owner junction | Cycle | Phase green windows | Inbound controls |
| --- | --- | --- | --- |
| (36.2893,-101.9315) | 72 s | phase 0: [0,42); phase 1: [47,67) | 50 → 0, 56/61 → 1 |
| (41,59) | 84 s | phase 0: [0,37); phase 1: [42,79) | 600 → 0, 54 → 1 |
| (-39.2004,-4.2403) | 72 s | phase 0: [0,39); phase 1: [44,67) | 638 → 0, 160 → 1 |

Green windows above are plan-local; offsets are recorded in `plan-audit.json` and unchanged. The ring nodes each have two legal inbound arms in separate phases. The opposite arms at the southern hotspot share phase 1. In the seed-3 30-minute run, 65/68 episodes attribute to (36.3,-101.9), one to (41,59), none to (-39.2,-4.2), and two to an unsignalised merge. Hotspot approaches receive 1,050/500/500 s green yet 821/470.8/0.3 s held; conflict holds dominate. Vehicles 360 and 307 are already `passed=true`, retain active movements, and remain stationary 1,686/1,639.7 s. Vehicle 154 is at the start of edge 30, still owns a movement from the owner junction, and is held by `unsigYield`. These observations support an admitted-movement/unsignalised-yield interaction, not evidence for deleting a required inbound head or retiming an otherwise served arm. No safe roadnet placement/phase-grouping fix was established, so no production change is applied. Evidence: `plan-audit.json` and full spatial snapshots in `jams/final_c0_t1_s3_m30.json`.

A separately labelled controlled input ablation passes `OWNER_SIGNALS=[]` into the unchanged roadnet body, without editing any production file or buildSignalPlans. It is **not Git BASE**. Seed 3 at -5,72 then has stuck/>150 = 0/0 at both durations (vs owner-on 61/55 and 68/63), corroborating that the new signals trigger this trajectory. Hook source/effective hashes and exact input statement are recorded in `owner-off/*-hook.json`; results are in `owner-off-summary.json`. **TRJAM should use post-TRSIG pinned BASE**, retain the owner evidence and reproduce seed 3 with --junctions. Signal timing, traffic/controller/movement/plan modules remain untouched.

## Two extra far-centre seeds

At (260,450), T3, ran seeds 4 and 5 at 15 and 30 minutes on pinned BASE and final: all eight cells measured, each matched pair identical. Stuck sums are **4 → 4** (15 min) and **5 → 5** (30 min), with no >150 episodes. `far/ab.json` and `jam-far.log` retain all official --assert outcomes.

For context on the older pre/post signal difference, also ran the same two seeds with the explicitly labelled owner-off input ablation:

| Seed | Minutes | Stuck owner-off → owner-on | >150 | Cross owner-off → owner-on |
| --- | --- | --- | --- | --- |
| 4 | 15 | 3 → 0 | 0 → 0 | 1107 → 1074 |
| 4 | 30 | 3 → 1 | 0 → 0 | 2221 → 2154 |
| 5 | 15 | 2 → 4 | 0 → 0 | 1089 → 1074 |
| 5 | 30 | 13 → 4 | 0 → 0 | 2184 → 2153 |

The extra-seed aggregate reverses the earlier 4→12 / 7→27 increase: it is **5→4 / 16→5**, without >150 events. This supports seed-sensitive simulation trajectories rather than a consistently worsening far-centre stall count; two seeds do not establish a statistical noise bound. The same ablation has mean per-seed p90 wait 41.35→47.05 s at 15 minutes and 40.65→46.1 s at 30 minutes, exceeding the old +5 s comparison by 0.7/0.45 s. It therefore does not clear every congestion gate. Do not relabel the owner-off experiment as pinned BASE or discard its remaining official observer failures.

## Native QA frames

Latest capture directory: `verified/`. Recorded 60 frames across 4 boots; metadata gate PASS. Real GPU: ANGLE Metal / Apple M5 Ultra, through gpulock, serial browsers and ephemeral loopback ports. There is no D3D11 or SwiftShader GPU claim.

Kept the 56 original views and added J(357.5,-261.1) driver-near views 12 m upstream of its actual stop stripe in the approaching lane, day/night T3/T1. The SUV stays below the visible vehicle repeater; canopy still partly obscures the upper head, so these frames demonstrate the usable repeater rather than claiming all environmental occlusion is absent. The first native capture exposed the independent resident lesson pill despite the pointer coach being off. The final runner waits for resident initialization, explicitly disables the coach, pauses the lesson, and suppresses both overlays through a QA-only stylesheet; every boot records enabled=false and visible=false. This avoids relying on a storage flag as visual proof. Original failed/earlier captures remain under E and `clean/`; authoritative final evidence is `verified/final-shots.json`, `verified/shots/`, `shots-verified-native.log` and `visual-review.json`.

## Selected regression and scope

Selection: 152/1712, full=false. No full suite was run. Existing browser-driven tests selected by the selector run headless as selected; only the new regression is Node-only. The command uses the required pinned base and a per-test timeout:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 35f7005f8ab3305ea7126ab2e4c3a51d706ba183 --run --test-timeout 90000 --concurrency 1
```

```text
TEST_SELECT pass=1474 fail=70 files=151 ms=2612186 skip=27
TEST_SELECT pass=54 fail=0 files=1 ms=40739
```

The primary command selected 151 files. Rewriting this existing report added only tests/v2/nx48_asset_manifest.test.mjs to the final selection; that one-file delta ran through the same selector runTests API and passed 54/54. `selection-coverage.json` proves the union covers all 152 final selected files, with no full-suite expansion.

The primary 70 failures include two NX112 clean-source guard failures: `git diff HEAD -- server/src js/shared content` returned the 30-byte sidecar pathname while regeneration was uncommitted. Pinned BASE passes this file. After code commit a25147e186056349d97854fbf639246338381220, the complete NX112 file passes **6/6**, with the original source-digest guard intact. `precommit-nx112/` retains the original failures and `replay-nx112-clean.log` plus `replays/final-server_test_nx112_u18_cohort.test.js.log` retain the successful clean-commit replay. All remaining replayed failure events match BASE. The selected run also records the owner-checked closures of dangling FIX2FU/I1e Linux cleanup fixtures; those orchestration outcomes remain in the original log and are not recounted as passing tests. No failed case is labelled pass from the original selected run.

24 files replayed as matched base/final pairs: 5 base/env, 18 base/inherited, 1 pass/pass, 0 changed-failure. Every remaining compared failure matches pinned BASE; 0 new failure cases. 3 distinct CITYX failure titles resolve (also visible through NX78 imports).

| Compared file | Classification | BASE failures | Final failures |
| --- | --- | --- | --- |
| server/test/nx112_u18_cohort.test.js | pass/pass | 0 | 0 |
| tests/cityx_data.test.mjs | base/inherited | 1 | 1 |
| tests/e10_hermetic_census.test.mjs | base/inherited | 1 | 1 |
| tests/fix2fu_watchdog.test.mjs | base/env | 3 | 3 |
| tests/gfx_ao1a_bake.test.mjs | base/inherited | 1 | 1 |
| tests/net/nx79_road_scope_lifetime.test.mjs | base/inherited | 1 | 1 |
| tests/net/traffic_cd12c_mapdata_scope.test.mjs | base/inherited | 2 | 2 |
| tests/net/traffic_cd12c_ref42_stop.test.mjs | base/inherited | 1 | 1 |
| tests/net/traffic_cd12r_c_ref42.test.mjs | base/inherited | 1 | 1 |
| tests/net/traffic_cd5.test.mjs | base/inherited | 1 | 1 |
| tests/net/traffic_cd9_ring.test.mjs | base/inherited | 1 | 1 |
| tests/nx78_cityx_fixture_isolation.test.mjs | base/env | 4 | 1 |
| tests/nx86_mackit_negative_fixture.test.mjs | base/inherited | 4 | 4 |
| tests/pages/build_pages.test.mjs | base/inherited | 2 | 2 |
| tests/ring_a_ne.test.mjs | base/inherited | 1 | 1 |
| tests/ring_a_sw.test.mjs | base/inherited | 1 | 1 |
| tests/ring_surface.test.mjs | base/inherited | 1 | 1 |
| tests/v2/g3a_isolation.test.mjs | base/inherited | 1 | 1 |
| tests/v2/g3c_isolation.test.mjs | base/inherited | 1 | 1 |
| tests/v2/g4d_isolation.test.mjs | base/inherited | 1 | 1 |
| tests/v2/i1e_activation.test.mjs | base/env | 1 | 1 |
| tests/v2/nx07_migration_scope.test.mjs | base/env | 2 | 2 |
| tests/v2/nx21_port_isolation.test.mjs | base/inherited | 36 | 36 |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | 4 | 4 |

`regression-comparison.json` and `replays/*` retain failure titles, errors, actual/expected values and unchanged test-source hashes. Only checkout/TMPDIR roots and nested TAP/spec duration fields are normalized. The heavy Pages replay selects only its two failed cases; it does not repeat unrelated memory tests. base/env denotes platform/path/tool failures; base/inherited denotes other existing failing checks. Neither category is used to excuse a new failing assertion. The tracked-script hygiene gate was repeated after adding the new helper to Git and passed 87/87 (`script-hygiene-postcommit.tap`); no census allowance edit was needed.

The existing FIX2FU watchdog fails on missing `/proc` after spawning an endless fixture and retains its event loop. The selected run recorded those failures; cleanup only signalled the verified owned descendant/fixture PIDs, after checking current ancestry and worktree cwd. Evidence: `selector-owned-processes.json`, `selector-owned-cleanup.json`. No other job was signalled. Missing Linux paths/tools/fixtures and inherited frozen-scope failures are classified against the pinned BASE, never assumed away.

Six FIX2FU fixture processes became reparented before cleanup: **15461, 37513, 37523, 37532, 51700, 51712**. Their exact start times, commands and cwd are preserved in `orphan-fixtures-review.json`. Because live ancestry could not be verified, an owner exception was requested and no signals were sent to these six. All six were subsequently observed absent; the request became unnecessary and no exception was used. `orphan-fixtures-final-check.json` and `orphan-resolution.json` record this observation without attributing their exit. The disposable pinned base checkout was removed after the replay processes finished; its runner and original sidecar were preserved as `pinned-shots.mjs` and `traffic-base.json.gz` (`basewt-cleanup.json`).

Changed scope: tests/net/trsig_signals.test.mjs; tools/qa/trsig/{shots,shots_regression,jam_ab,gpu_gates,README}; regenerated content/cityx/traffic.json.gz using its own existing generator; docs/TRSIG_REPORT.md; one appended KNOWLEDGE.md section. The generated sidecar is the explicitly authorized CITYX regeneration. No js/traffic*.js, signal_plan*.js, roadnet.js, roadmarks.js, frozen assertion, text scanner or build tool was changed.

Incidental: none. Frozen source hashes, append-only knowledge evidence and attachments are in `preconditions.json`. Remaining external work is TRJAM movement investigation, full CITYX cell-data ownership/CSV integration, and native Windows validation. These are reported limits, not release/deploy approval.

STATUS: GO
