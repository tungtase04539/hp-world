import { inspectGLB,imageInfo } from '../../npcm/validate.mjs';
import { writeGlb,imageBytes } from '../../lib/glb_io.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { fileFacts,sha256 } from './bundle.mjs';
import { dilateMask } from './texture.mjs';
import { projectDecal,armCoord } from './anatomy.mjs';
import { addSleeveQuad } from './decal_geometry.mjs';
export async function winterBadgeArt(logo){
  const sharp=getSharp(),rgba=await sharp(logo.png).resize(488,352,{fit:'contain',background:{r:255,g:255,b:255,alpha:0}}).extend({left:12,right:12,top:80,bottom:80,background:{r:255,g:255,b:255,alpha:0}}).ensureAlpha().raw().toBuffer(),mask=Uint8Array.from({length:512*512},(_,i)=>Number(rgba[i*4+3]>16)),grown=dilateMask(mask,512,512,2);
  for(let i=0;i<mask.length;i++)if(grown[i]&&!mask[i])rgba.set([244,245,242,255],i*4);
  return{width:512,height:512,rgba,png:await sharp(rgba,{raw:{width:512,height:512,channels:4}}).png().toBuffer(),keylinePx:2,method:'cleaned owner image only, aspect-preserving transparent padding; two-pixel white keyline; dedicated tier-local 512 px PNG'};
}
export function winterBadgePlacement(a,rgba,art){
  const candidates=[];
  for(let step=0;step<=30;step++){
    const t=.25+step*.01,projection=projectDecal(a,art,a.arms.right,{t,widthM:.07,heightM:.05,select:i=>a.right[i]>.5});let white=0,navy=0,other=0,sideOffset=0;
    for(let i=0;i<projection.footprint.length;i++)if(projection.footprint[i]){
      const [r,g,b]=rgba.subarray(i*4,i*4+3);if(Math.min(r,g,b)>150)white++;else if(Math.max(r,g,b)<140)navy++;else other++;
      sideOffset=Math.max(sideOffset,armCoord([a.x[i],a.y[i],a.z[i]],a.arms.right).side);
    }
    if(projection.metrics.pixels)candidates.push({t,projection,white,navy,other,sideOffset});
  }
  // The new white-band requirement is 7 cm. A badge only uses white after
  // checking a 7 cm high footprint, even though the final badge is 5 cm high.
  const whiteCandidate=candidates.filter(c=>c.navy===0&&c.other===0).find(c=>{
    const probe=projectDecal(a,art,a.arms.right,{t:c.t,widthM:.07,heightM:.07,select:i=>a.right[i]>.5});
    for(let i=0;i<probe.footprint.length;i++)if(probe.footprint[i]&&Math.min(...rgba.subarray(i*4,i*4+3))<=150)return false;return probe.metrics.pixels>0;
  });
  const chosen=whiteCandidate??candidates.filter(c=>c.white===0&&c.other===0).sort((a,b)=>Math.abs(a.t-.4)-Math.abs(b.t-.4))[0]??candidates.sort((a,b)=>(a.white+a.other)-(b.white+b.other))[0];
  if(!chosen)throw Error('NQOCWF no right-sleeve surface');
  const band=whiteCandidate?'white':'navy',bandPass=band==='white'?chosen.navy+chosen.other===0:chosen.white+chosen.other===0;
  return{frame:a.arms.right,t:chosen.t,sideOffset:chosen.sideOffset+.0015,widthM:.07,heightM:.05,footprint:chosen.projection.footprint,metrics:{...chosen.projection.metrics,kind:'logo',joint:'RightArm',band,bandPass,bandTexels:{white:chosen.white,navy:chosen.navy,other:chosen.other},texture:[512,512],keylinePx:band==='navy'?2:0,method:'one independent RightArm-skinned quad; base JPEG is byte-identical before/after logo; no shared DCT blocks',atlasProjectionWidth:chosen.projection.metrics.texelWidth,decalPixelsAcross:488}};
}
export function addWinterBadge(glb,placement,art){
  return addSleeveQuad(glb,placement.frame,art.png,placement).glb;
}
export async function codecLogoIsolation(reference,output,a,footprint){
  const sharp=getSharp(),before=await sharp(reference).ensureAlpha().raw().toBuffer(),after=await sharp(output).ensureAlpha().raw().toBuffer();
  if(before.length!==after.length||before.length!==a.island.length*4||footprint.length!==a.island.length)throw Error('NQOCWF codec isolation dimensions');
  let changedOutsideFootprint=0,changedLeftSleeve=0,changedChest=0,changedBack=0;
  for(let i=0;i<footprint.length;i++)if([0,1,2].some(k=>before[i*4+k]!==after[i*4+k])){
    if(!footprint[i])changedOutsideFootprint++;
    if(a.island[i]){if(a.left[i]>.5)changedLeftSleeve++;if(a.chest[i]>.4){if(a.z[i]>=0)changedChest++;else changedBack++;}}
  }
  const encodedBytesEqual=reference.equals(output);
  return{changedOutsideFootprint,changedLeftSleeve,changedChest,changedBack,encodedBytesEqual,pass:encodedBytesEqual&&changedOutsideFootprint===0&&changedLeftSleeve===0&&changedChest===0&&changedBack===0,postColourSha256:sha256(reference),postLogoSha256:sha256(output),method:'compare post-colour encoded base with final encoded base and independently count decoded RGB differences; separate badge PNG shares no DCT block'};
}
// Keep the shared NQOC 256 px fallback contract intact. Winter's reviewer
// explicitly requires a dedicated 512 px lite decal, validated here first.
export function winterFileFacts(bytes,name,inputs){
  const model=inspectGLB(bytes),g=model.json,p=g.meshes?.[0]?.primitives?.[1],m=g.materials?.[p?.material],source=g.textures?.[m?.pbrMetallicRoughness?.baseColorTexture?.index]?.source;
  if(g.meshes.length!==1||g.meshes[0].primitives.length!==2||g.images.length!==4||source!==3||m?.name!=='NQOC_right_sleeve_logo'||!m.extensions?.KHR_materials_unlit||m.alphaMode!=='BLEND')throw Error('NQOCWF only one independent sleeve badge permitted');
  const info=imageInfo(imageBytes({json:g,bin:model.bin??readBin(bytes)},source),g.images[source].mimeType);
  if(info.w!==512||info.h!==512||info.encoding!=='png'||g.accessors[p.attributes.POSITION].count!==4||model.accessor(p.indices).length!==6)throw Error('NQOCWF 512 px sleeve quad contract');
  const joints=g.skins[0].joints.map(i=>g.nodes[i].name),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),pos=model.accessor(p.attributes.POSITION);
  for(let i=0;i<4;i++)if(joints[ji[i*4]]!=='RightArm'||jw[i*4]!==1||Array.from(jw.slice(i*4+1,i*4+4)).some(v=>v!==0))throw Error('NQOCWF badge must follow RightArm');
  const d=(a,b)=>Math.hypot(...[0,1,2].map(k=>pos[a*3+k]-pos[b*3+k]));if(d(0,1)>.07001||d(1,2)>.05001)throw Error('NQOCWF badge physical size exceeds 7 by 5 cm');
  const base={json:structuredClone(g),bin:readBin(bytes)};base.json.meshes[0].primitives=base.json.meshes[0].primitives.slice(0,1);base.json.images=base.json.images.slice(0,3);
  const facts=fileFacts(writeGlb(base),name.replace('/nq_hsw_','/nq_hs_'),{pinJoints:inputs?.pinJoints});
  return{...facts,path:name,bytes:bytes.length,sha256:sha256(bytes),tris:facts.tris+2,texGpuBytes:facts.texGpuBytes+info.gpuBytes,badge:{width:512,height:512,encoding:'png',gpuBytes:info.gpuBytes,physicalM:[d(0,1),d(1,2)],joint:'RightArm'}};
}
function readBin(bytes){const n=bytes.readUInt32LE(12);return bytes.subarray(28+n);}
