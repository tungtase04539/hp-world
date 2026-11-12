# NPCM7 — NPC80 body bridge

The native A4 flag-off gate passes all six views within the measured BASE noise floor. The focused bridge suite passes 23/23 and the scene/budget/stats golden is byte-identical. **Delivery is GO.** Pending named assets retain humanoid fallback; NPCM9 owns art-recognition and performance approval.

The native Mac follow-up at the end records the current evidence and pinned BASE. Earlier NPCM7 and Linux NPCM7FU sections preserve their historical results, hashes and commands.

## Source and inputs

- Pinned BASE and initial HEAD: `63c99f94be8d0209180896a85a77643c1929d9b9`; own branch: `mac/NPCM7`.
- Evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NPCM7`; extracted packet (`INPUT`): `$OUT/NPCM7-in`.
- This report's containing commit is the delivery commit. Its SHA and final file hashes are retained in `$OUT/delivery_receipt.json` after committing. GPU results identify the then-uncommitted candidate by source hashes, rather than mistaking its unchanged HEAD label for its contents.
- Archive SHA-256: `d6e7140f97ca8ee3ebd51b822f51eb0493d9fc6158652f26a1e59b067fc92604`.
- Adjacent checksum-file SHA-256: `3d1bf09a56ee3e8fdbe2e07c04c849551d52951c8e02d66646737c076ae94fad`.
- Archive checksum, member paths and types were verified under a 60-second alarm before extraction; no absolute paths, parent traversal, links or special members were accepted. The initial Python 3.9 attempt rejected the unsupported `extractall(filter=...)` argument; extraction was retried only after explicit member validation. Both outcomes are retained in `initial-extract-error.log` and `packet-verification.json`.
- Read `CLAUDE.md`, relevant `KNOWLEDGE.md`, the packet plan sections 2/3/5 and the merged NPCM4/NPCM6 reports. All 12 supplied source-fact hashes matched the pinned dispatch source (`facts-recheck.json`). Trusted admission owns dependency merge-log checks; no merge markers were synthesized.

Input hashes below all match `MANIFEST.json` (`input-hashes.json`, A0 exit 0):

| Input | SHA-256 |
| --- | --- |
| `check.mjs` | `8e3e7e6bf1f4e675cd8857ba7876dd7d4ee0e927671855c0caab0a6983eebf88` |
| `deadline.mjs` | `99d600b1b29c23b9e1003af6fe54183e403bd57742c339ca038987c2768e14e7` |
| `facts.json` | `fd864caf622394782b5b63d2da971278f71b3ede1a33297c3eb36941696dcc09` |
| `job.json` | `d3a7dc2022ef2867ddef13fedeb17b3397aca039a1b5c6787b7ee778b004c780` |
| `owner-excerpts.md` | `14f6bf2408a9c1cfa807aaaa630bf92f1e01824c864e09576fe723ca821eb3d4` |
| `plan.md` | `e89dba8e770c6144a73e26f79d1ee4bb7a5e57264fcaff6bcc3846fc309352ab` |
| `spec.md` | `50c7e781bde8f34a0367c2160cd8e097e4068b105b39f761b292ffba79fa3950` |

Final code/test hashes (`delivery-audit.json`):

| File | SHA-256 |
| --- | --- |
| `js/npc80/index.js` | `0a5bfee7a627f6495f5d88aefee5aeb60a94ff72dd9656a45f6dad9579daea0b` |
| `js/npc80/npcm_bridge.js` | `dc5f827703d8fec50bbf296741fd7379b726bbe5b506d3c4b67e89eb0966721a` |
| `tools/qa/npcm_identity.mjs` | `58c1a17ee4028e5ea5d00a985f4fbc584ae8482c2afde4418353ddc7ae294415` |
| `tests/npcm/bridge.test.mjs` | `ef2177debf157219f60be417fd5aa83c33d1370e9a9861a10ae80f28ef75ae6e` |

Product and identity-driver hashes match the final GPU run. The later test-only `NPCM7_SNAPSHOT_OUT` evidence hook preserves the golden assertion and does not change product code.

## TASK 1–5

| Item | Result and evidence |
| --- | --- |
| 1: opt-in flag/default path | Pure first-parameter `npcm=1` test or `options.npcm===true`; no static NPCM import. Off mode makes zero calls to the injected importer and exactly matches the 60-step BASE golden. Real GPU identity remains FAIL under A4. |
| 2: minimal index hook | Lazy guarded import after NPC content is ready, nonblocking optional IO, frame after `walkNpc`, endFrame after the loop, all hide paths and disposal. Selection, reserve and counters retain their existing logic; exact `reserve()` source hashes match. |
| 3: per-NPC bridge | Uses merged registry/renderer/LOD/retarget/leases with NPCM6 payload/impostor helpers and extension pass-through. Phase 1 is exactly n01/n02/n05/n08/n09/n12/n14/n22/n37/n44/n46/n51; all other NPCs retain humanoids. Roots are children of the walking group. Only the old mesh and blob hide while a replacement is visible. Walk/Talk/Idle and distance hero limits are tested. Missing manifests expose `no-assets`; per-body SHA, IO/decode, pending and budget errors release only the affected instance. Hide, reassignment, late loads and disposal leave zero registry refs and no NPCM scene leftovers. |
| 4: QA surface | Flag-on `__hp.npcm.stats()`/`instances()` expose the required fields. `stage()` exists only for `qa=1` on localhost/127.0.0.1, cycles all 12 identities within tier caps and bands, supports matching humanoid fallback, and restores on `stage({near:0,mid:0})`. Guard, tier hero caps, staging and cleanup pass. |
| 5: focused regression | `tests/npcm/bridge.test.mjs` imports network registration first and loads browser modules dynamically. Real index, real trial_f L1 geometry/skin and injected IO cover all acceptance cases plus cancellation/nonblocking-readiness regressions. Final: 23 pass, 0 fail/skip/TODO/cancel. |

The browser asset policy reuses the game's pinned/lite URL resolver only when ready exports exist. Pending exports avoid a nonexistent `assets.json` request and its console 404. Resident accounting includes page, registry textures and conservative decoded geometry; first-payload accounting counts encoded initial body/page/shared-pack responses. These counters are estimates, not physical GPU-memory measurements.

## A0–A5 commands and exits

Commands run from the worktree unless a BASE comparison explicitly uses `$OUT/base-env`. `BASE` always means the pinned SHA above; local `noibo` was never used as a diff target.

| Gate | Exact command | Exit / evidence |
| --- | --- | --- |
| A0 | `node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs` | 0; `A0-inputs.log`, 7 manifested inputs pass |
| A1 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"` | 0; `A1-requires.log`, 24 positive and 2 negative source gates pass |
| A2 first BASE red | `node "$INPUT/deadline.mjs" 600 node --test --test-concurrency=1 tests/npcm/bridge.test.mjs` | 1; `base-red.tap`: golden passes, 12 FEATURE NPCM7 missing-bridge failures; no setup failure/skip/TODO |
| A2 final | `NPCM7_SNAPSHOT_OUT="$OUT/flagoff_actual_snapshot.json" node "$INPUT/deadline.mjs" 600 node --test --test-concurrency=1 tests/npcm/bridge.test.mjs` | 0; `A2-exact-final.log`/`.exit`, 23 pass |
| A2 TAP evidence | `node "$INPUT/deadline.mjs" 600 node --test --test-reporter=tap --test-concurrency=1 tests/npcm/bridge.test.mjs` | Candidate 0 (`final.tap`/`.exit`); same final test on pinned BASE 1 (`base-red-final.tap`/`.exit`): 1 pass, 22 feature failures |
| A3 selection | `node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --json --no-cache` | 0; `selector-final.json`, `full:false`, 478/1474 selected |
| A3 exact run | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --run --no-cache` | 124; `A3-selected.log`/`.exit`; inherited Mac fixture failures and global deadline, no completed aggregate footer |
| A3 selected replay | `node "$INPUT/deadline.mjs" 1800 python3 "$OUT/run_selected_replay.py"` | 124; `A3-replay.log`; selected root 78, v2 144 and pages 6 completed before the next group; other group interrupted |
| A3 remaining other | `node "$OUT/run_selected_group.mjs" other` | 1; `A3-other.log`/`.exit`, 30 selected files completed |
| A3 remaining server | `node "$OUT/run_selected_group.mjs" server` | 1; `A3-server.log`/`.exit`, 220 selected files completed |
| A4 | `node "$INPUT/deadline.mjs" 3600 node tools/qa/npcm_identity.mjs --base "$BASE" --out "$OUT/identity"` | 1; `A4-identity.log`/`.exit`, `identity/result.json`: strict identity FAIL, resources closed |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | 0; `A5-final.log`/`.exit`: requires, 7 Provides, 8-file scope, fixture caps and brands pass |

All 478 requested selected files completed across the bounded replay/groups, with no missing or extra requested files (`A3-coverage.json`). The full suite was never run. The required serial master and parallel master timed out, so there is no invented combined TEST_SELECT result. These are the literal genuine subset footers:

```text
TEST_SELECT pass=512 fail=4 files=30 ms=814091 skip=8
TEST_SELECT pass=1774 fail=11 files=220 ms=662842 skip=4
```

### BASE/environment classification

`selected-failure-classification.json` retains all 43 distinct failed cases from the completed groups with their original log and comparison evidence. The baseline evidence checkout is pinned to the same SHA and uses preinstalled dependency links; source provenance is retained. The Linux-only and reproduced cases are **base/env**, not NPCM7 regressions and not the sole reason for NO-GO.

- 31 cases reproduce on BASE with the same named failure/diagnostics: NX86 `prctl` (4), NXJc GPU child-lease timeout/before-hook (2), I1e `/proc` (2), NX07 migration supervisors/timeouts (3), NX75 lifetime/supervisor (4), NX76 before-hook (8), I1a `/work` (1), NX131 baseline assertion (1), NX102 timeout/cleanup (2), NX140 synchronous/asynchronous observation and RSS ceiling (3), NXZCAP near-cap receipt (1). See `base-env-known.tap`, `base-env-paired-*`, `base-env-server-*`, `base-transient-async.*`. NX131 additionally has identical 9,657 finding fingerprints on base/candidate, zero additions/removals (`i18n-finding-parity.json`).
- Three server cases failed under parallel selection and passed isolated on both BASE and candidate: injected NX102 auth/query policy, NX170 census, NX203 census (`candidate-transient.*`, baseline server events). They are recorded as timing/resource outcomes rather than identical BASE failures.
- Six page-build/NX83 cases remain unconfirmed against BASE: the comparison group reached its 900-second bound before terminal case events. Their parity is not claimed.
- Baseline isolated host replay passed 25/25; candidate isolated replay passed 25 and failed 0, exit 0 (`base-env-voice-*`, `candidate-voice-retry-*`). The original three host failures occurred after a cumulative fixture deadline; their final isolated outcome is preserved rather than relabeling the original run as passing.

Comparison commands and exact arguments are retained in each `*-runs.json`; the helper command is `node "$INPUT/deadline.mjs" 1200 node "$OUT/run_comparison.mjs" <root> <prefix> <selected-file-list.json>`. It runs only failing selected files. The candidate/base asynchronous NX140 check uses `node "$INPUT/deadline.mjs" 180 node --test --test-concurrency=1 --test-name-pattern='NX140 observes an asynchronous handler rejection' ... test/nx140_gateway_seq_fuzz.test.js`. A failed first candidate host comparison could not open its list file (exit 1); it was retried after writing that list, without changing assertions. Original logs are retained.

## Flag-off golden

The golden was captured on the unchanged pinned BASE before editing `index.js`; `golden-capture.tap` and `golden-provenance.json` retain the empty source diff. The scripted 60-step run covers scene child names/types/visibility, slot mesh/blob/label visibility, NPC4 budget and every NPC80 counter across time, weather, saturation and far-camera changes.

`diff -u tests/npcm/fixtures/bridge/flagoff_snapshot.json "$OUT/flagoff_actual_snapshot.json"` exits 0. `flagoff-diff.txt` is empty (0 bytes). Both files have SHA-256 `ff5f54954434243c8a89e4bd39cd43f87dcc59ccc4c89e31a327d5090b95c9ed`. Injected `npcmImport` calls in off mode: 0. Flag-on versus off budget/stats equality also passes.

## Native-GPU identity and fallback

Final capture: 1280×720, DPR 1, fixed seed 1313882957, 20 seconds and at least 240 actual frame hooks per view. Three scheduled named K1 NPC positions (n01 Linh, n02 Thao, n05 Co Ba) are asserted in view. Each tier runs BASE twice, candidate flag-off once, then candidate flag-on with no published asset manifest. Required URL fields are `?qa=1&qaTier=<3|1>&time=10&timefreeze=1&weather=clear`; the harness also uses `v2=1&server=off&perfstatic=1`.

One loopback static server serves worktree files first, BASE files via local Git, then the complete immutable local asset cache. ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec` exists locally, is an ancestor of `assets-storage`, and its cache `.complete` matches. No fetch was used. Native arm64 browser 157.0.8103.51 uses the asserted native GPU/Metal ANGLE renderer; exact `__hp.tier` and `__hp.gpu` are logged for every view in `identity/result.json`. The browser obtains one `gpulock` lease and closes/releases in `finally`; no software rasterizer or alternate GPU API is used.

To stabilize existing visual clocks equally in all capture arms, the harness fixes simulation delta, reduced-motion and `perfstatic`. It serves an explicitly recorded in-memory copy of the unchanged `js/life2.js` with only the companion head wall-clock expression frozen; the worktree file is not edited. Input and served SHA-256 match across all four arms (`visualClockSources`). Scheduling and `performance.now()` remain real. This is a disclosed capture control, not a product change.

Pixel comparison decodes full RGBA data; the candidate must be identical or stay within measured BASE-vs-BASE differing pixels, total absolute channel error and maximum channel delta. No masks/tolerance inflation are applied.

| Tier | View | BASE noise pixels | Candidate pixels | Absolute channel error: noise / candidate | Max delta: noise / candidate | Gate |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| T3 | K1-n01 | 17 | 17 | 1056 / 1184 | 92 / 92 | FAIL |
| T3 | K1-n02 | 0 | 0 | 0 / 0 | 0 / 0 | PASS |
| T3 | K1-n05 | 0 | 0 | 0 / 0 | 0 / 0 | PASS |
| T1 | K1-n01 | 1 | 4 | 2 / 8 | 1 / 1 | FAIL |
| T1 | K1-n02 | 0 | 0 | 0 / 0 | 0 / 0 | PASS |
| T1 | K1-n05 | 0 | 0 | 0 / 0 | 0 / 0 | PASS |

T3/n01 fails on channel error despite equal differing-pixel counts; T1/n01 fails on pixel count and channel error. Four views are exact. The final run remains red; neither small magnitude nor an earlier passing development capture overrides the required gate. Development attempts are retained under `identity-*` and `A4-identity-*.log` for traceability.

Flag-on with currently pending bodies produces `status:'no-assets'`, zero bound, zero resident/payload bytes and no console/page errors in all six captures. Fallback counts are `{'no-assets':6}`, `{'no-assets':1}`, `{'no-assets':6}` for n01/n02/n05 respectively, at both T3 and T1.

The same leased GPU also ran an isolated fixture probe using real committed trial_f geometry and the production JPEG/RLE page decoder: proxy = **4 triangles / 1 call**, six non-background pixels; approach = L1 **1,370 triangles / 1 call**. Disposal leaves zero registry refs and only the caller's original group. `identity/result.json.proxy` contains the actual render counters and empty error list. Synthetic mask/clip data establish rendering mechanics only.

## Provides, scope and fixture limits

All 7 Provides patterns are checked in the packet gate and the focused behavior test: bridge export; `__hp.npcm`; stage; `'no-assets'`; guarded `npcm_bridge.js`; injectable `npcmImport`; golden `"budget"`. The corresponding bind, QA guard, missing-assets, flag, golden and proxy behaviors pass; this does not override A4.

Only the eight allowed files are included: `js/npc80/index.js`, `js/npc80/npcm_bridge.js`, `tests/npcm/bridge.test.mjs`, three JSON files under `tests/npcm/fixtures/bridge/`, `tools/qa/npcm_identity.mjs`, and this report. Read-only source diffs are empty. `reserve()` is byte-identical (SHA-256 `1575bb30462351770e13073aff232421806178c3e5606ff230e882f3c2640a97`).

| Fixture | Bytes | SHA-256 |
| --- | ---: | --- |
| `assets.json` | 30,461 | `15b19a23e4e80bf57bf1b5fe1e589eb68115b01d65d00d827755675f5f20bb6c` |
| `bodies.json` | 14,875 | `b186a40b04cbe712d80b216b56c5e44365ccfac64a8dfb51d1e51961e909922c` |
| `flagoff_snapshot.json` | 54,696 | `ff5f54954434243c8a89e4bd39cd43f87dcc59ccc4c89e31a327d5090b95c9ed` |

Total JSON fixtures: **100,032 bytes**, each ≤65,536 and total ≤262,144. No binary was added; the GLB is reused by path from committed export fixtures. `git diff --check`, scope, JSON caps and brand checks are retained in `A5-final.log`, `delivery-audit.json` and `diff-stat.txt`.

```text
 docs/NPCM7_REPORT.md                             | 154 ++++++
 js/npc80/index.js                                |  17 +-
 js/npc80/npcm_bridge.js                          | 381 ++++++++++++++
 tests/npcm/bridge.test.mjs                       | 447 ++++++++++++++++
 tests/npcm/fixtures/bridge/assets.json           |   1 +
 tests/npcm/fixtures/bridge/bodies.json           | 630 +++++++++++++++++++++++
 tests/npcm/fixtures/bridge/flagoff_snapshot.json |   1 +
 tools/qa/npcm_identity.mjs                       | 322 ++++++++++++
 8 files changed, 1949 insertions(+), 4 deletions(-)
```

## Remaining gaps

A4 flag-off pixels exceed the measured noise floor and require resolution/revalidation before GO. The exact serial selector run has no successful aggregate due its deadline; all selected files were completed via bounded groups, with the legacy comparison limitations above. NPCM8 has not published ready named bodies/assets; production currently falls back for every NPC. NPCM9 owns real-art recognition and performance approval. No art identity, full-scene performance or physical VRAM approval is claimed by this bridge task.

No child agents, package installation, credential/auth-home access, push, deployment or release was used. Owned test scratch cleanup is recorded; the final GPU tool closes its server/browser and releases its lease. The final self-review is `$OUT/self_review.md`; the external report is byte-identical to this file.

## NPCM7 (2026-11-12)

Optional art IO must not delay the established humanoid service or revive it after disposal. Retry entries created while manifests were loading, and guard every awaited cancellation boundary. Keep the walking group as transform owner while merged NPCM4 owns LOD, retargeting and leases. Decode NPCM6 coverage with its bottom-left origin and preserve tint luminance. Require actual GPU counters for the four-triangle proxy, and retain a failed pixel gate even when the differences are small.

## NPCM7FU (2026-11-12) — repeated pixel gate and clock diagnosis

Scope: `tools/qa/npcm_identity.mjs`, this report and the existing comparator case in `tests/npcm/bridge.test.mjs`. No runtime file, fixture, dependency, mask or tolerance changed. The box base snapshot is `0b862cac5d57edd45cda04d9d8d5e480b0f5e529`; it already contains the merged NPCM7 bridge. `js/npc80/index.js` and `npcm_bridge.js` still have the product hashes recorded above. All three file-content preconditions pass.

The harness now boots ten independent BASE contexts per tier (five disjoint pairs), then three flag-off candidate contexts and the pending-assets flag-on arm. Every arm captures all three views with the original 1280×720, DPR 1, seed, 20-second/240-frame controls. The floor is the componentwise maximum of all 45 BASE pairs for each view. Each candidate must pass all three original metrics against every BASE capture. The full pair list, candidate comparisons and exact diff bounding boxes are saved in schema `npcm-identity/2`; tier results are saved as they finish. Candidate measurements never contribute to the noise floor. Missing baseline source, changed freeze anchors and unequal served clocks fail closed.

The local n01 diagnosis found a separate advancing clock: `js/v2/world.js` defaults its injected `monotonic` source to `performance.now()`. I1 passes this world clock to solo needs, and its one-second refresh updates the hunger ring's `--need-fraction` conic gradient. Freezing `Date.now()` and simulation delta does not stop that clock. At 640×360, later T1 screenshots differ at `(55,139)` in a 1×2 then 1×3-pixel box on that ring, with 961/1448 absolute channel error and maximum delta 246. Nearest-neighbour crops show the ring edge; no NPC body is in that box. Earlier six T1 screenshots in the same boot are exact across all 15 pairs. This establishes local HUD motion, not the location of the unavailable historical Metal pixels.

The served QA copy now changes only `monotonic = () => performance.now()` to `monotonic = () => 0`, alongside the pre-existing life2 head-clock freeze. It preserves the HUD, needs rules, production files, global `performance.now()`, timers and work queues. Every BASE/candidate arm records and verifies identical input/served hashes for both clocks. The tour-guide wave was investigated but its actor is hidden in this v2 state; no tour-wave freeze was added.

New evidence is under `/work/evidence/npcm7fu/`. `motion-probe.mjs` and its screenshots retain the unfrozen-clock diagnosis; `needs-probe.mjs` applies the actual harness transformations. These are candidate-only probes, not BASE identity runs. T3 diagnosis substitutes supplied lite GLBs for full GLBs and logs missing non-GLB inputs; it is explicitly ineligible for A4 acceptance. The stock `/opt/box/game-shot.mjs` smoke passed with zero page/console errors and no failed same-origin JS/GLB requests, but its v2 screenshot remained on origin selection. It is boot evidence only; the custom probe completes origin/story selection and shows n01 in the world.

| Check | Result | Evidence |
| --- | --- | --- |
| Original native harness on box snapshot | Exit 1: native Apple Silicon required | `identity-original/result.json` |
| Historical BASE availability | Absent; no historical captures attempted | `environment.json`, `identity-historical-base/result.json` |
| Pinned storage commit `0120be1…` | Absent; only 100 lite GLBs supplied, no full GLBs | `environment.json` |
| T1 local n01, original world clock | Six initially exact screenshots; subsequent hunger-ring motion at `(55,139)` | `motion/result.json`, `pixel-inspect.log`, crops |
| T3 local n01, original world clock | Diagnostic only: six captures, 15 pairs, maximum 324 px / 39444 absolute / 246 delta; missing-input errors | `motion/moving-pairs.json` |
| T1 local n01, frozen world clock | Six screenshots / 15 pairs: 0 px / 0 absolute / 0 delta; no browser errors | `needs-frozen/result.json`, `needs-frozen/pairs.json` |
| Native ≥5 BASE pairs per n01 view | Not measured: historical BASE and Metal unavailable | Original A4 remains open |
| Native three candidate-vs-BASE runs | Not measured for the same reason | No passing acceptance table claimed |
| Focused bridge suite | 23 pass, 0 fail/skip/TODO | `bridge-final.tap` |
| Existing flag-off golden | Byte-identical, SHA-256 `ff5f54954434243c8a89e4bd39cd43f87dcc59ccc4c89e31a327d5090b95c9ed` | `flagoff_actual_snapshot.json` |
| Comparator regression against original harness | 22 pass / 1 expected comparator failure | `bridge-base-harness.tap` |

The T1 frozen-clock probe completed six n01 screenshots at 640×360: all 15 pair comparisons have **0 differing pixels / 0 absolute channel error / 0 maximum delta**, all PNG hashes match, and no page/console errors occurred. Both visible needs rings remain at `--need-fraction: 1` / `100`; no HUD element is hidden. `needs-frozen/pairs.json` retains full metrics and HUD state per capture. These are six repeated frames of one candidate boot, not ten independent BASE boots or three candidate-vs-BASE runs.

The extended comparator case checks RGBA bounds including alpha changes, five independent pairs, all 45 measured pairs, all three candidate runs, separate rejection of excessive pixel count/channel sum/max delta, immutable BASE-only maxima, insufficient samples, duplicate capture names and fail-closed freeze anchors. The 23-test count is preserved. Existing pending-manifest and no-assets cases still require visible humanoid fallback and zero bound replacements.

The affected-test selector uses the box root snapshot rather than the unavailable historical NPCM7 BASE. The selected 44-file run completed (exit 1) and is retained in `selected-tests.log`; it includes host capture, migration and authored-art checks beyond the focused bridge. Its literal footer is `TEST_SELECT pass=539 fail=10 files=44 ms=1754726 skip=20`. The report edit adds one selected file, `tests/v2/nx48_asset_manifest.test.mjs`; that file was run separately with network registration and passes 54/54, no skip/TODO (`nx48-additional.tap`). `selector-coverage.json` records 44 original plus one additional file, with no removed file. No synthetic combined TEST_SELECT footer is claimed. G16 generation fails at the same `content/v2/so16/art.json` assertion in an exact-source base export (`g16a-base.tap`, 364 source files checked against Git) and the candidate isolated replay (`g16a-isolated.tap`). NX46 reports the same generated-art mismatch. Five NX153 telemetry cases require absent Git revision `63f855fc…`. NXJc lacks native capture rows, and NX07 hits its child deadline; these outcomes have not been independently reproduced on BASE. No affected test was skipped or edited to clear these failures.

Validation commands for this follow-up (all logs under the new evidence root):

```sh
NPCM7_SNAPSHOT_OUT=/work/evidence/npcm7fu/flagoff_actual_snapshot.json node --test --test-concurrency=1 tests/npcm/bridge.test.mjs
node /work/attach/primer/test_select.mjs --base 0b862cac5d57edd45cda04d9d8d5e480b0f5e529 --run
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs
node /work/evidence/npcm7fu/needs-probe.mjs
```

The native rerun command, on the original host with its local BASE and immutable storage cache, is:

```sh
node tools/qa/npcm_identity.mjs --base 63c99f94be8d0209180896a85a77643c1929d9b9 --out <fresh-evidence-directory>
```

That run must supply all six strict rows and three candidate comparisons per row before changing this report to GO. The historical screenshots were not attached, so their diff boxes and a causal link to the local hunger-ring pixels cannot be asserted. There is no measured above-floor candidate under the new controls to justify a runtime hook fix. NPCM9 retains art-recognition and performance approval; this follow-up grants neither.

## NPCM7FU — native Mac validation (2026-11-13)

This section supplies the current delivery decision. BASE is **`4143ff6bf421781a48adf270fba642dfca507283`**, the clean starting HEAD on `mac/NPCM7FU`. All three file-content preconditions passed. Product source under `js/` remains identical to that commit. The new evidence root is **`/Users/macstudio/hp-world-work/jobs-out/NPCM7FU`** (`E`). The containing commit is the delivery commit; `E/delivery_receipt.json` records its SHA after committing. Capture provenance uses the source hashes below because the candidate was uncommitted during capture.

### Reproduced noise and its source

Ten independent original-clock BASE contexts per tier supply five disjoint pairs and all **45 pair comparisons** for each n01 view. The componentwise maxima are:

| Original-clock view | BASE captures / pairs | Differing pixels | Absolute channel error | Maximum delta |
| --- | ---: | ---: | ---: | ---: |
| T3/K1-n01 | 10 / 45 | 12 | 625 | 96 |
| T1/K1-n01 | 10 / 45 | 1 | 1 | 1 |

All pair bounds, first/later screenshots and HUD state are retained in `identity-motion-native/result.json`. Diagnostic output has `diagnosticOnly:true`, `pass:null` and zero candidate runs. The BASE-only floor is measured independently of candidate captures.

The reproduced native n01 variation comes from **`v2transit-bus-far`**, a distant bus down the street. A five-second source probe changes **19 pixels / 957 absolute channel units / maximum delta 77**, in the box **`(1102,241,7,5)`**. Bus 0 moves from `(-44.606979,2.110000,-488.373840)` to `(-45.423271,2.110000,-532.229004)`. Its projected bounds cover the changed pixels. See `bus-cause.json`, `bus-motion-probe/result.json`, and the enlarged `motion-triptych.png`. The source probe is one BASE boot and adds no acceptance noise samples.

`js/v2/transit.js` samples `ctx.nowMs()` every frame. `js/v2/world.js` supplies that clock from `createWorldClock`, whose default monotonic source advances despite fixed UTC, `perfstatic` and zero simulation delta. The existing served-clock freeze stabilizes transit as well as the needs HUD. The prior Linux diagnosis observed the HUD; the native trace identifies the bus in this view. The tour guide is hidden here, and no tour-wave control is retained.

An earlier controlled native profile, retained in `identity-controlled-final`, exposed an additional wall-clock source at T1/n05: the timed `audioSubtitle` cue “Tôi chỉ cho.” changed **32,216 pixels / 10,290,520 absolute / maximum delta 166** in `(192,554,896,36)`. That profile also failed the strict gate: candidate maximum delta 213 exceeded the measured 166, while its worst pixel count and channel sum were 32,216 / 10,290,520. The failed result remains retained. A fresh capture profile fixes the source clock before measuring a new floor. The served `FileAudio` copy now pins its existing `options.clock` default to phase zero. The subtitle element and normal renderer remain in place; there is no CSS hiding, pixel mask or numerical allowance for the transient cue. The fixed-clock two-BASE source probe and its five-second repeats are retained in `audio-clock-probe/`; they are diagnostics only and contribute no acceptance samples.

### Strict controlled flag-off gate

One native arm64 Chromium 157.0.8103.51 browser per harness run uses **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Version 27.2 (Build 26B118))**, with `gpulock` acquisition and final cleanup recorded. The controlled run boots ten BASE contexts, three candidate-off contexts and one pending-assets candidate-on context per tier. All three named views retain 1280×720, DPR 1, seed 1313882957, fixed 10:00/clear, the original 20-second settle and at least 240 frames. There are **84 retained screenshots across 28 independent contexts**. Every target is asserted in view.

Each floor is the componentwise maximum of all 45 BASE pairs. Each of the three candidates must pass against **every one of the ten BASE captures**, using differing pixels, total absolute RGBA channel error and maximum channel delta. All pixels remain included; no mask or added tolerance is used. Table entries are **pixels / absolute error / maximum delta**; each candidate cell is its worst comparison against all ten BASE captures.

| Tier | View | BASE floor, 45 pairs | Candidate run 1 | Candidate run 2 | Candidate run 3 | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | K1-n01 | 4 / 39 / 13 | 4 / 39 / 13 | 4 / 39 / 13 | 4 / 39 / 13 | PASS |
| T3 | K1-n02 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | PASS |
| T3 | K1-n05 | 5 / 29 / 8 | 5 / 29 / 8 | 5 / 29 / 8 | 5 / 29 / 8 | PASS |
| T1 | K1-n01 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | PASS |
| T1 | K1-n02 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | PASS |
| T1 | K1-n05 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | PASS |

**All six controlled rows pass every measured BASE comparison.** All three candidate runs meet the strict floor, and `index.js` remains unchanged. Full pairs, bounds, file hashes, run states and requests are in `identity-controlled-audio/result.json` and `requests.json`.

The served copies freeze the companion-head phase, solo-world clock and file-audio presentation clock. Production files, the global scheduling clock, work queues, timers and the visible needs HUD remain intact. These input/served hashes agree across all 28 arms:

| Served clock source | Input SHA-256 | Served SHA-256 |
| --- | --- | --- |
| `js/audio_files.js` | `a71627f22104599560918d6fc9b0568af641fefafc0e6e192ccfded84ebee708` | `921c26f4f904372f2954fbc9d204260be65adf66e86f0a8abb28d75a7c504ad8` |
| `js/life2.js` | `3b6b1274c30be3259271c88c2e9ffa14e85301705a3c756cd3542cc6c51f0a13` | `5ed79e13bc3bc0f55f75454eed3a9a76f15cfe2ff71d9cb9e92cf3d41589b1ce` |
| `js/v2/world.js` | `6290be0ebf201cc98231615dc25d0ada8b35dd7f91c0d58e8e950aab09337f6c` | `c724fd3a9fbd1f6583812df0c637eab09956bf2b349f4879bf079a11650bd4c3` |

All six flag-on captures have `status:'no-assets'` and zero bound replacements; visible NPC80 slots retain the humanoid fallback. The existing real-GPU proxy mechanics probe also passes its four-triangle/one-call and L1-return checks. These are functional bridge checks. **NPCM9 retains named-art recognition and performance approval.** Native run/page/server errors are zero; the browser, loopback server and GPU lease close in `finally`.

### Focused regression and affected tests

The focused suite retains **23 cases: 23 pass, zero fail/skip/cancel/TODO** (`bridge-audio-acceptance.tap`). The extended comparator case executes the actual served `createWorldClock`: with fixed UTC and advancing monotonic time, the original world clock advances 5000 ms and the audio clock advances five seconds, while both frozen copies stay fixed. Explicit audio clock injection is preserved and `performance.now()` stays live. The same final test against the pinned BASE harness gives **22 pass / one expected new regression failure**, at “js/audio_files.js: explicit capture-clock control required” (`bridge-base-audio-regression.tap`). The BASE harness is loaded from `git show 4143ff6…:tools/qa/npcm_identity.mjs`; runtime source and fixtures stay unchanged.

The actual 60-step golden is byte-identical to `tests/npcm/fixtures/bridge/flagoff_snapshot.json`: **54,696 bytes**, SHA-256 `ff5f54954434243c8a89e4bd39cd43f87dcc59ccc4c89e31a327d5090b95c9ed`. Flag-off importer calls remain zero.

The selector chooses **46/1527 files, `full:false`**. The plain required `--run` and a per-test-timeout attempt stall after the inherited I1e `/proc` failure leaves a worker open. Their bounded logs remain in `selected-tests.log` and `selected-tests-bounded.log`. The completed replay adds Node's `--test-force-exit` to the selector's test-runner subprocesses through `E/selector-force-exit.mjs`; assertions, selected files and reporters remain intact. It finishes with this literal footer:

```text
TEST_SELECT pass=660 fail=17 files=46 ms=668730 skip=10
```

**15 failures reproduce on a clean detached checkout of the pinned BASE**, with matching causes and unchanged test sources. Classification and fingerprints are retained in `selected-failure-classification-audio.json`. Thirteen normalized diagnostic bodies match completely. Two NX86 cases differ only in trailing Node child-process completion frames; their Python `prctl` failure and project stack match. These are **base/env**, with no new focused-test failure:

| Selected failures | Cases | Matching BASE cause | BASE evidence |
| --- | ---: | --- | --- |
| NX86 | 4 | Python `prctl` symbol absent on macOS | `base-env-nx86.tap` |
| G16a / NX46 | 2 | Existing `content/v2/so16/art.json` generation mismatch | `base-env-v2-focused.tap` |
| I1e | 1 | `ENOENT` scanning Linux `/proc` | `base-env-v2-focused.tap`, `base-env-i1e-force-exit.tap` |
| NX07 | 2 | Linux supervisor rejects Darwin | `base-env-v2-focused.tap` |
| NX75 | 4 | Linux supervisor/startup ownership fixture unavailable | `base-env-nx75.tap` |
| Pages | 2 | Identical existing source-context findings; guarded stub dry-run exits 1 instead of 2 | `base-env-pages.tap` |

The two additional NXJc/NXJcc native-viewport failures produced no required capture rows during a 180-second selected-run attempt. Fresh isolated BASE and candidate runs each pass **2/2**, with zero skips (`base-env-nxjc-audio.tap`, `candidate-nxjc-audio-retry.tap`). They are retained as transient capture outcomes, separately from the BASE failures. The original two failures remain in the literal selector footer.

The Pages release-check test uses `stub_wrangler`; it performs no deployment or account access. The full suite was never run. The delivery decision concerns this follow-up's strict native gate and its passing focused regression.

### Commands, provenance and scope

All long commands have external deadlines. The final launcher waits for the previous capture and source probe to close, then starts the ordinary identity command with a 3600-second child deadline; `audio-controlled-process.json` retains its exact arguments and ownership record. With `BASE=4143ff6bf421781a48adf270fba642dfca507283` and `E` as above, the principal commands are:

```sh
timeout 2700 node tools/qa/npcm_identity.mjs --base "$BASE" --diagnose-motion --out "$E/identity-motion-native"
timeout 3900 node "$E/run-audio-identity.mjs"
NPCM7_SNAPSHOT_OUT="$E/flagoff_actual_snapshot_audio.json" timeout 600 node --test --test-concurrency=1 tests/npcm/bridge.test.mjs
timeout 600 node --import "$E/base-harness-loader.mjs" --test --test-concurrency=1 tests/npcm/bridge.test.mjs
timeout 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run
timeout 2400 node --import "$E/selector-force-exit.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --test-timeout 120000
```

Assets were exported locally from immutable storage commit `0120be106238e95d8db230ce960061a1defa15ec`, whose ancestry is verified, into `E`. The exporter now archives and unpacks sequentially after the piped export failed before browser launch. `--assets` reuses this complete job-local export. No package installation, network fetch, push, deployment, server restart, child agent or credential/auth-home access was used. No unverified PID was signalled. Exploratory source probes and rejected hypotheses remain in `E`; the accepted captures use their own fresh directory.

Only `tools/qa/npcm_identity.mjs`, `tests/npcm/bridge.test.mjs` and this report change. The new harness adds BASE-only motion diagnosis, bus/HUD/subtitle state, the audio clock freeze and robust local asset export; the existing strict thresholds are preserved. Final capture code hashes are:

| File | SHA-256 |
| --- | --- |
| `tools/qa/npcm_identity.mjs` | `57321072eff2d7bcbaeac18a11435e3293cf2a67249ee5d476b29b13596c50ae` |
| `tests/npcm/bridge.test.mjs` | `ee79fcb58b92cf33a70687832702598b4683932bffae3daca87e9c76f516373b` |
| `js/npc80/index.js` | `0a5bfee7a627f6495f5d88aefee5aeb60a94ff72dd9656a45f6dad9579daea0b` |
| `js/npc80/npcm_bridge.js` | `dc5f827703d8fec50bbf296741fd7379b726bbe5b506d3c4b67e89eb0966721a` |

`git diff --check`, source/scope parity, all 84 capture hashes, clock controls, six strict rows, zero bridge requests in flag-off application arms, the explicit proxy import, fallback, golden, focused/base regression and the literal selector footer are checked in `E/delivery-audit.json`. `E/NPCM7FU_REPORT.md` is byte-identical to this report.

STATUS: GO
