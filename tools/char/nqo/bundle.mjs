// Bundle verification has no image encoder, native dependency or gltfpack import.
import { createHash } from 'node:crypto';
import { inspectGLB, imageInfo } from '../../npcm/validate.mjs';
import { JOINTS, sorted } from '../../npcm/feasibility/glb.mjs';
import { CLIPS } from './core.mjs';
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export const BASE='d156b2031efdfe7d00693f38be6599e83f59fa9c';
export const PATHS=Object.freeze(['assets','assets_lite'].flatMap(prefix=>['nq_hs','nq_cn','nq_le'].flatMap(key=>['male','female'].map(g=>`${prefix}/n2/${key}_${g}.glb`))).sort());
export const jsonBytes=value=>Buffer.from(JSON.stringify(sorted(value),null,2)+'\n');
const sameSet=(a,b)=>a.length===b.length && [...a].sort().join('\0')===[...b].sort().join('\0');
export function assertInventory(files){
  if(!(files instanceof Map)||!sameSet([...files.keys()],PATHS))throw Error('NQOC inventory requires exactly 12 canonical names');
}
export function fileFacts(bytes,name,{pinJoints}={}){
  const model=inspectGLB(bytes),g=model.json,lite=name.startsWith('assets_lite/'),size=lite?1024:2048;
  if(!g.extensionsRequired?.includes('EXT_meshopt_compression')||!g.bufferViews.some(v=>v.extensions?.EXT_meshopt_compression))throw Error('NQOC meshopt required '+name);
  if(g.skins?.length!==1)throw Error('NQOC requires one skin '+name);
  const joints=g.skins[0].joints.map(i=>g.nodes[i]?.name);
  if(!sameSet(joints,JOINTS)||new Set(joints).size!==24)throw Error('NQOC canonical joints '+name);
  const gender=name.includes('_female.')?'female':'male';
  if(pinJoints && !sameSet(joints,pinJoints[gender]??[]))throw Error('NQOC pin joint names '+name);
  const clips=(g.animations??[]).map(a=>a.name);
  if(!sameSet(clips,CLIPS))throw Error('NQOC exactly eight clips '+name);
  for(const a of g.animations)for(const s of a.samplers){model.accessor(s.input);model.accessor(s.output);}
  const main=g.materials?.[g.meshes?.[0]?.primitives?.[0]?.material],refs=[['base',main?.pbrMetallicRoughness?.baseColorTexture],['normal',main?.normalTexture],['MR',main?.pbrMetallicRoughness?.metallicRoughnessTexture]];
  const sources=refs.map(([,r])=>r&&g.textures?.[r.index]?.source);
  if(sources.some(i=>!Number.isInteger(i))||new Set(sources).size!==3)throw Error('NQOC three distinct PBR maps '+name);
  const maps=refs.map(([role,r])=>{const source=g.textures[r.index].source,im=g.images[source],info=imageInfo(Buffer.from(model.view(im.bufferView)),im.mimeType);if(info.w!==size||info.h!==size)throw Error('NQOC map size '+name+'/'+role);if(role!=='base'&&info.encoding!=='png')throw Error('NQOC normal/MR must stay PNG');return{role,width:info.w,height:info.h,encoding:info.encoding,bytes:g.bufferViews[im.bufferView].byteLength,gpuBytes:info.gpuBytes};});
  const extraImages=g.images.map((_,i)=>i).filter(i=>!sources.includes(i));
  if(extraImages.length){
    const primitive=g.meshes?.[0]?.primitives?.[1],material=g.materials?.[primitive?.material],source=g.textures?.[material?.pbrMetallicRoughness?.baseColorTexture?.index]?.source;
    if(extraImages.length!==1||!name.includes('/nq_hs_')||g.meshes.length!==1||g.meshes[0].primitives.length!==2||material?.name!=='NQOC_right_sleeve_logo'||source!==extraImages[0])throw Error('NQOC only one sleeve-logo fallback image/primitive permitted');
    const im=g.images[source],info=imageInfo(Buffer.from(model.view(im.bufferView)),im.mimeType);if(info.w!==256||info.h!==256||info.encoding!=='png'||g.accessors[primitive.attributes.POSITION].count!==4||model.accessor(primitive.indices).length!==6)throw Error('NQOC sleeve quad contract');
    const indices=model.accessor(primitive.attributes.JOINTS_0),weights=model.accessor(primitive.attributes.WEIGHTS_0);for(let i=0;i<4;i++)if(joints[indices[i*4]]!=='RightArm'||weights[i*4]!==1||Array.from(weights.slice(i*4+1,i*4+4)).some(w=>w!==0))throw Error('NQOC sleeve quad must follow RightArm');
  }else if(g.images.length!==3)throw Error('NQOC exactly three PBR images required');
  let texGpuBytes=0;for(const im of g.images)texGpuBytes+=imageInfo(Buffer.from(model.view(im.bufferView)),im.mimeType).gpuBytes;
  let tris=0,minY=Infinity,maxY=-Infinity,headTop=-Infinity,bunBack=Infinity;
  const names=g.skins[0].joints.map(i=>g.nodes[i].name);
  for(const mesh of g.meshes)for(const p of mesh.primitives){
    if((p.mode??4)!==4)throw Error('NQOC requires triangles');const pos=model.accessor(p.attributes.POSITION),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0);
    tris+=(p.indices===undefined?pos.length/3:model.accessor(p.indices).length)/3;
    for(let i=0;i<pos.length/3;i++){const y=pos[i*3+1],z=pos[i*3+2];minY=Math.min(minY,y);maxY=Math.max(maxY,y);let head=0,total=0;
      for(let k=0;k<4;k++){const w=jw[i*4+k];if(w<0||w>1||!Number.isInteger(ji[i*4+k])||ji[i*4+k]>=24)throw Error('NQOC invalid skin weights');total+=w;if(/^(Head|head_end|headfront)$/.test(names[ji[i*4+k]]))head+=w;}
      if(Math.abs(total-1)>1e-4)throw Error('NQOC unnormalised skin');if(head>.5){headTop=Math.max(headTop,y);bunBack=Math.min(bunBack,z);}
    }
  }
  if(!Number.isFinite(headTop)||!Number.isFinite(bunBack))throw Error('NQOC missing Head-weighted bind vertices');
  return{path:name,bytes:bytes.length,sha256:sha256(bytes),tris,joints,clips,maps,texGpuBytes,heightM:maxY-minY,headTop,bunBack};
}
function octal(header,start,length,value){const s=value.toString(8);if(s.length>length-1)throw Error('NQOC ustar numeric overflow');header.write(s.padStart(length-1,'0')+'\0',start,length,'ascii');}
export function ustar(files){
  const chunks=[];
  for(const[name,bytes]of[...files].sort(([a],[b])=>a<b?-1:a>b?1:0)){
    if(!/^[A-Za-z0-9_./-]+$/.test(name)||name.includes('..')||name.startsWith('/')||Buffer.byteLength(name)>100)throw Error('NQOC unsafe ustar path');
    const h=Buffer.alloc(512);h.write(name,0,100,'ascii');octal(h,100,8,0o644);octal(h,108,8,0);octal(h,116,8,0);octal(h,124,12,bytes.length);octal(h,136,12,0);h.fill(32,148,156);h[156]=48;h.write('ustar\0',257,6,'ascii');h.write('00',263,2,'ascii');
    const checksum=h.reduce((s,v)=>s+v,0);h.write(checksum.toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');chunks.push(h,Buffer.from(bytes),Buffer.alloc((512-bytes.length%512)%512));
  }
  chunks.push(Buffer.alloc(1024));return Buffer.concat(chunks);
}
export function untar(bytes){
  const files=new Map();let at=0,previous='';
  const str=(h,start,len)=>h.toString('ascii',start,start+len).replace(/\0.*$/s,'');
  const num=(h,start,len)=>{const s=str(h,start,len).trim();if(!/^[0-7]+$/.test(s))throw Error('NQOC invalid tar octal');return parseInt(s,8);};
  while(at+512<=bytes.length){const h=bytes.subarray(at,at+512);if(h.every(v=>v===0)){if(bytes.length-at!==1024||!bytes.subarray(at).every(v=>v===0))throw Error('NQOC noncanonical tar ending');return files;}
    const expected=num(h,148,8),copy=Buffer.from(h);copy.fill(32,148,156);if(copy.reduce((s,v)=>s+v,0)!==expected)throw Error('NQOC tar checksum');
    const name=str(h,0,100),size=num(h,124,12);
    if(h.toString('ascii',257,263)!=='ustar\0'||h.toString('ascii',263,265)!=='00'||h[156]!==48||str(h,345,155)||num(h,100,8)!==0o644||num(h,108,8)!==0||num(h,116,8)!==0||num(h,136,12)!==0)throw Error('NQOC noncanonical ustar header');
    if(!name||name<=previous||files.has(name)||name.includes('..')||name.startsWith('/')||!Number.isSafeInteger(size)||size<0||at+512+size>bytes.length)throw Error('NQOC tar inventory/order/bounds');
    previous=name;const end=at+512+size,next=at+512+Math.ceil(size/512)*512;if(!bytes.subarray(end,next).every(v=>v===0))throw Error('NQOC tar nonzero padding');files.set(name,Buffer.from(bytes.subarray(at+512,end)));at=next;
  }
  throw Error('NQOC truncated tar');
}
export async function packBundle(files,metadata,metrics={}){
  assertInventory(files);
  const rows=PATHS.map(name=>({...fileFacts(files.get(name),name,{pinJoints:metadata.inputs?.pinJoints}),actionIds:metrics[name]?.actionIds??[],colour:metrics[name]?.colour??[],decals:metrics[name]?.decals??[],drape:metrics[name]?.drape??null,footSlideMm:metrics[name]?.footSlideMm==null?null:typeof metrics[name].footSlideMm==='object'?Math.max(...Object.values(metrics[name].footSlideMm)):metrics[name].footSlideMm,...(metrics[name]?.motion?{motion:metrics[name].motion}:{}),...(metrics[name]?.clipTiming?{clipTiming:metrics[name].clipTiming}:{}),...Object.fromEntries(['runtime','relativeMotion','n1Reference','motionTransforms','faceProtection'].filter(k=>metrics[name]?.[k]!==undefined).map(k=>[k,metrics[name][k]]))}));
  if(metadata.base!==BASE)throw Error('NQOC base must be pinned');
  const manifest={schema:'hp.nqoc-bundle/1',base:BASE,inputs:metadata.inputs,generatorSha256:metadata.generatorSha256,gltfpack:metadata.gltfpack,files:rows};
  const encoded=jsonBytes(manifest);if(encoded.toString().match(/(?:\/Users\/|C:\\|\/work\/)/))throw Error('NQOC manifest contains host paths');
  const tar=ustar(new Map([...files,['NQOC_MANIFEST.json',encoded]]));verify(tar);return{tar,manifest};
}
export function verify(tar){
  const archive=untar(Buffer.from(tar)),mb=archive.get('NQOC_MANIFEST.json');if(!mb)throw Error('NQOC missing manifest');archive.delete('NQOC_MANIFEST.json');assertInventory(archive);
  const manifest=JSON.parse(mb);if(manifest.schema!=='hp.nqoc-bundle/1'||manifest.base!==BASE||!Array.isArray(manifest.files)||manifest.files.length!==12||!sameSet(manifest.files.map(f=>f.path),PATHS))throw Error('NQOC manifest inventory/schema');
  if(!mb.equals(jsonBytes(manifest)))throw Error('NQOC manifest is not canonical');
  for(const row of manifest.files){const bytes=archive.get(row.path);if(bytes.length!==row.bytes||sha256(bytes)!==row.sha256)throw Error('NQOC sha256/bytes mismatch '+row.path);const facts=fileFacts(bytes,row.path,{pinJoints:manifest.inputs?.pinJoints});for(const key of Object.keys(facts))if(JSON.stringify(sorted(facts[key]))!==JSON.stringify(sorted(row[key])))throw Error('NQOC regenerated metric mismatch '+row.path+'/'+key);}
  return{manifest,files:[...archive].map(([path,bytes])=>({path,bytes}))};
}
