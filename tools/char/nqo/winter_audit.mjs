// Re-open all four deliverables; no post-step success flags substitute for facts.
import fs from 'node:fs/promises';
import path from 'node:path';
import { readGlb,imageBytes } from '../../lib/glb_io.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { jsonBytes,sha256 } from './bundle.mjs';
import { winterColourRegions,WINTER_TABLE } from './winter_profile.mjs';
import { winterFileFacts,codecLogoIsolation,winterBadgePlacement,winterBadgeArt } from './winter_badge.mjs';
import { texelAnatomy } from './anatomy.mjs';
import { regionMedian,cleanLogo } from './texture.mjs';
import { freezeLocomotion } from './core.mjs';
import { winterClothSelection,remapClothSelection,jacketStretch } from './winter_skin.mjs';
import { motionMetrics } from './motion.mjs';
import { chartLabels,stripeGate,brightPixelGate } from './winter_atlas.mjs';
const roles=g=>{const m=g.materials[g.meshes[0].primitives[0].material];return g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source;};
export async function winterAudit({out}){
  const stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'))),metrics=JSON.parse(await fs.readFile(path.join(out,'metrics.json'))),sharp=getSharp(),files=[];metrics.failures=[];metrics.escalations=[];
  let preview;try{preview=JSON.parse(await fs.readFile(path.join(out,'preview/index.json')));}catch(e){if(e.code!=='ENOENT')throw e;}
  const art=await winterBadgeArt(await cleanLogo(await fs.readFile(stage.paths.logo)));
  for(const row of metrics.files){
    const entry=stage.entries.find(e=>e.tag===row.tag),raw=freezeLocomotion(readGlb(await fs.readFile(path.join(out,'export',entry.tag,row.tier+'.glb')))),size=row.tier==='full'?2048:1024,bytes=await fs.readFile(path.join(out,'post',row.path)),glb=readGlb(bytes),source=await sharp(imageBytes(raw,roles(raw.json))).ensureAlpha().raw().toBuffer(),base=imageBytes(glb,roles(glb.json)),encoded=await sharp(base).ensureAlpha().raw().toBuffer(),anatomy=texelAnatomy(raw,size,size),regions=winterColourRegions(source,anatomy,entry.id,WINTER_TABLE).regions;
    const facts=winterFileFacts(bytes,row.path,stage.inputs),motion=await motionMetrics(bytes,glb),stretch=await jacketStretch(glb,remapClothSelection(glb,winterClothSelection(raw))),stripes=stripeGate(source,encoded,anatomy,chartLabels(raw,size,size).labels),failures=[...motion.failures];
    const colour=regions.map(r=>{const median=regionMedian(encoded,r.mask),count=r.mask.reduce((s,v)=>s+v,0),delta=median.map((v,k)=>Math.abs(v-r.target[k]));return{region:r.name,target:r.target,median,delta,count,pass:count>=2000&&delta.every(v=>v<=6)};});
    const speckle={};for(const r of regions.filter(r=>['trousers','jacket-navy'].includes(r.name))){
      const mask=Uint8Array.from(r.mask,(v,i)=>Number(v&&(r.name!=='jacket-navy'||anatomy.y[i]/anatomy.heightM<.67)));speckle[r.name]=brightPixelGate(encoded,mask);
      const rgb=Buffer.alloc(mask.length*3);for(let i=0;i<mask.length;i++)if(mask[i])rgb.fill(255,i*3,i*3+3);
      await sharp(rgb,{raw:{width:size,height:size,channels:3}}).png().toFile(path.join(out,'audit',`${entry.id}_${row.tier}_${r.name}_mask.png`));
      if(!speckle[r.name].pass)failures.push('speckle '+r.name);
    }
    const reference=await fs.readFile(path.join(out,'audit',`${entry.id}_${row.tier}_colour.jpg`)),placement=winterBadgePlacement(anatomy,encoded,art),logoIsolation=await codecLogoIsolation(reference,base,anatomy,placement.footprint);
    if(!logoIsolation.pass)failures.push('post-codec logo isolation');if(!stripes.pass)failures.push('stripe fraction or band edge');if(!stretch.hardPass)failures.push('jacket stretch p99 > 2');
    for(const r of colour)if(!r.pass){const message=`colour ${r.region} median ${r.median} target ${r.target} delta ${r.delta}`;failures.push(message);metrics.escalations.push(row.path+': '+message);}
    const renderedSpeckle=(preview?.crops??[]).filter(c=>c.sha256===facts.sha256&&c.speckle).map(c=>({file:c.file,...c.speckle}));
    if(preview&&renderedSpeckle.length!==2)throw Error('NQOCWF missing/stale rendered crop evidence '+row.path);
    for(const c of renderedSpeckle)if(!c.pass)failures.push('rendered 2 m speckle '+c.file+' '+c.percent+' percent');
    if(row.decals.some(d=>!d.bandPass))failures.push('badge band placement');
    Object.assign(row,facts,{motion:motion.motion,footSlideMm:motion.footSlideMm,colour,stripes,speckle,renderedSpeckle,logoIsolation,jacketStretch:{...row.jacketStretch,...stretch},failures});
    files.push({path:row.path,sha256:facts.sha256,colour,stripes,speckle,renderedSpeckle,logoIsolation,jacketStretch:stretch,motion:motion.motion,failures});metrics.failures.push(...failures.map(f=>row.path+': '+f));
    console.log(`NQOCWF_AUDIT ${row.path} stretch=${stretch.p99.toFixed(4)} stripe=${stripes.edgeMaxPx} failures=${failures.length}`);
  }
  const gates={schema:'hp.nqocwf-gates/1',pass:metrics.failures.length===0,files,failures:metrics.failures,escalations:metrics.escalations};await fs.writeFile(path.join(out,'gates.json'),jsonBytes(gates));await fs.writeFile(path.join(out,'metrics.json'),jsonBytes(metrics));return gates;
}
