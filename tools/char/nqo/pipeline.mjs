import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readGlb, writeGlb, imageBytes } from '../../lib/glb_io.mjs';
import { rigIdentity, accessorData } from '../../npc4_lite_geom.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { JOINTS } from '../../npcm/feasibility/glb.mjs';
import { BASE, PATHS, sha256, jsonBytes, packBundle, verify, fileFacts } from './bundle.mjs';
import { freezeLocomotion, spliceImages, renameClips, assertClipTiming } from './core.mjs';
import { cleanLogo, patchChest, shiftColourRegion, applyDecal, regionMedian, protectSkinTexels, skinGutters } from './texture.mjs';
import { texelAnatomy, colourRegions, chestBand, projectDecal, armCoord, p2NavyAllowed } from './anatomy.mjs';
import { addSleeveQuad } from './decal_geometry.mjs';
import { packWithStack, protectFaceWithStack } from './pack_worker.mjs';
import { motionMetrics } from './motion.mjs';
import { renderNameTag } from './lettering.mjs';
import { approvedConcept, conceptColourGate } from './concept.mjs';
import { correctMotion } from './correct_motion.mjs';
import { runtimeMotionMetrics, runtimePolicy } from './runtime_motion.mjs';
import { relativeMotionGate } from './transforms.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const git=args=>execFileSync('git',args,{cwd:root,timeout:60000,maxBuffer:128*1024*1024});
const getJson=async file=>JSON.parse(await fs.readFile(file,'utf8'));
function parse(args){const options={};for(let i=0;i<args.length;i++){const key=args[i];if(!/^--[a-z-]+$/.test(key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('NQOC expected --option value');options[key.slice(2)]=args[++i];}return options;}
function required(options,key){if(!options[key])throw Error('NQOC --'+key+' required');return path.resolve(options[key]);}
export async function generatorDigest(){
  const dir=fileURLToPath(new URL('./',import.meta.url)),names=(await fs.readdir(dir)).filter(n=>/\.(mjs|py|json|html)$/.test(n)).sort(),chunks=[];
  for(const name of names){chunks.push(Buffer.from(name+'\0'));chunks.push(await fs.readFile(path.join(dir,name)));chunks.push(Buffer.from('\0'));}
  return sha256(Buffer.concat(chunks));
}
export async function stage(options){
  const input=required(options,'input'),out=required(options,'out'),prompts=required(options,'prompts'),logo=required(options,'logo'),permission=required(options,'permission');
  const manifestBytes=await fs.readFile(path.join(input,'MANIFEST.json')),manifest=JSON.parse(manifestBytes),p=await getJson(prompts);
  if(manifest.schema!=='hp.nqoc-in/1'||manifest.entries.length!==6)throw Error('NQOC input schema/count');
  const files=[],entries=manifest.entries;
  if(new Set(entries.map(e=>e.id)).size!==6||entries.some(e=>!/^P[1-6]$/.test(e.id)))throw Error('NQOC input tags');
  for(const e of entries){
    if(e.id==='P2'&&e.source!=='_r1')throw Error('NQOC P2 source must be _r1');
    if(!['male','female'].includes(e.gender)||!/^NQO_P[1-6]_nq_(hs|cn|le)_[mf]$/.test(e.tag)||!['nq_hs','nq_cn','nq_le'].includes(e.key))throw Error('NQOC unsafe input entry');
    if(JSON.stringify(e.actionIds)!==JSON.stringify(p.meshy_anim[e.gender]))throw Error('NQOC actionIds '+e.tag);
    if(JSON.stringify(Object.keys(e.files).sort())!==JSON.stringify(['anim.glb','back.png','front.png','rig.glb']))throw Error('NQOC input file inventory');
    for(const[name,hash]of Object.entries(e.files)){const bytes=await fs.readFile(path.join(input,e.tag,name));if(sha256(bytes)!==hash)throw Error('NQOC input SHA '+e.tag+'/'+name);files.push({path:e.tag+'/'+name,sha256:hash,bytes:bytes.length});}
  }
  const renames=await getJson(fileURLToPath(new URL('./clip_names.json',import.meta.url)));if(JSON.stringify(renames)!==JSON.stringify(p.meshy_anim.rename))throw Error('NQOC rename map differs from prompts');
  const logoBytes=await fs.readFile(logo),expected=(await fs.readFile(logo+'.sha256','utf8')).trim().split(/\s+/)[0];if(sha256(logoBytes)!==expected)throw Error('NQOC logo SHA');
  const module=path.resolve(options.gltfpack??process.env.GLTFPACK_MODULE??'');if(!options.gltfpack&&!process.env.GLTFPACK_MODULE)throw Error('NQOC GLTFPACK_MODULE required');
  const packFiles=[];for(const[name,prefix]of[['library.js','fdeee2ee7b382893'],['library.wasm','ddd1658ec64b9591']]){const hash=sha256(await fs.readFile(path.join(path.dirname(module),name)));if(!hash.startsWith(prefix))throw Error('NQOC gltfpack SHA '+name);packFiles.push({path:name,sha256:hash});}
  const pin=(await fs.readFile(path.join(root,'js/assets.js'),'utf8')).match(/ASSETS_SHA = '([a-f0-9]{40})'/)?.[1];if(!pin)throw Error('NQOC asset pin');git(['cat-file','-e',pin+'^{commit}']);let parent;
  try{parent=git(['rev-parse','--verify','origin/assets-storage']).toString().trim();}catch{throw Error('assets-storage not on Mac');}
  const pinJoints={};for(const gender of ['male','female']){const g=readGlb(git(['show',pin+':assets/n2/phuong_do_'+gender+'.glb'])).json;pinJoints[gender]=g.skins[0].joints.map(i=>g.nodes[i].name);if([...pinJoints[gender]].sort().join()!==[...JOINTS].sort().join())throw Error('NQOC pin rig not JOINTS');}
  const inputs={manifestSha256:sha256(manifestBytes),promptsSha256:sha256(await fs.readFile(prompts)),logoSha256:expected,permissionSha256:sha256(await fs.readFile(permission)),files:files.sort((a,b)=>a.path<b.path?-1:1),sourcePin:pin,pinJoints};
  if(options.references){inputs.references=[];for(const file of options.references.split(';'))inputs.references.push({path:path.basename(file),sha256:sha256(await fs.readFile(file))});}
  if(options.crops){inputs.approvedConcepts=[];for(const e of entries){const bytes=await fs.readFile(path.join(path.resolve(options.crops),e.tag,'1_front.png'));inputs.approvedConcepts.push({tag:e.tag,source:'routeM/crops/'+e.tag+'/1_front.png',sha256:sha256(bytes)});}}
  inputs.nqocfu={validationBase:'ca9592025cf532b6c1e228c4626a0852fd8f1e44',authority:'O-M production-relative motion and O-C approved concept colour',lightnessException:'upper L* ratio 4 only for P1/trousers P2/navy P2/trousers P3/gown P4/gown; other regions remain .75–1.35',drapeFallback:'P3/P4/P6 DRAPE_FAIL -> NQOE/F body-only'};
  const receipt={schema:'hp.nqoc-stage/1',base:BASE,parent,entries,paths:{input,prompts,logo,permission,gltfpack:module,...(options.crops?{crops:path.resolve(options.crops)}:{})},inputs,gltfpack:{version:'1.3.0',files:packFiles,args:['-c','-noq','-kv','-kn','-km','-ke']}};
  await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'stage.json'),jsonBytes(receipt));
  console.log('NQO_MESHY_ALL files=24 sha256=OK P2=_r1 actionIds=OK logo=OK gltfpack=OK');return receipt;
}
const imageRoles=g=>{const m=g.materials[g.meshes[0].primitives[0].material];return{base:g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source,normal:g.textures[m.normalTexture.index].source,MR:g.textures[m.pbrMetallicRoughness.metallicRoughnessTexture.index].source};};
function countNavy(rgba,band){let n=0;for(let i=0;i<band.length;i++)if(band[i]){const[r,g,b]=rgba.subarray(i*4,i*4+3);if(b>r+22&&b>55&&r<100&&g<110)n++;}return n;}
function edgeEnergy(rgba,width,height,band){let total=0,n=0;for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;if(!band[i])continue;let d=0;for(let k=0;k<3;k++)d+=Math.abs(rgba[i*4+k]-rgba[(i+1)*4+k])+Math.abs(rgba[i*4+k]-rgba[(i+width)*4+k]);if(d>15){total+=d;n++;}}return{energy:total,edges:n};}
export async function post(options){
  const out=required(options,'out'),receipt=await getJson(path.join(out,'stage.json'));process.env.GLTFPACK_MODULE=receipt.paths.gltfpack;
  if(!receipt.paths.crops)throw Error('NQOCFU stage --crops is required');
  const references=await getJson(path.join(out,'motion_reference.json'));if(references.sourcePin!==receipt.inputs.sourcePin||references.policy.sha256!==runtimePolicy.sha256)throw Error('NQOCFU stale N1 runtime reference');
  const sharp=getSharp(),decalDir=path.join(out,'decals');await fs.mkdir(decalDir,{recursive:true});
  const logo=await cleanLogo(await fs.readFile(receipt.paths.logo));await fs.writeFile(path.join(decalDir,'logo_clean_512.png'),logo.png);await fs.writeFile(path.join(decalDir,'logo_clean.json'),jsonBytes(logo.metrics));
  const tag=await renderNameTag(decalDir),tagRaw=await sharp(tag.png).ensureAlpha().raw().toBuffer({resolveWithObject:true}),tagArt={rgba:tagRaw.data,width:tagRaw.info.width,height:tagRaw.info.height};
  const quadImage=await sharp(logo.png).resize(256,256,{fit:'fill'}).png().toBuffer();
  const metrics={schema:'hp.nqoc-metrics/1',files:[],failures:[],drapeFailures:[],logo:logo.metrics,nameTag:tag.metrics};
  for(const entry of receipt.entries){
    if(options.tag&&entry.id!==options.tag&&entry.tag!==options.tag)continue;
    const exp=path.resolve(options.export??path.join(out,'export'),entry.tag),exportReport=await getJson(path.join(exp,'export.json'));
    const source=readGlb(await fs.readFile(path.join(receipt.paths.input,entry.tag,'anim.glb')));renameClips(source.json);const sourceTiming={};
    for(const clip of source.json.animations){let end=0;for(const sampler of clip.samplers)end=Math.max(end,...await accessorData(source,sampler.input));sourceTiming[clip.name]=end;}
    const donors={},motionCorrections={},exported={};for(const tier of ['full','lite'])exported[tier]=readGlb(await fs.readFile(path.join(exp,tier+'.glb')));
    let faceProtection=null;if(['P3','P4'].includes(entry.id)){const result=await protectFaceWithStack(exported.full,exported.lite);exported.lite=result.glb;faceProtection=result.report;}
    for(const tier of ['full','lite']){
      const reference=references.files.find(f=>f.gender===entry.gender&&f.tier===tier);if(JSON.stringify(reference?.actionDonor.actionIds)!==JSON.stringify(entry.actionIds))throw Error('NQOCFU same-action N1 reference mismatch');
      const corrected=await correctMotion(freezeLocomotion(exported[tier]),reference);donors[tier]=corrected.glb;motionCorrections[tier]={...corrected,glb:undefined,reference};
    }
    const full=donors.full,roles=imageRoles(full.json),decoded=await sharp(imageBytes(full,roles.base)).ensureAlpha().raw().toBuffer({resolveWithObject:true}),width=decoded.info.width,height=decoded.info.height,a=texelAnatomy(full,width,height);let rgba=decoded.data;
    const patches={},beforeChest=entry.id==='P1'?edgeEnergy(rgba,width,height,chestBand(a,{shoulderSupplement:true})):null;
    if(entry.id==='P1'){const result=patchChest(rgba,width,height,chestBand(a,{shoulderSupplement:true}),{darkPatch:true});rgba=result.rgba;const{rgba:ignored,...rest}=result;patches.chest=rest;}
    const forbidden=new Uint8Array(width*height);
    if(entry.id==='P2'){for(let i=0;i<forbidden.length;i++)if(a.island[i]&&a.skin[i]<.1&&a.right[i]<.3&&a.left[i]<.3&&a.y[i]>.60*a.heightM&&a.y[i]<.88*a.heightM&&!p2NavyAllowed(a,i))forbidden[i]=1;const result=patchChest(rgba,width,height,forbidden);rgba=result.rgba;const{rgba:ignored,...rest}=result;patches.shouldersBack=rest;}
    const colours=colourRegions(rgba,a,entry.id),colourRows=[],concepts=await approvedConcept(receipt.paths.crops,entry,colours.regions);
    for(const r of colours.regions){const result=shiftColourRegion(rgba,r.mask,concepts[r.name].rgb,{outfit:entry.id,region:r.name});rgba=result.rgba;const{rgba:ignored,...row}=result;colourRows.push({region:r.name,token:r.token,paletteTarget:r.target,concept:concepts[r.name],heightBand:r.heightBand,...row});}
    const decals=[];let quad=null;
    if(['P1','P2'].includes(entry.id)){
      let t=.40,minBand=Infinity;
      if(entry.id==='P2')for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.right[i]>.5){const c=armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right),[r,g,b]=rgba.subarray(i*4,i*4+3);if(c.t>.45&&c.t<.9&&b>r+22&&b>55&&r<100&&g<110&&a.nx[i]*a.arms.right.lateral[0]+a.ny[i]*a.arms.right.lateral[1]+a.nz[i]*a.arms.right.lateral[2]>.5)minBand=Math.min(minBand,c.t);}
      if(Number.isFinite(minBand))t=Math.min(.40,minBand-(.012+.0375)/a.arms.right.length);
      t=Math.max(.25,t);
      const projected=projectDecal(a,logo,a.arms.right,{t,widthM:.105,heightM:.075,select:i=>{const c=armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right);return a.right[i]>.5&&c.t>=.15&&c.t<=.60;}});
      let sideOffset=0;for(let i=0;i<a.island.length;i++)if(projected.footprint[i])sideOffset=Math.max(sideOffset,armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right).side);
      const gap=Number.isFinite(minBand)?(minBand-t)*a.arms.right.length-.0375:null;
      // One dedicated 256-square decal on both tiers avoids the old 45–89 px
      // baked patch and retains the exact cleaned logo colours at play distance.
      quad={frame:a.arms.right,t,sideOffset:sideOffset+.0015,widthM:.105,heightM:.075};decals.push({kind:'logo',...projected.metrics,method:'one skinned quad; authored unlit logo colours',joint:'RightArm',extraPrimitives:1,texture:[256,256],scaleFromNqoc:1.5,projectedAtlasWidth:projected.metrics.texelWidth,minimumBandGapM:gap});
      if(gap!==null&&gap<.005-1e-6)metrics.failures.push(entry.tag+': sleeve logo too close to navy band '+gap);
      if(entry.id==='P2'){
        let total=0,center=[0,0,0];for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.x[i]>.02&&a.x[i]<.16&&a.y[i]>.66*a.heightM&&a.y[i]<.76*a.heightM&&a.z[i]>.025&&a.chest[i]>.4){const[r,g,b]=rgba.subarray(i*4,i*4+3);if(b>r+22&&b>55&&r<100&&g<110){total++;center[0]+=a.x[i];center[1]+=a.y[i];center[2]+=a.z[i];}}
        const source=total>20?'left-chest navy patch':'Spine02 frame fallback';center=total>20?center.map(v=>v/total):[a.bones.Spine02[0]+.065,a.bones.Spine02[1]+.12,a.bones.Spine02[2]];
        center[2]=0;
        const projectedTag=projectDecal(a,tagArt,null,{widthM:.09,heightM:.035,centre:center,normal:[0,0,1],front:[1,0,0],down:[0,-1,0],select:i=>a.chest[i]>.3&&a.skin[i]<.1&&a.z[i]>.02});
        if(!projectedTag.metrics.pixels)metrics.failures.push(entry.tag+': empty name tag footprint');
        rgba=applyDecal(rgba,width,height,projectedTag.overlay,projectedTag.footprint,8,a.island);decals.push({kind:'name-tag',...projectedTag.metrics,source,method:'Chrome Canvas2D albedo projection',text:'THPT NGÔ QUYỀN',fontChecks:tag.metrics.checks,diacriticBands:tag.metrics.diacriticBands,dilationPx:8});
      }
    }
    rgba=protectSkinTexels(decoded.data,rgba,colours.protectedPixels);
    const sourceSkinMask=Uint8Array.from(colours.protectedPixels,(v,i)=>{const[r,g,b]=decoded.data.subarray(i*4,i*4+3);return Number(v&&r>100&&r>g+6&&g>b+3&&r-b<135);}),gutter=skinGutters(rgba,width,height,sourceSkinMask,a.island);rgba=gutter.rgba;
    let changedProtectedRaw=0;for(let i=0;i<colours.protectedPixels.length;i++)if(colours.protectedPixels[i]&&[0,1,2,3].some(k=>rgba[i*4+k]!==decoded.data[i*4+k]))changedProtectedRaw++;
    patches.skin={protectedPixels:colours.protectedPixels.reduce((s,v)=>s+v,0),changedProtectedRaw,sourceSkinSeeds:sourceSkinMask.reduce((s,v)=>s+v,0),gutterPixels:gutter.pixels,gutterRadius:gutter.radius,method:gutter.method};
    const correctedFull=await sharp(rgba,{raw:{width,height,channels:4}}).removeAlpha().jpeg({quality:90,chromaSubsampling:'4:4:4'}).toBuffer();
    const rgbFull=await sharp(correctedFull).ensureAlpha().raw().toBuffer();
    for(let i=0;i<colourRows.length;i++){const r=colourRows[i];r.encodedMedian=regionMedian(rgbFull,colours.regions[i].mask);r.channelDelta=r.encodedMedian?.map((v,k)=>Math.abs(v-r.paletteTarget[k]))??null;const gate=r.encodedMedian?conceptColourGate(r.encodedMedian,r.concept):null;r.conceptGate=gate;r.pass=!!r.skipped||gate?.pass===true;if(!r.pass)metrics.failures.push(entry.tag+': colour '+r.region+' approved concept dE76 '+gate?.deltaE76);}
    if(entry.id==='P1'){const band=chestBand(a,{shoulderSupplement:true}),after=edgeEnergy(rgbFull,width,height,band);patches.chest.encodedRemaining=countNavy(rgbFull,band);patches.chest.edgeRatio=beforeChest.energy?after.energy/beforeChest.energy:null;patches.chest.edgeCountRatio=beforeChest.edges?after.edges/beforeChest.edges:null;if(patches.chest.encodedRemaining)metrics.failures.push(entry.tag+': navy remains in chest '+patches.chest.encodedRemaining);}
    if(entry.id==='P2'){patches.shouldersBack.encodedRemaining=countNavy(rgbFull,forbidden);if(patches.shouldersBack.encodedRemaining)metrics.failures.push(entry.tag+': navy remains on shoulders/back '+patches.shouldersBack.encodedRemaining);}
    await fs.writeFile(path.join(decalDir,entry.tag+'_base_full.jpg'),correctedFull);
    for(const tier of ['full','lite']){
      const model=donors[tier],role=imageRoles(model.json),size=tier==='full'?2048:1024,anatomyTier=tier==='full'?a:texelAnatomy(model,size,size);
      let rawTier=tier==='full'?rgba:await sharp(rgba,{raw:{width,height,channels:4}}).resize(size,size).raw().toBuffer(),skinProtection=patches.skin;
      if(tier==='lite'){
        const original=await sharp(imageBytes(model,role.base)).ensureAlpha().raw().toBuffer(),protectedPixels=colourRegions(original,anatomyTier,entry.id).protectedPixels;
        rawTier=protectSkinTexels(original,rawTier,protectedPixels);const mask=Uint8Array.from(protectedPixels,(v,i)=>{const[r,g,b]=original.subarray(i*4,i*4+3);return Number(v&&r>100&&r>g+6&&g>b+3&&r-b<135);}),gutter=skinGutters(rawTier,size,size,mask,anatomyTier.island);rawTier=gutter.rgba;
        let changedProtectedRaw=0;for(let i=0;i<protectedPixels.length;i++)if(protectedPixels[i]&&[0,1,2,3].some(k=>rawTier[i*4+k]!==original[i*4+k]))changedProtectedRaw++;
        skinProtection={protectedPixels:protectedPixels.reduce((s,v)=>s+v,0),changedProtectedRaw,sourceSkinSeeds:mask.reduce((s,v)=>s+v,0),gutterPixels:gutter.pixels,gutterRadius:gutter.radius,method:gutter.method};
      }
      const encodeBase=raw=>sharp(raw,{raw:{width:size,height:size,channels:4}}).removeAlpha().jpeg({quality:90,chromaSubsampling:'4:4:4'}).toBuffer();
      let base=tier==='full'?correctedFull:await encodeBase(rawTier),codecPatchPasses=0,codecPatchTexels=0;
      if(['P1','P2'].includes(entry.id)){
        const band=entry.id==='P1'?chestBand(anatomyTier,{shoulderSupplement:true}):new Uint8Array(size*size);
        if(entry.id==='P2')for(let i=0;i<band.length;i++)if(anatomyTier.island[i]&&anatomyTier.skin[i]<.1&&anatomyTier.right[i]<.3&&anatomyTier.left[i]<.3&&anatomyTier.y[i]>.60*anatomyTier.heightM&&anatomyTier.y[i]<.88*anatomyTier.heightM&&!p2NavyAllowed(anatomyTier,i))band[i]=1;
        for(let attempt=0;attempt<3;attempt++){
          const decoded=await sharp(base).ensureAlpha().raw().toBuffer(),forcedMask=new Uint8Array(band.length);let count=0;
          for(let i=0;i<band.length;i++)if(band[i]){const[r,g,b]=decoded.subarray(i*4,i*4+3);if(b>r+22&&b>55&&r<100&&g<110){forcedMask[i]=1;count++;}}
          if(!count)break;
          // Re-encode from the corrected raw donor, never from decoded JPEG.
          const repair=patchChest(rawTier,size,size,band,{forcedMask});rawTier=repair.rgba;codecPatchPasses++;codecPatchTexels+=count;base=await encodeBase(rawTier);
        }
      }
      const swaps=new Map([[role.base,{bytes:base,mimeType:'image/jpeg'}]]);
      for(const map of ['normal','MR']){const bytes=imageBytes(model,role[map]),info=await sharp(bytes).metadata();swaps.set(role[map],{bytes:info.width===size&&info.height===size&&info.format==='png'?bytes:await sharp(bytes).resize(size,size).png().toBuffer(),mimeType:'image/png'});}
      const corrected=await spliceImages(model,swaps);corrected.json.asset.extras={...(corrected.json.asset.extras??{}),nqo:'NQOC',tag:entry.tag,sourceTaskIds:{rig:entry.rigTaskId,animation:entry.animTaskId},...(['P1','P2'].includes(entry.id)?{provenance:'owner-permitted school logo 14/11/2026'}:{})};
      let packed=await packWithStack(corrected);await rigIdentity(corrected,packed);
      if(quad){const b=addSleeveQuad(corrected,quad.frame,quadImage,quad),c=addSleeveQuad(packed,quad.frame,quadImage,quad);await rigIdentity(b.glb,c.glb);packed=c.glb;}
      const relative=`${tier==='full'?'assets':'assets_lite'}/n2/${entry.key}_${entry.gender}.glb`,dest=path.join(out,'post',relative);await fs.mkdir(path.dirname(dest),{recursive:true});const bytes=writeGlb(packed);await fs.writeFile(dest,bytes);
      const tierColours=structuredClone(colourRows),tierPatches=structuredClone(patches);tierPatches.skin=skinProtection;if(entry.id==='P1')Object.assign(tierPatches.chest,{codecPatchPasses,codecPatchTexels});if(entry.id==='P2')Object.assign(tierPatches.shouldersBack,{codecPatchPasses,codecPatchTexels});
      if(tier==='full'&&codecPatchPasses){const encoded=await sharp(base).ensureAlpha().raw().toBuffer();if(entry.id==='P1')tierPatches.chest.encodedRemaining=countNavy(encoded,chestBand(a,{shoulderSupplement:true}));if(entry.id==='P2')tierPatches.shouldersBack.encodedRemaining=countNavy(encoded,forbidden);}
      if(tier==='lite'){
        const original=await sharp(imageBytes(model,role.base)).ensureAlpha().raw().toBuffer(),anatomy=anatomyTier,regions=colourRegions(original,anatomy,entry.id),encoded=await sharp(base).ensureAlpha().raw().toBuffer();
        for(let i=0;i<tierColours.length;i++){
          const row=tierColours[i],mask=regions.regions[i].mask;row.sourceFullCount=row.count;row.count=mask.reduce((s,v)=>s+v,0);row.encodedMedian=regionMedian(encoded,mask);row.channelDelta=row.encodedMedian?.map((v,k)=>Math.abs(v-regions.regions[i].target[k]))??null;
          if(row.count<2000)row.skipped='fewer than 2000 texels';row.conceptGate=row.encodedMedian?conceptColourGate(row.encodedMedian,row.concept):null;row.pass=!!row.skipped||row.conceptGate?.pass===true;
          if(!row.pass)metrics.failures.push(relative+': colour '+row.region+' median '+row.encodedMedian+' target '+regions.regions[i].target);
        }
        if(entry.id==='P1'){const band=chestBand(anatomy,{shoulderSupplement:true}),before=edgeEnergy(original,size,size,band),after=edgeEnergy(encoded,size,size,band);tierPatches.chest.encodedRemaining=countNavy(encoded,band);tierPatches.chest.edgeRatio=before.energy?after.energy/before.energy:null;tierPatches.chest.edgeCountRatio=before.edges?after.edges/before.edges:null;if(tierPatches.chest.encodedRemaining)metrics.failures.push(relative+': navy remains in chest '+tierPatches.chest.encodedRemaining);}
        if(entry.id==='P2'){const forbidden=new Uint8Array(size*size);for(let i=0;i<forbidden.length;i++)if(anatomy.island[i]&&anatomy.skin[i]<.1&&anatomy.right[i]<.3&&anatomy.left[i]<.3&&anatomy.y[i]>.60*anatomy.heightM&&anatomy.y[i]<.88*anatomy.heightM&&!p2NavyAllowed(anatomy,i))forbidden[i]=1;tierPatches.shouldersBack.encodedRemaining=countNavy(encoded,forbidden);if(tierPatches.shouldersBack.encodedRemaining)metrics.failures.push(relative+': navy remains on shoulders/back '+tierPatches.shouldersBack.encodedRemaining);}
      }
      const facts=fileFacts(bytes,relative,{pinJoints:receipt.inputs.pinJoints}),drapeKind=['P3','P4'].includes(entry.id)?'gown':entry.id==='P6'?'aodai':'none',motion=await motionMetrics(dest,packed,{drape:drapeKind}),runtime=(await runtimeMotionMetrics(packed)).motion,reference=motionCorrections[tier].reference,relativeMotion=Object.fromEntries(Object.entries(runtime).map(([name,m])=>[name,relativeMotionGate(m,reference.motion[name],name)]));
      let clipTiming;const outputTiming=Object.fromEntries(Object.entries(motion.motion).map(([name,row])=>[name,row.duration]));
      try{clipTiming=assertClipTiming(sourceTiming,outputTiming);}catch(error){clipTiming={source:sourceTiming,output:outputTiming,tolerance:1e-5,pass:false,error:error.message};}
      const min=tier==='full'?25000:12000,max=tier==='full'?29900:14900,errors=[...motion.failures.filter(f=>!/feet below|loop seam/.test(f)),...Object.entries(relativeMotion).filter(([,g])=>!g.pass).map(([name,g])=>name+': N1-relative '+JSON.stringify(g)),...(clipTiming.pass?[]:[clipTiming.error])];
      if(facts.tris<min||facts.tris>max)errors.push('triangles '+facts.tris+' outside '+min+'..'+max);
      if(Math.abs(facts.heightM/entry.rigHeightM-1)>.02)errors.push('height outside 2%');
      if(tier==='lite'&&bytes.length>8*1048576)errors.push('lite > 8 MiB');
      if(tier==='full'&&bytes.length>25*1048576)console.log('OVERSIZE_NEEDED '+relative);
      if(drapeKind!=='none'&&!motion.drape.pass){const line='DRAPE_FAIL '+entry.tag+' '+tier+' '+JSON.stringify({p99:motion.drape.p99,max:motion.drape.max,invertedPct:motion.drape.invertedPct,parameterSet:exportReport.drape[0].parameterSet});console.log(line);metrics.drapeFailures.push(line);}
      metrics.failures.push(...errors.map(e=>relative+': '+e));
      const n1Reference={sourcePin:references.sourcePin,asset:reference.asset,sha256:reference.sha256,actionDonor:reference.actionDonor,control:reference.control,policy:runtimePolicy};
      const row={...facts,tag:entry.tag,actionIds:entry.actionIds,colour:tierColours,decals,patches:tierPatches,...(tier==='lite'&&faceProtection?{faceProtection}:{}),drape:{...motion.drape,weights:exportReport.drape},motion:motion.motion,runtime,relativeMotion,n1Reference,motionTransforms:motionCorrections[tier].transforms,clipTiming,footSlideMm:motion.footSlideMm,failures:errors};metrics.files.push(row);
      console.log('NQOC_POST '+relative+' tris='+facts.tris+' bytes='+bytes.length+' gateFailures='+errors.length);
    }
  }
  if(options.tag){const previous=await getJson(path.join(out,'metrics.json')).catch(()=>({files:[],failures:[],drapeFailures:[]}));const tags=new Set(metrics.files.map(r=>r.tag));metrics.files=[...previous.files.filter(r=>!tags.has(r.tag)),...metrics.files].sort((a,b)=>a.path<b.path?-1:1);metrics.failures=[...previous.failures.filter(f=>![...tags].some(t=>f.includes(t))&&!metrics.files.filter(r=>tags.has(r.tag)).some(r=>f.startsWith(r.path))),...metrics.failures];metrics.drapeFailures=[...previous.drapeFailures.filter(f=>![...tags].some(t=>f.includes(t))),...metrics.drapeFailures];}
  await fs.writeFile(path.join(out,'metrics.json'),jsonBytes(metrics));console.log('NQOC_GATES failures='+metrics.failures.length+' drapeFailures='+metrics.drapeFailures.length);return metrics;
}
export async function chooseDrape(options){
  const out=required(options,'out'),directory=required(options,'select-drape'),metrics=await getJson(path.join(out,'metrics.json'));metrics.drapeSelection??=[];metrics.drapeFailures=[];
  for(const id of ['P3','P4','P6']){
    const candidate=await getJson(path.join(directory,id,'metrics.json')),current=metrics.files.filter(r=>r.tag.includes('_'+id+'_')),other=candidate.files.filter(r=>r.tag.includes('_'+id+'_'));
    if(current.length!==2||other.length!==2)throw Error('NQOC drape comparison needs both tiers '+id);
    const set=rows=>{const ids=new Set(rows.map(r=>r.drape.weights?.[0]?.parameterSet));if(ids.size!==1)throw Error('NQOC inconsistent drape parameter set');return [...ids][0];};
    const first=set(current),second=set(other),previous=current[0].drape.selection,attempted=[...new Set([...(previous?.attempted??[first]),second])].sort();
    if(first===second||attempted.length>3||attempted.some(n=>![1,2,3].includes(n)))throw Error('NQOCFU at most three bounded drape parameter sets');
    const score=rows=>Math.max(...rows.flatMap(r=>[r.drape.p99/1.5,r.drape.max/2,r.drape.invertedPct/.5])),scores={...(previous?.scores??{}),[first]:score(current),[second]:score(other)},chosen=scores[second]<scores[first]?second:first,rows=chosen===second?other:current;
    const selection={id,attempted,chosen,scores,criterion:'smallest worst normalised violation across both tiers: p99/1.5, max/2, invertedPct/0.5'};metrics.drapeSelection=metrics.drapeSelection.filter(s=>s.id!==id).concat(selection);
    if(chosen===second){for(const row of other){const source=path.join(directory,id,'post',row.path),bytes=await fs.readFile(source);if(sha256(bytes)!==row.sha256)throw Error('NQOC alternate drape SHA');await fs.writeFile(path.join(out,'post',row.path),bytes);}metrics.files=metrics.files.filter(r=>!current.includes(r)).concat(other);metrics.failures=metrics.failures.filter(f=>!current.some(r=>f.startsWith(r.path)||f.startsWith(r.tag)));metrics.failures.push(...candidate.failures);}
    for(const row of rows){row.drape.selection=selection;if(!row.drape.pass){const line='DRAPE_FAIL '+row.tag+' '+JSON.stringify({tier:row.path.startsWith('assets_lite')?'lite':'full',sets:attempted.length,selected:chosen,p99:row.drape.p99,max:row.drape.max,invertedPct:row.drape.invertedPct});metrics.drapeFailures.push(line);console.log(line);}}
  }
  metrics.files.sort((a,b)=>a.path<b.path?-1:1);await fs.writeFile(path.join(out,'metrics.json'),jsonBytes(metrics));return metrics;
}
export async function pack(options){
  const out=required(options,'out'),destination=path.resolve(options.dest??out),receipt=await getJson(path.join(out,'stage.json')),metrics=await getJson(path.join(out,'metrics.json')),files=new Map();
  for(const name of PATHS)files.set(name,await fs.readFile(path.join(out,'post',name)));
  const rows=Object.fromEntries(metrics.files.map(r=>[r.path,r]));const bundle=await packBundle(files,{base:BASE,inputs:receipt.inputs,generatorSha256:await generatorDigest(),gltfpack:receipt.gltfpack},rows);
  await fs.mkdir(destination,{recursive:true});await fs.writeFile(path.join(destination,'nqoc_assets.tar'),bundle.tar);await fs.writeFile(path.join(destination,'nqoc_assets.tar.sha256'),sha256(bundle.tar)+'  nqoc_assets.tar\n');await fs.writeFile(path.join(destination,'NQOC_MANIFEST.json'),jsonBytes(bundle.manifest));console.log('NQOC_PACK sha256='+sha256(bundle.tar)+' files=12');return bundle;
}
export async function main(args){
  const[command,...rest]=args,options=parse(rest);
  if(command==='stage')return stage(options);
  if(command==='post')return options['select-drape']?chooseDrape(options):post(options);
  if(command==='pack')return pack(options);
  if(command==='verify'){const out=options.out&&path.resolve(options.out),file=options.tar?path.resolve(options.tar):path.join(required(options,'out'),'nqoc_assets.tar'),result=verify(await fs.readFile(file));console.log('NQOC_VERIFY files='+result.files.length+' OK');return result;}
  if(command==='dry'){const{dry}=await import('./dry.mjs');return dry(options);}
  throw Error('NQOC command must be stage|post|pack|verify|dry');
}
