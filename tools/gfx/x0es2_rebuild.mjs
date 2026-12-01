// X0eS2: reproduce four repairs, score unchanged gates, stage only passing rows.
// Runtime storage and ASSETS_SHA are owned by the laptop handoff.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readImage, readRules, sharp, processPixels, resizeImage } from './texproc.mjs';
import { quiltSeams, rigidDrainSeams, estimatePeriod, snapPattern, snapGroutPattern, prefilterLinear,
  halfOffset, writeChecks, appearanceMetrics, bandAppearanceMetrics, ghostingMetrics,
  drainStraightness, ingestRulesForSeamless, PUBLICATION_SEAM_MAX } from './make_seamless.mjs';
import { runRow } from './ingest.mjs';
import { qualityPass, decodeKtx2, verifyKtx2 } from './ktx2_verify.mjs';
import { encodeKtx2 } from './ktx2_pack.mjs';
import { groutGridMetrics, groutGridSummary, groutGridPass, GROUT_MAX_PX } from './grout_grid.mjs';
import { applyMaterialRepairs, stable } from './build_materials.mjs';
import { reviewProbe } from '../qa/gfx/ktx2_probe_review.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const json=p=>fs.readFile(p,'utf8').then(JSON.parse);
const serial=o=>JSON.stringify(o,(_k,v)=>v===Infinity?'Infinity':v,2)+'\n';
const write=(p,o)=>fs.writeFile(p,serial(o));
export const REPAIRS=[
  {name:'civ_brick_red_paver_yard',band:256,method:'quilt',gain:1.112,seamFeather:1},
  {name:'civ_cement_tile_pattern',band:32,method:'quilt',pattern:true,mortarWeight:.2,seamFeather:1},
  {name:'civ_washed_stone_beige',band:256,method:'quilt',stone:true,grout:true,mortarWeight:0,seamFeather:1,prefilter:{sigma:2,mix:.468,mode:'luma'}},
  // sourceX is in the original image. The detector API uses the half-offset frame.
  {name:'mkt_concrete_floor_stained',band:256,method:'rigid-drain',sourceX:1333,stripWidth:120,offsetX:-1037,originalCenter:355.5,drainWidth:76,seamFeather:1},
];
const uidOf=r=>'xd2-f789/gfx_xd2_'+r.name;
export function halfOffsetCoordinate(x,size){return ((x-Math.floor(size/2))%size+size)%size;}
function construct(source,recipe){
  let prepared=source,periods;
  if(recipe.pattern){periods=[0,1].map(axis=>estimatePeriod(source,axis,{min:Math.floor(source.w/8),max:Math.floor(source.w/3)}));prepared=snapPattern(source,periods);}
  if(recipe.grout){const snapped=snapGroutPattern(source);prepared=snapped.image;periods=snapped.periods;}
  if(recipe.prefilter)prepared=prefilterLinear(prepared,recipe.prefilter);
  const repair=recipe.method==='rigid-drain'?rigidDrainSeams(prepared,recipe):quiltSeams(prepared,{...recipe,...(recipe.grout?{groutPeriods:periods}:{})});
  return {...repair,periods};
}
async function sources(input,out,only){
  await fs.mkdir(path.join(out,'sources'),{recursive:true});
  // Immutable baseline for deterministic reruns after publication.
  for(const [name,file]of Object.entries({textures:'textures.json',materials:'materials.json',provenance:'provenance.json',repairs:'material_repairs.json'})){
    try{await fs.access(path.join(out,'base-'+name+'.json'));}catch{await fs.copyFile(path.join(root,'content/gfx',file),path.join(out,'base-'+name+'.json'));}
  }
  const planBytes=await fs.readFile(path.join(input,'x0es/plan.json')),plan=JSON.parse(planBytes),canonical=await readRules(),rows=only?(await json(path.join(out,'plan.json'))).rows:[];
  for(const recipe of REPAIRS.filter(r=>!only||uidOf(r)===only)){
    const uid=uidOf(recipe),id='gfx_xd2_'+recipe.name,bytes=await fs.readFile(path.join(input,'img_redraw',id+'.png')),source=await readImage(bytes),repair=construct(source,recipe),stem=path.join(out,'sources',id);
    await writeChecks(repair.image,stem);
    const before=await readImage(path.join(input,'img_redraw_seamless',id+'.png'));
    const metrics={appearance:appearanceMetrics(source,repair.image,recipe.band),ghosting:ghostingMetrics(repair.image,recipe.band),insideAppearance:bandAppearanceMetrics(source,repair.image,recipe.band,repair.sourceIndices)};
    const grid=groutGridMetrics(repair.image,{required:!!recipe.stone});
    metrics.grout=groutGridSummary(grid);await write(path.join(out,id+'-grid-source.json'),grid);
    if(recipe.method==='rigid-drain')metrics.straightness=drainStraightness(repair.image,{center:halfOffsetCoordinate(recipe.originalCenter,source.w),width:recipe.drainWidth});
    const row=structuredClone(plan.rows.find(r=>r.uid===uid));assert(row);assert.equal(row.hasAlpha,false);
    row.srcFile=stem+'.png';row.srcSha256=hash(await fs.readFile(row.srcFile));
    row.provenance.seamlessRepair={version:3,tool:'tools/gfx/make_seamless.mjs',toolSha256:hash(await fs.readFile(new URL('./make_seamless.mjs',import.meta.url))),approvedSourceSha256:hash(bytes),sourceSha256:row.srcSha256,operations:recipe,periods:repair.periods,...metrics,qualityGatesUnchanged:true,publicationSeamExclusiveMax:PUBLICATION_SEAM_MAX,effectiveRules:ingestRulesForSeamless(canonical,recipe)};
    await write(path.join(out,id+'-audit.json'),{uid,sourceSha256:row.srcSha256,...metrics,cuts:repair.cuts,strip:repair.strip,beforeGhosting:ghostingMetrics(before,recipe.band)});
    if(metrics.straightness)delete row.provenance.seamlessRepair.straightness.centers;
    const again=construct(source,recipe);assert.deepEqual(again.image.data,repair.image.data,'Source regeneration differs: '+uid);
    const repeat=path.join(out,'repeat');await fs.mkdir(repeat,{recursive:true});await writeChecks(again.image,path.join(repeat,id));
    const deterministicFiles=[];
    for(const suffix of ['','_halfoffset','_tile2x2']){const sha256=hash(await fs.readFile(stem+suffix+'.png'));assert.equal(sha256,hash(await fs.readFile(path.join(repeat,id+suffix+'.png'))));deterministicFiles.push({path:'sources/'+id+suffix+'.png',sha256});}
    await write(path.join(out,id+'-determinism.json'),{uid,independentRegenerations:2,files:deterministicFiles});
    const previous=rows.findIndex(r=>r.uid===uid);if(previous>=0)rows.splice(previous,1);rows.push(row);rows.sort((a,b)=>a.uid.localeCompare(b.uid));await write(path.join(out,'plan.json'),{upstreamPlanSha256:hash(planBytes),rows});
    console.log(JSON.stringify({phase:'sources',uid,appearance:metrics.appearance,ghosting:metrics.ghosting.ratio,drainDeviation:metrics.straightness?.maxDeviation}));
  }
  await fs.rm(path.join(out,'repeat'),{recursive:true});
  const covered=[];for(const r of REPAIRS){try{const proof=await json(path.join(out,'gfx_xd2_'+r.name+'-determinism.json'));for(const f of proof.files)assert.equal(hash(await fs.readFile(path.join(out,f.path))),f.sha256);covered.push(proof);}catch(e){if(e.code!=='ENOENT')throw e;}}
  await write(path.join(out,'source-determinism.json'),{pass:covered.length===4,independentRegenerations:2,files:covered.flatMap(r=>r.files)});
}
async function ingest(out,only){
  const plan=await json(path.join(out,'plan.json')),base=await json(path.join(out,'base-textures.json')),canonical=await readRules(),results=only?await json(path.join(out,'ingest-results.json')):[];
  for(const row of plan.rows.filter(r=>!only||r.uid===only)){
    const rules=row.provenance.seamlessRepair.effectiveRules;assert.deepEqual(rules.quality,canonical.quality);
    const result=await runRow({row,rules,out:path.join(out,'ktx2'),checkDeterminism:true,contacts:true});
    const {source:sourceGrid,...grout}=await auditGrout(row,out,result.status==='ok'?result.row:null);result.qc.grout=grout;
    const previous=results.findIndex(r=>(r.uid??r.row.uid)===row.uid);if(previous>=0)results.splice(previous,1);results.push(result);results.sort((a,b)=>(a.uid??a.row.uid).localeCompare(b.uid??b.row.uid));
    await write(path.join(out,'ingest-results.json'),results);
    console.log(JSON.stringify({phase:'ingest',uid:row.uid,status:result.status,seam:result.qc.seam.final?.ratio,exposure:result.qc.albedoExposure}));
  }
  const accepted=results.filter(r=>r.status==='ok');
  await write(path.join(out,'ktx2/textures_manifest.json'),{version:1,rulesHash:base.rulesHash,encoder:base.encoder,rows:accepted.map(r=>r.row),files:accepted.flatMap(r=>r.files)});
}
// Re-measure the actual source, reference and decoded pixels at publication.
// A cached green verdict from an older detector cannot admit a row.
async function auditGrout(row,out,published){
  const required=!!row.provenance.seamlessRepair.operations.stone,source=await readImage(row.srcFile);
  assert.equal(hash(await fs.readFile(row.srcFile)),row.srcSha256);
  const measured=groutGridMetrics(source,{required}),result={source:groutGridSummary(measured)};
  await write(path.join(out,row.id+'-grid-source.json'),measured);
  const processed=processPixels(source,row,row.provenance.seamlessRepair.effectiveRules);
  for(const [variant,size]of [['full',1024],['lite',512]]){
    const grid=groutGridMetrics(await resizeImage(processed.maps.albedo,size,size,false),{required});
    result[variant]={processed:groutGridSummary(grid)};
    await write(path.join(out,row.id+'-grid-'+variant+'-processed.json'),grid);
    if(published){
      const decoded=(await decodeKtx2(new Uint8Array(await fs.readFile(path.join(out,'ktx2',published.maps.albedo[variant]))),[0]))[0],decodedGrid=groutGridMetrics(decoded,{required});
      result[variant].decoded=groutGridSummary(decodedGrid);
      await write(path.join(out,row.id+'-grid-'+variant+'-decoded.json'),decodedGrid);
    }
  }
  return result;
}
// The ordinary ingest stops on its first failed map. Complete the requested
// stone twins for review in quarantine; never add them to the candidate manifest.
async function rejected(out){
  const plan=await json(path.join(out,'plan.json')),results=await json(path.join(out,'ingest-results.json'));
  for(const result of results.filter(r=>r.status==='quality_reject')){
    const row=plan.rows.find(r=>r.uid===result.uid);assert(row);
    const rules=row.provenance.seamlessRepair.effectiveRules,processed=processPixels(await readImage(row.srcFile),row,rules),maps={},files=[],metrics={};
    for(const [variant,size]of [['full',1024],['lite',512]])for(const map of ['albedo','nrao']){
      const image=await resizeImage(processed.maps[map],size,size,map!=='albedo');image.hasAlpha=map==='nrao';
      const bytes=await encodeKtx2([image],map,rules,{tiling:row.tiling}),again=await encodeKtx2([image],map,rules,{tiling:row.tiling});
      assert.equal(hash(bytes),hash(again));
      const verification=await verifyKtx2(bytes,image,map,rules,{kind:row.kind,alphaMeaning:processed.qc.alphaMeaning});
      const rel='quarantine/'+row.id+'.'+variant+'.'+map+'.ktx2',target=path.join(out,'ktx2',rel);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes);
      metrics[variant]??={};metrics[variant][map]={...verification,deterministic:true};maps[map]??={};maps[map][variant]=rel;files.push({path:rel,sha256:hash(bytes),bytes:bytes.length});
      console.log(JSON.stringify({phase:'rejected',uid:row.uid,variant,map,pass:verification.pass}));
    }
    result.qc.metrics=metrics;result.quarantine={maps,files};
    const {source:sourceGrid,...grout}=await auditGrout(row,out,result.quarantine);result.qc.grout=grout;
    await write(path.join(out,'ingest-results.json'),results);
  }
}
// Numeric gate evaluation is deliberately fail-closed, even if stored booleans say pass.
export function publicationDecision(row,qc,rules,probe){
  const r=row.provenance.seamlessRepair,reasons=[],min=(x,n)=>typeof x==='number'&&x>=n,max=(x,n)=>Number.isFinite(x)&&x<=n;
  if(qc.status!=='ok')reasons.push('ingest');
  if(!Number.isFinite(qc.seam?.final?.ratio)||qc.seam.final.ratio<0||qc.seam.final.ratio>=PUBLICATION_SEAM_MAX)reasons.push('seam');
  if(!max(qc.albedoExposure,2))reasons.push('exposure');
  if(!max(r.appearance?.mean,2)||!max(r.appearance?.p95,6))reasons.push('owner_source_deltaE');
  if(!min(r.ghosting?.ratio,.85))reasons.push('ghosting');
  const stone=row.uid.endsWith('/gfx_xd2_civ_washed_stone_beige');
  if(stone||r.grout){
    if(!groutGridPass(r.grout,{required:stone})||!['full','lite'].every(v=>['processed','decoded'].every(s=>groutGridPass(qc.grout?.[v]?.[s],{required:stone}))))reasons.push('grout_grid');
  }
  if(r.operations.method==='rigid-drain'&&(!r.straightness?.detected||!max(r.straightness.maxDeviation,2)||r.operations.originalCenter!==355.5||r.straightness.center!==halfOffsetCoordinate(355.5,row.w)))reasons.push('drain_straightness');
  const albedo=[];
  for(const variant of ['full','lite'])for(const map of ['albedo','nrao']){
    const m=qc.metrics?.[variant]?.[map];
    if(!m?.pass||m.deterministic!==true||m.metrics?.length!==2||![0,2].every(level=>m.metrics.some(v=>v.level===level&&v.layer===0&&v.pass&&qualityPass({...v,lumaPsnr:Number(v.lumaPsnr),roughPsnr:Number(v.roughPsnr),aoPsnr:Number(v.aoPsnr)},map,rules))))reasons.push(variant+'_'+map);
    if(map==='albedo')albedo.push(...(m?.metrics??[]).map(v=>Number(v.lumaPsnr)));
  }
  if(albedo.length!==4||albedo.some(v=>!min(v,32)))reasons.push('albedo_PSNR');
  const cases=probe?.nodeComparisons?.filter(c=>c.uid===row.uid)??[],browserCases=probe?.cases?.filter(c=>c.uid===row.uid)??[];
  const covered=cases.length===10&&['T3','T2','T2M','T1','T0'].every(profile=>['albedo','nrao'].every(map=>cases.filter(c=>c.profile===profile&&c.map===map&&c.pass&&min(Number(c.rgbaPsnr),45)).length===1));
  if(!probe?.pass||!covered||browserCases.length!==10||browserCases.some(c=>!c.pass)||probe.pageErrors?.length||probe.requests?.length)reasons.push('RGBA_readback');
  return {uid:row.uid,status:reasons.length?'rejected':'ok',reasons,seam:qc.seam?.final?.ratio,exposure:qc.albedoExposure,albedoMinPsnr:albedo.length?Math.min(...albedo):null,rgbaMinPsnr:cases.length?Math.min(...cases.map(c=>Number(c.rgbaPsnr))):null,requiredGpuMinPsnr:45,probeCases:cases.length,deterministic:['full','lite'].every(v=>['albedo','nrao'].every(m=>qc.metrics?.[v]?.[m]?.deterministic===true)),gpuStatus:'SwiftShader functional readback; laptop real-GPU T3/T1 pending',appearance:r.appearance,ghosting:r.ghosting,straightness:r.straightness,grout:{source:r.grout,...qc.grout}};
}
export function selectPublication(base,candidate,decisions){
  const targeted=new Set(REPAIRS.map(uidOf));assert.equal(decisions.length,4);assert.equal(new Set(decisions.map(d=>d.uid)).size,4);assert(decisions.every(d=>targeted.has(d.uid)));
  const accepted=new Set(decisions.filter(d=>d.status==='ok'&&!d.reasons.length).map(d=>d.uid));
  assert(candidate.rows.every(r=>targeted.has(r.uid)));assert.equal(new Set(candidate.rows.map(r=>r.uid)).size,candidate.rows.length);
  const rows=candidate.rows.filter(r=>accepted.has(r.uid));assert.equal(rows.length,accepted.size);
  const pathsOf=rows=>new Set(rows.flatMap(r=>Object.values(r.maps).flatMap(m=>[m.full,m.lite])));
  const remove=pathsOf(base.rows.filter(r=>targeted.has(r.uid))),selected=pathsOf(rows),files=candidate.files.filter(f=>selected.has(f.path));
  assert.equal(files.length,accepted.size*4);assert.equal(selected.size,files.length);
  return {subset:{...candidate,rows,files},merged:{...base,rows:[...base.rows.filter(r=>!targeted.has(r.uid)),...rows].sort((a,b)=>a.uid.localeCompare(b.uid)),files:[...base.files.filter(f=>!remove.has(f.path)&&!selected.has(f.path)),...files].sort((a,b)=>a.path.localeCompare(b.path))}};
}
async function sheet(input,out,dest,decisions){
  const panels=[],width=990,rowH=530;
  for(let y=0;y<REPAIRS.length;y++){
    const r=REPAIRS[y],id='gfx_xd2_'+r.name,d=decisions.find(d=>d.uid===uidOf(r)),fmt=n=>n==null?'pending':Number(n).toFixed(3);
    const lines=[`${r.name}: ${d.status.toUpperCase()}${d.reasons.length?' ('+d.reasons.join(', ')+')':''}`,
      `Sobel ${fmt(d.ghosting.ratio)} | dE ${fmt(d.appearance.mean)} / ${fmt(d.appearance.p95)} | seam ${d.seam??'pending'} | exposure ${fmt(d.exposure)}`,
      `PSNR min ${fmt(d.albedoMinPsnr)} dB | RGBA ${fmt(d.rgbaMinPsnr)} dB (SwiftShader)${d.straightness?' | drain '+fmt(d.straightness.maxDeviation)+' px':''} | grout ${d.grout.source?.applicable?(d.reasons.includes('grout_grid')?'FAIL':'PASS'):'N/A'} (${GROUT_MAX_PX}px/1024)`];
    const label=Buffer.from(`<svg width="990" height="80"><rect width="990" height="80" fill="#202020"/>${lines.map((s,i)=>`<text x="10" y="${18+i*21}" font-size="13" fill="${i===0&&d.status!=='ok'?'#ffad99':'white'}">${s}</text>`).join('')}<text x="10" y="76" font-size="11" fill="#cccccc">Owner-approved source</text><text x="515" y="76" font-size="11" fill="#cccccc">X0eS2 half-offset</text></svg>`);panels.push({input:label,left:0,top:y*rowH});
    for(let x=0;x<2;x++){
      const a=await readImage(x?path.join(out,'sources',id+'.png'):path.join(input,'img_redraw',id+'.png')),image=x?halfOffset(a):a;
      panels.push({input:await sharp(image.data,{raw:{width:a.w,height:a.h,channels:4}}).resize(450,450).png().toBuffer(),left:x?515:10,top:y*rowH+80});
    }
  }
  await sharp({create:{width,height:rowH*4,channels:3,background:'#202020'}}).composite(panels).jpeg({quality:92}).toFile(path.join(dest,'owner_seams_after.jpg'));
}
async function publish(input,out,dest){
  const plan=await json(path.join(out,'plan.json')),results=await json(path.join(out,'ingest-results.json')),base=await json(path.join(out,'base-textures.json')),candidate=await json(path.join(out,'ktx2/textures_manifest.json')),rules=await readRules();
  let probe;
  try{probe=await json(path.join(out,'probe/probe.json'));await write(path.join(out,'probe/review.json'),await reviewProbe(path.join(out,'probe/probe.json')));}catch(e){if(e.code!=='ENOENT')throw e;}
  const decisions=[];
  for(const row of plan.rows){
    const result=results.find(r=>(r.uid??r.row.uid)===row.uid),qc=result?.qc??{},repair=row.provenance.seamlessRepair;
    if(result?.status==='ok'){assert.equal(result.source.sha256,row.srcSha256,'Ingest result uses a stale source');assert.deepEqual(result.input,row,'Ingest result uses a stale recipe');}assert.deepEqual(repair.effectiveRules.quality,rules.quality);
    const published=candidate.rows.find(r=>r.uid===row.uid),grid=await auditGrout(row,out,published??result?.quarantine);
    repair.grout=grid.source;qc.grout={full:grid.full,lite:grid.lite};
    repair.groutToolSha256=hash(await fs.readFile(new URL('./grout_grid.mjs',import.meta.url)));
    for(const c of probe?.nodeComparisons?.filter(c=>c.uid===row.uid)??[]){const m=candidate.rows.find(r=>r.uid===row.uid)?.maps[c.map],f=candidate.files.find(f=>f.path===m?.[c.variant]);assert.equal(c.sourceKtx2Sha256,f?.sha256,'Readback belongs to different KTX2 bytes');}
    const d=publicationDecision(row,qc,rules,probe);decisions.push(d);
    if(published){const p=published.provenance.seamlessRepair;p.grout=repair.grout;p.groutToolSha256=repair.groutToolSha256;p.effectiveRulesHash=hash(JSON.stringify(stable(p.effectiveRules)));p.canonicalRulesHash=base.rulesHash;p.ruleOptions={processing:Object.fromEntries(Object.entries(p.effectiveRules.processing).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(rules.processing[k]))),encoder:Object.fromEntries(Object.entries(p.effectiveRules.encoder).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(rules.encoder[k])))};delete p.effectiveRules;p.publication=d;}
  }
  const {subset,merged}=selectPublication(base,candidate,decisions);
  await fs.mkdir(dest,{recursive:true});await fs.rm(path.join(dest,'ktx2'),{recursive:true,force:true});
  for(const f of subset.files){const b=await fs.readFile(path.join(out,'ktx2',f.path));assert.equal(hash(b),f.sha256);assert.equal(b.length,f.bytes);const target=path.join(dest,'ktx2',f.path);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,b);}
  await fs.writeFile(path.join(dest,'SHA256SUMS'),subset.files.map(f=>f.sha256+'  ktx2/'+f.path).sort().join('\n')+'\n');
  const accepted=new Set(subset.rows.map(r=>r.uid)),repairs=await json(path.join(out,'base-repairs.json'));
  const candidates=new Map([...(repairs.rejected??[]).map(r=>[r.uid,r]),...repairs.rows.map(r=>[r.material.uid,r.material])]);
  assert(REPAIRS.every(r=>candidates.has(uidOf(r))),'Repair metadata missing from the baseline');
  repairs.rejected=REPAIRS.filter(r=>!accepted.has(uidOf(r))).map(r=>{const m=candidates.get(uidOf(r));return {uid:m.uid,pkg:m.pkg,id:m.id,reasons:decisions.find(d=>d.uid===m.uid).reasons};});
  repairs.rows=repairs.rows.filter(r=>accepted.has(r.material.uid));repairs.textureAliases=Object.fromEntries(Object.entries(repairs.textureAliases).filter(([,uid])=>accepted.has(uid)));
  for(const r of repairs.rows)r.provenance.processing='X0eS2F strict seam/colour/Sobel/grout/encode/RGBA gates; laptop storage and real-GPU integration pending';
  const bytes=serial(stable(repairs)),updated=applyMaterialRepairs(await json(path.join(out,'base-materials.json')),await json(path.join(out,'base-provenance.json')),repairs,{file:'content/gfx/material_repairs.json',sha256:hash(bytes)});
  await fs.writeFile(path.join(root,'content/gfx/material_repairs.json'),bytes);
  for(const [file,value]of [['materials.json',updated.catalog],['provenance.json',updated.provenance]])await write(path.join(root,'content/gfx',file),stable(value));
  await write(path.join(root,'content/gfx/textures.json'),merged);
  const report={seamExclusiveMax:PUBLICATION_SEAM_MAX,exposureMax:2,albedoMinDb:32,rgbaMinDb:45,deltaEMeanMax:2,deltaEP95Max:6,ghostingMin:.85,drainMaxPx:2,groutMaxPxAt1024:GROUT_MAX_PX,decisions,passing:subset.rows.length,releaseAllowed:false,laptopPending:['storage on noibo pin','ASSETS_SHA repin','check_assets','real-GPU T3 + T1 under gpulock; KTX2 GET > 0; 0 pageerror']};
  await write(path.join(dest,'publication-decisions.json'),report);await write(path.join(dest,'textures_manifest.json'),subset);
  await write(path.join(dest,'storage-handoff.json'),{parent:'current noibo ASSETS_SHA (STORAGE RULE; laptop resolves exact object)',forbiddenParentChain:'15cb7bc3',onlyPaths:subset.files.map(f=>f.path).sort(),releaseAllowed:false,codePinUnchanged:true});
  await sheet(input,out,dest,decisions);
  console.log(JSON.stringify({phase:'publish',passing:subset.rows.length,files:subset.files.length,decisions:decisions.map(({uid,status,reasons})=>({uid,status,reasons}))}));
  return subset.rows.length>0;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d,input=path.resolve(get('--input','/work/attach/X0eSF-in')),out=path.resolve(get('--out','/work/evidence/x0es2/build')),dest=path.resolve(get('--dest','docs/X0eS2_out')),phase=get('--phase','all');
  assert(['all','sources','ingest','rejected','probe','publish'].includes(phase));await fs.mkdir(out,{recursive:true});
  if(phase==='all'||phase==='sources'){const only=get('--only');if(only)assert(REPAIRS.some(r=>uidOf(r)===only),'Unknown --only UID');await sources(input,out,only);}
  if(phase==='all'||phase==='ingest'){const only=get('--only');if(only)assert(REPAIRS.some(r=>uidOf(r)===only),'Unknown --only UID');await ingest(out,only);}
  if(phase==='all'||phase==='rejected')await rejected(out);
  if(phase==='all'||phase==='probe')execFileSync(process.execPath,[path.join(root,'tools/qa/gfx/ktx2_probe.mjs'),'--out',path.join(out,'ktx2'),'--evidence',path.join(out,'probe')],{stdio:'inherit'});
  if(phase==='all'||phase==='publish')if(!await publish(input,out,dest))process.exitCode=1;
}
