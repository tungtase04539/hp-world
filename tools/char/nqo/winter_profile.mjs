// Additive NQOCW bundle profile. Default calls delegate to the unchanged NQOC API.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as legacy from './bundle.mjs';
import { colourRegions } from './anatomy.mjs';
import { hexRgb } from './texture.mjs';
import { rgbToLab } from '../../npc4_lite_rebuild.mjs';
import { winterFileFacts } from './winter_badge.mjs';
const winterBase='7b0a9ffce026c19d9e98711dca8bd7bd0aedf922';
export const WINTER_TABLE=Object.freeze(Object.fromEntries(['P7','P8'].map(id=>[id,[['jacket-white','#F4F5F2',.50,.88],['jacket-navy','#1F2A55',.50,.88],['trousers','#1E2433',.04,.56],['sneakers','#F4F5F2',0,.08]]])));
const profiles=Object.freeze({
  nqoc:Object.freeze({paths:legacy.PATHS,manifest:'NQOC_MANIFEST.json',schema:'hp.nqoc-bundle/1',base:legacy.BASE}),
  nqocw:Object.freeze({paths:Object.freeze(['assets','assets_lite'].flatMap(prefix=>['male','female'].map(gender=>`${prefix}/n2/nq_hsw_${gender}.glb`)).sort()),manifest:'NQOCW_MANIFEST.json',schema:'hp.nqocw-bundle/1',base:winterBase}),
});
export function bundleProfile(profile='nqoc'){
  if(!Object.hasOwn(profiles,profile))throw Error('NQOCW unknown bundle profile '+profile);
  return profiles[profile];
}
export function winterColourRegions(rgba,anatomy,id,table){
  if(!table||!Object.hasOwn(table,id))throw Error('NQOCW unknown outfit '+id);
  const protectedResult=colourRegions(rgba,anatomy,'P1'),count=anatomy.island.length;
  const regions=table[id].map(([name,token,min,max])=>({name,token,target:hexRgb(token),lab:rgbToLab(...hexRgb(token)),heightBand:[min,max],mask:new Uint8Array(count)}));
  for(let i=0;i<count;i++)if(anatomy.island[i]&&!protectedResult.protectedPixels[i]&&anatomy.skin[i]<.25){
    const height=(anatomy.y[i]-anatomy.floor)/anatomy.heightM,lab=rgbToLab(...rgba.subarray(i*4,i*4+3));let nearest=null,distance=20;
    for(const region of regions){
      if(height<region.heightBand[0]||height>region.heightBand[1])continue;
      const d=Math.hypot(...lab.map((v,k)=>v-region.lab[k]));
      if(d<=distance){nearest=region;distance=d;}
    }
    if(nearest)nearest.mask[i]=1;
  }
  return{...protectedResult,regions};
}
const same=(a,b)=>a.length===b.length&&[...a].sort().join('\0')===[...b].sort().join('\0');
function inventory(files,profile){
  if(!(files instanceof Map)||!same([...files.keys()],profile.paths))throw Error('NQOCW inventory requires exactly 4 canonical winter names');
}
function facts(bytes,name,inputs){
  if(JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))).images?.length===4)return winterFileFacts(bytes,name,inputs);
  // NQOC's file validator classifies its optional sleeve quad by the outfit key.
  // The winter profile has the same PBR/RightArm contract, with its actual path
  // restored immediately. No geometry, texture, animation or bytes are changed.
  return{...legacy.fileFacts(bytes,name.replace('/nq_hsw_','/nq_hs_'),{pinJoints:inputs?.pinJoints}),path:name};
}
export async function packBundle(files,metadata,metrics={},options={}){
  const profile=bundleProfile(options.profile);
  if(profile===profiles.nqoc)return legacy.packBundle(files,metadata,metrics);
  inventory(files,profile);if(metadata.base!==profile.base)throw Error('NQOCW base must be pinned');
  const rows=profile.paths.map(name=>{
    const row=metrics[name]??{},slide=row.footSlideMm;
    return{...facts(files.get(name),name,metadata.inputs),actionIds:row.actionIds??[],colour:row.colour??[],decals:row.decals??[],drape:'none',footSlideMm:slide==null?null:typeof slide==='object'?Math.max(...Object.values(slide)):slide};
  });
  const manifest={schema:profile.schema,base:profile.base,inputs:metadata.inputs,generatorSha256:metadata.generatorSha256,gltfpack:metadata.gltfpack,files:rows},encoded=legacy.jsonBytes(manifest);
  if(/(?:\/Users\/|C:\\|\/work\/)/.test(encoded.toString()))throw Error('NQOCW manifest contains host paths');
  const tar=legacy.ustar(new Map([...files,[profile.manifest,encoded]]));verify(tar,options);return{tar,manifest};
}
export function verify(tar,options={}){
  const profile=bundleProfile(options.profile);if(profile===profiles.nqoc)return legacy.verify(tar);
  const archive=legacy.untar(Buffer.from(tar)),encoded=archive.get(profile.manifest);
  if(!encoded)throw Error('NQOCW missing manifest');archive.delete(profile.manifest);inventory(archive,profile);
  const manifest=JSON.parse(encoded);
  if(manifest.schema!==profile.schema||manifest.base!==profile.base||!Array.isArray(manifest.files)||!same(manifest.files.map(row=>row.path),profile.paths))throw Error('NQOCW manifest inventory/schema');
  if(!encoded.equals(legacy.jsonBytes(manifest)))throw Error('NQOCW manifest is not canonical');
  for(const row of manifest.files){
    const bytes=archive.get(row.path);if(bytes.length!==row.bytes||legacy.sha256(bytes)!==row.sha256)throw Error('NQOCW sha256/bytes mismatch '+row.path);
    const regenerated=facts(bytes,row.path,manifest.inputs);
    for(const key of Object.keys(regenerated))if(!legacy.jsonBytes(regenerated[key]).equals(legacy.jsonBytes(row[key])))throw Error('NQOCW regenerated metric mismatch '+row.path+'/'+key);
    if(row.drape!=='none')throw Error('NQOCW drape must be none');
  }
  return{manifest,files:[...archive].map(([path,bytes])=>({path,bytes}))};
}
export async function main(args){
  if(['stage','post','audit','preview','dry'].includes(args[0])){const {winterMain}=await import('./winter_post.mjs');return winterMain(args);}
  const[command,...rest]=args,options={};
  for(let i=0;i<rest.length;i+=2){if(!/^--[a-z-]+$/.test(rest[i])||!rest[i+1]||rest[i+1].startsWith('--'))throw Error('NQOCW expected --option value');options[rest[i].slice(2)]=rest[i+1];}
  if(options.profile!=='nqocw')throw Error('NQOCW --profile nqocw required');
  if(command==='verify'){
    const result=verify(await fs.readFile(options.tar??path.join(options.out,'nqocw_assets.tar')),options);console.log('NQOCW_VERIFY files='+result.files.length+' OK');return result;
  }
  if(command!=='pack')throw Error('NQOCW profile command must be pack|verify');
  if(!options.out)throw Error('NQOCW --out required');
  const out=path.resolve(options.out),destination=path.resolve(options.dest??out),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json'),'utf8')),metrics=JSON.parse(await fs.readFile(path.join(out,'metrics.json'),'utf8'));
  const files=new Map();for(const name of profiles.nqocw.paths)files.set(name,await fs.readFile(path.join(out,'post',name)));
  const {generatorDigest}=await import('./pipeline.mjs'),bundle=await packBundle(files,{base:profiles.nqocw.base,inputs:stage.inputs,generatorSha256:await generatorDigest(),gltfpack:stage.gltfpack},Object.fromEntries(metrics.files.map(row=>[row.path,row])),options);
  await fs.mkdir(destination,{recursive:true});await fs.writeFile(path.join(destination,'nqocw_assets.tar'),bundle.tar);await fs.writeFile(path.join(destination,'nqocw_assets.tar.sha256'),legacy.sha256(bundle.tar)+'  nqocw_assets.tar\n');await fs.writeFile(path.join(destination,'NQOCW_MANIFEST.json'),legacy.jsonBytes(bundle.manifest));console.log('NQOCW_PACK sha256='+legacy.sha256(bundle.tar)+' files=4');return bundle;
}
