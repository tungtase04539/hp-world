/** Opt-in KTX2 textures. Importing this module creates no loader, worker or request.
 * Supply budget: {profiles: BUDGET, rules: texture policy}. No tools are imported.
 */
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { FileLoader, CompressedArrayTexture, SRGBColorSpace, NoColorSpace, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { pickVariant, predictFormat, formatTarget, chainBytes, mapKind, mipCount } from './tex_formats.js';

// Publication metadata describes immutable source chains, while pickVariant
// remains the residency policy. Adapt only at the loader's source boundary.
export function pickPublishedVariant(profile,row,budget) {
  const policy=pickVariant(profile,row,budget),declared=(row.maps?.albedo??row.maps?.mask)?.variants;
  if(!declared)return policy;
  const size=file=>{
    const value=declared[file];
    if(!value||![value.w,value.h].every(n=>Number.isSafeInteger(n)&&n>0)||value.levels!==mipCount(value.w,value.h))throw new TypeError(`Invalid variant dimensions: ${row.uid??row.id}/${file}`);
    return value;
  };
  let file=policy.file,base=size(file);
  if(file==='lite'&&Math.max(base.w,base.h)<policy.topSize){
    const larger=size('full');
    if(Math.max(larger.w,larger.h)>Math.max(base.w,base.h)){file='full';base=larger;}
  }
  let w=base.w,h=base.h,skipLevels=0;
  while(Math.max(w,h)>policy.topSize&&(w>1||h>1)){w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));skipLevels++;}
  return {file,topSize:Math.max(w,h),skipLevels,w,h,levels:mipCount(w,h)};
}

export function createTextureSystem({renderer,profile,budget,transcoderPath,manifest}={}) {
  if(!renderer||!budget?.rules?.runtime)throw new TypeError('Texture system needs renderer and budget {profiles, rules}');
  const policy=budget.rules.runtime,workers=policy.workers[profile];if(!workers)throw new RangeError(`Unknown texture profile: ${profile}`);
  const root=new URL('../../',import.meta.url),decoderURL=new URL(transcoderPath??'../../lib/jsm/libs/basis/',import.meta.url).href;
  const loader=new KTX2Loader().setTranscoderPath(decoderURL.endsWith('/')?decoderURL:decoderURL+'/').setWorkerLimit(workers).detectSupport(renderer);
  const c=loader.workerConfig,caps={astc:!!c.astcSupported,bptc:!!c.bptcSupported,s3tc:!!c.dxtSupported,etc2:!!c.etc2Supported,etc1:!!c.etc1Supported};
  if(new URL(decoderURL).origin!==root.origin)throw Error('Transcoder URL must have the module origin');
  const resident=new Set(),cache=new Map(),arrays=new Map(),requests=new Set();let initialized=false,disposed=false,rows=manifest?.rows??[],fileHashes=new Map((manifest?.files??[]).map(f=>[f.path,f.sha256])),generation=0,closeReject;
  const closed=new Promise((_resolve,reject)=>{closeReject=reject;});closed.catch(()=>{});
  const ready=Promise.all([loader.init(),typeof manifest==='string'?readResource(sameOrigin(manifest),'json').then(m=>{rows=m.rows;fileHashes=new Map((m.files??[]).map(f=>[f.path,f.sha256]));}):Promise.resolve()]).then(()=>{initialized=true;});
  async function readResource(url,responseType) {
    const resource=new FileLoader().setResponseType(responseType);requests.add(resource);
    try{return await resource.loadAsync(url);}finally{requests.delete(resource);}
  }
  function sameOrigin(file) {
    const url=new URL(file,root);if(url.origin!==root.origin||!['http:','https:','file:'].includes(url.protocol))throw Error('Texture URL must have the module origin');return url.href;
  }
  function assertOpen(){if(disposed)throw Error('Texture system disposed');}
  function resolveRow(row){if(typeof row==='string'){const found=rows.find(r=>r.uid===row);if(!found)throw Error(`Unknown texture row ${row}`);return found;}if(!row?.maps)throw Error('Texture row is missing maps');return row;}
  function remember(texture) {resident.add(texture);texture.addEventListener('dispose',()=>resident.delete(texture));return texture;}
  function configure(texture,row,map,variant) {
    const kind=mapKind(row,map),target=predictFormat(kind,caps);
    if(texture.format!==target.format)throw Error(`KTX2 target mismatch ${row.uid}/${map}: actual ${texture.format}, predicted ${target.format}`);
    if(texture.mipmaps.length<=variant.skipLevels)throw Error(`KTX2 missing selected mip: ${row.uid}/${map}`);
    texture.mipmaps=texture.mipmaps.slice(variant.skipLevels);const top=texture.mipmaps[0];
    if(top.width!==variant.w||top.height!==variant.h)throw Error(`KTX2 selected size mismatch ${row.uid}/${map}: ${top.width}x${top.height}, expected ${variant.w}x${variant.h}`);
    texture.image.width=top.width;texture.image.height=top.height;
    texture.colorSpace=map==='albedo'?SRGBColorSpace:NoColorSpace;texture.wrapS=row.tiling?RepeatWrapping:ClampToEdgeWrapping;texture.wrapT=row.tiling===true?RepeatWrapping:ClampToEdgeWrapping;
    texture.minFilter=texture.mipmaps.length>1?LinearMipmapLinearFilter:LinearFilter;texture.magFilter=LinearFilter;texture.generateMipmaps=false;
    texture.anisotropy=Math.min(policy.anisotropy[profile],renderer.capabilities.getMaxAnisotropy());texture.flipY=false;texture.premultiplyAlpha=row.kind==='decal';
    texture.userData.gfx2=true;texture.userData.tex={uid:row.uid,map,mapKind:kind,variant,target:target.name};texture.needsUpdate=true;measure(texture);return texture;
  }
  function measure(t) {
    const target=formatTarget(t.format),layers=t.image.depth??1,expected=chainBytes(t.image.width,t.image.height,t.mipmaps.length,target,layers),actual=t.mipmaps.reduce((s,m)=>s+m.data.byteLength,0);
    if(actual!==expected)throw Error(`KTX2 resident byte mismatch ${actual} != ${expected}`);
    return {target:target.name,bytes:actual};
  }
  async function fetchTexture(row,map) {
    assertOpen();const current=generation,variant=pickPublishedVariant(profile,row,budget),entry=row.maps[map];if(!entry?.[variant.file])throw Error(`Missing texture map ${row.uid}/${map}/${variant.file}`);
    const url=new URL(sameOrigin(entry[variant.file])),digest=fileHashes.get(entry[variant.file]);if(digest)url.searchParams.set('sha256',digest);
    const pending=(async()=>{
      const buffer=await readResource(url.href,'arraybuffer');assertOpen();
      // Workers own their transfer buffer; leave FileLoader's cached/network buffer intact.
      return await new Promise((resolve,reject)=>loader.parse(buffer.slice(0),resolve,reject));
    })();
    pending.then(t=>{if(disposed)t.dispose();},()=>{});
    const texture=await Promise.race([pending,closed]);
    if(disposed||current!==generation){texture.dispose();throw Error('Texture system disposed during load');}
    try{return configure(texture,row,map,variant);}catch(e){texture.dispose();throw e;}
  }
  async function load(row,map='albedo') {
    assertOpen();await ready;assertOpen();row=resolveRow(row);const key=row.uid+'/'+map;
    if(!cache.has(key))cache.set(key,fetchTexture(row,map).then(texture=>{texture.addEventListener('dispose',()=>cache.delete(key));return remember(texture);}).catch(e=>{cache.delete(key);throw e;}));return cache.get(key);
  }
  async function loadArray(input,map='albedo') {
    assertOpen();await ready;assertOpen();const selected=input.map(resolveRow);if(!selected.length)throw Error('Texture array needs at least one row');
    const key=map+':'+selected.map(r=>r.uid).join('|');if(arrays.has(key))return arrays.get(key);
    const promise=(async()=>{
      const parts=[];
      try {
        // Serial reads bound temporary memory; each transcode still runs in a loader worker.
        for(const row of selected)parts.push(await fetchTexture(row,map));
        const first=parts[0],w=first.image.width,h=first.image.height,levels=first.mipmaps.length;
        if(parts.some((p,i)=>p.isCompressedArrayTexture||p.format!==first.format||p.type!==first.type||p.image.width!==w||p.image.height!==h||p.mipmaps.length!==levels||p.colorSpace!==first.colorSpace||p.wrapS!==first.wrapS||p.wrapT!==first.wrapT||mapKind(selected[i],map)!==mapKind(selected[0],map)))throw Error('Texture array layers must share kind, target format, size, levels and wrap');
        const mipmaps=Array.from({length:levels},(_,level)=>{const mip=first.mipmaps[level],data=new Uint8Array(mip.data.byteLength*parts.length);parts.forEach((p,i)=>data.set(p.mipmaps[level].data,i*mip.data.byteLength));return {data,width:mip.width,height:mip.height};});
        const texture=new CompressedArrayTexture(mipmaps,w,h,parts.length,first.format,first.type);
        for(const property of ['colorSpace','wrapS','wrapT','minFilter','magFilter','anisotropy','premultiplyAlpha','flipY'])texture[property]=first[property];
        texture.generateMipmaps=false;texture.userData.gfx2=true;texture.userData.tex={uids:selected.map(r=>r.uid),map,target:first.userData.tex.target};texture.needsUpdate=true;measure(texture);texture.addEventListener('dispose',()=>arrays.delete(key));return remember(texture);
      }finally{parts.forEach(t=>t.dispose());}
    })().catch(e=>{arrays.delete(key);throw e;});arrays.set(key,promise);return promise;
  }
  function stats(){let bytes=0;const byFormat={};for(const texture of resident){const m=measure(texture);bytes+=m.bytes;byFormat[m.target]=(byFormat[m.target]??0)+m.bytes;}return {count:resident.size,bytes,MiB:bytes/1048576,byFormat};}
  function info(){return {profile,caps:{...caps},targets:Object.fromEntries(['albedo','albedoA','nrao','mask'].map(k=>[k,predictFormat(k,caps)])),workers,activeWorkers:disposed?0:loader.workerPool.workers.length,transcoderPath:loader.transcoderPath};}
  const diagnostic={info,stats};if(typeof window!=='undefined'&&window.__hp?.gfx)window.__hp.gfx.tex=diagnostic;
  function dispose(){if(disposed)return;disposed=true;generation++;closeReject(Error('Texture system disposed'));for(const request of requests)request.abort();requests.clear();for(const texture of [...resident])texture.dispose();cache.clear();arrays.clear();if(initialized)loader.dispose();else ready.then(()=>loader.dispose(),()=>loader.dispose());if(typeof window!=='undefined'&&window.__hp?.gfx?.tex===diagnostic)delete window.__hp.gfx.tex;}
  return {ready,load,loadArray,stats,info,dispose};
}
