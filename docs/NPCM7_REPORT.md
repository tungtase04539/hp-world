# NPCM7 — NPC80 body bridge

The opt-in bridge is implemented and its 23 focused tests pass. Delivery remains **NO-GO**. NPCM7FU adds repeated strict comparisons, diff bounds and a targeted freeze for the v2 solo clock that moves the needs HUD. Historical A4 remains unvalidated: this Linux box lacks the original BASE/storage Git objects and Apple Metal. The original failed native results below are retained; local SwiftShader diagnostics do not replace them. The scene/budget/stats golden still matches byte-for-byte.

The sections through “NPCM7 (2026-11-12)” preserve the original delivery record and its historical hashes/commands. The NPCM7FU section below records this box follow-up.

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

STATUS: NO-GO: NPCM7FU controls implemented; native A4 baseline/Metal evidence unavailable
