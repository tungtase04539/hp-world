// Generate the report exclusively from saved raw outputs and source locations.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url));
const opt=name=>{const i=process.argv.indexOf(name),value=i>=0?process.argv[i+1]:null;if(!value||value.startsWith('--'))throw Error(`Required argument: ${name}`);return value;};
const raw=path.resolve(opt('--raw'));
const dir=path.join(root,'docs/nightfix-1');fs.mkdirSync(dir,{recursive:true});
const read=name=>fs.readFileSync(path.join(raw,name),'utf8'),json=name=>JSON.parse(read(name));
const n=x=>Number(x).toLocaleString('en-US'),pct=(a,b)=>b?(100*a/b).toFixed(4)+'%':'—';
const sum=(rows,key)=>rows.reduce((total,row)=>total+row[key],0);
const source=(file,needle)=>{
  const lines=fs.readFileSync(path.join(root,file),'utf8').split(/\r?\n/),at=lines.findIndex(line=>line.includes(needle));
  assert.ok(at>=0,`${file}: ${needle}`);return `\`${file}:${at+1}\``;
};
function tap(text){
  const result={};
  for(const match of text.matchAll(/^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) ([\d.]+)$/gm))result[match[1]]=Number(match[2]);
  assert.ok(Number.isFinite(result.tests),'incomplete TAP output');
  result.failures=[...text.matchAll(/^([ \t]*)not ok \d+ - (.+)$/gm)].map(m=>({indent:m[1].length,name:m[2]}));
  return result;
}
const diff=(before,after,key=x=>x)=>{
  const counts=new Map();for(const x of before){const k=key(x);counts.set(k,(counts.get(k)||0)+1);}
  return after.filter(x=>{const k=key(x),count=counts.get(k)||0;if(count){counts.set(k,count-1);return false;}return true;});
};
const beforeMeta=json('base-tests.json'),afterMeta=json('result-tests.json'),suites=[];
for(const name of ['full','dom','net','cityx','atlas','server','tools']){
  const before=tap(read(`base-${name}.tap`)),after=tap(read(`result-${name}.tap`));
  const key=x=>`${x.indent}:${x.name}`;
  suites.push({name,before,after,newFailures:diff(before.failures,after.failures,key),resolvedFailures:diff(after.failures,before.failures,key),
    addedFiles:diff(beforeMeta[name].files,afterMeta[name].files),beforeRun:beforeMeta[name],afterRun:afterMeta[name]});
}
const atlas=json('atlas.json'),budget=json('budget.json'),streaming=json('streaming.json'),runtime=json('runtime.json');
const base=json('base-identity.json'),result=json('result-identity.json'),baseBuild=json('base-build.json'),resultBuild=json('result-build.json');
const beforeFiles=new Map(base.selected.map(f=>[f.path,f])),afterFiles=new Map(result.selected.map(f=>[f.path,f]));
const planDiff={added:[...afterFiles.keys()].filter(p=>!beforeFiles.has(p)),removed:[...beforeFiles.keys()].filter(p=>!afterFiles.has(p)),
  modified:[...afterFiles.keys()].filter(p=>beforeFiles.has(p)&&beforeFiles.get(p).oid!==afterFiles.get(p).oid)};
const identical=(a,b)=>JSON.stringify(a.map(x=>[x.path,x.oid]))===JSON.stringify(b.map(x=>[x.path,x.oid]));
assert.deepEqual(base.mapdata,result.mapdata);assert.equal(identical(base.cityxContent,result.cityxContent),true);assert.equal(identical(base.traffic,result.traffic),true);
assert.equal(result.cityxSelected.length,0);assert.equal(result.refused.length,0);
const changed=execFileSync('git',['diff','--name-only',base.sha,result.sha],{cwd:root,encoding:'utf8'}).trim().split('\n');
assert.ok([...planDiff.added,...planDiff.modified,...planDiff.removed].every(p=>changed.includes(p)));
const assetsSha=fs.readFileSync(path.join(root,'js/assets.js'),'utf8').match(/export const ASSETS_SHA = '([^']+)'/)[1];
let assetsAvailable=true;try{execFileSync('git',['cat-file','-e',`${assetsSha}^{commit}`],{cwd:root,stdio:'pipe'});}catch{assetsAvailable=false;}
const regressions=suites.filter(s=>s.newFailures.length||s.after.fail>s.before.fail||s.after.cancelled>s.before.cancelled);
const blockers=[];
if(regressions.length)blockers.push('test regressions remain');
if(baseBuild.exit||resultBuild.exit)blockers.push('default Pages build blocked by unavailable local build dependencies/assets');
if(!base.requestedBaseAvailable)blockers.push('requested historical base is unavailable; comparison uses the supplied input snapshot');
const status=blockers.length?`STATUS: NO-GO: ${blockers.join('; ')}`:'STATUS: GO';
const finalShaderContract=tap(read('final-shader-contract.tap'));
const verification={finalShaderContract,baseline:base.sha,runtime:result.sha,requestedBase:base.requestedBase,requestedBaseAvailable:base.requestedBaseAvailable,
  assetsSha,assetsAvailable,suites,planDiff,baseBuild,resultBuild,mapdata:result.mapdata,cityxSelected:result.cityxSelected,
  cityxPayloadsUnchanged:true,trafficUnchanged:true,regressions:regressions.map(s=>s.name),status};
fs.writeFileSync(path.join(dir,'verification.json'),JSON.stringify(verification,null,2)+'\n');
// Retain raw TAP, commands, identity records and failed build logs in the repo.
const artifacts=['final-shader-contract.tap','atlas.json','budget.json','streaming.json','runtime.json','base-tests.json','result-tests.json','base-identity.json','result-identity.json',
  ...suites.flatMap(s=>[`base-${s.name}.tap`,`result-${s.name}.tap`])];
for(const name of artifacts)fs.writeFileSync(path.join(dir,name+'.gz'),gzipSync(fs.readFileSync(path.join(raw,name)),{level:9,mtime:0}));
for(const name of ['base-build.json','result-build.json','base-build.log','result-build.log'])fs.copyFileSync(path.join(raw,name),path.join(dir,name));
const lines=[],add=s=>lines.push(s),table=(heads,rows)=>{add('| '+heads.join(' | ')+' |');add('| '+heads.map(()=> '---').join(' | ')+' |');for(const row of rows)add('| '+row.join(' | ')+' |');add('');};
add('# NIGHTFIX-1 report\n');
add(`Implementation and offline measurements use supplied input snapshot \`${base.sha}\` and runtime \`${result.sha}\`. The requested \`${base.requestedBase}\` object is absent from this isolated Git copy, so historical identity with that revision is unverified. No browser, GPU, network fetch, tile regeneration, traffic edit or push was performed.\n`);
add('The numerical atlas gate and the focused CITYX regressions pass. Release acceptance remains blocked by the unavailable default build; the complete suite comparison below retains pre-existing failures. All quantitative values and file locations in this report are generated from saved raw outputs/source by `tools/qa/nightfix_report.mjs`.\n');
add('## Changes\n');
table(['Item','Behavior and source'],[
  ['A1',`D_RAIL/D_DOOR fetch genuine glass membership and use it only for night emission; real glass stays lit, daytime weights/reflection remain exact. ${source('js/citygen.js','const DETAIL_GLASS_GLSL')}, ${source('js/citygen.js','float nightGlass =')}. CITYX inherits this and uses a new cache key: ${source('js/cityx_materials.js',"'-cityx-safe-sides-v3'")}.`],
  ['A2',`The shared core lit gate suppresses closed warehouse/shutter regions while preserving the sign band and open shutter gap. No separate CITYX gate. ${source('js/citygen.js','lit *= (isG')}. Text/placement contract: ${source('tests/nightfix.test.mjs','const gate =')}.`],
  ['B1',`Own cell first, near-player cells next, then an unclamped resident bonus including pending/building cells. ${source('js/cityx_policy.js','const own=')}. Real-loader regression: ${source('tests/cityx.test.mjs',"test('resident priority")}.`],
  ['B2',`Thin props only in the affected cells at the lowest tier, with payload-hash-guarded measured cost overrides. ${source('js/cityx_policy.js','const TIER0_THIN')}, ${source('js/cityx_policy.js','export function cityxTileCost')}. The original manifest stays untouched; budget audits use the effective runtime cost and independently verify actual buffers.`],
  ['B3',`Compressed byte size extends the IO deadline; failures back off exponentially to a cap, reset on successful publication, and preserve stale/cancel/dispose guards. Synchronous builder failures also back off. ${source('js/cityx_loader.js','export const CITYX_IO')}, ${source('tests/cityx_loader_fuzz.test.mjs',"test('seeded loader fuzz")}.`],
  ['B4',`Any resident group with the mall mesh owns the existing landmark label. ${source('js/cityx.js','export function cityxHasMall')}, ${source('js/cityx.js','if(mall&&cityxHasMall')}.`],
  ['B5',`Retiring groups keep their residency budget until the fade ends. Reselection reverses the current mask and reuses the group; obsolete retirement callbacks are ignored. Shutdown disposes immediately. ${source('js/cityx_handoff.js','remove(key,done=')}, ${source('js/cityx_loader.js','function finishRemove')}, ${source('js/cityx.js','retire(key,value,done)')}.`],
  ['B6',`Runtime lamp geometry matches core pole/arm proportions. Instancing samples decoded walking surfaces and raises the glow above them. ${source('js/cityx_materials.js','export const CITYX_LAMP')}, ${source('js/cityx_surface.js','export function* cityxWalkingLevels')}, ${source('js/cityx.js','const lampSurface=')}.`],
]);
add('## Part A offline gate\n');
add(`${atlas.method}\n`);
add(`Atlas widths: ${atlas.sizes.map(n).join(', ')} pixels; subpixel phases: ${atlas.phases.map(n).join(', ')}. Evaluated ${n(atlas.rows.length)} module/variant/mip rows and ${n(sum(atlas.rows,'samples'))} samples. Atlas RGBA buffers match the input byte for byte at both resolutions. No GPU luminance or screenshot result is inferred from these CPU counts.\n`);
const names=[...new Set(atlas.rows.map(r=>r.name))],changedNames=names.filter(name=>atlas.rows.some(r=>r.name===name&&!r.identical));
add(`The ${n(names.length-changedNames.length)} other modules have identical float-buffer hashes before/after at every measured resolution, mip and variant. Changed night outputs are limited to ${changedNames.map(s=>'`'+s+'`').join(', ')}. Day-weight differences across all samples: ${n(sum(atlas.rows,'dayDifferent'))}.\n`);
table(['Variant','Normalized shader before / after SHA-256'],atlas.shaderProof.map(p=>[p.variant,`\`${p.beforeHash}\` / \`${p.normalizedAfterHash}\``]));
add('The shader identity check removes only the declared night gate, night-glass expression and its extra membership fetch, then requires the entire remaining shader to match. Detail cells do not enter the daytime reconstruction branch. Their new membership result feeds only `fabGlow`, and the final emissive expression multiplies that term by the night factor `emissive.r`; diffuse colour, sky reflection and `fabDay` are unchanged. The existing seed-selection expression is unchanged; forcing a lit seed measures the worst case, while unit checks also cover unlit seeds.\n');
const width=Math.max(...atlas.sizes),mip=Math.min(...atlas.rows.map(r=>r.mip));
const native=atlas.rows.filter(r=>r.size===width&&r.mip===mip),coreRows=native.filter(r=>r.variant==='core');
add(`False-glass candidates per module at atlas width ${n(width)}, mip ${n(mip)} (% of all sampled texels). A candidate has positive night-glass classification with no real glass support. This column precedes the ground lit gate; candidate edges remaining in a sign band are not closed-door glow. Physical cells are listed; aliases share their underlying cell. All mip counts and per-module before/after hashes are retained in [atlas.json.gz](nightfix-1/atlas.json.gz).\n`);
table(['Module','Core before','Core after','CITYX before','CITYX after'],coreRows.map(r=>{
  const c=native.find(x=>x.name===r.name&&x.variant==='cityx');return [r.name,pct(r.falseBefore,r.samples),pct(r.falseAfter,r.samples),pct(c.falseBefore,c.samples),pct(c.falseAfter,c.samples)];
}));
add('Closed-door lit coverage (a selected lit bay; the closed-region denominator excludes the preserved sign/open-gap regions). The full-cell column includes the intentionally retained band and gap.\n');
table(['Module','Full cell lit before → after','Closed region samples','Closed region lit before → after','Unchanged sign samples','Unchanged gap samples'],
  coreRows.filter(r=>r.closedSamples).map(r=>[r.name,`${pct(r.litBefore,r.samples)} → ${pct(r.litAfter,r.samples)}`,n(r.closedSamples),`${pct(r.closedLitBefore,r.closedSamples)} → ${pct(r.closedLitAfter,r.closedSamples)}`,n(r.preservedSignSamples),n(r.preservedGapSamples)]));
const glass=coreRows.find(r=>r.name==='D_RAIL');
add(`D_RAIL real-glass samples retained as lit: ${n(glass.realGlassLitAfter)} / ${n(glass.realGlassSamples)}. Every closed-region sample is dark at all measured mips/resolutions; every sampled sign-band/open-gap emission weight matches the input exactly.\n`);
add('## CITYX runtime evidence\n');
const cfg=streaming.simulation;
add(`Streaming uses the real loader, current policy, frozen input policy, real manifest costs and the audited runtime thinning costs. Selection runs every ${n(cfg.selectMs)} ms, pump at ${n(cfg.fps)} fps, IO takes ${n(cfg.ioMs)} ms, builds use ${n(cfg.buildSteps)} steps of ${n(cfg.stepMs)} ms. Warm-up: ${n(cfg.warmupMs/1000)} s. Circle: radius ${n(cfg.radius)} m about the requested cell centre for ${n(cfg.circleMs/1000)} s, angular speed ${n(cfg.angularSpeed)} rad/s. Straight walk: x=${n(cfg.walkStart)}→${n(cfg.walkEnd)}, z=${n(cfg.walkZ)}, speed ${n(cfg.walkSpeed)} m/s. The result also includes the real retirement duration.\n`);
table(['Tier','Circle: maximum loads of any cell before → after','Walk: own-cell-missing frames before → after','Walk: missing selection ticks before → after'],
  streaming.rows.filter(r=>r.route==='circle').map(circle=>{const walk=streaming.rows.find(r=>r.tier===circle.tier&&r.route==='walk');return [n(circle.tier),`${n(circle.before.maxLoads)} → ${n(circle.after.maxLoads)}`,`${n(walk.before.ownMissingFrames)} → ${n(walk.after.ownMissingFrames)}`,`${n(walk.before.ownMissingTicks)} → ${n(walk.after.ownMissingTicks)}`];}));
add('Loads are successful publications during the measurement window after warm-up; the full per-cell request/publication counters and peaks are in [streaming.json.gz](nightfix-1/streaming.json.gz). A boundary regression also pins own-cell priority against a resident neighbour at equal distance.\n');
add(`For the heavy cells, retaining the existing ${n(budget.budget.triangles)}-triangle and ${n(budget.budget.bytes)}-byte caps has lower memory risk than increasing triangle admission to ${n(budget.alternativeTriangleBudget)}: deterministic thinning reduces instance buffers for the same required resident pair. Mesh buffers dominate, so these are modest accounted-buffer savings, not a measurement of device heap or GPU residency. Calls and higher-tier geometry stay unchanged.\n`);
table(['Cell','Triangles before → after','Accounted bytes before → after','Saved instance bytes','Trees / lamps / furniture before → after'],budget.rows.map(r=>[r.key,`${n(r.before.triangles)} → ${n(r.after.triangles)}`,`${n(r.before.bytes)} → ${n(r.after.bytes)}`,n(r.before.bytes-r.after.bytes),`${r.beforeCounts.map(n).join(' / ')} → ${r.afterCounts.map(n).join(' / ')}`]));
const cardinal=budget.pairs.filter(p=>p.cardinal);
add(`Cardinal neighbour pairs previously exceeding the cap: ${n(cardinal.filter(p=>p.before.triangles>budget.budget.triangles).length)}; now: ${n(cardinal.filter(p=>p.after.triangles>budget.budget.triangles).length)}. Across all ${n(budget.pairs.length)} adjacent pairs including diagonals, the largest triangle sum changes ${n(Math.max(...budget.pairs.map(p=>p.before.triangles)))} → ${n(Math.max(...budget.pairs.map(p=>p.after.triangles)))}; the largest accounted byte sum changes ${n(Math.max(...budget.pairs.map(p=>p.before.bytes)))} → ${n(Math.max(...budget.pairs.map(p=>p.after.bytes)))}. Every pair fits all caps. [Raw pair costs](nightfix-1/budget.json.gz).\n`);
add(`IO deadline = ${n(runtime.io.overheadMs)} ms startup allowance + compressed bytes / ${n(runtime.io.bytesPerSecond)} bytes/s. Across current payloads the deadline spans ${n(Math.min(...runtime.timeouts.map(t=>t.afterMs)))}–${n(Math.max(...runtime.timeouts.map(t=>t.afterMs)))} ms, versus the original ${n(runtime.timeouts[0].beforeMs)} ms. Retry delays from raw policy evaluation: ${runtime.backoff.map(r=>n(r.delayMs)).join(', ')} ms; cap ${n(runtime.io.retryCapMs)} ms. Manual-timer tests exercise timeout, stale completions, cancellation before deferred IO, build/compile/publish failure, reset after success, and disposal.\n`);
add(`Mall footprint owners found in the authored payloads: ${runtime.mallOwners.map(s=>'`'+s+'`').join(', ')}. The real-controller test loads the western owner alone and verifies the label, lamp instance matrices, fade reversal and exactly-once resource events. Fade duration: ${n(runtime.fadeSeconds)} s, with retiring buffers still included in all loader budgets.\n`);
add(`The surface sampler finds support for ${n(sum(runtime.rows,'matched'))} / ${n(sum(runtime.rows,'lamps'))} authored lamps. The old glow plane at y=${(runtime.before.instanceBase+runtime.before.poolOffset).toFixed(2)} was below the walking surface at ${n(sum(runtime.rows,'oldBelowWalking'))} sampled poles; the new plane is walking surface + ${n(runtime.after.config.groundGap)} m. Core/CITYX pole height and reach are ${n(runtime.core.height)} m / ${n(runtime.core.reach)} m; measured lens centre height above its instance base changes ${runtime.before.lensY.toFixed(2)} → ${runtime.after.lensY.toFixed(2)} m. Every shared prop geometry retains the same index/attribute allocation and triangle count. [Raw surface/geometry/deadline audit](nightfix-1/runtime.json.gz).\n`);
add('## Tests against the input snapshot\n');
add('`full` runs every Node test under `tests/` outside the separate net suite. `dom` repeats that set with the repository DOM/device loader; `net` uses the explicitly requested preload and serial concurrency. Focused CITYX/atlas suites use their proper loader mode. Server and tool suites are included too. The unconditional browser test is explicitly excluded because Chrome is forbidden here; existing browser/asset skips remain visible. The native GPU PowerShell harness was not run. Full raw TAP and exact command/file lists are committed alongside this report.\n');
table(['Suite','Base pass / fail / skip','Result pass / fail / skip','New failing cases','Resolved failing cases'],suites.map(s=>[s.name,`${n(s.before.pass)} / ${n(s.before.fail)} / ${n(s.before.skipped)}`,`${n(s.after.pass)} / ${n(s.after.fail)} / ${n(s.after.skipped)}`,n(s.newFailures.length),n(s.resolvedFailures.length)]));
for(const s of suites)for(const [type,rows] of [['New failure',s.newFailures],['Resolved failure',s.resolvedFailures]])for(const r of rows)add(`- ${s.name}: ${type}: ${r.name.replaceAll('\n',' ')}.`);
add('');
add(`Suites with new failures or worse failure/cancellation counts: ${n(regressions.length)}. The retained failures include absent packages/pinned assets, unsupported host tooling and pre-existing assertions; they were not converted into passes or hidden. The exact failure multiset comparison and new test-file list are in [verification.json](nightfix-1/verification.json).\n`);
add('Reproduction (supply the input checkout and an external evidence directory):\n');
add('```sh\nnode tools/qa/nightfix_verify.mjs --root <input-checkout> --label base --out <evidence>\nnode tools/qa/nightfix_verify.mjs --root . --label result --out <evidence>\nnode tools/qa/nightfix_atlas.mjs --base <input-checkout> --out <evidence>/atlas.json\nnode tools/qa/nightfix_streaming.mjs --out <evidence>/streaming.json\nnode tools/qa/nightfix_budget.mjs --out <evidence>/budget.json\nnode tools/qa/nightfix_runtime.mjs --base <input-checkout> --out <evidence>/runtime.json\nnode tools/qa/nightfix_report.mjs --raw <evidence>\n```\n');
add('## Flag-off identity and build gate\n');
add(`\`js/mapdata.js\` is byte-identical: ${n(result.mapdata.bytes)} bytes, SHA-256 \`${result.mapdata.sha256}\`. Every \`content/cityx\` blob and every traffic/roadnet blob matches the input.\n`);
add(`Both actual default build attempts exit ${n(baseBuild.exit)} / ${n(resultBuild.exit)}. Logs: [base](nightfix-1/base-build.log), [result](nightfix-1/result-build.log). The local release compiler is absent; pinned asset commit \`${assetsSha}\` is ${assetsAvailable?'available':'absent'}. No release artifact was produced, so a rendered/minified build file diff is not claimed.\n`);
add(`The unchanged release planner's source allowlist selects ${n(base.selected.length)} → ${n(result.selected.length)} files and selects ${n(result.cityxSelected.length)} CITYX content files. Source-file-list changes: ${n(planDiff.added.length)} added, ${n(planDiff.removed.length)} removed; existing selected blobs changed: ${n(planDiff.modified.length)}. All are task edits. The pinned asset references and build tool are unchanged; this is a source-plan comparison pending a successful build.\n`);
table(['Change','Selected path'],[...planDiff.added.map(p=>['added',p]),...planDiff.modified.map(p=>['modified',p]),...planDiff.removed.map(p=>['removed',p])]);
add('## Not completed and Part C\n');
add('- Re-run the default Pages build and compare its actual output after restoring the existing release compiler and pinned asset history. Verify the original requested base in the full repository. The container has neither the package/history nor a permitted installation/fetch path.');
add('- Run the requested Chrome visual checks and live A/B after import: core day/night balconies, plants, real door glass, closed shutters, warehouse doors, unchanged signs and shutter gap; repeat across shader quality modes and viewing distances. CPU classification is not a substitute for GPU linking, tone mapping or filtered screenshots.');
add('- With CITYX enabled, check low-tier prop sparsity, lamp head clearance through tree crowns, glow edges across sloping pavements, mall label ownership, slow-link recovery, and the complementary HLOD/detail fade during rapid reselection. Measure device memory and build slices on the target iOS hardware.');
add('- Other positive false-glass candidates are reported in the module table with unchanged classification; visual review can determine whether any need a separately scoped follow-up.');
add('- No delivered item requires tile regeneration. No Overture fetch or traffic/pedestrian change was made.\n');
add(status);
fs.writeFileSync(path.join(root,'docs/NIGHTFIX-1_REPORT.md'),lines.join('\n')+'\n');
console.log(JSON.stringify({status,suites:suites.map(s=>({name:s.name,before:s.before.fail,after:s.after.fail,newFailures:s.newFailures.map(r=>r.name)})),planDiff}));
