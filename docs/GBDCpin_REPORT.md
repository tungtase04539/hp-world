# GBDCpin — asset repin, manifest merge and live CPU residency

The published asset pin and six-row manifest merge are committed and the five new hermetic regressions pass. T1 passes the live CPU gate. T2M still rejects 4,320 required decals: its shared material library is token-backed and issues no XD3D texture GETs. Four existing read-only regressions newly fail because they require the pre-publication manifest/behaviour, and one selected NX300 test explicitly asserts the old SHA. These required failures forbid GO.

BASE: `b4597dd7a10ca7b16e7b9091bb93e578a94bf5aa`. Branch: `mac/GBDCpin`. Code commit: `efaa5035a87508c962d743e1c1156519f7ae2efb`, completed at 2026-11-13 08:54:59 UTC, 4m16s after the first observed session clock at 08:50:43 UTC (before T+45). Native macOS arm64; Node 24.22.2. E: `/Users/macstudio/hp-world-work/jobs-out/GBDCpin`.

ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec` → `29f55cf8c9503df4a52d5a077bcf6a0fbc598787`.

RESIDENCY_LIVE: T1 PASS T2M FAIL

## A0–A1: inputs and census

Read CLAUDE.md, KNOWLEDGE.md §6 and relevant GBRh/GBRhF notes, docs/GBDC_REPORT.md, docs/GBDCc_REPORT.md and docs/GBRh_REPORT.md. The eight source REQUIRES/REQUIRES_NOT checks pass against git show BASE:path, including both upstream STATUS: GO lines and RESIDENCY_REGEN fits=10/10. Evidence: requires.json, attachment-checks.json, input-checks.log. No final_gate.log was read or synthesized. The REQUIRES_LOG publication-line contract is owned by the orchestrator; no log file was attached for independent inspection. PUBLISHED.json records originPushed=false; this job makes no remote-push claim.

The local published commit exists. Its sole parent is the previous pin; its diff has exactly twelve A entries at the six contract FULL/LITE paths. No fetch/download/storage commit was used. Fragment SHA-256: `fa6111f5a95b3b6f9638b7a703d6da2d191e639b13b24fd12683bfbe19350ea9`, matching PUBLISHED.json. Bundle tar SHA-256 from that publication record: `32c0badeec667edd3cfc0a86611c81d92b1049b7d9ef570848f3c53f9298cae2` (tar itself is not an input here). Attached live harness SHA-256: `f47f643cc226faacf02d9e2ddb12e0767f6025a97e189aa926ec4824c3d61871`, matching the contract.

Before editing, git grep -n -E 'ASSETS_SHA|content/gfx/textures[.]json|xd3d' BASE -- 'tests/**' 'tools/**' was saved to census.txt. The spec's old-SHA census note does not hold on this pinned BASE: tests/pages/nx300_static_pin.test.mjs:221 explicitly expects 0120be106238e95d8db230ce960061a1defa15ec (old-pin-census.txt). Incidental: none; changing that assertion is outside WRITE_SET and is not a count/registry fixture edit caused only by adding new files.

All twelve file bytes, SHA-256 values and KTX2 magic were verified with git cat-file at the new pin:

| Path | Bytes | SHA-256 |
|---|---:|---|
| assets_lite/gfx/tex/xd3d/xd3_d_food_grease.albedo.ktx2 | 22372 | f650bcebdb11ad693d35569cdedaa7594a27922e6c7b357e59f5a586bcc0b620 |
| assets_lite/gfx/tex/xd3d/xd3_d_market_litter.albedo.ktx2 | 26056 | 1d6f01ea476a170ef3ffaee39b007ac075186a1784746cedbde7354f5270badb |
| assets_lite/gfx/tex/xd3d/xd3_d_oil_drips.albedo.ktx2 | 19596 | 09eddfd97ef37f7f3a807fa663c7fc8bd9aa041a15899a5d140f9144b4281a72 |
| assets_lite/gfx/tex/xd3d/xd3_d_pole_base.albedo.ktx2 | 26150 | 33173b4fb9de2a58a20d95f25493034ac7456d114876d7f9843c168c46871e1d |
| assets_lite/gfx/tex/xd3d/xd3_d_quan_spill.albedo.ktx2 | 20706 | 49c46a924dd70bedf307edb371208fb3db2cece2ffc26c9870b7d6e0ae792050 |
| assets_lite/gfx/tex/xd3d/xd3_d_wet_wash.albedo.ktx2 | 26338 | e26a43f70b6986231d5b5dfed3b329f42662648a242e649dc15291d3a77f8606 |
| assets/gfx/tex/xd3d/xd3_d_food_grease.albedo.ktx2 | 202717 | 33a1317634159d11edf22eee0ead36b2dce0427304f75f5e6181bbd75ba7fbdc |
| assets/gfx/tex/xd3d/xd3_d_market_litter.albedo.ktx2 | 261372 | 5e3ade2d6cc5dbcec8b971c4d5d52ea64044d1ad9ae8ccc36aa527180e05b120 |
| assets/gfx/tex/xd3d/xd3_d_oil_drips.albedo.ktx2 | 181539 | 2e00dce821fe7f2140d18cfb1dfff73fb24728f842b5d8cfa58265f621948b3c |
| assets/gfx/tex/xd3d/xd3_d_pole_base.albedo.ktx2 | 247579 | 19c2cfb8f4f7c58c84a078eadad307f66316069b3f216609223efa3171350045 |
| assets/gfx/tex/xd3d/xd3_d_quan_spill.albedo.ktx2 | 175749 | 95a8cea7df28b43db8ed79e9b3b69c5072ce86906084d0ebc8533a5b037a6498 |
| assets/gfx/tex/xd3d/xd3_d_wet_wash.albedo.ktx2 | 246097 | 4bf1352dc83a0fc3a82bd8b3a22c476cfbb2a23717e88e41b592642f571b3a76 |

## TASK 1–3 and A2–A3

Only the ASSETS_SHA literal changes in js/assets.js. The manifest was merged by the required command, without hand editing:

`node tools/gfx/decal_gen.mjs merge --fragment MAC_ATTACH/jobs-out/GBDC/publish/textures_fragment.json --into content/gfx/textures.json`

The result is 173 rows / 490 files (previously 167 / 478). Removing the six XD3D rows and twelve paths recovers BASE textures.json bytes exactly, including metadata, ordering and formatting. The new test also checks every XD3D catalogue row against decal_render published() semantics, current-pin Git blobs/bytes/hash/magic and both producer profiles using the real manifest plus the xb5b6 fake environment. It self-loads register as its first statement and dynamically imports repository modules afterward. There are no skips, TODOs, per-test timeouts or browser dependencies.

Failing first: base-red.tap exits 1, 1 pass / 4 fail / 0 skip; its first failure is exactly `GBDCpin unpublished XD3D/xd3_d_food_grease`. After merging/repinning: final.tap and final-plain.tap each exit 0, 5 pass / 0 fail / 0 skip. Both use the same test file; final.tap runs with --import ./tests/net/register.mjs and final-plain.tap runs plain node --test.

`node tools/check_assets.mjs` exits 0. Relevant output:

`KTX2 storage: { files: 490, rows: 173, bytes: 129378010 }`

`ASSETS_SHA 29f55cf8c9503df4a52d5a077bcf6a0fbc598787 | origin/assets-storage 0120be106 (KHÁC — cập nhật ASSETS_SHA?)`

`==> ĐỦ`

The local origin/assets-storage ref remains stale; verification uses the pinned local object directly. No ref is fetched or updated. Evidence: merge.log, code-commit.log, check_assets.log, commands.jsonl.

## A4: live CPU result

Both profiles ran in parallel after the code commit, one headless SwiftShader browser each, with separate ephemeral loopback HTTP and CDP ports and 1,500 s external bounds. These are CPU byte/residency observations; they do not certify Metal/GPU timing, visual quality or owner approval. configureSession is the repository harness entry point. The original drive still crosses three cells and teleports at least two cells.

| Measurement | T1 | T2M |
|---|---|---|
| Result | PASS | FAIL |
| Renderer | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) |
| Chromium | 157.0.8103.51 | 157.0.8103.51 |
| TIER / profile | 1 / T1 | 1 / T2M |
| Viewport / DPR | 320×180 / 1 | 320×180 / 1 |
| firstPlanMs | 115865.600 | 121588.700 |
| Ready from configureSession, ms | 152111.200 | UNMEASURED |
| Ready from navigation, ms | 177279.100 | UNMEASURED |
| Pass counts 3 / 4 / 5 / 6 / 7 / 8 | 7155 / 1781 / 21 / 17 / 320 / 3216 | 7155 / 1971 / 21 / 17 / 372 / 4320 |
| Replans / coalesced / cancelled | 1 / 0 / 0 | 1 / 0 / 0 |
| Post-ready program creates | 0 | UNMEASURED |
| Page errors | 0 | 0 |
| Other HTTP errors | 30 | 22 |
| XD3D HTTP 200 GET / errors | 0 / 0 | 0 / 0 |
| Resource snapshots checked | 28 | 2 |
| Ready / failure | true / null | false / Street decal art unavailable for 4320 required descriptors |

T1 strict residency: `{"cells":4,"pendingCells":0,"pendingPages":0,"admitted":15,"evicted":0,"textureBytes":29360132,"cpuBytes":36605436,"peakTextureBytes":29360132,"peakCpuBytes":37129724}`. Its drive targets are -1:0, 0:0, 0:-1; its teleport is 0:-1 → 0:1. Strict snapshots all have pendingCells=0 and pendingPages=0. Decal frameStats: `{"planned":3216,"retained":0,"rendered":0,"policyDisabled":3216,"missingArt":0,"orphaned":0,"invalid":0,"capDisabled":0,"poolSplits":0,"cells":[],"diagnostics":[],"worstWindow":{"calls":0,"triangles":0},"allocation":{"calls":11,"callsStreetTotal":21,"triangles":70000,"trianglesStreetTotal":150000},"depthBiasM":0.002,"calls":0,"triangles":0,"submittedTriangles":0,"active":0,"cachedCalls":0,"cachedTriangles":0,"shadowCalls":0,"shadowTriangles":0,"ownedGeometryBytes":0,"ownedInstanceBytes":0,"ownedTextureBytes":0,"ownedCanvases":0,"ownedMaterials":0,"leaseSlots":0,"warmRegistrations":0,"disposed":false,"contextLost":false}`.

T2M never reaches first-ready or strict settlement and therefore has no ready timing, post-ready program count or drive fit certificate. Its last observed residency before the failure is `{"cells":4,"pendingCells":4,"pendingPages":2,"admitted":16,"evicted":0,"textureBytes":33554436,"cpuBytes":46659572,"peakTextureBytes":33554436,"peakCpuBytes":46659572}`. The policy reports missingArt=4,320; the exposed final decal frameStats are unavailable after cancellation. The last combined resource snapshot has zero decal geometry, and no XD3D request occurs. No missing descriptors were dropped and no policy/flag/radius was bypassed.

Margins below are the minimum over every captured resource snapshot (settlement, drive, progress/active samples and the CDP observer). Both inequalities use the unchanged L; required margin is at least 15% of L. T2M numbers are incomplete pre-failure/rejected-owner measurements, not proof of live fit. Full per-snapshot rows are live/T1/margins.json and live/T2M/margins.json.

| Profile / scope | L (B) | Street textures (B) | Shared textures (B) | Street CPU (B) | Shared CPU (B) | Minimum texture margin B / %L | Minimum CPU margin B / %L |
|---|---:|---:|---:|---:|---:|---|---|
| T1 (strict settlement) | 50331648 | 29360132 | 836416 | 40395492 | 836416 | 16505020 / 32.793% | 8042620 / 15.979% |
| T2M (last pre-failure combined snapshot; no strict settlement) | 100663296 | 34078724 | 670976 | 50451996 | 670976 | 65913596 / 65.479% | 49540324 / 49.214% |

Per-owner bytes at T1 strict settlement and T2M's last pre-failure combined snapshot:

| Profile | Owner slot | Owner | Geometry B | Texture B | CPU backing B | Source buffers B | Pages |
|---|---:|---|---:|---:|---:|---:|---:|
| T1 | 0 | kit | 2620384 | 0 | 2620384 | 0 | 0 |
| T1 | 0 | wires | 4843488 | 0 | 4843488 | 0 | 0 |
| T1 | 0 | dressing | 110136 | 0 | 110136 | 0 | 0 |
| T1 | 0 | signs | 118080 | 29360132 | 29918340 | 432960 | 28 |
| T1 | 0 | bikes | 0 | 0 | 0 | 0 | 0 |
| T1 | 0 | decals | 0 | 0 | 0 | 0 | 0 |
| T1 | 1 | kit | 1310192 | 0 | 1310192 | 0 | 0 |
| T1 | 1 | wires | 0 | 0 | 0 | 0 | 0 |
| T1 | 1 | dressing | 1733472 | 0 | 1733472 | 0 | 0 |
| T1 | 1 | signs | 0 | 0 | 0 | 0 | 0 |
| T1 | 1 | bikes | 841332 | 0 | 1169672 | 0 | 0 |
| T1 | 1 | decals | 0 | 0 | 0 | 0 | 0 |
| T2M | 0 | kit | 2620384 | 0 | 2620384 | 0 | 0 |
| T2M | 0 | wires | 8430864 | 0 | 8430864 | 0 | 0 |
| T2M | 0 | dressing | 1121952 | 0 | 1121952 | 0 | 0 |
| T2M | 0 | signs | 118080 | 33554436 | 33788948 | 108240 | 2 |
| T2M | 0 | bikes | 0 | 0 | 0 | 0 | 0 |
| T2M | 0 | decals | 0 | 0 | 0 | 0 | 0 |
| T2M | 1 | kit | 1310192 | 0 | 1310192 | 0 | 0 |
| T2M | 1 | wires | 0 | 0 | 0 | 0 | 0 |
| T2M | 1 | dressing | 3317808 | 0 | 3317808 | 0 | 0 |
| T2M | 1 | signs | 0 | 0 | 0 | 0 | 0 |
| T2M | 1 | bikes | 843604 | 524288 | 1172040 | 0 | 0 |
| T2M | 1 | decals | 0 | 0 | 0 | 0 | 0 |

Owner rows retain the runtime's raw slot diagnostics. The combined resource accounting removes duplicated external fallback kit geometry and counts shared-library bytes once; raw owner rows must not simply be summed. T2M's rejecting timed-owner diagnostic is separately retained in live-summary.json under failureOwnerResources.

The source trace indicates a shared-library initialization gap: js/gfx/kits/runtime.js:102 supplies catalogue/residency but omits texManifest. shared.js:70 takes the options object directly when catalog is supplied; shared.js:65 then returns that session to later callers. library.js:78 marks the initial pools as fallback. A Node fake-renderer probe reproduces a token-only singleton with 173 manifest rows available, and confirms a later real-manifest call returns the same Promise without upgrading it. This is consistent with every live T2M pool being token-backed and zero XD3D requests. The actual first-caller stack was not instrumented. Evidence: shared-init-probe.json/.log. Those runtime files are read-only for this job.

The external CDP companion observes only; it changes no page state. It records one startup Runtime.evaluate timeout per profile while boot occupies the page thread, plus a T2M session-close observation. These are observer errors, not page errors. Non-XD3D 404s for unmaterialized legacy GLB/horizon/audio paths are recorded in the raw JSON and counted above; acceptance specifically requires zero page errors and zero XD3D HTTP errors. Browser/server cleanup succeeds for both profiles. Only the job-created assets/gfx and assets_lite/gfx directories were removed afterward; Git status is unchanged (materialize.log and status-*.txt).

The attached measure.mjs changes only the worktree/output paths and loopback CDP launch options. The diff is quoted below with blank context lines displayed empty; harness.diff retains its exact whitespace:

```diff
--- /Users/macstudio/hp-world-work/macq/jobs/GBDCpin/incoming/inputs/jobs-out/GBRh/mac/evidence/measure.mjs	2026-11-13 15:50:29
+++ /Users/macstudio/hp-world-work/jobs-out/GBDCpin/measure.mjs	2026-11-13 15:56:43
@@ -5,10 +5,10 @@
 import {execFileSync} from 'node:child_process';
 import {createHash} from 'node:crypto';

-const root='/Users/macstudio/hp-world-work/macq/wt/GBRh';
+const root='/Users/macstudio/hp-world-work/macq/wt/GBDCpin';
 const profile=process.argv[process.argv.indexOf('--profile')+1],phase=process.argv.includes('--phase')?process.argv[process.argv.indexOf('--phase')+1]:'before';
 if(!['T3','T2M','T1'].includes(profile))throw Error('Expected --profile T3|T2M|T1');
-const out=path.join('/Users/macstudio/hp-world-work/jobs-out/GBRh',phase,profile);fs.mkdirSync(out,{recursive:true});
+const out=path.join('/Users/macstudio/hp-world-work/jobs-out/GBDCpin',phase,profile);fs.mkdirSync(out,{recursive:true});
 const {PW_URL}=await import(pathToFileURL(path.join(root,'tools/qa/pw.mjs')));
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(path.join(root,'tools/qa/gpulock.mjs')));
 const {chromium}=await import(PW_URL);
@@ -56,7 +56,7 @@
  release=()=>{};
  data.gpuLane='CPU SwiftShader byte measurement; no GPU lease or GPU claims';data.profile=profile;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
- const args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
+ const args=['--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'];
  if(!args.includes('--use-angle=swiftshader'))throw Error('CPU byte measurement requires SwiftShader');
  data.chromeArgs=args;
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args,timeout:60000});
```

## A5: regression and selector

The exact 19-file requested regression set ran serially with the loader and a 2,400 s bound on both candidate and a detached BASE worktree. BASE: exit 0, 166 pass / 0 fail / 0 skip. Candidate: exit 1, 162 pass / 4 fail / 0 skip. These four names pass on BASE and fail on the candidate:

- GBDC merge is sorted and idempotent, and removing additions restores original bytes
- GBDCc T2M producer renders synthetic publication and refuses committed unpublished art
- unknown/unpublished art is explicit and raw plans cannot render orphan children
- actual composed renderer readiness rejects unavailable source art instead of retiring legacy

The generator test merges a synthetic fragment into an already-published real manifest and correctly encounters non-identical overlap. Re-merging the actual published fragment into an E copy is byte-idempotent (merged-idempotency.json and merge-idempotency.log). The other three tests require current XD3D art to remain unpublished or readiness to reject it. Fixing their fixture assumptions needs an authorized follow-up outside WRITE_SET. They are new failures, not base/env exemptions. Evidence: regression-base.tap, regression-final.tap, gbdcc-final.tap.

The selector also finds one additional new failure: NX300: actual client pin and part size remain unchanged without importing client modules, at tests/pages/nx300_static_pin.test.mjs:219. That file passes 34/34 on BASE (selected-base-nx300.tap); its literal old-SHA assertion fails on the requested new pin. It remains read-only. Total confirmed new failures: five, including the four in the named regression set.

Brand and i18n diagnostics run on both BASE and candidate, each exit 0. The scanner's existing findings remain recorded in brand-{base,final}.log and i18n-{base,final}.log.

The continuation's I1a and I1e failures reproduce in selected-base-server-i1a-i1e.tap. Its NX140 seeded-sequence failure and the BASE failure both report child-rss-ceiling; a direct candidate rerun passes that seeded case and fails a different NX140 fault-observation case. All three case names fail on BASE. The variable subsets are retained in selected-{base,final}-server-nx140.tap and nx140-comparison.json; no RSS threshold or assertion is changed. Regression and diagnostic exits are collected in regression-exits.json.

Selection uses the pinned base, never the local noibo ref. selection.json: full=false, 677/1686 files selected. Both supplied selector copies have the same contents. Required selector CLI exit: 124.

`NOT_EMITTED — original required CLI exceeded its 2400 s bound during server tests`

The original CLI completes root/net (198 files), V2 (165), Pages (17) and other (59), then reaches its 2,400 s deadline in the 238-file server group. It emits no aggregate TEST_SELECT footer. Completed-group counters are 5,674 pass / 43 fail / 20 skip, before the partial server group; these are not presented as a complete selector total. The deadline verifies all three live group members' ancestry and worktree cwd before SIGTERM (deadline-signals.jsonl).

The last observed active server file before the deadline is test/friends.test.js. A bounded continuation conservatively starts one selected file earlier, server/test/fleet_v2_tier.test.js, using the unchanged selector's exported runTests and concurrency=1. Its 184 files plus the verified 54-file completed server prefix cover the original 238-file server selection. All 439 selected non-server files already completed. No full suite or new test selection is introduced. Evidence: selector-last-active-files.json, resume-selection.json, resume_selector.mjs, selector-resume.log. Continuation exit: 1. Its genuine summary line applies only to those 184 continuation files:

`TEST_SELECT pass=1743 fail=3 files=184 ms=1843630 skip=4`

Selected existing browser-driven tests run headless as selected; this does not change the Node-only scope of the new tests. Baseline replays reproduce the a10_lm_night geometry case, cityx_traffic_data deck case, planner-slice pin, ring inventories and ridge case. The two browser-world cache failures have identical missing horizon-image 404s on BASE, with successful kit readiness/cache hits and no worker/upload timeout (selected-world-comparison.json, selected-world-failure-causes.json). Linux /proc/prlimit/process-runner cases are listed as base/env; these do not cause NO-GO by themselves. The selected dry-run deployment guard uses stub_wrangler, not a Cloudflare account or deployment.

Per-file exact-name comparisons (selector-comparison.json contains every name and occurrence):

| File | Failed occurrences | Classification | BASE evidence |
|---|---:|---|---|
| tests/a10_lm_night.test.mjs | 1 | base/inherited | selected-base-early.tap |
| tests/cityx_traffic_data.test.mjs | 2 | base/inherited | selected-base-early.tap |
| tests/fix2fu_watchdog.test.mjs | 3 | base/env | selected-base-watchdog.tap |
| tests/gfx_gbdc_decal_gen.test.mjs | 1 | new publication-contract failure | regression-base.tap + regression-final.tap |
| tests/gfx_gbdcc_catalog.test.mjs | 1 | new publication-contract failure | regression-base.tap + regression-final.tap |
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 | base/env | selected-base-world-T1.tap |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 | base/env | selected-base-world-T3.tap |
| tests/gfx_xb5b5_contract.test.mjs | 1 | new publication-contract failure | regression-base.tap + regression-final.tap |
| tests/gfx_xb5b8_contract.test.mjs | 1 | new publication-contract failure | regression-base.tap + regression-final.tap |
| tests/gfx_xb5bsl_slices.test.mjs | 1 | base/inherited | selected-base-slices.tap |
| tests/nx78_cityx_fixture_isolation.test.mjs | 1 | base/env | selected-base-nx78.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env | selected-base-nx86.tap |
| tests/ring_a_ne.test.mjs | 1 | base/inherited | selected-base-ring-world1.tap |
| tests/ring_a_sw.test.mjs | 1 | base/inherited | selected-base-ring-world1.tap |
| tests/world1_ridge_dragons.test.mjs | 1 | base/inherited | selected-base-ring-world1.tap |
| tests/v2/i1e_activation.test.mjs | 1 | base/env | selected-base-i1e.tap |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | selected-base-nx07.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 1 | base/inherited | selected-base-nx75-nx76.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 3 | base/env | selected-base-nx75-nx76.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | base/env | selected-base-nx75-nx76.tap |
| tests/pages/build_pages.test.mjs | 2 | base/inherited | selected-base-pages.tap |
| tests/pages/glb_parts.test.mjs | 1 | base/inherited | selected-base-pages.tap |
| tests/pages/nx300_static_pin.test.mjs | 1 | new old-SHA assertion failure | selected-base-nx300.tap (34/34) + selector.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 2 | base/inherited | selected-base-pages.tap |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 1 | base/env | selected-base-pages.tap |
| server/test/i1a_economy.test.js | 1 | base/env | selected-base-server-i1a-i1e.tap |
| server/test/i1e_internal.test.js | 1 | base/env | selected-base-server-i1a-i1e.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | 1 | base/inherited | selected-base-server-nx140.tap |

The Mac FIX2FU and I1e /proc watchdogs leave their own blocked fixtures/timers. Only this session's exact PIDs were signalled after live ancestry and cwd checks, with a second verification before escalation. Evidence: selector-process-audit.json, selector-process-v2-audit.json, owned-fixture-cleanup.jsonl, base-watchdog-cleanup.jsonl and selected-base-{watchdog,i1e}.tap. No process was selected for termination by name, port or base SHA. Unconfirmed failures in finalized reporting groups: 0. The completed continuation is included in the comparison.

## A0–A6 exit ledger and scope

| Gate | Exit / result | Evidence |
|---|---|---|
| A0 source requirements, fragment, parent, twelve blobs | 0 / PASS | requires.json, attachment-checks.json, input-checks.log |
| A1 pre-edit census | 0 / PASS | census.txt |
| A2 failing first | 1 / expected red | base-red.tap |
| A2 final with loader / plain | 0 / 0; 5/5 each | final.tap, final-plain.tap |
| A3 generated merge / check_assets / code commit | 0 / 0 / 0 | merge.log, check_assets.log, code-commit.log |
| A4 live T1 / T2M | 0 / 1; PASS / FAIL | live-T1.log, live-T2M.log, live-summary.json, live/*/*.json |
| A5 named regression candidate / BASE | 1 / 0; four new failures | regression-final.tap, regression-base.tap |
| A5 brand / i18n candidate and BASE | 0 / 0 / 0 / 0 | diagnostic logs, commands.jsonl |
| A5 selector | 124; full=false | selection.json, selector.log |
| A5 selected server continuation | 1; 184 selected files | resume-selection.json, selector-resume.log |
| A6 changed/untracked scope and byte preservation | see final-audit.json | git diff BASE, final-audit.json |
| Provides asset pin / pole-base LITE path | PASS / PASS | js/assets.js, content/gfx/textures.json |
| Provides RESIDENCY_LIVE T1 PASS T2M PASS | FAIL | this report |

Changed/untracked source paths are limited to js/assets.js, content/gfx/textures.json, tests/gfx_gbdcpin_publish.test.mjs and docs/GBDCpin_REPORT.md. No other source, fixture, KNOWLEDGE.md or tool is changed. No full suite, fetch, install, paid API, push, deployment or restart is run. The detached BASE worktree is removed after all replays (base-worktree-remove.log). The report at E/GBDCpin_REPORT.md is byte-identical to docs/GBDCpin_REPORT.md. Final independent checks and commands are listed in self_review.md.

## GBDCpin (2026-11-13)

Publication metadata and an ASSETS_SHA repin do not ensure a live shared material singleton was initialized with that manifest. Check the first shared-library caller and observe at least one real published texture GET. Negative publication tests should remove art in isolated fixture inputs rather than require the production catalogue to remain unpublished. Keep both memory inequalities, the 15% headroom and the scripted drive unchanged when establishing residency fit.

STATUS: NO-GO: T2M live activation still rejects 4,320 decals through token-only shared material initialization; five new read-only regression failures; original selector CLI timed out.
