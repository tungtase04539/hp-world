# GBG3A — host history attribution (11 November 2026)

Job base: `be619be7265ce107524cb4ee895279c330269e7e` on the runner-created `fix/GBG3A` worktree. Evidence root: `C:\Users\Admin\hp-world-work\jobs-out\GBG3A/`. This is an attribution/measurement job; native ON admission remains open and owned by XB5b street-planner work.

The historical bracket is pristine BASE `433f29fb31f08504640c06474356f834e1619163` through candidate `dca77711e1e69b6be718d6d58dff08bdc3a9f11c`: 55 commits, 19 first-parent merges. Every first-parent point has ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec`; no pin changes. History and own-job intent excerpts are in history.json/log. Initial free disk was 127.46 GiB (setup.json), above the 15 GB requirement.

## Method and resource window

Each needed code tree is a cached complete git archive under trees/<sha12>, with assets_lite independently archived from that revision's ASSETS_SHA under assets/<sha>. No checkout or download is used. The same five-line GBG3 audio repair is extracted with `git diff 417ff3d799^1 417ff3d799 -- js/audio.js js/audio_files.js` and checked/applied to every export. SHA-256: `b1e0c209b0ffcbeeaf8d7f2138ef282ef4b699108b4ed1b4862c12a77806fc11`. A failed apply is fatal; none occurred. exports.jsonl, asset-exports.jsonl and .gbg3a-export.json retain revision/pin/patch evidence.

The AA_PRELOAD module is extracted unchanged from docs/GBG1_REPORT.md:256–301 into fixed-final.mjs, SHA-256 `d13b93f000d41b626c186ff5632aa0949ac3aeff28e08ecc9697ef3b2ad21a20`. A separate winpaths.mjs changes exactly once each the software executablePath and software Playwright import in memory. GBG1_AA_HASH_FILE records original/transformed SHA-256 for both layers in every run's qa-hashes.json. Windows --import arguments use file:/// URLs. Probe source is unchanged. The initial tar and absolute-URL setup errors happened before Chrome launched; setup-tar-failure.log and setup-preload-url-failure.json remain separate from measured runs.

Probe command (driver supplies absolute exported paths and per-run hash file):

`GBG1_AA_HASH_FILE=<run>/qa-hashes.json CHROME_PATH=<stable> node --import <E>/fixed-final.mjs --import <E>/winpaths.mjs tools/qa/gfx/xb2ch_probe.mjs --base <tree> --asset-root <assets> --tier 3 --atomic-camera --settled --stable-frames 6 --frames 8 --out <run>`

Reduced checks append `--scenes C1 --conditions day`. No gfx2 or --gpu flag is supplied; software runs must report SwiftShader, otherwise invalid. All actual commands and per-run wall times are in commands.jsonl and measurements.jsonl; each capture keeps result.json, behavior.json.gz, probe.log, qa-hashes.json and measurement.json. The evaluator serializes browsers and waits before each probe/named test for the prescribed live, recent QUIET request and any existing browser. It never edits QUIET or stops foreign processes. At this report snapshot, logged availability waits total **190.09 minutes** (quiet-waits.jsonl, quiet-summary.json), elapsed T+279.9. New runs stop at T+265. Cached dependencies are installed offline only under E; dependency junctions and versions are in dependencies.json.

The original endpoint wrapper's own timeout would have expired during the resource wait. With all four full trials complete and no probe child active, only its waiting Node process was stopped, then resume-reduced.mjs resumed the outstanding checks. The four saved full-run records were preserved byte-for-byte; orchestration-resume.json, orchestration-stop.log and endpoints-before-orchestration-resume.json document this orchestration-only change. The recipe and job cutoffs remain unchanged.

An interior d3dba111c0e4 capture exited 0 but failed the global post-close check (eight Chrome processes observed). A later recapture was stopped incomplete by a monitor false positive: one known browser plus a fresh unclassified child, rather than an established second browser. Both remain excluded from the admitted measurements and resumable hash log; invalid-runs.json and their original result/probe logs retain them. The monitor was corrected to cache known process types by PID/parent/creation and distinguish browser roots from children, retaining unknown-process observations (browser-guard-correction.json). The resumed evaluator and capture recipe are unchanged. A separate host monitor stops only this job's capture if multiple browser roots are observed; browser-availability.jsonl records ownership snapshots. It never stops a foreign browser.

A third attempt was stopped when an independently owned browser root appeared during this job's capture. Only this job's probe process tree was stopped; the incomplete capture is excluded. browser-overlap-invalid.jsonl, browser-foreign-owner.json and invalid-runs.json preserve the ownership, timing and exclusion. The final recapture completed after the foreign owner exited and a 60-second browser-free interval.

## Endpoint validation

Both full captures at each endpoint pass all 16 views with no page/resource failures and a SwiftShader renderer. Same-revision six-field A/A identity passes at both endpoints. Every field exactly matches the historical GBG3 table; all six differ between endpoints. Reduced C1/day equivalence: base=true, candidate=true. Interior recipe: C1/day. Evidence: endpoints.json and the raw run directories below.

| Field | BASE full r1 = r2 | Candidate full r1 = r2 | GBG3 comparison |
| --- | --- | --- | --- |
| data.edge | 3b087301 | eec0c51c | exact historical match |
| data.edgeCover | 430e2804 | c854e667 | exact historical match |
| data.floors | e4ccfe11 | be5c6a20 | exact historical match |
| data.dead | bd14d865 | 27139099 | exact historical match |
| samples | ec0beb45 | 44b13ddd | exact historical match |
| frontEdges | f1f40664 | b99d1ac0 | exact historical match |

| Endpoint run | Views | Seconds | Evidence directory |
| --- | --- | --- | --- |
| base full 1 | 16, PASS | 323.188 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\base-full-r1 |
| base full 2 | 16, PASS | 328.647 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\base-full-r2 |
| candidate full 1 | 16, PASS | 275.799 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\candidate-full-r1 |
| candidate full 2 | 16, PASS | 253.164 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\candidate-full-r2 |
| base C1/day | 1, PASS | 47.892 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\base-reduced-r1 |
| candidate C1/day | 1, PASS | 52.681 | C:\Users\Admin\hp-world-work\jobs-out\GBG3A\runs\candidate-reduced-r1 |

## Attribution

All six first-parent transitions are c42dba626191 → 4adb2bc7ca51 (SENS1F). The exact first inner change is 6df16efe5aa8129be4f689cc00190041988886e6, owned by SENS1 and delivered by that SENS1F merge. Its parent 1f5aa89622d1 has the BASE vector; the inner commit, branch tip, later SENS1F commit and delivered merge have the candidate vector. Intended=yes follows the owning reports, including SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"). The endpoint-pruning limitation below still applies.

| Field | First-parent merge / first inner change | Job | Intended | Before → after | Evidence / limitation |
| --- | --- | --- | --- | --- | --- |
| data.edge | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | 3b087301 → eec0c51c | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.edgeCover | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | 430e2804 → c854e667 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.floors | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | e4ccfe11 → be5c6a20 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.dead | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | bd14d865 → 27139099 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| samples | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | ec0beb45 → 44b13ddd | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| frontEdges | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | f1f40664 → b99d1ac0 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |

| Field | Inner/integration commit | Before → after | Unit |
| --- | --- | --- | --- |
| data.edge | 6df16efe5aa8129be4f689cc00190041988886e6 | 3b087301 → eec0c51c | branch |
| data.edgeCover | 6df16efe5aa8129be4f689cc00190041988886e6 | 430e2804 → c854e667 | branch |
| data.floors | 6df16efe5aa8129be4f689cc00190041988886e6 | e4ccfe11 → be5c6a20 | branch |
| data.dead | 6df16efe5aa8129be4f689cc00190041988886e6 | bd14d865 → 27139099 | branch |
| samples | 6df16efe5aa8129be4f689cc00190041988886e6 | ec0beb45 → 44b13ddd | branch |
| frontEdges | 6df16efe5aa8129be4f689cc00190041988886e6 | f1f40664 → b99d1ac0 | branch |

| Evaluated revision | Recipe | Six fields in endpoint-table order | Seconds |
| --- | --- | --- | --- |
| 433f29fb31f0 | full | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 323.188 |
| 433f29fb31f0 | full | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 328.647 |
| dca77711e1e6 | full | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 275.799 |
| dca77711e1e6 | full | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 253.164 |
| 433f29fb31f0 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 47.892 |
| dca77711e1e6 | C1/day | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 52.681 |
| e4c879d0ad22 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 61.633 |
| 84e15ae708f8 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 58.825 |
| d3dba111c0e4 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 64.445 |
| c42dba626191 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 55.112 |
| 4adb2bc7ca51 | C1/day | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 57.537 |
| 1f5aa89622d1 | C1/day | 3b087301 / 430e2804 / e4ccfe11 / bd14d865 / ec0beb45 / f1f40664 | 53.858 |
| 39bf50dcc152 | C1/day | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 58.708 |
| 47a647c0ed49 | C1/day | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 57.089 |
| 6df16efe5aa8 | C1/day | eec0c51c / c854e667 / be5c6a20 / 27139099 / 44b13ddd / b99d1ac0 | 57.140 |

findChangePoints(points, evaluate) recursively splits only differing six-field endpoint segments and retains every reached adjacent change. Equal endpoint vectors prune a segment: an unseen A -> B -> A change inside that segment cannot be detected. This is documented and tested; no exhaustive-coverage claim is made for hidden reversions. attributionTable keeps both hashes and refuses a row without a commit or an explicit unresolved reason. Exact evaluated revision vectors and resumable evaluator provenance are in bisect-log.jsonl when measurement starts; changes.json preserves the first-parent and inner/integration transitions. The exported evaluator hash pins resumability.

The owning-job evidence for any measured SENS1/SENS1F change is docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric", "collider đóng cả khuôn viên"), :25 ("72 footprint giao vùng được loại khi dựng"), and docs/SENS1F_REPORT.md:8,10,12 (annex/fountain/mask behavior). Those declarations justify intended=yes only after the measured commit attribution. Source review alone does not establish an exact hash transition.

The original real-GPU OFF identity comparison spanned a changing world bracket. Recommendation only: pin a future same-world BASE to SENS1F merge 4adb2bc7ca5123d86f79e3a30e1937a0585ba7e0 when comparing original candidate dca77711e1e6. Their entire js tree object is identical (2a228fdd07bb1d019ba8d440ddede61646041a98), with the same asset pin; same-world-pin.json contains the source proof and measurement flag. This does not change a baseline, exempt a hash, or close the historical strict OFF failure/native ON gate.

## Regression rerun

P0=`c157cb180b34e496b0a4bee08023df31f22141a6` (417ff3d799^1), P1=`33c260ff426afb356253b8f88a511a07ff62c15a`, P2=`be619be7265ce107524cb4ee895279c330269e7e` with this job's allowed changes and frozen HEAD. P0/P1 are detached worktrees from the job worktree; node_modules junctions share cached job dependencies without package-manager writes. Each named file uses `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap <file>`, with an identical rerun on failure. Classification compares assertion names and exit status; raw logs preserve skips/timeouts/environment errors. No introduced failure is repaired outside the allowed ownership/40-line limit.

| Named file | P0 pass/fail/skip (seconds) | P1 | P2 | Classification / owner |
| --- | --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 2/1/0 (1.791) | 2/1/0 (2.753) | 2/1/0 (3.786) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NK1b, 43d448bda284 / bc3f235a26a6; docs/NK1b_REPORT.md:90, docs/NK1b_REPORT.md:91 |
| tests/gfx_xb2a_provides.test.mjs | 2/0/0 (0.526) | 2/0/0 (1.901) | 2/0/0 (1.217) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner AO1a, 8aa7dc02dca1 / 2add9fa1cef9; docs/AO1a_REPORT.md:30, docs/AO1a_REPORT.md:289 |
| tests/sensitive_sites.test.mjs | 8/1/0 (3.440) | 8/1/0 (5.413) | 9/0/0 (5.465) | fixed; Fails before GBG3; current tree passes.; CIFIX15 0071605a5 / 0aa16f1b9, docs/CIFIX15_REPORT.md:23,27–35 |
| tests/v2/g3a_isolation.test.mjs | 1/1/0 (3.120) | 1/1/0 (5.716) | 1/1/0 (5.867) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/g3c_isolation.test.mjs | 1/1/0 (2.875) | 1/1/0 (4.389) | 1/1/0 (4.488) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/i1d_online.test.mjs | 4/1/0 (10.496) | 4/1/0 (19.943) | 5/0/0 (21.140) | fixed; Fails before GBG3; current tree passes.; NXRc/NX76 2f84726de / b75e3c6c4, docs/NX76_REPORT.md:11,20,23 |
| tests/v2/i1e_proof.test.mjs | 0/1/0 (228.629) | 0/1/0 (126.647) | 0/1/0 (125.594) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner CIFIX2, 933466e6ed96 / 6540908d16e0; docs/CIFIX2_REPORT.md:9, docs/CIFIX2_REPORT.md:13 |
| tests/v2/nx21_port_isolation.test.mjs | 17/30/0 (107.558) | 17/30/0 (72.982) | 17/30/0 (74.701) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/nx34b_vehicle_templates.test.mjs | 50/0/0 (4.609) | 50/0/0 (8.032) | 50/0/0 (9.380) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner NX34b, c42dba626191 / 0ed26ea51a57; docs/NX34b_REPORT.md:7, docs/NX34b_REPORT.md:31 |
| tests/ai/nx15_retry_deadline.test.mjs | 69/2/0 (1.304) | 69/2/0 (2.582) | 69/2/0 (2.728) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX15, 7ee9f1e04ab1 / 6f347ad75bd0; docs/NX15_REPORT.md:5, docs/NX15_REPORT.md:37 |
| tests/v2/contracts.test.mjs | 10/1/0 (0.988) | 10/1/0 (2.382) | 10/1/0 (2.266) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX12, b9cbc5c8bd9e / ee6234803c8c; docs/NX12_REPORT.md:10, docs/NX12_REPORT.md:13 |
| tests/v2/g5f_isolation.test.mjs | 2/0/0 (0.623) | 2/0/0 (2.618) | 2/0/0 (2.633) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner G5f, 7182c6a40bf9 / d8db86390729; docs/G5f_REPORT.md:19, docs/G5f_REPORT.md:158 |
| tests/gfx_xb3_static.test.mjs | 0/1/0 (0.590) | 0/1/0 (2.494) | 0/1/0 (2.611) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner XB3B, 74cbec3090c8 / a1270d537b7e; docs/XB3_REPORT.md:557, docs/XB2cH_REPORT.md:21 |
| tests/gfx_xb4a_static.test.mjs | 2/1/0 (0.790) | 2/1/0 (2.287) | 2/1/0 (2.282) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner XB4a, 79227ada8ec7 / 3f062b349696; docs/XB4a_REPORT.md:25, docs/XB4H_REPORT.md:180 |

Per-assertion results and exact log paths: regression-combined.json and regression-summary.json. The original regressions.json and regression-tail.json remain unchanged inputs, with hashes in the combined artifact. Static history/ownership candidates are separately marked in regression-history.json; they do not substitute for P0/P1/P2 reruns.

Final audit: regression-review-audit.json verifies all 81 command/log records, all 42 file/point combinations, every TAP parser result and all 10 overlapping point/repeat groups. All comparisons agree; input snapshots remain hash-pinned and unchanged. Source-owner quotations and the measured classifications are in regression-owner-review.json/md.

The first serial wrapper stopped after observing a foreign Chrome following the second P0 I1e run. The named-browser-safety review proves all 42 point/file commands are Node-only, including NX21's guarded browser-capable helper. The remaining point runs use three concurrent Node processes, each retaining the exact single-file command and mandatory QUIET checks. The six tail files have a separate Node-only batch; any repeated actual runs remain in the merged evidence. Foreign browsers are observed, never stopped or counted as a browser launched by these tests. The original scalar browser recipe and evaluator hash remain unchanged. regression-orchestration-resume.json, regression-tail.json and named-foreign-browser-observations.jsonl record the orchestration.

I1e proof blocked without an assertion result beyond the declared 120-second test timeout. An ownership watchdog checks worker ancestry, creation time and its parent's unchanged --test-timeout=120000 before stopping only that worker tree. The first stop was late (226735 ms observed age); subsequent repeats enforce the same limit. GNU timeout 900s and all test flags remain unchanged. These are retained whole-file failures, with no assertion-level result claimed; regression-deadline-stops.jsonl and the original TAP logs contain the evidence.

The watchdog itself exited after taskkill reported an already exiting child despite terminating the owned test worker. It was resumed with a fresh ownership check; the last two I1e stops were also late (185314 and 160299 ms observed age). regression-watchdog-errors.jsonl records the remaining-worker check. All six I1e failures remain in the evidence. NX21 has an identical failing P0 repeat; its P1/P2 first runs started before T+265 and finished after that cutoff, so no further repeat was started. No assertion changed across the available identical reruns. The final named-file classification is nine pre-existing failures, two fixed files and three passing files; no introduced or later failure was measured.

## Selected tests and implementation verification

Command: `timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --merge-base --concurrency 1 --test-timeout 120000`. Literal result:

`TEST_SELECT pass=330 fail=51 files=40 ms=1073127 skip=13`

TEST_SELECT_INFO base=be619be7265ce107524cb4ee895279c330269e7e changed=5 selected=40/1313 full=no graph_ms=794 parsed=4141 reparsed=0

Exit 1, 1074.359 seconds. The selector's merge base is exactly the pinned job-start base be619be7265ce107524cb4ee895279c330269e7e; noibo advanced after dispatch, so --merge-base prevents unrelated later commits from expanding this job's scope. The plan is full=false and includes the new test. Normal inherited browser variables remain unset; the optional E9 font capture uses its existing unavailable-host skip. No skip condition, assertion, threshold or runtime code was changed. Browser-path inspection is saved in selected-browser-safety.md.

Failing files: tests/e10_hermetic_census.test.mjs, tests/gfx_ktx2.test.mjs, tests/net/nx79_road_scope_lifetime.test.mjs, tests/nx87_overlap_fixture_contract.test.mjs, tests/pages/build_pages.test.mjs, tests/v2/g3a_isolation.test.mjs, tests/v2/g3c_isolation.test.mjs, tests/v2/i1e_activation.test.mjs, tests/v2/nx07_migration_scope.test.mjs, tests/v2/nx21_port_isolation.test.mjs, tests/v2/nx75_migration_fixture_lifetime.test.mjs, tests/voice_qa/contracts.test.mjs. Base comparisons and assertion classifications: selector-base-summary.json.

| Selected failing file | Measured classification | Base r1 / r2 pass-fail-skip (seconds) | Source owner |
| --- | --- | --- | --- |
| tests/gfx_ktx2.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 13-1-0 (5.542) / 13-1-0 (4.618) | X0eF; ccbbbe2142dc9fc433c49805e858867799738e26 / 9a44fe3a50 |
| tests/net/nx79_road_scope_lifetime.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 0-1-0 (14.064) / 0-1-0 (15.857) | NXSa / NX79; 6265735e6f7180a24c624629ea4f561589e9367e / 39f11cbd73e6125ff4539f7d30080287a6db0be0 |
| tests/nx87_overlap_fixture_contract.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 2-5-0 (2.969) / 2-5-0 (2.385) | NXTd / NX87, integrated by NXTdF; 98b3f2c254348590f4439e34e514a05e039046a0 / fc3a604413495d344d8a1b6784aed9086ca26cce |
| tests/pages/build_pages.test.mjs | PRE-EXISTING against job base: whole-file deadline failure reproduced twice | 0-1-0 (122.463) / 0-1-0 (129.239) | Pages build owner; NX17F is the latest test edit, not a measured timeout-introducing commit; 41dec321ea2a782c9d62386cda6199cec8ccaf29 / 3461fdffe146356ececf5dd12dee04c68de27751 |
| tests/v2/i1e_activation.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 10-1-0 (121.913) / 10-1-0 (121.810) | I1e / I1eFUF; ea485959152084bd7e03b16e36da1f2f15a13bd3 / 099347b46d |
| tests/v2/nx07_migration_scope.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 1-2-0 (29.615) / 1-2-0 (31.527) | NXRb / NXRbF, NX75 fixture owner; 12e0ece4b7fd570a482254bb12700ad75aa8f8d3 / 770ec61f4f46d9acb42ba6ea540b820005ba7ad4 |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 1-5-0 (37.645) / 1-5-0 (37.332) | NXRbF / NX75; 12e0ece4b7fd570a482254bb12700ad75aa8f8d3 / 770ec61f4f46d9acb42ba6ea540b820005ba7ad4 |
| tests/voice_qa/contracts.test.mjs | PRE-EXISTING against job base: same failing assertion names on both reruns | 9-2-0 (3.565) / 9-2-0 (3.482) | H2Qa; 97228ee9384d76e3e7115252fe22499fcd2a15c0 / cd37da18ee13846fbf96c22cbf566c7240328f99 |
| tests/e10_hermetic_census.test.mjs | PRE-EXISTING before GBG3 | classified from source history; see P0/P1/P2 regression table above (no measured rerun) | NK1b (source input); E10 (census contract); 43d448bda2848f6b489d5912ae8517b3445c49b4 / bc3f235a26 |
| tests/v2/g3a_isolation.test.mjs | PRE-EXISTING before GBG3 | classified from source history; see P0/P1/P2 regression table above (no measured rerun) | NX21; 7318235b58039df27471fc6e85d6c88a50555179 / 885480b291369221f0d699316aa9b4ad8d87bf34 |
| tests/v2/g3c_isolation.test.mjs | PRE-EXISTING before GBG3 | classified from source history; see P0/P1/P2 regression table above (no measured rerun) | NX21; 7318235b58039df27471fc6e85d6c88a50555179 / 885480b291369221f0d699316aa9b4ad8d87bf34 |
| tests/v2/nx21_port_isolation.test.mjs | PRE-EXISTING before GBG3 | classified from source history; see P0/P1/P2 regression table above (no measured rerun) | NX21; 7318235b58039df27471fc6e85d6c88a50555179 / 885480b291369221f0d699316aa9b4ad8d87bf34 |

Every selected failing assertion name, normalized base comparison, owner and log path is retained in selector-base-summary.json; source-only explanations remain labelled in selector-history.json. The initial selector omitted its per-file timeout and stalled in the existing Windows /proc cleanup path; test-select-initial-incomplete.log and selector-stop-processes.json preserve that incomplete invocation and verified ownership stop. The final invocation supplies the 120-second file limit. I1e and Pages still left workers alive beyond that limit; an ownership watchdog stopped those workers late (238168 and 241722 ms observed age), retaining both failures. Base repeats enforce the same declared 120-second limit and retain their deadlines. No failure or skip is removed from the literal selector result.

NX21 reporter mapping: the selector attributes 27 failing names to the source file; its complete invocation additionally records the two imported G3a/G3c consumer tests and their failed mutation parent. The full 30-name invocation matches P0/P1/P2. test-select.log:425 and tests/v2/nx21_port_isolation.test.mjs:9–10,52 anchor that mapping in selector-base-summary.json. The literal 51-failure selector count is unchanged.

The final new test passes 14/14, zero skips/TODO (new-test-final.log); the exact same test fails on the pinned job base because the module is absent (new-test-base-final.log). It covers a single change, A→B→C, different fields at different merges, the documented returning-field limitation, same-revision mismatch, attribution hash/commit requirements and saved-measurement validation. Synthetic CLI smoke/resume adds zero evaluator calls on resume; 14 rejection/admission cases pass (synthetic-cli-smoke/, synthetic-cli-rejection-smoke/). Blind and edge reviews found three validation defects, corrected before measurement: fresh identity overwrite, saved-row identity overwrite, and ordinary-resume saved-PASS bypass. review-triage.json records closure; innerTransitions retains the whole branch hash chain.

Final self-review: all A1–A5 and Work checks PASS. Scope/EOF, brand grep, precheck, Provides, cleanup and renderer/process evidence are in self_review.md and its exact output files. The full suite was not run.

STATUS: GO
