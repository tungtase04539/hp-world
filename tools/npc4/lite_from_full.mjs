#!/usr/bin/env node
// NPCQB: FULL geometry, immutable rig/UV/materials, smaller maps only.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readGlb, writeGlb, replaceImages, imageBytes } from '../lib/glb_io.mjs';
import { accessorData, topology, packGeometry, rigIdentity } from '../npc4_lite_geom.mjs';
import { getSharp, resizeRgba, dilateIslands, rgbToLab, deltaE2000 } from '../npc4_lite_rebuild.mjs';
import { MeshoptDecoder } from '../../lib/jsm/libs/meshopt_decoder.module.js';

export const VARIANTS48 = Object.freeze(Array.from({length:8},(_,i)=>[0,1,2].flatMap(l=>[0,1].map(f=>`npc4_P${i+1}_l${l}_f${f}.glb`))).flat());
export const BASE = 'ac061e783a4d5312752110f5becdc7765e256364';
export const PARAMS = Object.freeze({sizes:{base:512,normal:256,mr:256},sizeSource:'OLD dimensions per material slot; sizes fallback without OLD',mimeSource:'FULL per material slot',resize:'lanczos3',dilation:'8-connected nearest covered texel; row-order ties',radiusDivisor:64,jpeg:{quality:90,chromaSubsampling:'4:4:4'},png:{compressionLevel:9,palette:false},geometry:['-c','-noq','-kv','-kn','-km','-ke'],wrongShare:{samplesPerTriangle:16,weight:'surface area',raster:'texel centres; conservative edge epsilon 1e-7',bilinear:'all four texels, sampler wrap'}});
const HASHES = {version:'1.3.0',librarySha256:'fdeee2ee7b3828939fc6d346b4f6452201e0c9cd0994e0dd743f2a4d86704ee9',wasmSha256:'ddd1658ec64b95916dc2b8d5ecff906501c178b5aa2df2fbf22eb8ae5422a417'};
const hash = b=>createHash('sha256').update(b).digest('hex');
const jsonBytes = o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const cmp = (a,b)=>a<b?-1:a>b?1:0;
const asGlb = v=>v?.json&&v?.bin?v:readGlb(v);
const ensure = (ok,cause)=>{if(!ok)throw new Error(cause);};
const equal = (a,b,cause)=>ensure(JSON.stringify(a)===JSON.stringify(b),cause);
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const componentBytes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const semantics=['POSITION','NORMAL','TANGENT','TEXCOORD_0','JOINTS_0','WEIGHTS_0'];
const decodeCache=new WeakMap(),chartCache=new WeakMap(),atlasCache=new WeakMap();

function dsu(n){const p=Uint32Array.from({length:n},(_,i)=>i);const root=i=>{while(p[i]!==i){p[i]=p[p[i]];i=p[i];}return i;};return {root,join:(i,j)=>{const a=root(i),b=root(j);p[Math.max(a,b)]=Math.min(a,b);}};}
function mapSlots(g){
  const m=g.json.materials?.[0],p=m?.pbrMetallicRoughness;
  const refs={base:p?.baseColorTexture,normal:m?.normalTexture,mr:p?.metallicRoughnessTexture};
  const slots=Object.entries(refs).map(([slot,ref])=>{
    ensure(ref&&!ref.extensions?.KHR_texture_transform&&!(ref.texCoord??0),`Unsupported ${slot} texture/UV`);
    const t=g.json.textures?.[ref.index],image=t?.source;
    ensure(Number.isInteger(image)&&g.json.images?.[image],`Missing ${slot} image`);
    return {slot,image,texture:ref.index,sampler:g.json.samplers?.[t.sampler]??{}};
  });
  ensure(g.json.images.length===3&&new Set(slots.map(s=>s.image)).size===3,'Expected three independent FULL maps');return slots;
}
async function decoded(g,i){
  let m=decodeCache.get(g);if(!m)decodeCache.set(g,m=new Map());
  if(!m.has(i))m.set(i,(async()=>{const decoder=getSharp()(imageBytes(g,i)),metadata=await decoder.metadata();return {...await decoder.ensureAlpha().raw().toBuffer({resolveWithObject:true}),metadata};})());
  return m.get(i);
}
async function mapPlan(full,old,sizes=PARAMS.sizes){
  const oldSlots=old?mapSlots(old):[];
  return Promise.all(mapSlots(full).map(async s=>{
    const mime=full.json.images[s.image].mimeType;
    ensure(mime==='image/jpeg'||mime==='image/png',`${s.slot} source MIME ${mime} is unsupported`);
    const oldSlot=oldSlots.find(o=>o.slot===s.slot),info=oldSlot?(await decoded(old,oldSlot.image)).info:null;
    const size=info?.width??sizes[s.slot];
    ensure(Number.isInteger(size)&&size>0&&size<=4096&&(!info||info.height===size),`${s.slot} target must be a square map`);
    return {...s,size,mime};
  }));
}
function chosenPrimitives(g,imageIndex){
  const out=[];
  for(const mesh of g.json.meshes??[])for(const p of mesh.primitives){
    const m=g.json.materials?.[p.material],refs=[m?.pbrMetallicRoughness?.baseColorTexture,m?.pbrMetallicRoughness?.metallicRoughnessTexture,m?.normalTexture,m?.occlusionTexture,m?.emissiveTexture];
    const ref=refs.find(r=>r&&g.json.textures?.[r.index]?.source===imageIndex);
    if(!ref)continue;
    ensure((p.mode??4)===4&&!ref.extensions?.KHR_texture_transform&&!(ref.texCoord??0),'Unsupported chart primitive/UV transform');
    out.push(p);
  }
  ensure(out.length>0,`No UV charts for image ${imageIndex}`);return out;
}

// Join triangle edges only when BOTH endpoint positions AND UVs match exactly.
// A normal/tangent seam is not a UV boundary. Separate coincident UV islands
// retain separate IDs, including their overlap texels (label -1).
async function chartsFor(g,imageIndex){
  let cache=chartCache.get(g);if(!cache)chartCache.set(g,cache=new Map());if(cache.has(imageIndex))return cache.get(imageIndex);
  const triangles=[],edges=new Map();
  for(const p of chosenPrimitives(g,imageIndex)){
    const pos=await accessorData(g,p.attributes.POSITION),uv=await accessorData(g,p.attributes.TEXCOORD_0);
    const ix=p.indices==null?Uint32Array.from({length:pos.length/3},(_,i)=>i):await accessorData(g,p.indices);
    const keys=Array.from({length:pos.length/3},(_,i)=>{
      const b=Buffer.alloc(40);[...pos.subarray(i*3,i*3+3),...uv.subarray(i*2,i*2+2)].forEach((v,k)=>b.writeDoubleLE(v,k*8));return b.toString('hex');
    });
    for(let k=0;k<ix.length;k+=3){
      const ids=Array.from(ix.subarray(k,k+3)),id=triangles.length;
      ensure(ids.every(i=>Number.isInteger(i)&&i>=0&&i*3<pos.length),'Chart index bounds');
      const a=ids.map(i=>Array.from(pos.subarray(i*3,i*3+3))),u=a[1].map((v,j)=>v-a[0][j]),v=a[2].map((v,j)=>v-a[0][j]);
      const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
      const coords=ids.map(i=>[uv[i*2],uv[i*2+1]]);ensure(coords.flat().every(Number.isFinite),'Non-finite UV');
      triangles.push({coords,area});
      for(let j=0;j<3;j++){const pair=[keys[ids[j]],keys[ids[(j+1)%3]]].sort(cmp).join(':');if(!edges.has(pair))edges.set(pair,[]);edges.get(pair).push(id);}
    }
  }
  const sets=dsu(triangles.length);for(const faces of edges.values())for(let i=1;i<faces.length;i++)sets.join(faces[0],faces[i]);
  for(let i=0;i<triangles.length;i++)triangles[i].label=sets.root(i)+1;
  cache.set(imageIndex,triangles);return triangles;
}

export function dilateLabels(labels,width,height,radius){
  ensure(labels.length===width*height&&Number.isInteger(radius)&&radius>=0,'Invalid label dilation');
  const out=Int32Array.from(labels),dist=new Uint16Array(labels.length).fill(65535),queue=new Int32Array(labels.length);let head=0,tail=0;
  for(let i=0;i<labels.length;i++)if(labels[i]){dist[i]=0;queue[tail++]=i;}
  while(head<tail){const i=queue[head++],d=dist[i];if(d>=radius)continue;const x=i%width,y=Math.floor(i/width);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if((!dx&&!dy)||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
      const n=i+dy*width+dx;if(dist[n]!==65535)continue;dist[n]=d+1;out[n]=out[i];queue[tail++]=n;
    }
  }return out;
}
async function atlasFor(g,imageIndex,size){
  ensure(Number.isInteger(size)&&size>0&&size<=4096,'Invalid atlas size');
  let cache=atlasCache.get(g);if(!cache)atlasCache.set(g,cache=new Map());const key=imageIndex+':'+size;if(cache.has(key))return cache.get(key);
  const triangles=await chartsFor(g,imageIndex),labels=new Int32Array(size*size);
  const texture=g.json.textures.find(t=>t.source===imageIndex),sampler=g.json.samplers?.[texture?.sampler]??{};
  for(const t of triangles){
    const [[ax,ay],[bx,by],[cx,cy]]=t.coords.map(v=>v.map(n=>n*size));
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-12)continue;
    // Rasterize in unwrapped UV space, then apply the actual sampler to each
    // texel. Old simplified UVs can cross 0/1; they must be measured as rendered.
    const x0=Math.floor(Math.min(ax,bx,cx)),x1=Math.ceil(Math.max(ax,bx,cx));
    const y0=Math.floor(Math.min(ay,by,cy)),y1=Math.ceil(Math.max(ay,by,cy));
    ensure((x1-x0+1)*(y1-y0+1)<=size*size*64,'Excessive UV raster range');
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const a=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,b=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den;
      if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001){const at=wrapped(y,size,sampler.wrapT)*size+wrapped(x,size,sampler.wrapS);labels[at]=!labels[at]||labels[at]===t.label?t.label:-1;}
    }
  }
  const mask=Uint8Array.from(labels,x=>x?1:0);ensure(mask.some(Boolean),'No covered texel centres');
  const result={triangles,labels,mask};cache.set(key,result);return result;
}
function wrapped(x,size,mode=10497){if(mode===33071)return Math.max(0,Math.min(size-1,x));if(mode===33648){const i=((x%(size*2))+size*2)%(size*2);return i<size?i:size*2-1-i;}return ((x%size)+size)%size;}

export async function wrongShare(glb,imageIndex,size,{dilate=false}={}){
  const g=asGlb(glb),{triangles,labels}=await atlasFor(g,imageIndex,size);
  const raster=dilate?dilateLabels(labels,size,size,Math.ceil(size/64)):labels;
  const texture=g.json.textures.find(t=>t.source===imageIndex),sampler=g.json.samplers?.[texture?.sampler]??{};
  let total=0,wrong=0;
  for(const t of triangles){
    if(!t.area)continue;let bad=0;
    // Uniform stratification in the unit square, area-preserving square→triangle.
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const r=Math.sqrt((x+.5)/4),s=(y+.5)/4,b=[1-r,r*(1-s),r*s];
      const uv=[0,1].map(k=>b.reduce((sum,w,j)=>sum+w*t.coords[j][k],0));
      const ix=Math.floor(uv[0]*size-.5),iy=Math.floor(uv[1]*size-.5);let hit=false;
      for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)if(raster[wrapped(iy+dy,size,sampler.wrapT)*size+wrapped(ix+dx,size,sampler.wrapS)]!==t.label)hit=true;
      if(hit)bad++;
    }
    total+=t.area;wrong+=t.area*bad/16;
  }
  ensure(total>0,'Zero surface area');return wrong/total;
}

export async function cornerMultiset(glb){
  const g=asGlb(glb),counts=new Map();
  for(const m of g.json.meshes??[])for(const p of m.primitives){
    const arrays=await Promise.all(semantics.map(s=>{ensure(p.attributes[s]!=null,`Missing corner attribute ${s}`);return accessorData(g,p.attributes[s]);}));
    const meta=semantics.map(s=>{const a=g.json.accessors[p.attributes[s]];return [s,a.componentType,a.type,a.normalized??false];});
    const stride=meta.reduce((s,a)=>s+widths[a[2]],0),n=g.json.accessors[p.attributes.POSITION].count,keys=[];
    for(let i=0;i<n;i++){
      const bytes=Buffer.alloc(stride*8);let at=0;
      for(let a=0;a<arrays.length;a++)for(let k=0;k<widths[meta[a][2]];k++)bytes.writeDoubleLE(arrays[a][i*widths[meta[a][2]]+k],at++*8);
      keys.push(hash(Buffer.concat([Buffer.from(JSON.stringify(meta)),bytes])));
    }
    const ix=p.indices==null?Uint32Array.from({length:n},(_,i)=>i):await accessorData(g,p.indices);
    for(const i of ix){ensure(keys[i]!=null,'Corner index bounds');counts.set(keys[i],(counts.get(keys[i])??0)+1);}
  }return [...counts].sort(([a],[b])=>cmp(a,b));
}
async function rigBits(g){
  const ids=new Set((g.json.skins??[]).map(s=>s.inverseBindMatrices).filter(i=>i!=null));
  for(const clip of g.json.animations??[])for(const s of clip.samplers){ids.add(s.input);ids.add(s.output);}
  const rows=[];for(const i of ids){const a=g.json.accessors[i],values=await accessorData(g,i),bytes=Buffer.alloc(values.length*8);values.forEach((v,k)=>bytes.writeDoubleLE(v,k*8));rows.push([i,a.type,a.componentType,a.count,a.normalized??false,hash(bytes)]);}return rows;
}
async function geometry(g){
  const positions=[],indices=[],views=new Set();
  for(const m of g.json.meshes??[])for(const p of m.primitives){
    ensure((p.mode??4)===4,'Non-triangle geometry');const a=await accessorData(g,p.attributes.POSITION),offset=positions.length/3;
    const ix=p.indices==null?Uint32Array.from({length:a.length/3},(_,i)=>i):await accessorData(g,p.indices);
    positions.push(...a);indices.push(...Array.from(ix,i=>i+offset));
    for(const i of [...Object.values(p.attributes),p.indices,...(p.targets??[]).flatMap(t=>Object.values(t))].filter(x=>x!=null)){
      const acc=g.json.accessors[i];if(acc.bufferView!=null)views.add(acc.bufferView);
    }
  }
  const t=topology(positions,indices),sets=dsu(t.triangles);
  // Mesh pieces use position-welded vertex connectivity (the diagnosis metric).
  // UV charts deliberately use edge connectivity above; these are distinct.
  const firstFace=new Map();
  for(let corner=0;corner<indices.length;corner++){
    const vertex=t.weld[indices[corner]],face=Math.floor(corner/3);
    if(firstFace.has(vertex))sets.join(face,firstFace.get(vertex));else firstFace.set(vertex,face);
  }
  return {tris:t.triangles,vertices:t.vertices,openEdges:t.openEdges,components:new Set(Array.from({length:t.triangles},(_,i)=>sets.root(i))).size,nonManifold:t.nonManifoldEdges,degenerate:t.degenerateTriangles,geometryGpuBytes:[...views].reduce((sum,i)=>sum+g.json.bufferViews[i].byteLength,0)};
}
async function mapMetrics(g){
  return Promise.all(mapSlots(g).map(async s=>{const {info,metadata}=await decoded(g,s.image);return {slot:s.slot,image:s.image,width:info.width,height:info.height,mime:g.json.images[s.image].mimeType,format:metadata.format,palette:metadata.isPalette,chromaSubsampling:metadata.chromaSubsampling??null,bytes:imageBytes(g,s.image).length,sha256:hash(imageBytes(g,s.image))};}));
}
const textureBytes=maps=>Math.ceil(maps.reduce((n,m)=>n+m.width*m.height*4*4/3,0));
async function deltaMean(reference,candidate,mask){
  let total=0,n=0;ensure(reference.length===candidate.length,'DeltaE image dimensions');
  for(let i=0;i<mask.length;i++)if(mask[i]){total+=deltaE2000(rgbToLab(...reference.subarray(i*4,i*4+3)),rgbToLab(...candidate.subarray(i*4,i*4+3)));n++;}
  ensure(n>0,'No covered DeltaE samples');return total/n;
}

export async function verifyVariant(fullBytes,liteBytes,oldLiteBytes,opts={}){
  await MeshoptDecoder.ready;
  const full=asGlb(fullBytes),lite=asGlb(liteBytes),old=oldLiteBytes?asGlb(oldLiteBytes):undefined;
  const plan=await mapPlan(full,old,opts.sizes),sizes=Object.fromEntries(plan.map(m=>[m.slot,m.size]));
  const [f,l]=await Promise.all([geometry(full),geometry(lite)]);
  for(const key of ['tris','openEdges','components','nonManifold','degenerate'])ensure(f[key]===l[key],`${key}: new ${l[key]} != FULL ${f[key]}`);
  equal(await cornerMultiset(full),await cornerMultiset(lite),'Decoded corner multiset changed');
  const rig=await rigIdentity(full,lite);
  equal(await rigBits(full),await rigBits(lite),'Rig accessor bits changed');
  if(old)equal(rig.joints,(old.json.skins??[]).map(s=>s.joints.map(i=>old.json.nodes[i].name)),'Joint names differ from old lite');
  for(const k of ['materials','textures','samplers'])equal(full.json[k],lite.json[k],`${k} JSON changed`);
  for(const k of ['extensionsUsed','extensionsRequired'])ensure(lite.json[k]?.includes('EXT_meshopt_compression'),`${k} missing EXT_meshopt_compression`);
  ensure(!lite.json.extensionsUsed?.includes('KHR_mesh_quantization'),'Quantized geometry');
  const maps=await mapMetrics(lite),fullMaps=await mapMetrics(full),oldMaps=old?await mapMetrics(old):undefined;
  for(const m of maps){
    ensure(m.width===sizes[m.slot]&&m.height===sizes[m.slot],`${m.slot} map dimensions`);
    const target=plan.find(s=>s.slot===m.slot),format=target.mime==='image/jpeg'?'jpeg':'png';
    ensure(m.mime===target.mime&&m.format===format,`${m.slot} map MIME/format changed from FULL (expected ${target.mime})`);
    if(format==='jpeg')ensure(m.chromaSubsampling==='4:4:4',`${m.slot} JPEG must be 4:4:4`);else ensure(!m.palette,`${m.slot} PNG must not use a palette`);
  }
  if(old)ensure(textureBytes(maps)===textureBytes(oldMaps),'templateBytes texture accounting changed');
  const base=maps.find(m=>m.slot==='base'),image=base.image;
  const wrong={full1024:await wrongShare(full,image,sizes.base*2),full512:await wrongShare(full,image,sizes.base),new:await wrongShare(lite,image,sizes.base,{dilate:true}),old:old?await wrongShare(old,image,sizes.base):null};
  wrong.target=wrong.full1024+.02;
  ensure(wrong.new<=wrong.full512,`wrongShare new ${wrong.new} > FULL@${sizes.base} ${wrong.full512}`);
  if(old)ensure(wrong.new<wrong.old,`wrongShare new ${wrong.new} >= old ${wrong.old}`);
  const src=await decoded(full,image),reference=await resizeRgba(src.data,src.info.width,src.info.height,sizes.base),candidate=await decoded(lite,image),{mask}=await atlasFor(full,image,sizes.base);
  const deltaE=await deltaMean(reference.data,candidate.data,mask);ensure(deltaE<=2,`Base mean ΔE2000 ${deltaE} > 2.0`);
  let deltaEOld=null;if(old){const oldBase=oldMaps.find(m=>m.slot==='base');const o=await decoded(old,oldBase.image),r=await resizeRgba(o.data,o.info.width,o.info.height,sizes.base);deltaEOld=await deltaMean(r.data,candidate.data,mask);}
  return {...l,full:f,old:old?await geometry(old):null,bytes:writeGlb(lite).length,fullBytes:writeGlb(full).length,oldBytes:old?writeGlb(old).length:null,wrongShare:wrong,deltaE2000:deltaE,deltaE2000Old:deltaEOld,maps,textureBytes:textureBytes(maps),oldTextureBytes:oldMaps?textureBytes(oldMaps):null,rig};
}

export async function buildVariant(fullBytes,opts={}){
  const full=asGlb(fullBytes),old=opts.oldLiteBytes?asGlb(opts.oldLiteBytes):undefined;
  ensure(full.json.meshes.length===1&&full.json.meshes[0].primitives.length===1,'Packer requires one mesh/primitive');
  const slots=await mapPlan(full,old,opts.sizes);
  const packed=await packGeometry(full),replacements=new Map(),sharp=getSharp();
  for(const {slot,image,size,mime:mimeType} of slots){
    const src=await decoded(full,image),resized=await resizeRgba(src.data,src.info.width,src.info.height,size);
    ensure(resized.info.width===size&&resized.info.height===size,`${slot} source too small`);
    const {mask}=await atlasFor(full,image,size);
    const data=dilateIslands(resized.data,size,size,mask,Math.ceil(size/64));
    const encoder=sharp(data,{raw:{width:size,height:size,channels:4}});
    const bytes=await (mimeType==='image/jpeg'?encoder.removeAlpha().jpeg(PARAMS.jpeg):encoder.png(PARAMS.png)).toBuffer();
    replacements.set(image,{bytes,mimeType});
  }
  const output=replaceImages(packed,replacements),bytes=writeGlb(output);
  const metrics=await verifyVariant(full,output,old,opts);return {...metrics,byteLength:bytes.length,bytes};
}

// The WASM packer has one shared runtime, so keep builds serial and retain all
// blockers, including source reads and output writes, until the batch finishes.
export async function buildVariants(variants,{sourceFor,onVariant,...opts}){
  const blocked=[];
  for(const variant of variants){
    try{
      const src=await sourceFor(variant),result=await buildVariant(src.fullBytes,{...opts,oldLiteBytes:src.oldLiteBytes});
      await onVariant(variant,src,result);
    }catch(e){blocked.push({variant,cause:e.message});}
  }
  return {blocked};
}

const expectedNames=()=>['NPCQB_MANIFEST.json',...VARIANTS48.map(v=>'assets_lite/'+v)].sort(cmp);
function checkNames(names){const expected=expectedNames();ensure(names.length===49,'Expected 48 GLB files and manifest (extra/missing file)');ensure(new Set(names).size===names.length,'Duplicate archive name');equal([...names].sort(cmp),expected,'Archive names: missing, extra or bad name');}
function header(name,length){
  ensure(Buffer.byteLength(name)<100&&!name.includes('..')&&!name.startsWith('/'),'Bad tar name');
  const h=Buffer.alloc(512);h.write(name,0,100,'utf8');
  const oct=(n,at,width)=>{const s=n.toString(8);ensure(s.length<width,'Tar field overflow');h.write(s.padStart(width-1,'0')+'\0',at,width,'ascii');};
  oct(0o644,100,8);oct(0,108,8);oct(0,116,8);oct(length,124,12);oct(0,136,12);h.fill(32,148,156);h[156]=48;h.write('ustar\0',257,6,'ascii');h.write('00',263,2,'ascii');
  const checksum=h.reduce((a,b)=>a+b,0);h.write(checksum.toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');return h;
}
export function packTar(files,manifest){
  const list=files.map(f=>({path:f.path,bytes:Buffer.from(f.bytes)}));list.push({path:'NPCQB_MANIFEST.json',bytes:jsonBytes(manifest)});checkNames(list.map(f=>f.path));list.sort((a,b)=>cmp(a.path,b.path));
  return Buffer.concat([...list.flatMap(f=>[header(f.path,f.bytes.length),f.bytes,Buffer.alloc((512-f.bytes.length%512)%512)]),Buffer.alloc(1024)]);
}
function unpackTar(input){
  const bytes=Buffer.from(input),files=[];let offset=0,ended=false;
  while(offset+512<=bytes.length){
    const h=bytes.subarray(offset,offset+512);if(h.every(v=>v===0)){ensure(bytes.length-offset>=1024&&bytes.subarray(offset).every(v=>v===0),'Tar terminator/trailing bytes');ended=true;break;}
    const str=(at,n)=>h.subarray(at,at+n).toString('ascii').split('\0')[0];const name=str(0,100),s=str(124,12).trim();ensure(/^[0-7]+$/.test(s),'Bad tar header size');const size=parseInt(s,8);
    ensure(Number.isSafeInteger(size)&&size>=0&&offset+512+size<=bytes.length,'Truncated tar');
    ensure(h.equals(header(name,size)),`Noncanonical tar header/checksum ${name}`);
    const data=bytes.subarray(offset+512,offset+512+size),next=offset+512+Math.ceil(size/512)*512;
    ensure(bytes.subarray(offset+512+size,next).every(v=>v===0),'Nonzero tar padding');files.push({path:name,bytes:data});offset=next;
  }
  ensure(ended&&bytes.length%512===0,'Missing tar terminator');checkNames(files.map(f=>f.path));equal(files.map(f=>f.path),expectedNames(),'Tar order');return files;
}

export async function verifyTar(input,{srcRef,sourceFor,verifyFiles=true,sizes}={}){
  const entries=unpackTar(input),manifest=JSON.parse(entries.find(f=>f.path==='NPCQB_MANIFEST.json').bytes.toString('utf8'));
  ensure(manifest.schema==='hp.npcqb-lite/1','Manifest schema');ensure(/^[a-f0-9]{40}$/.test(manifest.sourcePin),'Manifest source pin');
  const files=entries.filter(f=>f.path!=='NPCQB_MANIFEST.json');ensure(Array.isArray(manifest.files),'Manifest files');equal(manifest.files.map(f=>f.path).sort(cmp),files.map(f=>f.path),'Manifest file names');
  if(srcRef){const pin=resolveRef(srcRef);ensure(pin===manifest.sourcePin,'Manifest source pin mismatch');sourceFor??=(p=>gitSource(pin,path.basename(p)));}
  if(verifyFiles){ensure(sourceFor,'Verification requires --src-ref/sourceFor');if(!sizes){equal(manifest.params,PARAMS,'Manifest params');equal(manifest.gltfpack,HASHES,'Manifest gltfpack');ensure(manifest.base===BASE,'Manifest base');ensure(manifest.generatorSha256===await generatorHash(),'Manifest generator SHA256');}}
  const metrics=[];
  for(const f of files){
    const row=manifest.files.find(m=>m.path===f.path);ensure(f.bytes.length===row.bytes,`${f.path}: byte count`);ensure(hash(f.bytes)===row.sha256,`${f.path}: sha256`);ensure(f.bytes.length>=20&&f.bytes.readUInt32LE(0)===0x46546c67,`${f.path}: glTF magic`);
    if(verifyFiles){
      const src=await sourceFor(f.path);ensure(src.blob===row.full?.blob,`${f.path}: wrong source blob`);ensure(hash(src.fullBytes)===row.full.sha256,`${f.path}: source sha256`);ensure(row.full.path===f.path.replace('assets_lite/','assets/'),`${f.path}: source path`);
      if(src.oldLiteBytes){ensure(hash(src.oldLiteBytes)===row.replaces?.sha256&&src.oldLiteBytes.length===row.replaces.bytes,`${f.path}: replaced source`);}
      let result;try{result=await verifyVariant(src.fullBytes,f.bytes,src.oldLiteBytes,{sizes});}catch(e){throw new Error(`${f.path}: ${e.message}`,{cause:e});}
      if(!sizes)for(const k of ['tris','openEdges','components','wrongShare','maps'])equal(row[k],result[k],`${f.path}: manifest ${k}`);
      metrics.push({path:f.path,...result});
    }
  }
  return {manifest,files,metrics};
}

const repoRoot=fileURLToPath(new URL('../../',import.meta.url));
function git(...args){return execFileSync('git',args,{cwd:repoRoot,maxBuffer:16*1024*1024,timeout:30000,stdio:['ignore','pipe','pipe']});}
function resolveRef(ref){ensure(/^[a-f0-9]{40}$/.test(ref),'Source ref must be a full commit SHA');return git('rev-parse',ref+'^{commit}').toString().trim();}
export function gitSource(pin,v){ensure(VARIANTS48.includes(v),'Bad variant name');return {fullBytes:git('cat-file','blob',pin+':assets/'+v),oldLiteBytes:git('cat-file','blob',pin+':assets_lite/'+v),blob:git('rev-parse',pin+':assets/'+v).toString().trim()};}
async function generatorHash(){return hash(await fs.readFile(fileURLToPath(import.meta.url)));}
async function packerHashes(){const module=process.env.GLTFPACK_MODULE;ensure(module,'Set GLTFPACK_MODULE to supplied gltfpack 1.3.0');ensure(hash(await fs.readFile(module))===HASHES.librarySha256,'gltfpack library SHA256');ensure(hash(await fs.readFile(path.join(path.dirname(module),'library.wasm')))===HASHES.wasmSha256,'gltfpack WASM SHA256');return HASHES;}
async function cli(){
  const [command,...args]=process.argv.slice(2),options={};for(let i=0;i<args.length;i+=2){ensure(args[i].startsWith('--')&&args[i+1],`Bad option ${args[i]}`);ensure(['--src-ref','--out','--in','--tar','--only','--jobs'].includes(args[i]),`Unknown option ${args[i]}`);options[args[i].slice(2)]=args[i+1];}
  if(command==='build'){
    const sourcePin=resolveRef(options['src-ref']??'');ensure(options.out,'Missing --out');const jobs=Number(options.jobs??1);ensure(Number.isInteger(jobs)&&jobs>=1&&jobs<=2,'--jobs must be 1 or 2');
    ensure(!options.only||VARIANTS48.includes(options.only),'Unknown --only variant');const variants=options.only?[options.only]:VARIANTS48;
    const manifest={schema:'hp.npcqb-lite/1',base:BASE,sourcePin,generatorSha256:await generatorHash(),gltfpack:await packerHashes(),sharp:getSharp().versions.sharp,params:PARAMS,files:[],regenerate:`GLTFPACK_MODULE=<gltfpack-1.3.0>/library.js node tools/npc4/lite_from_full.mjs build --src-ref ${sourcePin} --out <directory>`};
    await fs.mkdir(path.join(options.out,'assets_lite'),{recursive:true});const rows=[];
    // One encoder at a time: the supplied WASM module has one shared FS/runtime.
    // --jobs is an upper bound; serial scheduling also bounds host memory/CPU.
    const {blocked}=await buildVariants(variants,{sourceFor:v=>gitSource(sourcePin,v),onVariant:async(v,src,result)=>{
      const {bytes,...metrics}=result;const rel='assets_lite/'+v;await fs.writeFile(path.join(options.out,rel),bytes);
      manifest.files.push({path:rel,bytes:bytes.length,sha256:hash(bytes),full:{path:'assets/'+v,blob:src.blob,sha256:hash(src.fullBytes)},replaces:{sha256:hash(src.oldLiteBytes),bytes:src.oldLiteBytes.length},tris:result.tris,openEdges:result.openEdges,components:result.components,wrongShare:result.wrongShare,maps:result.maps});rows.push({path:rel,...metrics,bytes:bytes.length});
      console.log(`${v} tris=${result.tris} components=${result.components} open=${result.openEdges} bytes=${bytes.length} wrong=${result.wrongShare.new.toFixed(6)} deltaE=${result.deltaE2000.toFixed(4)}`);
    }});
    await fs.writeFile(path.join(options.out,'NPCQB_MANIFEST.json'),jsonBytes(manifest));await fs.writeFile(path.join(options.out,'metrics.json'),jsonBytes({schema:'hp.npcqb-metrics/1',sourcePin,files:rows,blocked}));
    for(const row of blocked)console.error(`NPCQB_BLOCKED ${row.variant}: ${row.cause}`);
    console.log(`NPCQB_BUILD built=${rows.length} blocked=${blocked.length} requested=${variants.length}`);
    if(blocked.length)process.exitCode=1;
  }else if(command==='pack'){
    ensure(options.in&&options.out,'pack --in D --out T.tar');const manifest=JSON.parse(await fs.readFile(path.join(options.in,'NPCQB_MANIFEST.json'),'utf8'));
    const disk=await fs.readdir(path.join(options.in,'assets_lite'));equal(disk.sort(cmp),[...VARIANTS48].sort(cmp),'Input GLB names');
    const files=await Promise.all(VARIANTS48.map(async v=>({path:'assets_lite/'+v,bytes:await fs.readFile(path.join(options.in,'assets_lite',v))})));
    const tar=packTar(files,manifest);await verifyTar(tar,{verifyFiles:false});await fs.writeFile(options.out,tar);console.log(`NPCQB_TAR sha256=${hash(tar)} bytes=${tar.length} files=48`);
  }else if(command==='verify'){
    ensure(options.tar&&options['src-ref'],'verify --tar T --src-ref SHA');const result=await verifyTar(await fs.readFile(options.tar),{srcRef:options['src-ref']});console.log(`NPCQB_VERIFY files=${result.files.length} gates=PASS source_pin=${result.manifest.sourcePin}`);
  }else throw new Error('Usage: lite_from_full.mjs build|pack|verify [options]');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))cli().catch(e=>{console.error('NPCQB:',e.message);process.exitCode=1;});
