import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {isDeepStrictEqual as equal} from 'node:util';
import {evaluateAA} from '../../tools/qa/gfx/gbg2_aa.mjs';
import {decodePng} from '../../tools/qa/gfx/png.mjs';
const out=path.resolve('jobs-out/GBG2'),read=p=>fs.existsSync(path.join(out,p))?JSON.parse(fs.readFileSync(path.join(out,p))):null;
const write=(p,v)=>fs.writeFileSync(path.join(out,p),JSON.stringify(v,null,2)+'\n');
const provenance=read('provenance.json'),aa=[],pixels=[],viewRows=[],clockRows=[],captureRows=[];
for(const tier of [3,1]){
 const dir='aa-native-t'+tier,reports=[1,2,3].map(n=>read(dir+'/base-r'+n+'/result.json')).filter(Boolean);
 const pairs=['01','02','12'].map(p=>read(dir+'/base-aa-'+p+'.json')).filter(Boolean),contract=evaluateAA(reports,pairs);
 write(dir+'/base-contract.json',contract);
 const pairRows=pairs.map(c=>{
  for(const v of c.views){
   viewRows.push({tier,pair:path.basename(c.before)+'/'+path.basename(c.after),...v});
   if(!v.diffPixels)continue;
   const a=decodePng(path.join(c.before,v.id+'.png')),b=decodePng(path.join(c.after,v.id+'.png')),points=[];let maxDelta=0;
   for(let i=0;i<a.data.length;i+=4){
    const before=[...a.data.subarray(i,i+4)],after=[...b.data.subarray(i,i+4)];
    if(before.some((value,k)=>value!==after[k])){points.push({x:i/4%a.width,y:Math.floor(i/4/a.width),before,after});maxDelta=Math.max(maxDelta,...before.map((value,k)=>Math.abs(value-after[k])));}
   }
   pixels.push({tier,before:c.before,after:c.after,id:v.id,maxDelta,points});
  }
  return {pair:path.basename(c.before)+'/'+path.basename(c.after),pass:c.pass,exact:c.views.filter(v=>v.identical).length,
   diffPixels:c.views.reduce((n,v)=>n+v.diffPixels,0),protocol:c.protocol,renderer:c.renderer,behavior:c.behavior,
   camera:c.views.every(v=>v.camera),environment:c.views.every(v=>v.environment),counts:c.views.every(v=>v.countsEqual)};
 });
 for(const [index,r] of reports.entries()){
  const log=path.join(out,dir,'base-r'+(index+1),'chrome-processes.jsonl');
  const unknown=new Map();
  if(fs.existsSync(log))for(const line of fs.readFileSync(log,'utf8').split('\n').filter(Boolean)){
   const row=JSON.parse(line);for(const p of row.observations??[])if(p.type==='UNKNOWN')unknown.set(p.pid,{...p,at:row.at});
  }
  captureRows.push({tier,repeat:index+1,views:r.views.length,pass:r.pass,renderer:r.renderer,browserAudit:r.browserAudit,
   errors:{page:r.pageErrors.length,console:r.consoleErrors.length,http:r.httpErrors.length,resource:r.resourceFailures?.length??null},unknown:[...unknown.values()]});
  for(const [i,v] of r.views.entries())clockRows.push({tier,repeat:index+1,id:v.id,before:v.aa.before,reset:v.aa.reset,after:v.aa.after,rendered:v.aa.rendered,
   settings:v.aa.settings,resetEqual:equal(v.aa.reset,reports[0].views[i].aa.reset),afterEqual:equal(v.aa.after,reports[0].views[i].aa.after),
   settingsEqual:equal(v.aa.settings,reports[0].views[i].aa.settings)});
 }
 aa.push({tier,contract,pairs:pairRows,recipe:read(dir+'/aa-summary.json'),candidateCaptured:fs.existsSync(path.join(out,dir,'candidate-r1'))});
}
fs.writeFileSync(path.join(out,'aa-pixels.json.gz'),gzipSync(JSON.stringify(pixels)));
write('aa-clocks.json',clockRows);write('capture-audits.json',captureRows);
const csv=rows=>rows.map(row=>row.map(v=>JSON.stringify(v??'')).join(',')).join('\n')+'\n';
fs.writeFileSync(path.join(out,'aa-views.csv'),csv([['tier','pair','view','identical','diffPixels','bbox','camera','environment','countsEqual'],
 ...viewRows.map(v=>[v.tier,v.pair,v.id,v.identical,v.diffPixels,JSON.stringify(v.bbox),v.camera,v.environment,v.countsEqual])]));
const planning=[];
for(const mode of ['uncapped','vsync'])for(const profile of ['T3','T1']){
 const dir='planner-'+profile.toLowerCase()+'-'+mode,r=read(dir+'/result.json');if(!r)continue;
 const slices=(r.traceEvents??[]).filter(e=>e.type==='slice'),failure=slices.find(s=>s.ms>300);
 const inside=failure?(r.traceEvents??[]).filter(e=>e.type==='pass'&&e.at>=failure.start&&e.at<=failure.end):[];
 planning.push({profile,mode,status:r.status??'UNMEASURED',renderer:r.renderer,readiness:r.readiness?{error:r.readiness.error,hasPlan:r.readiness.hasPlan,waitMs:r.readiness.waitMs,frame:r.readiness.frame}:null,
  slices:slices.length,maxSliceMs:slices.length?Math.max(...slices.map(s=>s.ms??0)):null,failingSlice:failure,completedPasses:inside.map(p=>p.id),
  allPasses:(r.traceEvents??[]).filter(e=>e.type==='pass'),browserAudit:r.browserAudit,error:r.error,traceError:r.traceError});
}
write('planner-summary.json',planning);
fs.writeFileSync(path.join(out,'planner-slices.csv'),csv([['profile','mode','slice','start','end','ms','precedingPauseMs','done'],
 ...planning.flatMap(p=>(read('planner-'+p.profile.toLowerCase()+'-'+p.mode+'/result.json')?.traceEvents??[]).filter(r=>r.type==='slice').map(r=>[p.profile,p.mode,r.index,r.start,r.end,r.ms,r.pauseMs,r.done]))]));
const testLog=fs.existsSync(path.join(out,'test-select.log'))?fs.readFileSync(path.join(out,'test-select.log'),'utf8'):'';
const selector=testLog.match(/^TEST_SELECT pass=[^\r\n]+/gm)?.at(-1)??'PENDING';
const selectedCommand=read('test-select-command.json'),profiles=read('profile-analysis.json')??[];
const baselineComparison=read('baseline-comparison.json');
const selectorFailedFiles=[...testLog.matchAll(/^TEST_SELECT_FAILED ([^\r\n]+)/gm)].map(m=>m[1]);
const summary={schema:'hp.gbg2.summary/1',source:provenance.head,base:provenance.base,aa,captures:captureRows,planning,
 night:read('night-t1.json'),offline:read('planner-timing.json'),injected:read('planner-injected.json'),selector,
 selectedCommand,selectorFailedFiles,baselineComparison,
 status:'NO-GO',reason:'BASE A/A fails the unchanged strict pixel/audit/state rules; candidate progression is blocked; planner admission and remaining Gate B rows are not cleared'};
write('summary.json',summary);
const lines=['# GBG2 — GBG1FUFU real-GPU measurement','',
 `Candidate/noibo at dispatch: \`${provenance.head}\`. Pristine GBG1 BASE: \`${provenance.base}\`. Pinned lite assets: \`${provenance.assetPin}\`. Node ${provenance.node}; Chrome 157; NVIDIA GeForce RTX 4060 Laptop, ANGLE D3D11. All browser commands use gpulock with HPW_GPU_SLOTS=1, bounded outer commands and sequential launches. No push/deploy.`,
 '', '## Plan and reproducibility','',
 'The requested standalone GBG1FU/FUFU report paths do not exist at noibo 0767bce8. Their reviewed sections, including the complete 32-line producer/finalizer proposal and A/A recipe, are appended to docs/GBG1_REPORT.md. XB10b Gate B still requires combined graphics, count/drive, full-art/device coverage and other outstanding owner gates.',
 '',
 `The A/A preload was extracted verbatim from that section (SHA-256 \`${provenance.plan.preloadSha256}\`). The first invocation failed before any browser launch because Node on Windows requires a file: URL for an absolute --import path. Its logs remain in aa-t{3,1}/. The executed native wrapper changes only that path representation; T1 applies the identical recipe with --tier 1. No runtime, original QA module, comparator, pixel, threshold, effect or parity-pin change. Base serving uses the existing absolute archive, verified against ${provenance.baseRuntime.length} Git blobs. The old asset cache lacked 122 files; a separate complete export verifies ${provenance.pinnedAssets.length} pinned blobs.`,
 '', 'Commands/scripts and every exit are under [jobs-out/GBG2](../jobs-out/GBG2/): aa-run.mjs, fixed-final.mjs, aa-native-t{3,1}/recipe-run.mjs, planner-run.mjs, planner-preload.mjs, planner-gpu.mjs and night-run.mjs. The pristine base archive is unchanged. Raw PNGs, pinned asset export and large DevTools traces remain local; manifest.json records their hashes.',
 '', '## Fixed-final A/A — default OFF','',
 'Exactly three independent BASE boots per tier, all C1–C8 day/night views, 384×216 DPR1, lite/MSAA0, seed314159, fixed epoch/date/weather and walk cameras. Each held shot resets ms and timestamp to 10,000,000+1,000,000×(2×sceneIndex+night), RNG to 314159+2×sceneIndex+night and visual phase to 60200+10000×sceneIndex+5000×night. The environment is rebaked once, then exactly eight completed renders at step(1/30), simulation dt=0. Every existing effect and decoded RGBA pixel remains in the strict comparison.',
 '', '| Tier / BASE pair | Exact views / 16 | Different pixels | Camera / environment / counts | Strict verdict |',
 '| --- | ---: | ---: | --- | --- |',
 ...aa.flatMap(a=>a.pairs.map(p=>`| T${a.tier} ${p.pair} | ${p.exact} | ${p.diffPixels} | ${p.camera&&p.environment&&p.counts?'PASS':'FAIL'} | ${p.pass?'PASS':'FAIL'} |`)),
 '', '| Blocked stage | T3 | T1 |', '| --- | --- | --- |',
 '| Candidate captures | 0/48 views, UNMEASURED | 0/48 views, UNMEASURED |',
 '| BASE/candidate comparisons | 0/48 view pairs, UNMEASURED | 0/48 view pairs, UNMEASURED |',
 '', '| Tier / repeat | Views | Page / console / HTTP / resource errors | Launches | Possible browser PIDs | Audit | Closed |',
 '| --- | ---: | --- | ---: | ---: | --- | --- |',
 ...captureRows.map(c=>`| T${c.tier} r${c.repeat} | ${c.views} | ${Object.values(c.errors).join(' / ')} | ${c.browserAudit?.launchAttempts??'—'} | ${c.browserAudit?.observedBrowserProcesses??'—'} | ${c.browserAudit?.status??'UNMEASURED'} | ${c.browserAudit?.allBrowsersClosed?'YES':'NO'} |`),
 '', 'PASS capture audits and zero-pixel equality are both mandatory. UNKNOWN child PIDs remain possible browsers under the unchanged conservative classifier; parentage or later disappearance does not reclassify them. capture-audits.json and each chrome-processes.jsonl preserve PID/parent/creation/type evidence. No repeat was retried or selected to obtain a favorable result.',
 '', 'Both BASE stages fail, so the recipe blocks every candidate boot and all BASE/candidate pairs. Those rows are UNMEASURED. Same-source variability is established; these measurements cannot assign its cause solely to the GPU or prove a candidate regression. Reset/final state and render/pass/target data are in aa-clocks.json; per-view comparisons in aa-views.csv; every differing decoded pixel and RGBA pair in aa-pixels.json.gz. The added evaluateAA helper independently enforces the recipe state/progression rules and never changes the existing comparator.',
 '', '| Tier | Reset drift vs r1 | Final state drift vs r1 | Settings drift vs r1 | Eight renders per shot |',
 '| --- | ---: | ---: | ---: | --- |',
 ...[3,1].map(t=>{const rows=clockRows.filter(c=>c.tier===t);return `| T${t} | ${rows.filter(c=>!c.resetEqual).length} | ${rows.filter(c=>!c.afterEqual).length} | ${rows.filter(c=>!c.settingsEqual).length} | ${rows.length===48&&rows.every(c=>c.rendered===8)?'48/48':'INCOMPLETE'} |`;}),
 '', '## Native planner diagnostics — T3 and T1','',
 'The 32-line proposal is a multi-producer iterator/finalizer rewrite, not 32 changed runtime lines. It is still unimplemented. No broad rewrite fits this task’s ≤40-line gfx repair allowance, and no narrow cause has been demonstrated. The specified prerequisite (all eight producers/finalizer within 300 ms, exact synchronous oracle bytes) therefore cannot pass. The five-profile/240-cell acceptance matrix is not rerun or relabelled; GBG1 remains 0/240 PASS.',
 '', 'Separate diagnostic captures reuse the existing XB5b native boot and exact ON URL at the original T3 PC/T1 phone viewports with hardware MSAA. Only an in-memory observed planner source records preceding pause, synchronous start/end and pass completion; the original two samples around steps.next() and rejection remain. DevTools CPU profiling/tracing is active, so these are diagnostic CPU timings on a real-GPU session, not replacement acceptance/FPS evidence. Uncapped launch flags match GBG1; default-vsync captures test starvation independently. Whole producer callbacks still run synchronously.',
 '', '| Profile / launch | Slices observed | Longest slice ms / 300 | Pass completed in rejected slice | Legacy seed plan exists | Dressing ready | Audit |',
 '| --- | ---: | ---: | --- | --- | --- | --- |',
 ...planning.map(p=>`| ${p.profile} ${p.mode} | ${p.slices} | ${p.maxSliceMs?.toFixed(2)??'UNMEASURED'} | ${p.completedPasses.join(',')||'setup / see trace'} | ${p.readiness?.hasPlan?'YES':'NO'} | ${p.readiness?.frame?.ready?'YES':'NO'} | ${p.browserAudit?.status??'UNMEASURED'} |`),
 '', 'Raw hasPlan=true records the pre-existing legacy pole/wire seed created by street/index.js before deferred planning. Every diagnostic has ready=false, needsInitialPlan=true, builds=0 and a planning failure; only pass1/2 counts are nonzero, with pass3–8 all zero. The rejected generation leaves that seed intact. Plan presence therefore supplies no street-activation PASS.',
 '', '| Profile / launch | Pause before rejected slice ms | Rejected slice ms |', '| --- | ---: | ---: |',
 ...planning.map(p=>`| ${p.profile} ${p.mode} | ${p.failingSlice?.pauseMs?.toFixed(2)??'UNMEASURED'} | ${p.failingSlice?.ms?.toFixed(2)??'UNMEASURED'} |`),
 '', 'Raw boot records, rejection messages, renderer/tier, every slice/pass event, CPU profiles and GC/timeline traces are in planner-{t3,t1}-{uncapped,vsync}/. Their values remain FAIL or UNMEASURED explicitly. planner-summary.json and planner-slices.csv contain the numeric summary.',
 '', profiles.length?'All four CPU profiles attribute the long synchronous work to kerb.run → market/reserveGroup → stalls.extentReason. The hottest sampled locations include stalls.js:100 (pole-offset distance checks inside every envelope sample) and stalls.js:73. For T3 uncapped, kerb.run has 90,385.720 ms inclusive sampled attribution over the whole boot/profile; this is not an isolated-pass GPU timing. Per-stack CPU samples and GC event counts are in profile-analysis.json; nested GC trace durations are not summed as exclusive GC time. The default-vsync failures exclude uncapped scheduling as a sufficient explanation.':'CPU profile analysis is pending.',
 '', '## Offline prerequisite and T1 night','',
 summary.offline?.complete?`The unchanged full-world street_timing command completed=${summary.offline.complete}, all ${summary.offline.passes.length} passes; longest slice ${summary.offline.maxSliceMs?.toFixed(2)} ms against 300 ms; total ${summary.offline.totalMs?.toFixed(2)} ms. Its original final assertion determines the nonzero exit. Full facts, every slice and pass are in planner-timing.json and planner-timing.log.`:'The unchanged full-world street_timing prerequisite has not completed; no passing result is claimed.',
 '', '| Offline rejected slice | Work | Uninterrupted ms / 300 |','| --- | --- | ---: |',
 ...(summary.offline?.slices??[]).map((ms,index)=>({ms,index})).filter(r=>r.ms>300).map((r,i)=>`| ${r.index} | ${['kerb pass4','seating pass5','parked pass6','clutter pass7','decals pass8','finalizer'][i]??'see raw trace'} | ${r.ms.toFixed(4)} |`),
 '', 'This is the original worldSource() CPU input (actual props/RB/terrain, no runtime landmark/tree colliders). Its six over-budget slices include producers and the finalizer; fixing one pole scan alone cannot establish bounded scheduling or canonical byte equivalence for all of them.',
 '', summary.injected?`The exact 256-bay/cafe/hour10 injected callback reproduction rejects at 320 ms against 300 ms (planner-injected.json); this is a deterministic CPU fixture, not GPU performance.`:'The injected 256-bay reproduction is pending.',
 '', 'T1 night uses the original unmodified functional probe/comparator at C2 19:30 and the original four ROI rectangles, sRGB decoding and arithmetic linear Rec.709 means. No gain/ROI change.',
 '', '| ROI | ON/OFF | Gate ≥0.8 |','| --- | ---: | --- |',
 ...(summary.night?.rows??[]).map(r=>`| ${r.id} | ${r.ratio.toFixed(12)} | ${r.pass?'PASS':'FAIL'} |`),
 '', `Overall night gate: ${summary.night?(summary.night.pass?'PASS':'FAIL (including input capture audits)'):'UNMEASURED'}. See night-t1.json, night-t1-{off,on}/result.json and their process logs.`,
 '', '## Validation, scope and remaining gates','',
 'New regression: tests/gfx_gbg2_aa.test.mjs checks complete fixed repeats, zero-pixel/audit/software failures, the reset formula, exactly eight renders and final-state/settings drift. Candidate 3/3 PASS; the copied new test fails because its QA helper is absent on both pristine 0767bce8 and the selector\'s exact noibo SHA below. Evidence: new-test-on-base.log, new-test-on-selector-base.log, new-test-green.log and test-base-worktree.log. The existing GBG1 GPU/clock regressions also pass 6/6 (gbg1-clock-tests.log). No existing assertion is edited.',
 '', 'Required selected tests (no full suite):','', '```text',selector,'```','',
 'Command: node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --concurrency 1 --test-timeout 120000, through gpulock with a bounded outer command. Raw TAP and command/deadline records are retained. A nonzero selector is not relabelled green or automatically described as inherited.',
 '', `The moving noibo ref resolved to \`${selectedCommand?.base??'PENDING'}\` for selection (${selectedCommand?.selected??'—'} files; full=false). It advanced after the captures; the captured candidate remains pinned to 0767bce8. The intervening commits change documentation/OPS3 artifacts, with no runtime, shipped capture protocol, comparator or threshold difference. Dependencies are reused through ignored local junctions (dependencies.json), with no installation or package/lock change. TEMP is shared outside both worktrees.`,
 '', '| Failed selected file | BASE exit | Identical test source | Same named failures on both | Limit |',
 '| --- | ---: | --- | --- | --- |',
 ...(baselineComparison?.rows??[]).map(r=>`| ${r.file} | ${r.baseCode}${r.timedOut?' (timeout)':''} | ${r.sameTestSource?'YES':'NO'} | ${r.allNamesAlsoFailCandidate?r.namedFailures.length+(r.namedFailures.length===1?' name':' names'):'UNPROVEN'} | ${r.limitation??'Named assertions reproduced; no full-module equivalence claim'} |`),
 '', 'Every failed selected file has a targeted run on the exact selector BASE. baseline-comparison.json checks names against actual candidate FAIL entries, not mere test-name presence. This supports the listed repeated assertion failures only. I1e reruns just its failing cleanup case and then reaches its 30 s outer deadline; full-module equivalence is unproven. Pages also reaches its 360 s outer deadline without completed assertions; matching timeout root cause and full-module equivalence remain unproven. NX21 nested failure names are not a leaf-test count. Logs and commands: baseline-failures.json and base-*.tap.raw{,.command.json}.',
 '', '| Candidate selector deadline action | UTC | Owned worker PID | taskkill status |',
 '| --- | --- | ---: | ---: |',
 ...(selectedCommand?.interventions??[]).map(r=>`| ${r.worker.CommandLine.includes('i1e_activation')?'I1e cleanup worker':'Pages worker'} | ${r.at} | ${r.worker.ProcessId} | ${r.kill} |`),
 '', 'The monitor intervened only after an owned worker exceeded 360 s and TAP stayed silent for 180 s; its creation identity and ancestry are recorded in test-select-command.json. The nominal Node test timeout was 120 s, but these workers exceeded it. I1e taskkill returned 0. Pages taskkill returned 255; the selector subsequently recorded a failed file after 371581.051 ms. Neither action nor the eventual selector completion is a PASS or proof of cleanup success. Read-only baseline-processes.jsonl preserves the owned Pages activity and an empty post-run snapshot.',
 '', 'The final read-only closure check finds no surviving process with any of the 11 recorded PID/creation identities and no task-specific I1e root or descendant (final-process-check.json). This establishes that final snapshot only; timeout cause and module equivalence remain unresolved.',
 '', 'Runtime changes: 0 lines in js/gfx/**. Budget/threshold/flag/golden source pins and ASSETS_SHA remain unchanged. Both current owner STATUS lines remain NO-GO with this evidence. Full street activation/budget/visibility, strict OFF certification, combined gfx2=1, full-art/VRAM, other hardware/phone coverage, residency/cache/context restore and owner review remain open. A passing T1 image comparison alone cannot clear Gate B.',
 '', 'STATUS: NO-GO: BASE A/A fails strict pixel/audit/final-state gates; candidate pairs are blocked; planner admission and outstanding Gate B rows remain uncleared',''];
fs.writeFileSync('docs/GBG2_REPORT.md',lines.join('\n'));console.log(JSON.stringify({selector,aa:aa.map(a=>({tier:a.tier,status:a.contract.status})),planning:planning.map(p=>({profile:p.profile,mode:p.mode,max:p.maxSliceMs})),night:summary.night?.pass}));
