import { inspectGLB, imageInfo } from '../../npcm/validate.mjs';
import { JOINTS, sorted } from '../../npcm/feasibility/glb.mjs';
import { CLIPS } from '../nqo/core.mjs';
import { ustar, untar } from '../nqo/bundle.mjs';
import { createHash } from 'node:crypto';
export { ustar, untar };
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export const jsonBytes=value=>Buffer.from(JSON.stringify(sorted(value),null,2)+'\n');
export const PATHS=Object.freeze(['assets','assets_lite'].flatMap(prefix=>['nq_hs','nq_cn','nq_le','nq_hsw'].flatMap(key=>['male','female'].map(gender=>`${prefix}/n2/${key}_${gender}.glb`))).sort());
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&[...a].sort().join('\0')===[...b].sort().join('\0');
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function assertParent(actual,expected) {if(!/^[a-f0-9]{40}$/.test(actual??'')||actual!==expected)throw Error('NQOCQ2 stale publication parent');return actual;}
export function assertInventory(files) {
  if(!(files instanceof Map)||!same([...files.keys()],PATHS))throw Error('NQOCQ2 inventory requires exactly 16 canonical paths');
}
export function facts16(bytes,name,{pinJoints}={}) {
  if(!PATHS.includes(name))throw Error('NQOCQ2 wrong tier/path');const model=inspectGLB(bytes),g=model.json,lite=name.startsWith('assets_lite/'),size=lite?1024:2048;
  if(!g.buffers?.length||g.buffers.some((b,i)=>b.uri||(i>0&&!b.extensions?.EXT_meshopt_compression?.fallback))||g.images?.some(i=>i.uri)||g.buffers[0].byteLength>model.bin.length)throw Error('NQOCQ2 external or invalid buffer/image');
  if(!g.extensionsRequired?.includes('EXT_meshopt_compression')||!g.bufferViews?.some(v=>v.extensions?.EXT_meshopt_compression))throw Error('NQOCQ2 meshopt required');
  if(g.skins?.length!==1||g.meshes?.length!==1||!g.meshes[0].primitives?.length)throw Error('NQOCQ2 one skinned mesh');
  const joints=g.skins[0].joints.map(i=>g.nodes[i]?.name),gender=name.includes('_female.')?'female':'male';
  if(!same(joints,JOINTS)||new Set(joints).size!==24||(pinJoints&&!same(joints,pinJoints[gender])))throw Error('NQOCQ2 canonical joints');
  const actions=g.animations?.map(a=>a.name);if(!same(actions,CLIPS))throw Error('NQOCQ2 exactly eight clips');
  for(const a of g.animations)for(const sampler of a.samplers){const input=model.accessor(sampler.input),output=model.accessor(sampler.output);if(!input.length||[...input,...output].some(v=>!Number.isFinite(v)))throw Error('NQOCQ2 nonfinite animation');for(let i=1;i<input.length;i++)if(input[i]<=input[i-1])throw Error('NQOCQ2 unordered animation');}
  const body=g.meshes[0].primitives[0],material=g.materials?.[body.material],refs=[['base',material?.pbrMetallicRoughness?.baseColorTexture],['normal',material?.normalTexture],['MR',material?.pbrMetallicRoughness?.metallicRoughnessTexture]],sources=refs.map(([,r])=>g.textures?.[r?.index]?.source);
  if(sources.some(i=>!Number.isInteger(i))||new Set(sources).size!==3)throw Error('NQOCQ2 three distinct PBR maps');
  if(material.extensions?.KHR_materials_unlit)throw Error('NQOCQ2 body must be lit');
  const maps=refs.map(([role,r])=>{const im=g.images[g.textures[r.index].source],info=imageInfo(Buffer.from(model.view(im.bufferView)),im.mimeType);const sizes=role==='base'||lite?[size]:[1536,2048];if(info.w!==info.h||!sizes.includes(info.w))throw Error('NQOCQ2 map size '+role);if(role!=='base'&&info.encoding!=='png')throw Error('NQOCQ2 normal/MR must be PNG');return{role,width:info.w,height:info.h,encoding:info.encoding,bytes:g.bufferViews[im.bufferView].byteLength,gpuBytes:info.gpuBytes};});
  const extras=g.images.map((_,i)=>i).filter(i=>!sources.includes(i)),uniform=/\/nq_hsw?_/.test(name);
  if(extras.length){
    const primitive=g.meshes[0].primitives[1],decal=g.materials?.[primitive?.material],image=g.textures?.[decal?.pbrMetallicRoughness?.baseColorTexture?.index]?.source;
    if(!uniform||extras.length!==1||g.meshes[0].primitives.length!==2||image!==extras[0]||decal?.name!=='NQOCQ2_right_sleeve_logo'||decal.alphaMode!=='BLEND'||decal.extensions?.KHR_materials_unlit||decal.emissiveTexture||decal.emissiveFactor?.some(v=>v!==0))throw Error('NQOCQ2 only one lit alpha right-sleeve logo is allowed');
    const im=g.images[image],info=imageInfo(Buffer.from(model.view(im.bufferView)),im.mimeType);if(info.encoding!=='png'||info.w<1||info.h<1||info.w>512||info.h>512)throw Error('NQOCQ2 logo PNG <=512');
    const indices=model.accessor(primitive.attributes.JOINTS_0),weights=model.accessor(primitive.attributes.WEIGHTS_0);for(let i=0;i<weights.length/4;i++)for(let k=0;k<4;k++)if(weights[i*4+k]>0&&joints[indices[i*4+k]]!=='RightArm')throw Error('NQOCQ2 logo must follow RightArm');
    maps.push({role:'logo',width:info.w,height:info.h,encoding:info.encoding,bytes:g.bufferViews[im.bufferView].byteLength,gpuBytes:info.gpuBytes});
  }else if(g.images.length!==3||g.meshes[0].primitives.length!==1)throw Error('NQOCQ2 image/primitive inventory');
  let tris=0,minY=Infinity,maxY=-Infinity,headTop=-Infinity,bunBack=Infinity;
  for(const p of g.meshes[0].primitives){
    if((p.mode??4)!==4)throw Error('NQOCQ2 triangle mode');const pos=model.accessor(p.attributes.POSITION),ji=model.accessor(p.attributes.JOINTS_0),jw=model.accessor(p.attributes.WEIGHTS_0),ix=p.indices===undefined?Array.from({length:pos.length/3},(_,i)=>i):model.accessor(p.indices);
    if(ix.length%3||ji.length!==pos.length/3*4||jw.length!==ji.length||ix.some(v=>!Number.isInteger(v)||v<0||v>=pos.length/3))throw Error('NQOCQ2 index/skin dimensions');tris+=ix.length/3;
    for(let i=0;i<pos.length/3;i++){
      const[x,y,z]=pos.slice(i*3,i*3+3);if(![x,y,z].every(Number.isFinite))throw Error('NQOCQ2 nonfinite position');minY=Math.min(minY,y);maxY=Math.max(maxY,y);let total=0,head=0;
      for(let k=0;k<4;k++){const w=jw[i*4+k],j=ji[i*4+k];if(!Number.isFinite(w)||w<0||w>1||!Number.isInteger(j)||j<0||j>=24)throw Error('NQOCQ2 invalid skin');total+=w;if(/head/i.test(joints[j]))head+=w;}
      if(Math.abs(total-1)>1e-4)throw Error('NQOCQ2 unnormalised skin');if(head>.5){headTop=Math.max(headTop,y);bunBack=Math.min(bunBack,z);}
    }
  }
  if(!Number.isFinite(headTop)||!Number.isFinite(bunBack))throw Error('NQOCQ2 missing head vertices');
  const texGpuBytes=maps.reduce((s,r)=>s+r.gpuBytes,0);return{path:name,bytes:bytes.length,sha256:sha256(bytes),actions,joints,tris,maps,texGpuBytes,heightM:maxY-minY,headTop,bunBack};
}

function validateMetadata(m,{base,sourcePin,expectedParent}={}) {
  if(m.schema!=='hp.nqocq2-bundle/1'||m.operation!=='add'||!/^[a-f0-9]{40}$/.test(m.base??'')||!/^[a-f0-9]{40}$/.test(m.sourcePin??'')||!/^[a-f0-9]{40}$/.test(m.expectedParent??''))throw Error('NQOCQ2 bundle metadata/schema');
  if(base&&base!==m.base)throw Error('NQOCQ2 wrong BASE');if(sourcePin&&sourcePin!==m.sourcePin)throw Error('NQOCQ2 wrong source pin');if(expectedParent)assertParent(m.expectedParent,expectedParent);
  for(const key of ['generatorSha256','runtimePolicySha256','inputsSha256'])if(!digest(m[key]))throw Error('NQOCQ2 missing metadata hash '+key);
  if(!m.inputs||!m.gltfpack||m.gltfpack.files?.length!==2||m.gltfpack.files.some(f=>!digest(f.sha256)))throw Error('NQOCQ2 tool/input provenance');
  const encoded=jsonBytes(m);if(/(?:\/Users\/|[A-Za-z]:\\|\/work\/|file:\/\/)/.test(encoded.toString()))throw Error('NQOCQ2 manifest contains host paths');
}

export function packQualityBundle(files,metadata,metrics={}) {
  assertInventory(files);const manifest={...metadata,schema:'hp.nqocq2-bundle/1',operation:'add',files:PATHS.map(name=>({...metrics[name],...facts16(files.get(name),name,{pinJoints:metadata.inputs?.pinJoints})}))};
  validateMetadata(manifest);const tar=ustar(new Map([...files,['NQOCQ2_MANIFEST.json',jsonBytes(manifest)]]));verifyQualityBundle(tar);return{tar,manifest};
}

export function verifyQualityBundle(tar,options={}) {
  const archive=untar(Buffer.from(tar)),mb=archive.get('NQOCQ2_MANIFEST.json');if(!mb)throw Error('NQOCQ2 missing manifest');archive.delete('NQOCQ2_MANIFEST.json');assertInventory(archive);
  const manifest=JSON.parse(mb);validateMetadata(manifest,options);if(!mb.equals(jsonBytes(manifest))||!same(manifest.files?.map(f=>f.path),PATHS))throw Error('NQOCQ2 canonical manifest/inventory');
  for(const row of manifest.files){const bytes=archive.get(row.path);if(bytes.length!==row.bytes||sha256(bytes)!==row.sha256)throw Error('NQOCQ2 sha256/bytes mismatch '+row.path);const facts=facts16(bytes,row.path,{pinJoints:manifest.inputs?.pinJoints});for(const key of Object.keys(facts))if(!jsonBytes(facts[key]).equals(jsonBytes(row[key])))throw Error('NQOCQ2 regenerated structural metric mismatch '+row.path+'/'+key);}
  return{manifest,files:[...archive].map(([path,bytes])=>({path,bytes}))};
}
