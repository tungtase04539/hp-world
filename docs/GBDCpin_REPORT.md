# GBDCpin — current GBDCpinRF result

RESIDENCY_LIVE: T1 PASS T2M FAIL T3 FAIL

GBDCpinRF fixes the published XD3D source-size contract and the acquired-pool decal factory; SwiftShader and Metal pixel parity pass. T2M reaches initial ready/strict with 4320 real decals and no missing art, then fails in-radius admission during the prescribed drive. T3 independently fails admission before readiness. Full evidence and selected-test accounting: [GBDCpinR_REPORT.md](GBDCpinR_REPORT.md). No passing repin certificate is provided.

GBDCpinRF lesson: verify immutable header sizes before choosing mips, initialize batches from acquired rows, and measure required views after initial readiness. Keep the 0.85 guards and report projected admission refusal accurately.

## Historical GBDCpinF evidence

# GBDCpinF — manifest forwarding and publication repair

T1 passes the required live CPU residency witness. T2M fails before first readiness: combined retained CPU backing is 86,118,012 B, exceeding 85% of its 100,663,296 B limit by 554,210.4 B. It makes zero XD3D requests and never creates a decal-owner frame statistic. The publication and manifest-forwarding regressions pass; the live street result remains blocked.

Historical F: RESIDENCY_LIVE: T1 PASS T2M FAIL

Base: `7e80cd8d033d67ec48359f5df04327be9e7ea3bc`; branch: `mac/GBDCpinF`. Code commits: `41c934dc9`, `62cff2fd2`. Host: macOS arm64, Node 24.22.2. E: `/Users/macstudio/hp-world-work/jobs-out/GBDCpinF`. All base comparisons use the pinned base. This is SwiftShader CPU evidence at 320×180/DPR1; no hardware-GPU, appearance or owner-approval certificate is asserted.

## Changes and inputs

Step 0 executed `git merge --no-ff fix/GBDCpin`: Git returned “Already up to date.” That local ref was `b4597dd7a10ca7b16e7b9091bb93e578a94bf5aa`, an ancestor of the pinned base, and contained neither the requested publication test nor the repin. The original publication changes were therefore implemented directly within the widened WRITE_SET.

- ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec` → `29f55cf8c9503df4a52d5a077bcf6a0fbc598787`; exactly one literal changes in js/assets.js.
- The attached fragment was merged using `node tools/gfx/decal_gen.mjs merge --fragment <MAC_ATTACH textures_fragment.json> --into content/gfx/textures.json`. The generator adds six XD3D rows and twelve paths; stripping them recovers the exact base bytes (SHA-256 `92f3092f542647d5b9f150ab5ce4884ab3c99ca055bad6c489f2b3e3bf3d54ed`). No manifest hand edit occurred.
- Kit activation now forwards the manifest from loadMaterialInputs with its catalog for T2M/T2/T3. T0/T1 retain the existing token path and policy-disabled street decals. shared.js remains unchanged, preserving explicit-catalog callers without a manifest source.
- Four publication-sensitive negative tests construct isolated manifests with XD3D rows/files removed. Their rejection, orphan, count and byte assertions remain intact. NX300 reads the client declaration instead of pinning the former SHA; all lexical-negative cases and the GLB part-size assertion remain intact.

CLAUDE.md, KNOWLEDGE.md §6 and relevant material/residency notes, the complete original spec, and the GBDC/GBDCc/GBRh reports were read. Eight source REQUIRES predicates and the checkout/base check pass on BASE. The fragment matches `fa6111f5a95b3b6f9638b7a703d6da2d191e639b13b24fd12683bfbe19350ea9`; the attached harness matches `f47f643cc226faacf02d9e2ddb12e0767f6025a97e189aa926ec4824c3d61871`. The asset commit exists locally, its parent matches the base pin, and its diff is exactly twelve added contract paths. PUBLISHED.json is the supplied handoff; no final_gate.log was read or synthesized and no push/publication was inferred from its originPushed field. Evidence: requires.json, attachment-checks.json, census.txt, manifest-merge.log.

## Pinned blob verification

Each local Git blob matches its manifest byte count, SHA-256 and KTX2 magic. Total new payload: 1,456,271 B.

| File | Bytes | SHA-256 |
|---|---:|---|
| `assets_lite/gfx/tex/xd3d/xd3_d_food_grease.albedo.ktx2` | 22372 | `f650bcebdb11ad693d35569cdedaa7594a27922e6c7b357e59f5a586bcc0b620` |
| `assets_lite/gfx/tex/xd3d/xd3_d_market_litter.albedo.ktx2` | 26056 | `1d6f01ea476a170ef3ffaee39b007ac075186a1784746cedbde7354f5270badb` |
| `assets_lite/gfx/tex/xd3d/xd3_d_oil_drips.albedo.ktx2` | 19596 | `09eddfd97ef37f7f3a807fa663c7fc8bd9aa041a15899a5d140f9144b4281a72` |
| `assets_lite/gfx/tex/xd3d/xd3_d_pole_base.albedo.ktx2` | 26150 | `33173b4fb9de2a58a20d95f25493034ac7456d114876d7f9843c168c46871e1d` |
| `assets_lite/gfx/tex/xd3d/xd3_d_quan_spill.albedo.ktx2` | 20706 | `49c46a924dd70bedf307edb371208fb3db2cece2ffc26c9870b7d6e0ae792050` |
| `assets_lite/gfx/tex/xd3d/xd3_d_wet_wash.albedo.ktx2` | 26338 | `e26a43f70b6986231d5b5dfed3b329f42662648a242e649dc15291d3a77f8606` |
| `assets/gfx/tex/xd3d/xd3_d_food_grease.albedo.ktx2` | 202717 | `33a1317634159d11edf22eee0ead36b2dce0427304f75f5e6181bbd75ba7fbdc` |
| `assets/gfx/tex/xd3d/xd3_d_market_litter.albedo.ktx2` | 261372 | `5e3ade2d6cc5dbcec8b971c4d5d52ea64044d1ad9ae8ccc36aa527180e05b120` |
| `assets/gfx/tex/xd3d/xd3_d_oil_drips.albedo.ktx2` | 181539 | `2e00dce821fe7f2140d18cfb1dfff73fb24728f842b5d8cfa58265f621948b3c` |
| `assets/gfx/tex/xd3d/xd3_d_pole_base.albedo.ktx2` | 247579 | `19c2cfb8f4f7c58c84a078eadad307f66316069b3f216609223efa3171350045` |
| `assets/gfx/tex/xd3d/xd3_d_quan_spill.albedo.ktx2` | 175749 | `95a8cea7df28b43db8ed79e9b3b69c5072ce86906084d0ebc8533a5b037a6498` |
| `assets/gfx/tex/xd3d/xd3_d_wet_wash.albedo.ktx2` | 246097 | `4bf1352dc83a0fc3a82bd8b3a22c476cfbb2a23717e88e41b592642f571b3a76` |

check_assets exits 0:

`KTX2 storage: { files: 490, rows: 173, bytes: 129378010 }`

`==> ĐỦ`

## Failing first and final tests

The final two new files copied into the detached pinned-base worktree produce 4 pass / 5 fail / 0 skip. The first failure is exactly `GBDCpin unpublished XD3D/xd3_d_food_grease`; the runtime case fails at `kit activation must forward the live manifest with its catalog`. The publication failures also protect the new pin, exact additive manifest diff, and real-manifest T2M producer. Evidence: publication-base-red.tap, base-new-tests-final.log.

Final new tests: 9 pass / 0 fail / 0 skip both plain Node and preloaded register. The runtime test executes the real activation prefix and real shared library/pool acquisition with hermetic inputs and a texture boundary double. It stops at the library barrier, proves T2M texture demand and manifest-backed pools, checks zero new input/texture loads at T0/T1, and checks the explicit-catalog token fallback. It makes no live-art or GPU claim. Evidence: new-final.log, new-plain-final.log.

The four changed root files pass 74/0/0; unchanged base versions also pass 74/0/0 before publication. NX300 passes 34/0/0 with both `node --test tests/pages/nx300_static_pin.test.mjs` and `node --import ./tests/net/register.mjs --test tests/pages/nx300_static_pin.test.mjs`. The kit/shared compatibility group passes 74/0/0. Evidence: changed-final.tap, changed-base-final.log, nx300-plain.tap, nx300-preload.tap, kit-regression.log.

## A4 live witness

Both final profiles ran after code commit 62cff2fd2, each with its own ephemeral loopback server and one headless Chromium 157.0.8103.51 SwiftShader browser, bounded at 1,500 s. The attached measure.mjs changes only checkout/output roots; harness.diff quotes those two replacements. A separate observation preload records XD3D response statuses and decal/resource snapshots without changing the harness or scripted drive. Both observed renderer strings are `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`.

The complete harness diff is:

```diff
diff --git a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinF/incoming/inputs/jobs-out/GBRh/mac/evidence/measure.mjs b/Users/macstudio/hp-world-work/jobs-out/GBDCpinF/measure.mjs
index 1bb79cf91..593fe1783 100644
--- a/Users/macstudio/hp-world-work/macq/jobs/GBDCpinF/incoming/inputs/jobs-out/GBRh/mac/evidence/measure.mjs
+++ b/Users/macstudio/hp-world-work/jobs-out/GBDCpinF/measure.mjs
@@ -5,10 +5,10 @@ import {pathToFileURL} from 'node:url';
 import {execFileSync} from 'node:child_process';
 import {createHash} from 'node:crypto';
 
-const root='/Users/macstudio/hp-world-work/macq/wt/GBRh';
+const root="/Users/macstudio/hp-world-work/macq/wt/GBDCpinF";
 const profile=process.argv[process.argv.indexOf('--profile')+1],phase=process.argv.includes('--phase')?process.argv[process.argv.indexOf('--phase')+1]:'before';
 if(!['T3','T2M','T1'].includes(profile))throw Error('Expected --profile T3|T2M|T1');
-const out=path.join('/Users/macstudio/hp-world-work/jobs-out/GBRh',phase,profile);fs.mkdirSync(out,{recursive:true});
+const out=path.join("/Users/macstudio/hp-world-work/jobs-out/GBDCpinF",phase,profile);fs.mkdirSync(out,{recursive:true});
 const {PW_URL}=await import(pathToFileURL(path.join(root,'tools/qa/pw.mjs')));
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(path.join(root,'tools/qa/gpulock.mjs')));
 const {chromium}=await import(PW_URL);
```


| Profile | Tier | Renderer | Result | First ready ms: configure / navigation | First plan ms | Program creates after ready | Page errors | XD3D LITE GET 200 / errors |
|---|---:|---|---|---:|---:|---:|---:|---:|
| T1 | 1 | SwiftShader | PASS | 144357.4 / 162050 | 116415.4 | 0 | 0 | 0 / 0 |
| T2M | 1 | SwiftShader | FAIL | unmeasured / unmeasured | 116404.3 | unmeasured | 0 | 0 / 0 |

T1: ready=true, failure=null; passCounts={"1":3068,"2":17181,"3":7155,"4":1781,"5":21,"6":17,"7":320,"8":3216}; replans=1, coalesced=0, cancelled=0. Strict residency is pendingCells=0/pendingPages=0. The drive visits lettering targets -1:0, 0:0 and 0:-1, then teleports from 0:-1 to 0:1 (two cells); fifteen snapshots cover four camera cells. All strict drive snapshots settle. Decals: planned=3216, policyDisabled=3216, missingArt=0, rendered=0. All sixteen original harness predicates pass.

T2M: ready=false, firstReadyAtMs=null; passCounts={"1":3068,"2":23570,"3":7155,"4":1971,"5":21,"6":17,"7":372,"8":4320}; replans=1, coalesced=0, cancelled=0. The first error is “Street dressing resident resources exceed whole-profile budget” at street/index.js:139. CPU backing is 50,451,996 B plus shared 35,666,016 B = 86,118,012 B, against the unchanged 85% threshold of 85,563,801.6 B. The failure resource witness is retained in committed/T2M/live-observed.json, including the snapshot before cleanup; the original failureStats omits top-level resources after cleanup. No ready mark, strict drive, decal statistic or XD3D GET 200 is available; residency is unmeasured after cleanup and never reaches a strict settlement. The required art and live-fit gates fail. The blocking street residency guard is outside the WRITE_SET.

| Profile | Worst texture+shared B | Margin to L | Worst CPU+shared B | Margin to L | L B |
|---|---:|---:|---:|---:|---:|
| T1 | 33479876 | 16851772 (33.481%) | 41764740 | 8566908 (17.021%) | 50331648 |
| T2M | 69744740 | 30918556 (30.715%) | 86118012 | 14545284 (14.449%) | 100663296 |

Margins above are relative to L; the mandatory minimum is 15%. T1 worst values occur at teleport-pending. T2M values are the retained failure snapshot. The explicit owner bytes at initial strict settlement/failure follow; geometry is also part of retained CPU accounting, and the authoritative totals include source/range metadata and shared allocations.

| Profile | Owner | Geometry B | Explicit texture B | Explicit backing B |
|---|---|---:|---:|---:|
| T1 | kit | 3930576 | 0 | geometry above |
| T1 | wires | 4843488 | 0 | geometry above |
| T1 | dressing | 1843608 | 0 | geometry above |
| T1 | signs | 118080 | 29360132 | 29918340 |
| T1 | bikes | 841332 | 0 | 1169672 |
| T1 | decals | 0 | 0 | geometry above |
| T2M | kit | 3930576 | 0 | geometry above |
| T2M | wires | 8430864 | 0 | geometry above |
| T2M | dressing | 4439760 | 0 | geometry above |
| T2M | signs | 118080 | 33554436 | 33788948 |
| T2M | bikes | 843604 | 524288 | 1172040 |
| T2M | decals | 0 | 0 | geometry above |

Shared pool/backing B: T1 836416/836416; T2M 35666016/35666016. Browser/server/lease cleanup fields are true for both profiles. Optional missing GLB/horizon resources remain in raw logs; the pass definition requires page-error and XD3D-path checks, and does not certify a fully materialised game. The initial unrestricted low-profile manifest attempt is retained under final/: T1 rejected admission, which prompted the required low-profile policy preservation before the final committed runs. Evidence: live-final-T1.log, live-final-T2M.log, committed/{T1,T2M}/live_gbre.json and live-observed.json, live-summary.json.

## A5 regression and selector

The exact nineteen-file named regression group passes 166/0/0 after the incidental census registration. Brand exits 0. i18n exits 1 identically on BASE and candidate: 9,071 strict findings in 1,001 owner files; full output is byte-identical at SHA-256 `aaf87573def240a6aeb20f5e6f5a7c60abc6f887d1d795a86363b3588f02d89e`. No i18n source was changed.

The required pinned-base selector CLI ran with a 2,400 s budget and full=false (initially 691/1,689 files). It exited 124 at 2400552 ms while running server/test/fix_chat_selfharm_reject.test.js. A PID/cwd-audited checkpoint identified server index 45; the unchanged exported selector runTests runner resumed that file and the remaining 192 server files, using the same group/serial plan and another 2,400 s bound. The final census registration selected eleven additional files (702 total); a separate fourteen-file continuation covers those eleven plus the resolved census and both final new regression files. Its two failures are the identical inherited G5b FP assertion and its NX20 parent. No full suite ran. Selected coverage is complete across the bounded continuations.

`TEST_SELECT pass=132 fail=2 files=14 ms=33286`

`TEST_SELECT pass=1787 fail=5 files=193 ms=2301116 skip=4`

Final selected coverage: 702 files, full=false; 0 persistent new test failures, 0 unconfirmed cases. Exact baseline comparisons, including repeated imported cases, are recorded below. The early E10 failure is superseded by census-final.log (8/0/0), the final named regression (166/0/0) and the final selector continuation. Selected browser tests ran headless as selected; native rendered.test.mjs used the shared gpulock and failed before Chromium on both base and candidate. No real GPU result is claimed.

| File | Exact failure name | Classification | Evidence |
|---|---|---|---|
| `tests/a10_lm_night.test.mjs` | all existing geometry helpers retain base counts AND vertex data with night options off | base/inherited | root-failure-comparisons.json |
| `tests/cityx_traffic_data.test.mjs` | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | base/inherited | root-failure-comparisons.json |
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | base/env | base-watchdog.log |
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU idle watchdog also kills owned descendants with separate process groups | base/env | base-watchdog.log |
| `tests/fix2fu_watchdog.test.mjs` | FIX2FU watchdog preserves the probe exit and summary on normal completion | base/env | base-watchdog.log |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env horizon 404 | world-T1-comparison.json |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts | base/env horizon 404 | world-T3-comparison.json |
| `tests/gfx_xb5bsl_slices.test.mjs` | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/inherited | root-failure-comparisons.json |
| `tests/cityx_traffic_data.test.mjs` | real deck-aware core, Float32 round trip and ordered extension retain upstream semantics | base/inherited | root-failure-comparisons.json |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | NX78 shipped consumer survives descriptor contention, partial initialization and cleanup faults before clean validation | base/env | root-failure-comparisons.json |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment | base/env | root-failure-comparisons.json |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env | root-failure-comparisons.json |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env | root-failure-comparisons.json |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env | root-failure-comparisons.json |
| `tests/world1_ridge_dragons.test.mjs` | solid ridge stays visible along its axis, inside the ridge, and within both tier budgets | base/inherited | root-failure-comparisons.json |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | NXJc native origin Start remains reachable with the production stylesheet cascade | base/env GPU lease | base-rendered.log |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions | base/env GPU lease | base-rendered.log |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 1280 px night | base/flaky CSS | base-g17b-2.log |
| `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning | base/env | base-v2-early.log |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up | base/env | base-migration.log |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env | base-migration.log |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env | base-migration.log |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env | base-migration.log |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env | base-migration.log |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env | base-migration.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority setup fault is asserted and all owned disposers run | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority dispose fault is asserted and all owned disposers run | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env | base-nx76.log |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env | base-nx76.log |
| `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/inherited | base-pages-source-comparison.json |
| `tests/pages/build_pages.test.mjs` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/inherited | base-pages.log |
| `tests/pages/glb_parts.test.mjs` | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/inherited | base-glb-parts-source-comparison.json |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | base/inherited | base-nx83.log |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 independent real build outputs clean success, refusal and error siblings | base/inherited | base-nx83.log |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/inherited | base-nx83.log |
| `tests/nx20_hermetic_inputs.test.mjs` | g5b | base/inherited FP | g5b-failure-comparison.json; base-nx20.log |
| `server/test/i1a_economy.test.js` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env | base-server-i1.log |
| `server/test/i1e_internal.test.js` | I1e rejected options and startup timeout leave no generated fixture or child | base/env | base-server-i1.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes a swallowed synchronous handler throw | base/inherited | base-server-nx140.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes an asynchronous handler rejection | base/inherited | base-server-nx140.log |
| `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 seeded valid sequences preserve policies, canary and cleaned memory | base/inherited | base-server-nx140.log |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | base/flaky CSS | base-v2-early.log |
| `tests/nx20_hermetic_inputs.test.mjs` | NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes | base/inherited FP | g5b-failure-comparison.json; base-nx20.log |

Evidence: selector.log and continuation logs, selection.json, selection-change-comparison.json, a5-summary.json, root-failure-comparisons.json, world-T1-comparison.json, world-T3-comparison.json and base-*.log. Only session descendants were signalled for leaked fixture cleanup, after fresh ancestry/cwd verification; owned-process-audits.jsonl and individual cleanup JSONs preserve those checks. No foreign process, port, temp directory or shared GPU lease was recovered.

## Acceptance A0–A6 and scope

| Gate | Result | Evidence |
|---|---|---|
| A0 source/attachment/local storage prerequisites | PASS; exit 0 | requires.json, attachment-checks.json |
| A1 before-edit census | PASS; exit 0 | census.txt |
| A2 failing first then final | PASS; final exit 0 both modes (9/0/0), expected base exit 1 (4/5/0) | base-new-tests-final.log, new-final.log, new-plain-final.log |
| A3 repin/merge/check_assets/code commit | PASS; exits 0; 490 KTX2 files; code committed within T+15 | check_assets.log, manifest-merge.log, commits 41c934dc9/62cff2fd2 |
| A4 live | FAIL: T1 PASS/exit 0, T2M FAIL/exit 1 | live-summary.json, committed live evidence |
| A5 named regression/selector/base comparison | PASS for test-regression comparison; raw exits: named 0, brand 0, i18n 1, selector 124, supplement 1, resume 1; exact exceptions above | regression-final.log, selector evidence, a5-summary.json |
| A6 scope/review/Provides | Scope/review exit 0; required two-profile Provides line is unmet | scope.json, self_review.md |

Incidental: tests/e10_hermetic_census.test.mjs adds exactly one CENSUS_ALLOW registry row because the new publication test requires locally synced Git blobs. This is the binding census-incidental exception: no assertion logic changed and the total is ≤10 lines. All other changed paths are in the widened WRITE_SET; the sole extra runtime regression is tests/gfx_gbdcpinf_runtime.test.mjs. Activities tabs, chess Board API v1, fishing/kite, generated material/residency data, shared text tooling and KNOWLEDGE.md are untouched.

The ignored assets/gfx and assets_lite/gfx directories were absent before this session, materialised only from the verified local asset commit, left Git status unchanged, and removed after testing. The detached base worktree was removed after comparisons. No push, deploy, release, install, download, fetch, paid API or asset-storage commit occurred. Final source review and cleanup evidence are in self_review.md and scope.json.

## GBDCpin (2026-11-13)

Passing a catalog bypasses sharedMaterialLibrary's default input loading. Forward publication metadata explicitly at runtime while preserving lower-profile policy and source-less token callers. Hermetic publication/producer success does not establish live residency fit: separate texture and retained-CPU inequalities include the shared material pools. Keep the first resource failure before owner cleanup, and require an actual XD3D HTTP 200 plus rendered decals before claiming T2M live success.

Historical F STATUS: NO-GO: T2M live CPU backing exceeds the 85% budget before decal art requests

STATUS: NO-GO: T2M/T3 residency admission fails; T2M restore raises page errors
