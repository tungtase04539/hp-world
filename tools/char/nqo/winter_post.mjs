import fs from 'node:fs/promises';
import path from 'node:path';
import { readGlb,writeGlb,imageBytes } from '../../lib/glb_io.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { rigIdentity,accessorData } from '../../npc4_lite_geom.mjs';
import { jsonBytes,sha256 } from './bundle.mjs';
import { freezeLocomotion,renameClips,spliceImages,assertClipTiming } from './core.mjs';
import { texelAnatomy } from './anatomy.mjs';
import { cleanLogo,regionMedian,protectSkinTexels } from './texture.mjs';
import { winterColourRegions as selectRegions,WINTER_TABLE } from './winter_profile.mjs';
import { smoothWinterSkin,jacketStretch,remapClothSelection } from './winter_skin.mjs';
import { correctWinterMotion } from './winter_motion.mjs';
import { chartLabels,ownIslandGutters,winterShiftRegion,stripeGate,brightPixelGate,encodeWinterBase,snapWinterStripes,restoreWinterDarkFringe } from './winter_atlas.mjs';
import { winterBadgeArt,winterBadgePlacement,addWinterBadge,winterFileFacts,codecLogoIsolation } from './winter_badge.mjs';
import { packWithStack } from './pack_worker.mjs';
import { motionMetrics } from './motion.mjs';
const getJson=async f=>JSON.parse(await fs.readFile(f));
const winterColourRegions=(rgba,a,id)=>selectRegions(rgba,a,id,WINTER_TABLE);
const imageRoles=g=>{const m=g.materials[g.meshes[0].primitives[0].material];return{base:g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source,normal:g.textures[m.normalTexture.index].source,MR:g.textures[m.pbrMetallicRoughness.metallicRoughnessTexture.index].source};};
const timing=async g=>{const r={};for(const a of g.json.animations){let end=0;for(const s of a.samplers)end=Math.max(end,...await accessorData(g,s.input));r[a.name]=end;}return r;};
export async function winterPost({out}){
  if(!out)throw Error('NQOCW --out required');out=path.resolve(out);const stage=await getJson(path.join(out,'stage.json'));process.env.GLTFPACK_MODULE=stage.paths.gltfpack;
  const sharp=getSharp(),logo=await cleanLogo(await fs.readFile(stage.paths.logo)),art=await winterBadgeArt(logo),metrics={schema:'hp.nqocwf-metrics/1',files:[],failures:[],escalations:[],logo:logo.metrics};
  await fs.mkdir(path.join(out,'decals'),{recursive:true});await fs.writeFile(path.join(out,'decals/logo_clean_512.png'),logo.png);await fs.writeFile(path.join(out,'decals/winter_badge_512.png'),art.png);
  await fs.mkdir(path.join(out,'audit'),{recursive:true});
  for(const entry of stage.entries){
    const source=readGlb(await fs.readFile(path.join(stage.paths.input,entry.tag,'anim.glb')));renameClips(source.json);const sourceTiming=await timing(source),raw={};
    for(const tier of ['full','lite'])raw[tier]=freezeLocomotion(readGlb(await fs.readFile(path.join(out,'export',entry.tag,tier+'.glb'))));
    const fullRole=imageRoles(raw.full.json),decoded=await sharp(imageBytes(raw.full,fullRole.base)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),width=decoded.info.width,height=decoded.info.height,a=texelAnatomy(raw.full,width,height),regions=winterColourRegions(decoded.data,a,entry.id).regions,protectedPixels=winterColourRegions(decoded.data,a,entry.id).protectedPixels;
    let fullColour=Buffer.from(decoded.data);const colourTransforms=[];
    for(const region of regions){const result=winterShiftRegion(fullColour,region,entry.id,width,height);fullColour=result.rgba;const {rgba,...report}=result;colourTransforms.push({region:region.name,token:region.token,target:region.target,...report});}
    fullColour=protectSkinTexels(decoded.data,fullColour,protectedPixels);
    const charts=chartLabels(raw.full,width,height),fullGutters=ownIslandGutters(fullColour,width,height,charts.labels,{radius:12,trim:2,protectedPixels});fullColour=fullGutters.rgba;
    for(const tier of ['full','lite']){
      const lite=tier==='lite',size=lite?1024:2048,name=`${lite?'assets_lite':'assets'}/n2/nq_hsw_${entry.gender}.glb`,role=imageRoles(raw[tier].json),sourceDecoded=await sharp(imageBytes(raw[tier],role.base)).ensureAlpha().raw().toBuffer(),anatomy=lite?texelAnatomy(raw[tier],size,size):a,colourSelection=winterColourRegions(sourceDecoded,anatomy,entry.id),tierCharts=lite?chartLabels(raw[tier],size,size):charts;
      let rgba=lite?await sharp(fullColour,{raw:{width,height,channels:4}}).resize(size,size).raw().toBuffer():fullColour,gutters=fullGutters;
      if(lite){gutters=ownIslandGutters(rgba,size,size,tierCharts.labels,{radius:8,trim:1,protectedPixels:colourSelection.protectedPixels});rgba=gutters.rgba;}
      const stripeStep=snapWinterStripes(sourceDecoded,rgba,anatomy,tierCharts.labels);rgba=stripeStep.rgba;
      const fringe=restoreWinterDarkFringe(sourceDecoded,rgba,colourSelection.regions,anatomy,tierCharts.labels,entry.id);rgba=ownIslandGutters(fringe.rgba,size,size,tierCharts.labels,{radius:lite?8:12,trim:0}).rgba;
      const colourJpeg=await encodeWinterBase(rgba,size,size),encoded=await sharp(colourJpeg).ensureAlpha().raw().toBuffer(),placement=winterBadgePlacement(anatomy,encoded,art);
      const fixed=smoothWinterSkin(raw[tier]),stretchBefore=await jacketStretch(raw[tier],fixed.selection),motion=await correctWinterMotion(fixed.glb);
      let glb=await spliceImages(motion.glb,new Map([[role.base,{bytes:colourJpeg,mimeType:'image/jpeg'}]]));glb=addWinterBadge(glb,placement,art);
      glb.json.asset.extras={...(glb.json.asset.extras??{}),nqo:'NQOCW',tag:entry.tag,sourceTaskIds:{rig:entry.rigTaskId,animation:entry.animTaskId},provenance:'owner-permitted school logo 14/11/2026'};
      const uncompressed=glb;glb=await packWithStack(glb);await rigIdentity(uncompressed,glb);const bytes=writeGlb(glb),facts=winterFileFacts(bytes,name,stage.inputs),stretch=await jacketStretch(glb,remapClothSelection(glb,fixed.selection)),measuredMotion=await motionMetrics(bytes,glb),timingCheck=assertClipTiming(sourceTiming,await timing(glb));
      const stripes=stripeGate(sourceDecoded,encoded,anatomy,tierCharts.labels),colour=colourSelection.regions.map(region=>{
        const median=regionMedian(encoded,region.mask),count=region.mask.reduce((s,v)=>s+v,0),delta=median?.map((v,k)=>Math.abs(v-region.target[k]))??[];return{region:region.name,target:region.target,median,delta,count,pass:count>=2000&&delta.every(v=>v<=6)};
      });
      const speckle={};for(const region of colourSelection.regions.filter(r=>['jacket-navy','trousers'].includes(r.name))){
        const mask=Uint8Array.from(region.mask,(v,i)=>Number(v&&(region.name!=='jacket-navy'||anatomy.y[i]/anatomy.heightM<.67)));
        speckle[region.name]=brightPixelGate(encoded,mask);
      }
      const postColourBytes=imageBytes(glb,imageRoles(glb.json).base),logoIsolation=await codecLogoIsolation(colourJpeg,postColourBytes,anatomy,placement.footprint);
      const failures=[...measuredMotion.failures];if(!stretch.hardPass)failures.push('jacket stretch p99 exceeds 2');if(!stripes.pass)failures.push('stripe fraction or encoded edge shift');if(!placement.metrics.bandPass)failures.push('badge footprint crosses stripe band');if(!logoIsolation.pass)failures.push('logo altered base JPEG');for(const [region,m]of Object.entries(speckle))if(!m.pass)failures.push('speckle '+region);
      for(const c of colour)if(!c.pass){const reason=`${name}: colour ${c.region} median ${c.median} target ${c.target} delta ${c.delta}`;metrics.escalations.push(reason);failures.push(reason);}
      if(facts.tris<(lite?12000:25000)||facts.tris>(lite?14900:29900)||Math.abs(facts.heightM/entry.rigHeightM-1)>.02||lite&&bytes.length>8*1048576)failures.push('size/height/triangle budget');
      const row={...facts,tag:entry.tag,tier,actionIds:entry.actionIds,colour,codec:{base:'JPEG',quality:100,chromaSubsampling:'4:4:4',authority:'NQOCWF task 2 permits increasing base JPEG chroma quality'},colourTransforms:lite?colourTransforms.map(r=>({...r,donor:'full pre-codec corrected albedo resized to 1024'})):colourTransforms,decals:[placement.metrics],drape:'none',footSlideMm:measuredMotion.footSlideMm,motion:measuredMotion.motion,motionCorrection:motion.report,jacketStretch:{before:stretchBefore,...stretch,correction:fixed.report},stripes:{...stripes,step:stripeStep.report},speckle,logoIsolation,gutters:{...gutters.report,darkFringe:fringe.report,charts:tierCharts.charts,overlaps:tierCharts.overlaps},timing:timingCheck,failures};
      await fs.mkdir(path.dirname(path.join(out,'post',name)),{recursive:true});await fs.writeFile(path.join(out,'post',name),bytes);
      await fs.mkdir(path.dirname(path.join(out,'unpacked',name)),{recursive:true});await fs.writeFile(path.join(out,'unpacked',name),writeGlb(uncompressed));
      await fs.writeFile(path.join(out,'audit',`${entry.id}_${tier}_source.png`),await sharp(sourceDecoded,{raw:{width:size,height:size,channels:4}}).png().toBuffer());await fs.writeFile(path.join(out,'audit',`${entry.id}_${tier}_colour.jpg`),colourJpeg);
      metrics.files.push(row);metrics.failures.push(...failures.map(f=>name+': '+f));await fs.writeFile(path.join(out,'metrics.json'),jsonBytes(metrics));
      console.log(`NQOCWF_POST ${entry.id} ${tier} tris=${facts.tris} stretch=${stretch.p99.toFixed(4)} stripe=${stripes.edgeMaxPx} logo=${logoIsolation.pass} band=${placement.metrics.bandPass} failures=${failures.length}`);
    }
  }
  await fs.writeFile(path.join(out,'gates.json'),jsonBytes({pass:metrics.failures.length===0,files:metrics.files.map(({path,failures,jacketStretch,colour,stripes,logoIsolation,speckle,motion,decals})=>({path,failures,jacketStretch,colour,stripes,logoIsolation,speckle,motion,decals}))}));return metrics;
}
export async function winterMain(args){
  const [command,...rest]=args,options={};for(let i=0;i<rest.length;i+=2)options[rest[i].slice(2)]=rest[i+1];
  if(command==='post')return winterPost(options);
  if(command==='stage'){const {winterStage}=await import('./winter_stage.mjs');return winterStage(options);}
  if(command==='audit'){const {winterAudit}=await import('./winter_audit.mjs'),gates=await winterAudit(options);if(!gates.pass)process.exitCode=1;return gates;}
  if(command==='preview'){const {winterPreview}=await import('./winter_preview.mjs');return winterPreview(options);}
  if(command==='dry'){const {winterDry}=await import('./winter_dry.mjs');return winterDry(options);}
  throw Error('NQOCWF unknown command');
}
