// X0eSF reproducible offline handoff. Uses the supplied X0eS plan and runRow;
// no network, asset pin changes, storage commits or fabricated GPU verdicts.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readImage,readRules,sharp} from './texproc.mjs';
import {quiltSeams,rigidDrainSeams,halfOffset,writeChecks,appearanceMetrics,bandAppearanceMetrics,featherSourceCrops,ghostingMetrics,drainStraightness,ingestRulesForSeamless,PUBLICATION_SEAM_MAX} from './make_seamless.mjs';
import {runRow} from './ingest.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),hash=b=>createHash('sha256').update(b).digest('hex');
const stable=o=>Array.isArray(o)?o.map(stable):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o;
const json=p=>fs.readFile(p,'utf8').then(JSON.parse),write=(p,o)=>fs.writeFile(p,JSON.stringify(o,(_k,v)=>v===Infinity?'Infinity':v,2)+'\n');
export const REPAIRS=[
 {name:'civ_brick_red_paver_yard',band:256,method:'quilt',gain:1.112,seamFeather:1},
 {name:'civ_cement_tile_pattern',band:32,method:'retain',seamFeather:32},
 {name:'civ_washed_stone_beige',band:256,method:'retain',stone:true,seamFeather:128},
 {name:'mkt_concrete_floor_stained',band:256,method:'rigid-drain',sourceX:1333,stripWidth:120,offsetX:-1037,center:1379.5,drainWidth:76,seamFeather:1},
];
async function generate(input,out){
 await fs.mkdir(path.join(out,'img_redraw_seamless'),{recursive:true});
 const planBytes=await fs.readFile(path.join(input,'x0es/plan.json')),plan=JSON.parse(planBytes),canonical=await readRules(),rows=[],audit=[];
 // Keep the baseline immutable when resuming or rerunning in the same folder.
 try { await fs.access(path.join(out,'base-textures.json')); }
 catch { await fs.copyFile(path.join(root,'content/gfx/textures.json'),path.join(out,'base-textures.json')); }
 for(const recipe of REPAIRS){
  const id='gfx_xd2_'+recipe.name,uid='xd2-f789/'+id,sourceBytes=await fs.readFile(path.join(input,'img_redraw',id+'.png')),source=await readImage(sourceBytes),oldBytes=await fs.readFile(path.join(input,'img_redraw_seamless',id+'.png')),old=await readImage(oldBytes),stem=path.join(out,'img_redraw_seamless',id);
  const repair=recipe.method==='quilt'?quiltSeams(source,recipe):recipe.method==='rigid-drain'?rigidDrainSeams(source,recipe):{image:old};
  await writeChecks(repair.image,stem);if(recipe.method==='retain')await fs.writeFile(stem+'.png',oldBytes);
  const sourceSha256=hash(await fs.readFile(stem+'.png')),effectiveRules=ingestRulesForSeamless(canonical,recipe);
  // Keep the X0eS antialias/encoder recipe exactly for the retained stone.
  const oldCrops=featherSourceCrops(source,recipe.band),metric={appearance:appearanceMetrics(source,repair.image,recipe.band),insideAppearance:bandAppearanceMetrics(source,repair.image,recipe.band,repair.sourceIndices??oldCrops),ghosting:ghostingMetrics(repair.image,recipe.band)};
  const before={ghosting:ghostingMetrics(old,recipe.band),insideAppearance:bandAppearanceMetrics(source,old,recipe.band,oldCrops)};
  if(recipe.method==='rigid-drain'){
   metric.straightness=drainStraightness(repair.image,{center:recipe.center,width:recipe.drainWidth});
   before.straightness=drainStraightness(old,{center:355.5,width:recipe.drainWidth});
  }
  const row=structuredClone(plan.rows.find(r=>r.uid===uid));assert(row);assert.equal(row.hasAlpha,false);
  const baselineRepair=(await json(path.join(out,'base-textures.json'))).rows.find(r=>r.uid===uid)?.provenance?.seamlessRepair,previous=baselineRepair?.retainedX0eS??baselineRepair;
  row.srcFile=stem+'.png';row.srcSha256=sourceSha256;
  const provenance={version:2,tool:'tools/gfx/make_seamless.mjs',toolSha256:hash(await fs.readFile(new URL('./make_seamless.mjs',import.meta.url))),approvedSourceSha256:hash(sourceBytes),sourceSha256,operations:recipe,appearance:metric.appearance,insideAppearance:metric.insideAppearance,ghosting:metric.ghosting,...(metric.straightness?{straightness:{...metric.straightness,centers:undefined}}:{}),qualityGatesUnchanged:true,publicationSeamExclusiveMax:PUBLICATION_SEAM_MAX,effectiveRules,...(recipe.method==='retain'?{retainedX0eS:previous}:{}),before:{ghosting:before.ghosting,insideAppearance:before.insideAppearance,...(before.straightness?{straightness:{...before.straightness,centers:undefined}}:{})}};
  row.provenance.seamlessRepair=provenance;
  audit.push({id,uid,sourceSha256,approvedSourceSha256:hash(sourceBytes),repair:provenance});rows.push(row);
  await write(path.join(out,id+'-audit.json'),{recipe,sourceSha256,before,...metric,strip:repair.strip,cuts:repair.cuts});
  // Independently repeat image construction and PNG/check writing.
  const again=recipe.method==='quilt'?quiltSeams(source,recipe):recipe.method==='rigid-drain'?rigidDrainSeams(source,recipe):{image:old};
  const checkDir=path.join(out,'repeat');await fs.mkdir(checkDir,{recursive:true});await writeChecks(again.image,path.join(checkDir,id));if(recipe.method==='retain')await fs.writeFile(path.join(checkDir,id+'.png'),oldBytes);
  for(const suffix of ['','_halfoffset','_tile2x2'])assert.equal(hash(await fs.readFile(stem+suffix+'.png')),hash(await fs.readFile(path.join(checkDir,id+suffix+'.png'))),'Non-deterministic '+id+suffix);
  console.log(JSON.stringify({phase:'source',uid,...metric,straightness:metric.straightness?{...metric.straightness,centers:undefined}:undefined}));
  await write(path.join(out,'input-audit.json'),{upstreamPlanSha256:hash(planBytes),rows:audit});await write(path.join(out,'plan.json'),{version:1,upstreamPlanSha256:hash(planBytes),selection:'same four rows from attached X0eS plan, source hashes/recipes refreshed',rows});
 }
 await fs.rm(path.join(out,'repeat'),{recursive:true});
 await write(path.join(out,'source-determinism.json'),{pass:true,independentRegenerations:2,files:12});
 const panels=[];
 for(let y=0;y<REPAIRS.length;y++)for(let x=0;x<2;x++){
  const id='gfx_xd2_'+REPAIRS[y].name,a=x?await readImage(path.join(out,'img_redraw_seamless',id+'.png')):await readImage(path.join(input,'img_redraw_seamless',id+'.png')),o=halfOffset(a);
  panels.push({input:await sharp(o.data,{raw:{width:o.w,height:o.h,channels:4}}).resize(512,512).png().toBuffer(),left:x*512,top:y*544+32});
  const label=Buffer.from(`<svg width="512" height="32"><rect width="512" height="32" fill="#202020"/><text x="8" y="21" font-size="13" fill="white">${x?'X0eSF':'X0eS'}: ${REPAIRS[y].name}</text></svg>`);panels.push({input:label,left:x*512,top:y*544});
 }
 await sharp({create:{width:1024,height:2176,channels:3,background:'#202020'}}).composite(panels).jpeg({quality:92}).toFile(path.join(out,'owner_seams_after.jpg'));
 for(const [name,x,y,width,height]of [['civ_brick_red_paver_yard',768,768,512,512],['mkt_concrete_floor_stained',1299,768,160,512]]){
  const id='gfx_xd2_'+name,after=path.join(out,'img_redraw_seamless',id+'_halfoffset.png'),before=halfOffset(await readImage(path.join(input,'img_redraw_seamless',id+'.png'))),bx=name.startsWith('mkt')?275:x;
  const a=await sharp(before.data,{raw:{width:2048,height:2048,channels:4}}).extract({left:bx,top:y,width,height}).png().toBuffer(),b=await sharp(after).extract({left:x,top:y,width,height}).png().toBuffer();
  await sharp({create:{width:width*2,height,channels:3,background:'#202020'}}).composite([{input:a,left:0,top:0},{input:b,left:width,top:0}]).png().toFile(path.join(out,name+'_before_after_1to1.png'));
 }
}
async function ingest(out){
 const {rows}=await json(path.join(out,'plan.json')),base=await json(path.join(out,'base-textures.json')),canonical=await readRules(),results=[];
 for(const row of rows){
  const rules=row.provenance.seamlessRepair.effectiveRules;assert.deepEqual(rules.quality,canonical.quality);
  const result=await runRow({row,rules,srcRoot:path.join(out,'design'),out:path.join(out,'ktx2'),checkDeterminism:true,contacts:true});results.push(result);
  await write(path.join(out,'ingest-results.json'),results);console.log(JSON.stringify({phase:'ingest',uid:row.uid,status:result.status,seam:result.qc.seam.final.ratio,exposure:result.qc.albedoExposure}));
 }
 const ok=results.filter(r=>r.status==='ok'),manifest={version:1,rulesHash:base.rulesHash,encoder:base.encoder,files:ok.flatMap(r=>r.files).sort((a,b)=>a.path.localeCompare(b.path)),rows:ok.map(r=>r.row).sort((a,b)=>a.uid.localeCompare(b.uid))};
 await write(path.join(out,'ktx2/textures_manifest.json'),manifest);
 await write(path.join(out,'ingest-summary.json'),{rows:rows.length,accepted:ok.length,files:manifest.files.length,canonicalRulesSha256:hash(await fs.readFile(new URL('./tex_rules.json',import.meta.url)))});
 return ok.length===rows.length;
}
// Same CPU publication gates as attached publication.mjs plus the new gates.
// GPU >=45 dB is still required; absence is pending, never a fabricated pass.
async function publication(out){
 const base=await json(path.join(out,'base-textures.json')),candidate=await json(path.join(out,'ktx2/textures_manifest.json')),audit=await json(path.join(out,'input-audit.json')),canonical=await readRules(),decisions=[],rows=[];
 assert.equal(candidate.rulesHash,base.rulesHash);assert.deepEqual(candidate.encoder,base.encoder);
 for(const input of audit.rows){
  const qc=await json(path.join(out,'ktx2/qc/xd2-f789',input.id+'.json')),repair=input.repair,reasons=[];
  assert.deepEqual(repair.effectiveRules.quality,canonical.quality);
  const metrics=Object.values(qc.metrics??{}).flatMap(v=>Object.values(v)),minPsnr=Math.min(...Object.values(qc.metrics??{}).flatMap(v=>v.albedo?.metrics??[]).map(m=>m.lumaPsnr));
  if(qc.status!=='ok')reasons.push('ingest');if(qc.seam.final.ratio>=PUBLICATION_SEAM_MAX)reasons.push('seam');if(qc.albedoExposure>2)reasons.push('exposure');
  if(!repair.appearance.pass)reasons.push('owner_source_deltaE');if(!repair.ghosting.pass)reasons.push('ghosting');if(repair.straightness&&!repair.straightness.pass)reasons.push('drain_straightness');
  if(metrics.length!==4||metrics.some(m=>!m.pass||m.deterministic!==true))reasons.push('maps_and_determinism');if(minPsnr<32)reasons.push('albedo_PSNR');
  const publication={status:reasons.length?'box-rejected':'box-ok',seam:qc.seam.final.ratio,exposure:qc.albedoExposure,albedoMinPsnr:minPsnr,deterministic:metrics.length===4&&metrics.every(m=>m.deterministic===true),gpuStatus:'laptop GPU check pending',rgbaMinPsnr:null,requiredGpuMinPsnr:45,probeCases:0,reasons};
  decisions.push({uid:input.uid,...publication,appearance:repair.appearance,insideAppearance:repair.insideAppearance,ghosting:repair.ghosting,straightness:repair.straightness});
  const row=structuredClone(candidate.rows.find(r=>r.uid===input.uid));if(!row)continue;
  assert.equal(row.provenance.seamlessRepair.sourceSha256,input.sourceSha256);
  row.provenance.seamlessRepair=structuredClone(repair);
  const r=row.provenance.seamlessRepair,rules=r.effectiveRules;
  r.effectiveRulesHash=hash(JSON.stringify(stable(rules)));r.canonicalRulesHash=base.rulesHash;
  r.ruleOptions={processing:Object.fromEntries(Object.entries(rules.processing).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(canonical.processing[k]))),encoder:Object.fromEntries(Object.entries(rules.encoder).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(canonical.encoder[k])))};
  delete r.effectiveRules;r.publication=publication;rows.push(row);
 }
 const replaced=new Set(rows.map(r=>r.uid)),paths=new Set(rows.flatMap(r=>Object.values(r.maps).flatMap(m=>[m.full,m.lite]))),files=candidate.files.filter(f=>paths.has(f.path));assert.equal(paths.size,files.length);
 for(const f of files){const b=await fs.readFile(path.join(out,'ktx2',f.path));assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);}
 const merged={...base,rows:[...base.rows.filter(r=>!replaced.has(r.uid)),...rows].sort((a,b)=>a.uid.localeCompare(b.uid)),files:[...base.files.filter(f=>!paths.has(f.path)),...files].sort((a,b)=>a.path.localeCompare(b.path))};
 await write(path.join(out,'publication-decisions.json'),{seamMax:PUBLICATION_SEAM_MAX,exposureMax:2,albedoMinDb:32,rgbaMinDb:45,deltaEMeanMax:2,deltaEP95Max:6,ghostingMin:.85,drainMaxPx:2,decisions,releaseAllowed:false,gpuStatus:'laptop GPU check pending'});
 await write(path.join(out,'subset_manifest.json'),{...candidate,rows,files});await write(path.join(out,'ktx2/textures_manifest.json'),{...candidate,rows,files});await write(path.join(out,'merged_manifest.json'),merged);
 await fs.writeFile(path.join(out,'ktx2-paths.txt'),files.map(f=>f.path).sort().join('\n')+'\n');
 await write(path.join(out,'storage-handoff.json'),{parent:'50c4ff4912ca9628497000cc06d615891e62acff',forbiddenParentChain:'15cb7bc3',onlyPaths:files.map(f=>f.path).sort(),releaseAllowed:false,repinBy:'laptop only after review and real GPU T3/T1 checks'});
 console.log(JSON.stringify({phase:'publication',decisions:decisions.map(({uid,status,reasons})=>({uid,status,reasons})),files:files.length}));
 return decisions.every(r=>r.status==='box-ok');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d,input=get('--input','/work/attach/X0eSF-in'),out=get('--out','/work/out'),phase=get('--phase','all');if(!['all','sources','ingest','publication'].includes(phase))throw Error('Unknown rebuild phase');await fs.mkdir(out,{recursive:true});
 if(phase==='all'||phase==='sources')await generate(input,out);
 if(phase==='all'||phase==='ingest')if(!await ingest(out))process.exitCode=1;
 if(phase==='all'||phase==='publication')if(!await publication(out))process.exitCode=1;
}
