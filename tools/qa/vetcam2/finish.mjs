// Reattach original GLB skin/morph/animation data after Blender's texture bake.
// Geometry is compressed losslessly; no vertex quantization or weight rounding.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readGlb,writeGlb,align4} from '../../lib/glb_io.mjs';
import {MeshoptDecoder} from '../../../lib/jsm/libs/meshopt_decoder.module.js';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
await MeshoptDecoder.ready;

export function accessorBytes(glb,index){
  const a=glb.json.accessors[index],width=widths[a.type]*sizes[a.componentType],out=Buffer.alloc(a.count*width);
  const unpack=vi=>{
    const v=glb.json.bufferViews[vi],e=v.extensions?.EXT_meshopt_compression;
    if(e){const bytes=Buffer.alloc(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(bytes,e.count,e.byteStride,glb.bin.subarray(e.byteOffset||0,(e.byteOffset||0)+e.byteLength),e.mode,e.filter);return {bytes,stride:v.byteStride||e.byteStride};}
    return {bytes:Buffer.from(glb.bin.buffer,glb.bin.byteOffset+(v.byteOffset||0),v.byteLength),stride:v.byteStride};
  };
  if(a.bufferView!==undefined){
    const {bytes,stride=width}=unpack(a.bufferView);
    for(let i=0;i<a.count;i++)bytes.copy(out,i*width,(a.byteOffset||0)+i*stride,(a.byteOffset||0)+i*stride+width);
  }
  if(a.sparse){
    const s=a.sparse,ids=unpack(s.indices.bufferView).bytes,values=unpack(s.values.bufferView).bytes,size=sizes[s.indices.componentType];
    for(let i=0;i<s.count;i++){
      const offset=(s.indices.byteOffset||0)+i*size,id=size===1?ids.readUInt8(offset):size===2?ids.readUInt16LE(offset):ids.readUInt32LE(offset);
      if(id>=a.count)throw Error('Sparse accessor index outside vertex array');
      values.copy(out,id*width,(s.values.byteOffset||0)+i*width,(s.values.byteOffset||0)+(i+1)*width);
    }
  }
  return out;
}
function select(bytes,width,ids){const out=Buffer.alloc(ids.length*width);ids.forEach((id,i)=>bytes.copy(out,i*width,id*width,(id+1)*width));return out;}
function floats(file){const bytes=fs.readFileSync(file);return new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);}

export async function finish(input,bakeDirectory,output,encoderModule){
  if(!encoderModule)throw Error('Set VETCAM2_ENCODER to meshoptimizer 1.3.0 meshopt_encoder.js');
  const {MeshoptEncoder}=await import(pathToFileURL(path.resolve(encoderModule)));
  await MeshoptEncoder.ready;
  const source=readGlb(fs.readFileSync(input)),json=structuredClone(source.json),manifest=JSON.parse(fs.readFileSync(path.join(bakeDirectory,'input.json'))),bake=JSON.parse(fs.readFileSync(path.join(bakeDirectory,'blender.json')));
  const chunks=[],views=[],overrides=new Map(),geometry=new Set(),indexAccessors=new Set();let length=0,fallback=0;
  function view(bytes,compress,stride,mode='ATTRIBUTES'){
    const vi=views.length,offset=align4(length);if(offset>length)chunks.push(Buffer.alloc(offset-length));length=offset;
    if(compress){
      const packed=Buffer.from(MeshoptEncoder.encodeGltfBuffer(bytes,bytes.length/stride,stride,mode));
      const v={buffer:1,byteOffset:fallback,byteLength:bytes.length,
        extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:length,byteLength:packed.length,byteStride:stride,count:bytes.length/stride,mode,filter:'NONE'}}};
      if(mode==='ATTRIBUTES')v.byteStride=stride;
      views.push(v);fallback+=align4(bytes.length);chunks.push(packed);length+=packed.length;
    }else{views.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;}
    return vi;
  }
  for(const [pi,p]of json.meshes[0].primitives.entries()){
    const original=source.json.meshes[0].primitives[pi],indexBytes=accessorBytes(source,original.indices),a=source.json.accessors[original.indices];
    const indices=Array.from({length:a.count},(_,i)=>a.componentType===5125?indexBytes.readUInt32LE(i*4):indexBytes.readUInt16LE(i*2));
    const uv=floats(path.join(bakeDirectory,`p${pi}-corneruv.bin`)),tangent=floats(path.join(bakeDirectory,`p${pi}-cornertangent.bin`));
    if(uv.length!==indices.length*2||tangent.length!==indices.length*4)throw Error('Blender changed triangle count');
    const ids=[],newIndices=[],uvs=[],tangents=[],map=new Map();
    for(let c=0;c<indices.length;c++){
      const U=Array.from(uv.subarray(c*2,c*2+2)),T=Array.from(tangent.subarray(c*4,c*4+4));
      if([...U,...T].some(x=>!Number.isFinite(x))||U.some(x=>x<0||x>1))throw Error('Invalid UV/tangent bake');
      const key=[indices[c],...U,...T].map((x,i)=>i?Math.round(x*1e6):x).join(',');
      if(!map.has(key)){map.set(key,ids.length);ids.push(indices[c]);uvs.push(...U);tangents.push(...T);}
      newIndices.push(map.get(key));
    }
    for(const [sem,ai]of Object.entries(p.attributes)){
      const aa=json.accessors[ai],width=widths[aa.type]*sizes[aa.componentType];
      const bytes=sem==='TEXCOORD_0'?Buffer.from(Float32Array.from(uvs).buffer):sem==='TANGENT'&&bake.unwrap?Buffer.from(Float32Array.from(tangents).buffer):select(accessorBytes(source,ai),width,ids);
      if(['TEXCOORD_0','TANGENT'].includes(sem)){aa.componentType=5126;delete aa.normalized;}
      aa.count=ids.length;overrides.set(ai,bytes);geometry.add(ai);
      if(sem==='TEXCOORD_0'){delete aa.min;delete aa.max;}
    }
    for(const target of p.targets||[])for(const ai of Object.values(target)){
      const aa=json.accessors[ai];overrides.set(ai,select(accessorBytes(source,ai),widths[aa.type]*sizes[aa.componentType],ids));aa.count=ids.length;geometry.add(ai);
    }
    const ctype=ids.length>65535?5125:5123,bytes=Buffer.alloc(newIndices.length*sizes[ctype]);
    newIndices.forEach((id,i)=>ctype===5125?bytes.writeUInt32LE(id,i*4):bytes.writeUInt16LE(id,i*2));
    Object.assign(json.accessors[p.indices],{componentType:ctype,count:newIndices.length,min:[Math.min(...newIndices)],max:[ids.length-1]});
    overrides.set(p.indices,bytes);geometry.add(p.indices);indexAccessors.add(p.indices);
  }
  for(const [ai,a]of json.accessors.entries()){
    const bytes=overrides.get(ai)||accessorBytes(source,ai),stride=widths[a.type]*sizes[a.componentType];
    a.bufferView=view(bytes,geometry.has(ai),stride,indexAccessors.has(ai)?'INDICES':'ATTRIBUTES');delete a.byteOffset;delete a.sparse;
  }
  const imageRoles=new Map();
  for(const [pi,p]of json.meshes[0].primitives.entries()){
    const m=json.materials[p.material];
    for(const [channel,info]of [['baseColor',m.pbrMetallicRoughness?.baseColorTexture],['normal',m.normalTexture],['orm',m.pbrMetallicRoughness?.metallicRoughnessTexture],['occlusion',m.occlusionTexture],['emissive',m.emissiveTexture]])
      if(info)imageRoles.set(json.textures[info.index].source,{pi,channel});
  }
  for(const [i,image]of json.images.entries()){
    const role=imageRoles.get(i);if(!role)throw Error('Unbaked source image '+i);
    const old=manifest.images[i],cap=input.includes('assets_lite')?1024:2048;
    const colour=role.channel==='baseColor'||role.channel==='emissive';
    const W=colour?cap:Math.min(old.width,cap),H=colour?cap:Math.min(old.height,cap);
    let encoder=getSharp()(path.join(bakeDirectory,`p${role.pi}-${role.channel}.png`)).resize(W,H,{kernel:'lanczos3'}).removeAlpha();
    let bytes;
    if(role.channel==='normal'){
      const raw=await encoder.raw().toBuffer();for(let k=0;k<raw.length;k+=3){const n=[raw[k]/127.5-1,raw[k+1]/127.5-1,raw[k+2]/127.5-1],len=Math.hypot(...n)||1;for(let c=0;c<3;c++)raw[k+c]=Math.round((n[c]/len+1)*127.5);}
      bytes=await getSharp()(raw,{raw:{width:W,height:H,channels:3}}).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();image.mimeType='image/png';
    }else if(role.channel==='baseColor'||role.channel==='emissive'){
      bytes=await encoder.webp({quality:88,effort:6}).toBuffer();image.mimeType='image/webp';
      for(const texture of json.textures)if(texture.source===i){
        texture.extensions={...texture.extensions,EXT_texture_webp:{source:i}};delete texture.source;
      }
      for(const key of ['extensionsUsed','extensionsRequired'])json[key]=[...new Set([...(json[key]||[]),'EXT_texture_webp'])];
    }else{bytes=await encoder.png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();image.mimeType='image/png';}
    image.bufferView=view(bytes,false);delete image.uri;
  }
  json.bufferViews=views;json.buffers=[{byteLength:length},{byteLength:fallback,extensions:{EXT_meshopt_compression:{fallback:true}}}];
  for(const key of ['extensionsUsed','extensionsRequired'])json[key]=[...new Set([...(json[key]||[]),'EXT_meshopt_compression'])];
  const bytes=writeGlb({json,bin:Buffer.concat(chunks)});fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,bytes);
  console.log(JSON.stringify({input,output,bytes:bytes.length,oldBytes:fs.statSync(input).size,ratio:bytes.length/fs.statSync(input).size}));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [input,dir,output]=process.argv.slice(2);await finish(input,dir,output,process.env.VETCAM2_ENCODER);
}
