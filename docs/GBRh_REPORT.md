# GBRh — view-aware street residency (2026-11-13)

BASE: `f75671df8f3e163597c2ea6ae0e1f7b3f0306722`. Runtime commit: `cc653853263657b98b8fb171714091c33a4ff033`. Branch: `mac/GBRh`. Start: 2026-11-12 19:49:29 UTC (2026-11-13 local). Evidence: `/Users/macstudio/hp-world-work/jobs-out/GBRh` (OUT). The final report-only delivery commit is recorded in OUT/git-state-final.json; final-delivery-verified.log / .run.json record its bounded command and exit. No push, deployment, release, install, external fetch or child agent was used.

The implementation is committed. T1 passes the live CPU fit/drive gate; T2M completes planning and rejects the unchanged missing-art policy for 4,320 decal descriptors. Five original resource diagnostics and three original rendering cases still require allocations before a camera or before a rejected admission. They are new failures, not base/env exemptions; those read-only fixtures are unchanged. The required selector CLI exits 124 after its 3,000 s bound. A UI night case remains unconfirmed, and the final wire correction missed T+100. These unresolved gates forbid GO.

RESIDENCY_LIVE: T1 PASS T2M FAIL

## Implementation and unchanged limits

`createStreetResidency` selects plan cells by full category bounds, orders admission by distance then ID, evicts before allocation and uses LRU among cells outside the visible radius. No camera selects no cells; the orthographic view keeps its original all-world demand and rejects before allocating impossible demand. Wire eviction disposes geometry and deletes its attributes/index. A rejected demand is identified by `resources.admission.fits=false`; all other resource numbers continue to describe actual retained backing, which can still fit because the rejected demand was never allocated.

Lettering requests cards throughout its existing range, plus near entries only where the existing near LOD can be selected, retaining those entries through a hysteresis band. T1 is card-only. A changed cell/representation set rebuilds bounded lettering batches; pending ink uses the same mapped material/program and face buffers as painted ink. The actual atlas maxPages/capacity determines chunk packing (including the T2M one-page effective bound). Painting is serialized per owner and an idle scratch canvas is resized to zero and released. Source buffers stay counted until disposed; combined buffers are sized for the signs that can select their page batch.

The A3 witness found 24,599,640 B of timed T1 dressing still allocated globally and combined CPU backing 64,767,492 B before the dressing extension. R2 therefore authorizes applying the same cell lifecycle to dressing. Bounds union all existing LODs; no LOD/radius/cap is reduced. Kit, bikes and decals keep their prior policies. The retained fallback kit is counted once across the two owners; fallback wire arrays are released before visual activation. The private dressing-bounds helper is in render.js, leaving meshes.js byte-identical to base.

Activation receives cameraNow, registers and compiles every possible street material/object variant against the actual scene target and lights/fog, then rechecks the current camera after compilation yields. Strict and first-ready waiters require zero current pending cells/pages, including after a teleport. Context restoration reconstructs only the current camera set. Frame statistics include the required residency counters and byte peaks for the visual generation.

Both original whole-profile checks retain L, shared terms and error text. budget.js, stats.js, the shared material library, planner, wires.js, street_data.js, yield.js and warmup.js are unchanged. Extra admission checks enforce 15% headroom without altering L.

## Timing and final geometry correction

Red tests were committed at T+5 and the core implementation with held-camera coverage was committed by T+87. Final geometry review then reproduced a boundary regression: building each cell independently reset the whole-plan first coil/tangle lead choice for a shared pole. The final runtime commit preserves that choice as plan metadata and realizes attribute arrays only for admitted cells. The new failing probe and green regression are wire-boundary-red.log and a1-wire-final-verified.log. This correction was committed at 21:59:21 UTC, T+129.9, after the T+100 implementation checkpoint. The final-code timing requirement is FAIL; the report does not hide that miss behind an earlier code commit.

## Visible radii and eviction padding

All lengths are metres. Wire radius comes from WIRE_RADIUS[profile][1] and the same authored/frounded bounds used by wireCellVisible. Lettering/dressing use STREET_RULES.caps.lod_radius_m[profile][2] and the existing full-bounds LOD test. Near ink uses [0], with cards still available. Admission is at r; eviction is beyond r + max(10, 0.1 r). The code names the padding evictMarginM, distinguishing metres from material-kit fractional hysteresis.

| Profile | Existing LOD0/LOD1/cull | Wires r / padding | Lettering r / padding | Dressing r / padding | Near ink r / padding |
| --- | --- | --- | --- | --- | --- |
| T3 | 60 / 160 / 300 | 250 / 25 | 300 / 30 | 300 / 30 | 60 / 10 |
| T2 | 50 / 140 / 260 | 220 / 22 | 260 / 26 | 260 / 26 | 50 / 10 |
| T2M | 30 / 100 / 200 | 200 / 20 | 200 / 20 | 200 / 20 | 30 / 10 |
| T1 | 20 / 70 / 150 | 150 / 15 | 150 / 15 | 150 / 15 | card only |
| T0 | 0 / 50 / 120 | 120 / 12 | 120 / 12 | 120 / 12 | card only |

## Before and after resources

Literal bytes. Margins are L - (owned + shared), and percentages are of L. The acceptance threshold is 15% in both inequalities. Before values are from docs/GBRg_REPORT.md: T1 is the failing permanent owner (a lower bound on whole-street storage); T2M is a partial permanent owner before lettering construction succeeds. The after T1 rows are the combined street including the retained fallback kit. The after T2M row is only the failing timed owner; it is not a whole-street fit certificate. The missing art prevents a complete combined T2M ready/drive measurement.

| Snapshot | L | Texture | Shared texture | CPU backing | Shared CPU | Texture margin B | Texture margin % L | CPU margin B | CPU margin % L |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before T1 / failing permanent | 50,331,648 | 2,059,403,264 | 834,880 | 2,261,702,992 | 834,880 | -2,009,906,496 | -3,993.325 | -2,212,206,224 | -4,395.259 |
| After T1 / initial strict settle | 50,331,648 | 29,360,132 | 834,880 | 40,395,492 | 834,880 | 20,136,636 | 40.008 | 9,101,276 | 18.083 |
| After T1 / drive peak | 50,331,648 | 32,505,860 | 972,480 | 40,790,724 | 972,480 | 16,853,308 | 33.485 | 8,568,444 | 17.024 |
| Before T2M / incomplete permanent | 100,663,296 | 0 | 1,007,616 | 96,058,976 | 1,007,616 | 99,655,680 | 98.999 | 3,596,704 | 3.573 |
| After T2M / rejecting timed owner only | 100,663,296 | 524,288 | 758,592 | 5,800,040 | 758,592 | 99,380,416 | 98.726 | 94,104,664 | 93.485 |
| After T2M / combined ready and drive | 100,663,296 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |

T1 drive snapshots: 16; camera cells: -1:0, 0:-1, 0:0, 0:1. Teleport: `0:-1` → `0:1` (two grid cells in Z). Every captured resource snapshot satisfies both 0.85 L inequalities; every strict cell/teleport snapshot has pendingCells=pendingPages=0. The CPU and texture peak occur in `teleport-pending`. See handoff/T1/live_gbre.json and its progress JSONL; per-slice checks also bound retained painting backing.

Before per-owner split: T1 kit 1,310,192; wires 48,179,040; dressing 1,261,728; signs combined geometry 6,044,544, source buffers 5,540,832, 1,964 pages, texture 2,059,403,264 and CPU atlas 2,199,366,656 B. Before T2M kit 1,310,192; wires 82,217,616; dressing 12,531,168 B; later categories were unmeasured at its original child-construction failure.

After per-owner split at initial T1 strict settlement (kit rows include a borrowed fallback kit; subtract one duplicate 1,310,192 B when summing owners):

| Owner | Kit geometry | Wire geometry | Dressing geometry | Sign geometry / source | Sign pages / textures / CPU atlas | Bike geometry / CPU / texture | Decal geometry |
| --- | ---: | ---: | ---: | --- | --- | --- | ---: |
| 0 | 2,620,384 | 4,843,488 | 110,136 | 118,080 / 432,960 | 28 / 29,360,132 / 29,367,300 | 0 / 0 / 0 | 0 |
| 1 | 1,310,192 | 0 | 1,733,472 | 0 / 0 | 0 / 0 / 0 | 841,332 / 1,169,672 / 0 | 0 |

The complete keyed shared pools and every retained batch attribute/index/instance-matrix byte count are in the JSON owners/shared records. They include shared non-street library allocations; they are not relabeled street-only storage.

## A1 — failing first and residency regressions

Initial red commit `ee1e5b974` preceded implementation. BASE setup succeeds and the primary activation assertion fails with actual `Street dressing resident resources exceed whole-profile budget`, expected null. The final primary base replay has one assertion failure and no import/setup error (a1-base-primary.log). Whole-world synthetic wire attributes alone are 55,910,400 B, above unchanged T1 L. The current in-radius sets fit and tests compare counted bytes with actual retained attribute arrays and atlas/source backing.

The thirteen new cases cover three-plus cell travel, actual disposal/array removal, placeholder-to-ink identity, held font/upload readiness, cold no-camera activation, every warmed variant, current-set restore, unchanged in-radius rejection, T2M bounded packing, measured dressing residency, orthographic preallocation rejection, strict/first-ready teleport settlement, preserving the first failure during cancellation and a camera change while compilation is held, and exact coil/tangle arrays and bounds across a pole shared by two cells, including a cold secondary-only view. New tests self-load register as their first statement and dynamically import repo modules afterward. No final fixture file is added.

| Invocation | Tests | Pass | Fail | Cancelled | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Required combined CI run 1 | 19 | 14 | 5 | 0 | a1-handoff-1.log |
| Required combined CI run 2 | 19 | 14 | 5 | 0 | a1-handoff-2.log |
| Required combined CI run 3 | 19 | 14 | 5 | 0 | a1-handoff-3.log |
| New tests plain node --test | 13 | 13 | 0 | 0 | a1-handoff-plain.log |
| Original GBRg on pinned BASE | 6 | 6 | 0 | 0 | a1-base-gbrg.log |

All thirteen new cases pass in each combined run. The combined command is **not green**: these unchanged GBRg cases require allocations even without a camera or after demand is rejected before allocation, and/or a fully painted allocation snapshot before the check. They are recorded as new contract failures; no fixture, count or completion flag is falsified:

- GBRg activation captures texture overage before disposing real owners
- GBRg activation captures cpu overage before disposing real owners
- GBRg activation captures both overage before disposing real owners
- GBRg update retains both inequalities and owner bytes after a successful activation
- GBRg street settlement and frame failure retain the real activation diagnostic

## A2 — exact requested street subset and planner guard

Pinned BASE: 297 pass, 0 fail (a2-base.log). Final: 297 tests, 294 pass, 3 fail (a2-handoff.log). All remaining failures are new no-camera allocation expectations; the task forbids changing those read-only fixtures:

- all source geometries use bounded cell ranges, never global variant expansion; offline costs equal construction
- post-XB5b9 wire renderer bytes and protected source provenance remain exact
- composed resources account for every atlas page and retained source buffer

The packet-mentioned inherited wires.js mismatch does not reproduce on this pinned Mac BASE; it is not used as an exemption. meshes.js is byte-identical to BASE, so its existing wire/CPU provenance pins remain valid.

| Profile | Pre bytes / SHA-256 | Final bytes / SHA-256 | Equal |
| --- | --- | --- | --- |
| T1 | 86,799,029 / `67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213` | 86,799,029 / `67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213` | True |
| T2M | 97,376,149 / `aa92f5345c60cdf360f75f2e08fcddf5e6ade51a69c792d0d12f61e63405275a` | 97,376,149 / `aa92f5345c60cdf360f75f2e08fcddf5e6ade51a69c792d0d12f61e63405275a` | True |

place.js blob: `999995dda7bf51ed88203227cf298920986b0de3`. Planner modules, authored rules and pass streams are unchanged.

Only authorized expected-hash constant changed: tests/gfx_xb5b8_contract.test.mjs, normalized render.js SHA-256 `2d8c3a229490ac130ca20851b2cdc1566f243c67406b2576c892f9f92e5fba47` → `54e9270a23cadd3e5ac475ecb72b28fbe860e55e8b1b3c1f3131d2d1b9109020`. Its existing two material-import normalization substitutions remain unchanged. tests/gfx_xb5b5_contract.test.mjs is unchanged.

## A3 — live CPU result on final runtime

The copied MAC_ATTACH harness runs one 320×180/DPR1 SwiftShader browser per profile in parallel. No GPU lease or GPU performance claim is made. Native Metal and baked sweeps belong to GBRhM.

| Item | T1 | T2M |
| --- | --- | --- |
| Ready from navigation ms | 165,606.5 | UNMEASURED |
| Ready from configureSession ms | 146,438.8 | UNMEASURED |
| 600 s stop margin from configureSession ms | 453,561.2 | UNMEASURED |
| Renderer / tier | SwiftShader CPU / 1 | SwiftShader CPU / 1 |
| firstPlanMs | 117,440.8 | 124,563.9 |
| First plan slices | 4,680,898 | 4,195,172 |
| Replans | 1 | 1 |
| Builds | 1 | 1 |
| Coalesced refreshes | 0 | 0 |
| Cancelled plans | 0 | 0 |
| Pass counts 1…8 | `{"1":3068,"2":17181,"3":7155,"4":1781,"5":21,"6":17,"7":320,"8":3216}` | `{"1":3068,"2":23570,"3":7155,"4":1971,"5":21,"6":17,"7":372,"8":4320}` |
| Ready / failure | true / null | false / missing published decal art for 4,320 descriptors |
| Pending cells / pages at strict settle | 0 / 0 | UNMEASURED |
| Program creates after ready | 0 | UNMEASURED |
| Page errors | 0 | 0 |
| Final gate | PASS | FAIL |

T1 initial residency: `{"cells":4,"pendingCells":0,"pendingPages":0,"admitted":15,"evicted":0,"textureBytes":29360132,"cpuBytes":36605436,"peakTextureBytes":29360132,"peakCpuBytes":37129724}`. The raw firstReadyAtMs stamp is 165,407.4; reported TTR uses resolution of the first-ready waiter, a conservative observable point. The from-navigation value includes boot before configureSession. Its 453,561.2 ms positive margin predicts the software-lane XB10bKM P3′ 600 s stop bound; it does not certify Metal timings.

T2M firstPlanMs is measured, but first-ready time, strict settlement, drive peak, pending-zero and post-ready program churn remain UNMEASURED. The existing policy rejects before those measurements. No art is synthesized, missing descriptors dropped, policy bypass inserted or radius shortened.

Harness provenance: MAC_ATTACH/measure.mjs SHA-256 `3dd2e151c3d156ee878e294c4da395ec3a23d346eb52fd9caf41920595197a28`; reference live_gbrg.mjs `fc820ce5bd425e8013edb56cbc27bda0287df7f8158fa7448d979c219c964295`. Final OUT/measure.mjs SHA-256 `f47f643cc226faacf02d9e2ddb12e0767f6025a97e189aa926ec4824c3d61871`. Paths/options, required observability and the scripted drive are the only harness changes. Exact diff (OUT/measure.diff retains the original whitespace; blank context lines are displayed empty here):

```diff
--- MAC_ATTACH/measure.mjs
+++ OUT/measure.mjs
@@ -5,13 +5,14 @@
 import {execFileSync} from 'node:child_process';
 import {createHash} from 'node:crypto';

-const root='/Users/macstudio/hp-world-work/macq/wt/GBRg';
+const root='/Users/macstudio/hp-world-work/macq/wt/GBRh';
 const profile=process.argv[process.argv.indexOf('--profile')+1],phase=process.argv.includes('--phase')?process.argv[process.argv.indexOf('--phase')+1]:'before';
 if(!['T3','T2M','T1'].includes(profile))throw Error('Expected --profile T3|T2M|T1');
-const out=path.join('/Users/macstudio/hp-world-work/jobs-out/GBRg',phase,profile);fs.mkdirSync(out,{recursive:true});
+const out=path.join('/Users/macstudio/hp-world-work/jobs-out/GBRh',phase,profile);fs.mkdirSync(out,{recursive:true});
 const {PW_URL}=await import(pathToFileURL(path.join(root,'tools/qa/pw.mjs')));
 const {acquireGpu,gpuChromeArgs}=await import(pathToFileURL(path.join(root,'tools/qa/gpulock.mjs')));
 const {chromium}=await import(PW_URL);
+const {configureSession}=await import(pathToFileURL(path.join(root,'tools/qa/gfx/xb10_perf_golden.mjs')));
 const data={schema:'GBRe-native-readiness/1',attempt:1,startedAt:new Date().toISOString(),
  base:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8',timeout:10000}).trim(),
  sourceSha256:Object.fromEntries(['js/gfx/street/index.js','js/gfx/street/yield.js','js/gfx/street/sign_atlas.js','js/gfx/street/place.js'].map(file=>
@@ -25,7 +26,7 @@
 const progress=async()=>{
  if(!page||ending)return;
  try{const stats=await page.evaluate(()=>{const s=window.__hp?.gfx?.street?.frameStats();return s?{atMs:performance.now(),ready:s.ready,planning:s.planning,needsInitialPlan:s.needsInitialPlan,
-  lastPlanMs:s.lastPlanMs,firstPlanMs:s.firstPlanMs,firstPlanSlices:s.firstPlanSlices,planBusyMs:s.planBusyMs,firstReadyAtMs:s.firstReadyAtMs,planStartedAtMs:s.planStartedAtMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,yieldTasks:s.yieldTasks,maxTaskMs:s.maxTaskMs,idleTasks:s.idleTasks,activeTasks:s.activeTasks,inputPendingYields:s.inputPendingYields,refreshCauses:s.refreshCauses,bootFactChanges:s.bootFactChanges,replans:s.replans,builds:s.builds,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,failure:s.failure,resources:s.resources}:null;});
+  lastPlanMs:s.lastPlanMs,firstPlanMs:s.firstPlanMs,firstPlanSlices:s.firstPlanSlices,planBusyMs:s.planBusyMs,firstReadyAtMs:s.firstReadyAtMs,planStartedAtMs:s.planStartedAtMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,yieldTasks:s.yieldTasks,maxTaskMs:s.maxTaskMs,idleTasks:s.idleTasks,activeTasks:s.activeTasks,inputPendingYields:s.inputPendingYields,refreshCauses:s.refreshCauses,bootFactChanges:s.bootFactChanges,replans:s.replans,builds:s.builds,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,failure:s.failure,resources:s.resources,residency:s.residency}:null;});
   if(stats){fs.appendFileSync(path.join(out,'live_gbre-progress.jsonl'),JSON.stringify(stats)+'\n');console.log('LIVE_PROGRESS '+JSON.stringify(stats));}
  }catch(error){data.progressError=error.message;}
 };
@@ -62,6 +63,7 @@
  data.browserVersion=browser.version();
  if(!data.browserVersion.startsWith('157.'))throw Error('Chromium 157 required');
  context=await browser.newContext({viewport:data.viewport,deviceScaleFactor:1,serviceWorkers:'block'});
+ await context.route('**/*',route=>{const u=new URL(route.request().url());return ['127.0.0.1','localhost'].includes(u.hostname)||u.protocol==='data:'?route.continue():route.abort('blockedbyclient');});
  await context.addInitScript(()=>{
   const intervals=[];let previous;
   function tick(now){if(previous!==undefined)intervals.push({atMs:now,ms:now-previous});previous=now;requestAnimationFrame(tick);}
@@ -82,6 +84,9 @@
    vendor:extension?gl.getParameter(extension.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)};
  });
  if(!/swiftshader/i.test(data.renderer.renderer))throw Error('Expected CPU SwiftShader renderer');
+ await page.evaluate(async()=>{const {programJournal}=await import('/js/gfx/warmup.js');window.__gbrhJournal=programJournal(__hp.renderer);});
+ data.configureSessionStartedAtMs=await page.evaluate(()=>performance.now());
+ data.configureSession=await configureSession(page,{profile,software:true});
  await page.evaluate(()=>{
   window.__hp.pinQuality?.(true);
   for(const dialog of document.querySelectorAll('dialog.demo-dialog[open]'))dialog.close();
@@ -102,7 +107,7 @@
  })();activeSample.catch(()=>{});
  data.settlement=await page.evaluate(async()=>{
   const street=window.__hp.gfx.street,startedAtMs=performance.now();
-  const firstReady=await street.whenSettled({firstReady:true,timeoutMs:600000}),firstResolvedAtMs=performance.now();
+  const firstReady=await street.whenSettled({firstReady:true,timeoutMs:600000}),firstResolvedAtMs=performance.now();window.__gbrhJournal.mark('ready');
   const strict=await street.whenSettled({timeoutMs:600000}),resolvedAtMs=performance.now(),s=street.frameStats();
   return {firstReady,strict,startedAtMs,firstResolvedAtMs,resolvedAtMs,navigationToResolutionMs:resolvedAtMs,
    ready:s.ready,firstReadyAtMs:s.firstReadyAtMs,planStartedAtMs:s.planStartedAtMs,lastPlanMs:s.lastPlanMs,
@@ -111,10 +116,33 @@
    yieldTasks:s.yieldTasks,maxTaskMs:s.maxTaskMs,idleTasks:s.idleTasks,activeTasks:s.activeTasks,inputPendingYields:s.inputPendingYields,
    cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,replans:s.replans,builds:s.builds,
    refreshCauses:s.refreshCauses,bootFactChanges:s.bootFactChanges,passCounts:s.passCounts,planning:s.planning,
-   needsInitialPlan:s.needsInitialPlan,failure:s.failure,resources:s.resources};
+   needsInitialPlan:s.needsInitialPlan,failure:s.failure,resources:s.resources,residency:s.residency};
  });
+ data.firstReadyFromConfigureMs=data.settlement.firstResolvedAtMs-data.configureSessionStartedAtMs;data.firstReadyFromNavigationMs=data.settlement.firstResolvedAtMs;data.stopMarginMs=600000-data.firstReadyFromConfigureMs;
  data.whenSettledResolved=true;save();console.log('LIVE_SETTLED '+JSON.stringify(data.settlement));
  await activeSample;
+
+ data.drive=await page.evaluate(async()=>{
+  const h=__hp,street=h.gfx.street,snapshots=[],origin=h.camera.position.clone();
+  const cells=new Map();for(const sign of street.plan.signs){const old=cells.get(sign.cell);if(!old||Math.hypot(sign.pose.x-origin.x,sign.pose.z-origin.z)<Math.hypot(old.pose.x-origin.x,old.pose.z-origin.z))cells.set(sign.cell,sign);}
+  const ordered=[...cells.values()].sort((a,b)=>Math.hypot(a.pose.x-origin.x,a.pose.z-origin.z)-Math.hypot(b.pose.x-origin.x,b.pose.z-origin.z)||a.cell.localeCompare(b.cell)),targets=ordered.slice(0,3);
+  if(targets.length!==3)throw Error('Three live lettering cells required');
+  let aim={x:origin.x,y:origin.y,z:origin.z};
+  const apply=()=>{h.camera.position.set(aim.x,aim.y,aim.z);h.camera.lookAt(aim.x+20,Math.max(0,aim.y-2),aim.z);h.camera.updateMatrixWorld(true);};
+  h.aerialOff();h.camOcclusion(false);const off=h.hooks.on('camera',apply);window.__gbrhDriveRelease=off;
+  const snapshot=label=>{const s=street.frameStats();snapshots.push({label,atMs:performance.now(),camera:h.camera.position.toArray(),cameraCell:Math.floor(h.camera.position.x/300)+':'+Math.floor(h.camera.position.z/300),ready:s.ready,failure:s.failure,resources:s.resources,residency:s.residency});if(s.failure)throw Error(s.failure.message);};
+  const move=(x,z)=>{h.teleport(x,z,0,.05,.1);aim={x,y:h.camera.position.y,z};apply();street.update(h.camera);};
+  snapshot('initial');
+  for(const [index,sign]of targets.entries()){
+   const start={...aim},steps=Math.max(1,Math.ceil(Math.hypot(sign.pose.x-start.x,sign.pose.z-start.z)/25));
+   for(let step=1;step<=steps;step++){move(start.x+(sign.pose.x-start.x)*step/steps,start.z+(sign.pose.z-start.z)*step/steps);snapshot('drive-'+index+'-'+step);await new Promise(requestAnimationFrame);}
+   await street.whenSettled({timeoutMs:120000});snapshot('strict-cell-'+sign.cell);
+  }
+  const from=[Math.floor(aim.x/300),Math.floor(aim.z/300)],teleport=ordered.filter(s=>{const c=s.cell.split(':').map(Number);return Math.max(Math.abs(c[0]-from[0]),Math.abs(c[1]-from[1]))>=2;}).sort((a,b)=>Math.hypot(a.pose.x-aim.x,a.pose.z-aim.z)-Math.hypot(b.pose.x-aim.x,b.pose.z-aim.z)||a.cell.localeCompare(b.cell))[0];
+  if(!teleport)throw Error('Live teleport target at least two cells away required');
+  move(teleport.pose.x,teleport.pose.z);snapshot('teleport-pending');await street.whenSettled({timeoutMs:120000});snapshot('teleport-strict');
+  return {targets:targets.map(s=>({cell:s.cell,pose:s.pose})),teleport:{from:from.join(':'),to:teleport.cell,pose:teleport.pose},snapshots};
+ });save();
  const postDelay=Math.max(0,data.settlement.resolvedAtMs+30000-await page.evaluate(()=>performance.now()));
  await new Promise(resolve=>setTimeout(resolve,postDelay));
  const intervals=await page.evaluate(()=>window.__gbreFrameIntervals);
@@ -129,19 +157,20 @@
   summary('planning ACTIVE',r=>r.atMs-r.ms>=data.activeStart.atMs&&r.atMs<=Math.min(data.activeEnd.atMs,planEnd)),
   summary('30s after strict settlement',r=>r.atMs-r.ms>=data.settlement.resolvedAtMs&&r.atMs<=data.settlement.resolvedAtMs+30000)
  ];
+ data.programEvents=await page.evaluate(()=>window.__gbrhJournal.events('ready'));data.programCreatesAfterReady=data.programEvents.filter(e=>e.phase==='create').length;
  const s=data.settlement;
  data.planBusyShare=s.planBusyMs/s.lastPlanMs;
- data.checks={softwareRenderer:/swiftshader/i.test(data.renderer.renderer),firstReadyBound:s.firstReadyAtMs!==null&&s.firstReadyAtMs<=300000,
-  strictBound:s.resolvedAtMs<=330000,replans:s.replans===1,coalescedRefreshes:s.coalescedRefreshes===0,
+ data.checks={softwareRenderer:/swiftshader/i.test(data.renderer.renderer),firstReadyBound:s.firstReadyAtMs!==null&&data.firstReadyFromConfigureMs<=600000,
+  strictBound:s.resolvedAtMs-data.configureSessionStartedAtMs<=600000,replans:s.replans===1,coalescedRefreshes:s.coalescedRefreshes===0,
   cancelledPlans:s.cancelledPlans===0,builds:s.builds>=1,passes:[3,4,5,6,7,8].every(id=>s.passCounts[id]>0),
-  failure:s.failure===null,pageErrors:data.pageErrors.length===0,ready:s.ready===true};
+  residency:s.residency.pendingCells===0&&s.residency.pendingPages===0,programs:data.programCreatesAfterReady===0,driveCells:new Set(data.drive.snapshots.map(r=>r.cameraCell)).size>=3,driveSettled:data.drive.snapshots.filter(r=>r.label.startsWith('strict')||r.label==='teleport-strict').every(r=>r.residency.pendingCells===0&&r.residency.pendingPages===0),margin:[s,...data.drive.snapshots].every(r=>r.resources.textureBytes+r.resources.sharedTextureBytes<=.85*r.resources.limitBytes&&r.resources.cpuBackingBytes+r.resources.sharedCpuBackingBytes<=.85*r.resources.limitBytes),failure:s.failure===null,pageErrors:data.pageErrors.length===0,ready:s.ready===true};
  if(Object.values(data.checks).some(ok=>!ok))throw Error('A3 gates failed: '+JSON.stringify(data.checks));
  console.log('LIVE_A3 '+JSON.stringify({checks:data.checks,frameP95:data.frameP95,planBusyShare:data.planBusyShare}));
  data.status='PASS';
 }catch(error){
  data.error=error.message;data.stack=error.stack;data.status='FAIL';
  if(page)try{data.failureStats=await page.evaluate(()=>{const s=window.__hp?.gfx?.street?.frameStats();return s?{ready:s.ready,planning:s.planning,needsInitialPlan:s.needsInitialPlan,
-  lastPlanMs:s.lastPlanMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,
-  replans:s.replans,builds:s.builds,failure:s.failure,resources:s.resources,firstReadyAtMs:s.firstReadyAtMs,passCounts:s.passCounts}:null;});}catch{}
+  atMs:performance.now(),planStartedAtMs:s.planStartedAtMs,firstPlanMs:s.firstPlanMs,firstPlanSlices:s.firstPlanSlices,lastPlanMs:s.lastPlanMs,lastPlanSlices:s.lastPlanSlices,lastPlanYields:s.lastPlanYields,cancelledPlans:s.cancelledPlans,coalescedRefreshes:s.coalescedRefreshes,
+  replans:s.replans,builds:s.builds,failure:s.failure,resources:s.resources,residency:s.residency,firstReadyAtMs:s.firstReadyAtMs,passCounts:s.passCounts}:null;});}catch{}
  console.error('LIVE_FAILURE '+error.message);process.exitCode=1;
 }finally{await cleanup();}
```

Earlier live attempts are retained in after/, after-diagnostic/, final/, verified/, delivery/, acceptance/ and final-code/. The material findings were actual global timed dressing, unused far near-ink entries, loss of a failure during cancellation and screen-target warming creating two programs after ready. Final handoff/ evidence supersedes those attempts; they are not counted as final passes.

## A4 — selector, bounded BASE comparisons and diagnostics

The required nice-background CLI selected 507/1,598 files (full=false), then exited 124 at 3,000 s, stalled after the three `/proc` watchdog failures. It emitted **no TEST_SELECT footer**. A first JSON attempt would have selected the full suite because a newly shared fixture had 43 dependents; that full suite was never run. The fixture was moved inline and the final selection stayed partial.

Supplemental execution uses the unchanged attached runTests/loadSerial exports and the saved selection with the same group concurrency. First it omitted only the bounded BASE-confirmed watchdog file (506 files); that run stalled at I1e cleanup, which also fails and times out identically on BASE. The next call continues the remaining 354 files after the completed 81 root files and 70 preceding v2 files, retaining both excluded cases as base/env failures. These are explicitly supplemental, not a successful original CLI invocation. The 354-file continuation also reached its 2,100 s bound after completing the 84 remaining v2 files, seven page files, 32 other files and 125 server files; NX111 social was partial. A final bounded, niced continuation replays that partial file and the remaining server tail (106 files) with the unchanged selector exports. Its footer, when present below, covers only those 106 files. The original 507-file CLI and the two blocked environment files are not relabeled complete.

Literal footer from selected-server-tail.log:

```text
TEST_SELECT pass=1119 fail=7 files=106 ms=1010641 skip=3
```

Exact-name classification (a base/env label requires a bounded replay on the pinned BASE; UNCONFIRMED is not waived):

| Classification | Exact name | File | BASE evidence |
| --- | --- | --- | --- |
| new / contract blocked | GBRg activation captures texture overage before disposing real owners | tests/gfx_gbrg_resources.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| new / contract blocked | GBRg activation captures cpu overage before disposing real owners | tests/gfx_gbrg_resources.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| new / contract blocked | GBRg activation captures both overage before disposing real owners | tests/gfx_gbrg_resources.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| new / contract blocked | GBRg street settlement and frame failure retain the real activation diagnostic | tests/gfx_gbrg_resources.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| resolved on final (meter units; KIT proof unchanged) | XB3RFU real runtime hysteresis agrees with the residency proof | tests/gfx_xb3rfu_guards.test.mjs | targeted final replay |
| new / contract blocked | all source geometries use bounded cell ranges, never global variant expansion; offline costs equal construction | tests/gfx_xb5b6_contract.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| new / contract blocked | post-XB5b9 wire renderer bytes and protected source provenance remain exact | tests/gfx_xb5b6_contract.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| new / contract blocked | composed resources account for every atlas page and retained source buffer | tests/gfx_xb5b8ffu.test.mjs | a2-base.log / a1-base-gbrg.log: passes on BASE |
| base/env | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | tests/gfx_xb5bsl_slices.test.mjs | base-env-gfx_xb5bsl_slices.log |
| base/env | NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs | base-env-nx86_mackit_negative_fixture.log |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs | base-env-nx86_mackit_negative_fixture.log |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs | base-env-nx86_mackit_negative_fixture.log |
| base/env | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs | base-env-nx86_mackit_negative_fixture.log |
| base/env | NX07 migration scope: migration 220 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base-more-tests_v2_nx07_migration_scope.log |
| base/env | NX07 migration scope: G9r migration 240 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base-more-tests_v2_nx07_migration_scope.log |
| base/env | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | tests/v2/nx46_so_release_metadata.test.mjs | base-more-tests_v2_nx46_so_release_metadata.log |
| base/env | NX48 SHA-256 object-format repositories use their Git blob algorithm | tests/v2/nx48_asset_manifest.test.mjs | base-more-tests_v2_nx48_asset_manifest.log |
| base/env | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-more-tests_v2_nx75_migration_fixture_lifetime.log |
| base/env | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-more-tests_v2_nx75_migration_fixture_lifetime.log |
| base/env | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-more-tests_v2_nx75_migration_fixture_lifetime.log |
| base/env | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base-more-tests_v2_nx75_migration_fixture_lifetime.log |
| base/env | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 runChild timeout reaps a TERM-resistant detached descendant | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 real authority setup fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 real authority dispose fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 runChild cancellation awaits the resistant detached descendant without timing out | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | NX76 runChild spawn error is bounded and leaves the borrowed owner available | tests/v2/nx76_phone_fixture_ownership.test.mjs | base-more-tests_v2_nx76_phone_fixture_ownership.log |
| base/env | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | tests/pages/build_pages.test.mjs | base-more-tests_pages_build_pages.log |
| base/env | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs | base-more-tests_pages_build_pages.log |
| base/env | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | tests/pages/glb_parts.test.mjs | base-more-tests_pages_glb_parts.log |
| base/env | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-more-tests_pages_nx83_release_fixture_lifetime.log |
| base/env | NX83 independent real build outputs clean success, refusal and error siblings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-more-tests_pages_nx83_release_fixture_lifetime.log |
| base/env | NX83 interruption fails the owned child and reaps descendants before scratch deletion | tests/pages/nx83_release_fixture_lifetime.test.mjs | base-more-tests_pages_nx83_release_fixture_lifetime.log |
| base/env | actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | tests/i18n/nx131_js_scan.test.mjs | base-last-i18n.log |
| base/env | NX140 observes a swallowed synchronous handler throw | server/test/nx140_gateway_seq_fuzz.test.js | base-server-nx140_gateway_seq_fuzz.log |
| base/env | NX140 observes an asynchronous handler rejection | server/test/nx140_gateway_seq_fuzz.test.js | base-server-nx140_gateway_seq_fuzz.log |
| base/env | NX140 seeded valid sequences preserve policies, canary and cleaned memory | server/test/nx140_gateway_seq_fuzz.test.js | base-server-nx140_gateway_seq_fuzz.log |
| base/env | NX170 census resolves every non-intentional owned row with no new gaps or rejected writes | server/test/nx170_actor_gate.test.js | base-server-nx170_actor_gate.log |
| base/env | NX196 census resolves every non-intentional platform gap without new gaps or rejected writes | server/test/nx196_platform_gate.test.js | base-server-nx196_platform_gate.log |
| base/env | NX197 census resolves owned eligibility gaps and retains only safety and static limiter rows | server/test/nx197_social_gate.test.js | base-server-nx197_social_gate.log |
| base/env | NX203 exact 40-row policy resolves 18 gates and retains exactly 22 intentional rows | server/test/nx203_safety_routes.test.js | base-server-nx203_safety_routes.log |
| base/env | FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run | tests/fix2fu_watchdog.test.mjs | base-env-watchdog.log |
| base/env | FIX2FU idle watchdog also kills owned descendants with separate process groups | tests/fix2fu_watchdog.test.mjs | base-env-watchdog.log |
| base/env | FIX2FU watchdog preserves the probe exit and summary on normal completion | tests/fix2fu_watchdog.test.mjs | base-env-watchdog.log |
| base/env | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | tests/v2/g16a_ingestion.test.mjs | base-env-g16a_ingestion.log |
| base/env | 390 px day | tests/v2/g17b_cups_tab_dom.test.mjs | base-env-g17b_cups_tab_dom.log, base-last-g17b-contrast.log |
| base/env | 390 px night | tests/v2/g17b_cups_tab_dom.test.mjs | base-last-g17b-contrast.log |
| base/env | 1280 px day | tests/v2/g17b_cups_tab_dom.test.mjs | base-env-g17b_cups_tab_dom.log |
| UNCONFIRMED | 1280 px night | tests/v2/g17b_cups_tab_dom.test.mjs | PENDING |
| base/env | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | tests/v2/g17b_cups_tab_dom.test.mjs | base-env-g17b_cups_tab_dom.log, base-last-g17b-contrast.log |
| base/env | I1e smoke timeout cleans a real detached grandchild before returning | tests/v2/i1e_activation.test.mjs | base-env-i1e_activation.log |
| base/env | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | server/test/i1a_economy.test.js | base-server-i1a_economy.log |
| base/env | I1e rejected options and startup timeout leave no generated fixture or child | server/test/i1e_internal.test.js | base-server-i1e_internal.log |

The additional paired DOM replay changes which day/night child fails: BASE reproduces 390 px night as well as the original day cases; final repeats 1280 px night while a previous final replay passed that child. Because no BASE replay failed the exact 1280 px night name, it remains UNCONFIRMED and unwaived (base-last-g17b-contrast.log / final-last-g17b-contrast.log / final-replay-g17b.log). This is an additional A4 limitation, not a new street fixture exemption. The base/env table is not used to dismiss the eight new resource/no-camera failures. The material-kit guard transiently mistook a street metre padding field for its fractional LOD factor; the final field is evictMarginM, the KIT proof is unchanged and its targeted replay is green (a1-meter-padding.log).

Final and BASE tools/diag.mjs use their own ephemeral loopback servers with quality=lite/software. Both exit 1 due console 404s, with the same 8-path asset-404 set and zero pageerror lines. Both servers close in finally. diag-handoff-driver.json / diag-base-driver.json retain the exact sets; diag-handoff.log / diag-base.log retain the console diagnostics. This meets the stated comparison, not a claim of published missing assets. The final diagnostic was repeated on the final runtime; the diagnostic default does not activate street residency.

## A5 — scope, invariants and knowledge

Scope audit: 0 extra files; index.js 38 changed lines (≤40); git diff --check BASE exits 0. The validated changed-file brand scan has 0 hits. e10/nx225 census: 8/8 pass with no rows added. The global i18n CI scan has the same 20 existing fingerprints on BASE and final, with 0 additions attributable to this work; no JS baseline is edited and no new Vietnamese runtime literal is introduced. The new tests/fixtures contain no host paths, external attachment paths or pinned Git reads.

Diff stat (updated before final delivery):

```text
 KNOWLEDGE.md                                |  14 +
 docs/GBRh_REPORT.md                         | 487 ++++++++++++++++++++++++++++
 js/gfx/street/index.js                      |  38 ++-
 js/gfx/street/render.js                     | 306 ++++++++++++++---
 js/gfx/street/residency.js                  |  72 ++++
 js/gfx/street/sign_atlas.js                 |  35 +-
 js/gfx/street/sign_render.js                |  20 +-
 tests/gfx_gbrh_residency.test.mjs           | 179 ++++++++++
 tests/gfx_gbrh_residency_lifecycle.test.mjs | 124 +++++++
 tests/gfx_xb5b8_contract.test.mjs           |   2 +-
 10 files changed, 1198 insertions(+), 79 deletions(-)
```

KNOWLEDGE.md is append-only under the required run-date heading. Exact appended text (including the meaning of L):

```text

## GBRh (2026-11-13)

- Street wire and lettering ownership follows plan-cell bounds around the current camera. Admission uses WIRE_RADIUS[profile][1] for wires and STREET_RULES.caps.lod_radius_m[profile][2] for lettering; eviction adds max(10 m, 10% of the radius), with LRU removal of cells outside the visible radius under pressure. No camera admits no cells; orthographic views retain their existing all-world visibility and must still fit.
- T1 composition renders cards, so its resident atlas requests cards only. Pending ink uses the same mapped lettering material/program as painted ink. Wire eviction disposes geometry and clears attribute arrays; retained source buffers, canvases, atlas occupancy and the small warm texture remain counted. The fallback kit is counted once across the two visual owners; fallback wire cells are released before activation.
- gfx2TexMiB remains the unchanged L for two separate inequalities: street textures plus shared-library textures, and retained street CPU geometry/atlas backing plus shared-library CPU backing. View residency must preserve 15% headroom in both. Camera teleports make strict settlement wait for the new cells/pages; activation registers and compiles variants before readiness, and context restore rebuilds the current view.
- Runtime source changes invalidate street-plan source hashes even when planner bytes are identical. GBRhM owns Metal T1 and the baked T3/T2M/T1 sweep after merge; XB10bKM must re-bake. See docs/GBRh_REPORT.md for measured results and unresolved fixture contracts; no native GPU certificate is implied by CPU evidence.
- The live CPU witness also found 24,599,640 B of timed dressing retained globally at T1. GBRh therefore applies the same cell lifecycle to dressing, with bounds formed from every existing LOD and the unchanged cull radius. Lettering retains cards throughout that radius and near entries only in the existing near range (plus hysteresis); T1 remains card-only. Atlas painting is serialized so one canonical scratch surface is active per owner, and idle scratch backing is actually released. Combined face buffers hold the signs that can select that page batch, while retained source buffers remain included.
- A pending-owner failure must preserve its first resource diagnostic when cancellation rejects sibling readiness. Existing no-camera tests that require whole-world wire/sign allocations conflict with the new admission contract and remain read-only; missing published decal art is also not bypassed. Their exact gate status is in the report.
- Warm activation against the actual scene render target as well as its lights/fog. A screen-only compile produces different output-colour program variants on the first street draw; residency churn must reuse the target-specific programs retained by its owner.
- Mandatory in-radius demand is checked before allocating new pages/attributes after LRU eviction. An impossible view (including the unchanged orthographic all-world view) keeps the existing error text; its resources describe actual retained bytes and admission.fits=false describes rejected demand, without allocating that demand to make the error snapshot look over budget.
- Compilation can yield while the camera changes. Activation rechecks the camera's resident set after warming, waits for that set's ink, and checks actual backing again before first readiness; the regression holds compilation and a later upload independently.
- Street eviction padding is measured in metres (evictMarginM); material-kit LOD hysteresis is a fraction. Keep those units distinct when observing residency or applying the material kit's 4x4 proof.
- Preserve the whole-plan first coil/tangle lead choice per pole as metadata before building resident wire cells; a pole shared by cells must retain identical vertex arrays even when its first cell is outside the camera range.
```

## Handoffs and final review

Owner XB5b must resolve the eight read-only resource/no-camera fixture contracts without weakening the residency design. The T2M asset/publication owner must resolve missing required decal art; the UI owner must investigate the unconfirmed night case. GBRhM must run Metal T1 and the baked T3/T2M/T1 sweep after merge only after T2M publication/readiness and the read-only fixture contracts are resolved. This report deliberately does not provide the required T1 PASS T2M PASS line. XB10bKM must re-bake: runtime source identities changed even though both planner oracles match. No native GPU, image-parity or baked-sweep certificate is asserted here.

The detached base worktree was removed with git worktree remove --force OUT/prewt; prewt-cleanup.run.json records the bounded cleanup and exit. The node_modules symlink targets were not removed. OUT/self_review.md maps R1–R6, A1–A5, the contract/provides checks and cleanup to PASS/FAIL with commands/evidence. Unresolved failures remain NO-GO.

## Command and exit ledger

ROOT means the dispatched worktree; PREWT means OUT/prewt. Commands run with pipefail and the recorded timeout/TERM/5 s escalation. The initial read-only inspection covered docs/GBRg_REPORT.md first, CLAUDE.md, relevant KNOWLEDGE entries and the renderer/index/atlas/tests. Ancestry e2dbd17573fb69a44168e2603abb772e945f1dfd → BASE exits 0; detached prewt creation and dependency symlinks exit 0. The original base-red and base-subset commands are retained in a1-base-red.log (exit 1) and a2-base.log (exit 0); pre-oracle .exit.json files retain each exact command/exit. git diff/check/commit and helper inspection results are in the session transcript and scope-audit.json. The first audit helper hit its output buffer while reading the large handbook; the evidence-only buffer was increased and the audit reran green.

All bounded run records, including intermediate diagnostics, are in OUT/commands.json. Literal validation commands and exits:

- **selector-json** — exit 0, 1.574 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/macq/jobs/GBRh/incoming/inputs/box-attach/primer/test_select.mjs --base f75671df8f3e163597c2ea6ae0e1f7b3f0306722 --json --no-cache` Evidence: selector-json.log / .run.json.
- **a2-final** — exit 1, 309.922 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-final.log / .run.json.
- **live-T2M** — exit 1, 201.953 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase after` Evidence: live-T2M.log / .run.json.
- **live-T1** — exit 1, 177.721 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase after` Evidence: live-T1.log / .run.json.
- **selector-json-final** — exit 0, 1.763 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node /Users/macstudio/hp-world-work/macq/jobs/GBRh/incoming/inputs/box-attach/primer/test_select.mjs --base f75671df8f3e163597c2ea6ae0e1f7b3f0306722 --json --no-cache` Evidence: selector-json-final.log / .run.json.
- **oracle-final-T2M** — exit 0, 84.76 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T2M --out OUT/oracle-final-T2M` Evidence: oracle-final-T2M.log / .run.json.
- **oracle-final-T1** — exit 0, 91.492 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out OUT/oracle-final-T1` Evidence: oracle-final-T1.log / .run.json.
- **selector-run** — exit 124, 3,000.048 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 3000s node /Users/macstudio/hp-world-work/macq/jobs/GBRh/incoming/inputs/box-attach/primer/test_select.mjs --base f75671df8f3e163597c2ea6ae0e1f7b3f0306722 --run --no-cache` Evidence: selector-run.log / .run.json.
- **a1-base-final** — exit 1, 2.14 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-base-final.log / .run.json.
- **a1-final-1** — exit 1, 2.682 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-1.log / .run.json.
- **a1-final-2** — exit 1, 2.464 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-2.log / .run.json.
- **a1-final-3** — exit 1, 2.384 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-3.log / .run.json.
- **live-repeat-T2M** — exit 1, 478.356 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase after-diagnostic` Evidence: live-repeat-T2M.log / .run.json.
- **live-repeat-T1** — exit 1, 214.532 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase after-diagnostic` Evidence: live-repeat-T1.log / .run.json.
- **base-env-watchdog** — exit 124, 300.023 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/fix2fu_watchdog.test.mjs` Evidence: base-env-watchdog.log / .run.json.
- **i18n-final** — exit 1, 9.901 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node tools/check_i18n_js.mjs --ci --json` Evidence: i18n-final.log / .run.json.
- **i18n-base** — exit 1, 11.655 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 180s node tools/check_i18n_js.mjs --ci --json` Evidence: i18n-base.log / .run.json.
- **live-final-T2M** — exit 1, 425.023 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase final` Evidence: live-final-T2M.log / .run.json.
- **live-final-T1** — exit 1, 397.905 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase final` Evidence: live-final-T1.log / .run.json.
- **a1-delivery-1** — exit 1, 3.351 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-delivery-1.log / .run.json.
- **a1-base-delivery** — exit 1, 2.614 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-base-delivery.log / .run.json.
- **a2-delivery** — exit 1, 284.239 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-delivery.log / .run.json.
- **a1-delivery-2** — exit 1, 3.209 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-delivery-2.log / .run.json.
- **a1-delivery-3** — exit 1, 3.201 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-delivery-3.log / .run.json.
- **live-verified-T2M** — exit 1, 295.574 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase verified` Evidence: live-verified-T2M.log / .run.json.
- **live-verified-T1** — exit 0, 263.55 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase verified` Evidence: live-verified-T1.log / .run.json.
- **a1-base-gbrg** — exit 0, 1.114 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs` Evidence: a1-base-gbrg.log / .run.json.
- **live-delivery-T2M** — exit 1, 415.386 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase delivery` Evidence: live-delivery-T2M.log / .run.json.
- **live-delivery-T1** — exit 0, 204.774 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase delivery` Evidence: live-delivery-T1.log / .run.json.
- **selected-complement** — exit 124, 3,000.035 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 3000s node OUT/selected_complement.mjs` Evidence: selected-complement.log / .run.json.
- **a2-acceptance** — exit 1, 301.825 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-acceptance.log / .run.json.
- **diag-base** — exit 1, 53.613 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 600s node OUT/diag_driver.mjs PREWT diag-base` Evidence: diag-base.log / .run.json.
- **diag-final** — exit 1, 55.46 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 600s node OUT/diag_driver.mjs ROOT diag-final` Evidence: diag-final.log / .run.json.
- **live-acceptance-T2M** — exit 1, 218.53 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase acceptance` Evidence: live-acceptance-T2M.log / .run.json.
- **live-acceptance-T1** — exit 0, 193.61 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase acceptance` Evidence: live-acceptance-T1.log / .run.json.
- **oracle-delivery-T2M** — exit 0, 73.685 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T2M --out OUT/oracle-delivery-T2M` Evidence: oracle-delivery-T2M.log / .run.json.
- **oracle-delivery-T1** — exit 0, 81.242 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out OUT/oracle-delivery-T1` Evidence: oracle-delivery-T1.log / .run.json.
- **a1-plain** — exit 0, 2.675 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-plain.log / .run.json.
- **a1-base-acceptance** — exit 1, 3.231 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-base-acceptance.log / .run.json.
- **a1-acceptance-1** — exit 1, 3.596 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-acceptance-1.log / .run.json.
- **a2-acceptance-final** — exit 1, 307.895 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-acceptance-final.log / .run.json.
- **a1-acceptance-2** — exit 1, 3.389 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-acceptance-2.log / .run.json.
- **a1-acceptance-3** — exit 1, 3.512 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-acceptance-3.log / .run.json.
- **live-final-code-T2M** — exit 1, 210.513 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase final-code` Evidence: live-final-code-T2M.log / .run.json.
- **live-final-code-T1** — exit 0, 475.405 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase final-code` Evidence: live-final-code-T1.log / .run.json.
- **a1-plain-final** — exit 0, 3.134 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-plain-final.log / .run.json.
- **a1-base-final-code** — exit 124, 900.033 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-base-final-code.log / .run.json.
- **a1-final-code-1** — exit 1, 4.308 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-code-1.log / .run.json.
- **a2-final-code** — exit 1, 267.746 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-final-code.log / .run.json.
- **a1-final-code-2** — exit 1, 4.039 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-code-2.log / .run.json.
- **a1-final-code-3** — exit 1, 3.949 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-final-code-3.log / .run.json.
- **live-current-T2M** — exit 1, 394.042 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase current` Evidence: live-current-T2M.log / .run.json.
- **live-current-T1** — exit 0, 197.227 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase current` Evidence: live-current-T1.log / .run.json.
- **base-env-gfx_xb5bsl_slices** — exit 1, 4.988 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5bsl_slices.test.mjs` Evidence: base-env-gfx_xb5bsl_slices.log / .run.json.
- **base-env-nx86_mackit_negative_fixture** — exit 1, 3.094 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs` Evidence: base-env-nx86_mackit_negative_fixture.log / .run.json.
- **base-env-g16a_ingestion** — exit 1, 0.507 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs` Evidence: base-env-g16a_ingestion.log / .run.json.
- **base-env-g17b_cups_tab_dom** — exit 1, 3.563 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs` Evidence: base-env-g17b_cups_tab_dom.log / .run.json.
- **oracle-current-T1** — exit 0, 86.505 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out OUT/oracle-current-T1` Evidence: oracle-current-T1.log / .run.json.
- **oracle-current-T2M** — exit 0, 76.546 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T2M --out OUT/oracle-current-T2M` Evidence: oracle-current-T2M.log / .run.json.
- **base-env-i1e_activation** — exit 124, 300.019 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/i1e_activation.test.mjs` Evidence: base-env-i1e_activation.log / .run.json.
- **selected-remainder** — exit 124, 2,100.027 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 2100s node OUT/selected_remainder.mjs` Evidence: selected-remainder.log / .run.json.
- **a1-base-primary** — exit 1, 0.58 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=GBRh all-world overage activates a fitting camera set and evicts across three cells' tests/gfx_gbrh_residency.test.mjs` Evidence: a1-base-primary.log / .run.json.
- **a2-authoritative** — exit 1, 331.136 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-authoritative.log / .run.json.
- **i18n-authoritative** — exit 1, 11.913 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node tools/check_i18n_js.mjs --ci --json` Evidence: i18n-authoritative.log / .run.json.
- **a1-authoritative-1** — exit 1, 4.62 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-authoritative-1.log / .run.json.
- **a1-plain-authoritative** — exit 0, 3.397 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-plain-authoritative.log / .run.json.
- **a1-authoritative-2** — exit 1, 4.161 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-authoritative-2.log / .run.json.
- **a1-authoritative-3** — exit 1, 3.918 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-authoritative-3.log / .run.json.
- **base-more-tests_pages_build_pages** — exit 1, 290.007 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/pages/build_pages.test.mjs` Evidence: base-more-tests_pages_build_pages.log / .run.json.
- **base-more-tests_pages_glb_parts** — exit 1, 62.784 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/pages/glb_parts.test.mjs` Evidence: base-more-tests_pages_glb_parts.log / .run.json.
- **base-more-tests_pages_nx83_release_fixture_lifetime** — exit 1, 188.63 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/pages/nx83_release_fixture_lifetime.test.mjs` Evidence: base-more-tests_pages_nx83_release_fixture_lifetime.log / .run.json.
- **base-more-tests_v2_nx07_migration_scope** — exit 1, 29.61 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs` Evidence: base-more-tests_v2_nx07_migration_scope.log / .run.json.
- **base-more-tests_v2_nx46_so_release_metadata** — exit 1, 1.496 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx46_so_release_metadata.test.mjs` Evidence: base-more-tests_v2_nx46_so_release_metadata.log / .run.json.
- **base-more-tests_v2_nx48_asset_manifest** — exit 1, 27.896 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx48_asset_manifest.test.mjs` Evidence: base-more-tests_v2_nx48_asset_manifest.log / .run.json.
- **base-more-tests_v2_nx75_migration_fixture_lifetime** — exit 1, 36.293 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs` Evidence: base-more-tests_v2_nx75_migration_fixture_lifetime.log / .run.json.
- **base-more-tests_v2_nx76_phone_fixture_ownership** — exit 1, 0.689 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs` Evidence: base-more-tests_v2_nx76_phone_fixture_ownership.log / .run.json.
- **base-last-i18n** — exit 1, 26.311 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs` Evidence: base-last-i18n.log / .run.json.
- **final-replay-g17b** — exit 1, 4.45 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs` Evidence: final-replay-g17b.log / .run.json.
- **a1-wire-final** — exit 1, 1.164 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs` Evidence: a1-wire-final.log / .run.json.
- **a1-wire-final-verified** — exit 0, 1.144 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs` Evidence: a1-wire-final-verified.log / .run.json.
- **live-handoff-T1** — exit 0, 331.575 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T1 --phase handoff` Evidence: live-handoff-T1.log / .run.json.
- **live-handoff-T2M** — exit 1, 302.648 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1500s node OUT/measure.mjs --profile T2M --phase handoff` Evidence: live-handoff-T2M.log / .run.json.
- **a1-handoff-1** — exit 1, 5.066 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-handoff-1.log / .run.json.
- **a1-handoff-2** — exit 1, 3.594 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-handoff-2.log / .run.json.
- **base-server-i1a_economy** — exit 1, 6.474 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/i1a_economy.test.js` Evidence: base-server-i1a_economy.log / .run.json.
- **base-server-i1e_internal** — exit 1, 16.115 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/i1e_internal.test.js` Evidence: base-server-i1e_internal.log / .run.json.
- **a1-handoff-3** — exit 1, 3.527 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrg_resources.test.mjs tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-handoff-3.log / .run.json.
- **a1-handoff-plain** — exit 0, 2.596 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s node --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbrh_residency.test.mjs tests/gfx_gbrh_residency_lifecycle.test.mjs` Evidence: a1-handoff-plain.log / .run.json.
- **a2-handoff** — exit 1, 304.763 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_gbrd_glyph_bounds.test.mjs tests/gfx_street_hook.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_place.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b4_contract.test.mjs tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs tests/gfx_xb5b7_contract.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_xb5b9_contract.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs` Evidence: a2-handoff.log / .run.json.
- **selected-server-tail** — exit 1, 1,010.708 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 1200s nice -n 10 node OUT/selected_server_tail.mjs` Evidence: selected-server-tail.log / .run.json.
- **selector-json-handoff** — exit 0, 1.723 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s nice -n 10 node /Users/macstudio/hp-world-work/macq/jobs/GBRh/incoming/inputs/box-attach/primer/test_select.mjs --base f75671df8f3e163597c2ea6ae0e1f7b3f0306722 --json --no-cache` Evidence: selector-json-handoff.log / .run.json.
- **oracle-handoff-T1** — exit 0, 77.017 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T1 --out OUT/oracle-handoff-T1` Evidence: oracle-handoff-T1.log / .run.json.
- **oracle-handoff-T2M** — exit 0, 72.925 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 900s node tools/gfx/street_oracle.mjs --mode sync --profile T2M --out OUT/oracle-handoff-T2M` Evidence: oracle-handoff-T2M.log / .run.json.
- **diag-handoff** — exit 1, 45.384 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 600s env 'CHROME_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' 'HPW_QA_EXTRA=&assetsrc=local&server=off' node OUT/diag_driver.mjs ROOT diag-handoff` Evidence: diag-handoff.log / .run.json.
- **base-server-nx140_gateway_seq_fuzz** — exit 1, 48.328 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` Evidence: base-server-nx140_gateway_seq_fuzz.log / .run.json.
- **final-source-checks** — exit 0, 0.089 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 50s python3 OUT/final_checks.py` Evidence: final-source-checks.log / .run.json.
- **final-scope-audit** — exit 0, 0.5 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 50s node OUT/audit.mjs` Evidence: final-scope-audit.log / .run.json.
- **base-server-nx170_actor_gate** — exit 1, 21.624 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/nx170_actor_gate.test.js` Evidence: base-server-nx170_actor_gate.log / .run.json.
- **base-server-nx203_safety_routes** — exit 1, 1.747 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/nx203_safety_routes.test.js` Evidence: base-server-nx203_safety_routes.log / .run.json.
- **base-server-nx196_platform_gate** — exit 1, 29.051 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/nx196_platform_gate.test.js` Evidence: base-server-nx196_platform_gate.log / .run.json.
- **base-server-nx197_social_gate** — exit 1, 6.622 s; cwd PREWT/server. `timeout --signal=TERM --kill-after=5s 300s node --test --test-reporter=tap --test-concurrency=1 test/nx197_social_gate.test.js` Evidence: base-server-nx197_social_gate.log / .run.json.
- **base-last-g17b-contrast** — exit 1, 3.761 s; cwd PREWT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs` Evidence: base-last-g17b-contrast.log / .run.json.
- **final-last-g17b-contrast** — exit 1, 3.671 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 300s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g17b_cups_tab_dom.test.mjs` Evidence: final-last-g17b-contrast.log / .run.json.
- **prewt-cleanup** — exit 0, 0.872 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 120s git worktree remove --force PREWT` Evidence: prewt-cleanup.log / .run.json.
- **final-delivery** — exit 1, 1.556 s; cwd ROOT. `timeout --signal=TERM --kill-after=5s 180s python3 OUT/deliver.py` Evidence: final-delivery.log / .run.json.

STATUS: NO-GO: PARTIAL — T2M missing published decal art; eight new read-only contract failures; required selector CLI timed out; one DOM case unconfirmed; final wire correction missed T+100.
