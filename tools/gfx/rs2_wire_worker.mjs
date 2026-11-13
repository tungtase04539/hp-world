// CPU-only bench worker, never imported by the game.
import {decodeCityxWire,hasNativeBase64} from '../../js/gfx/cityx/wire.js';

const TYPES={Float32Array,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array};
const ptr=(p,k)=>p+'/'+String(k).replaceAll('~','~0').replaceAll('/','~1');
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const hash=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));

function atobBytes(data){
  const text=atob(data),bytes=new Uint8Array(text.length);
  for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  return bytes;
}
function binaryBase64(bytes){
  const chunks=[];
  for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
  return btoa(chunks.join(''));
}

// Independent port of the pinned reference, including base dictionary re-decode,
// re-encoding and the legacy atob/charCodeAt typed conversion after expansion.
function decodeReference(document,base=null){
  if(document?.encoding!=='hp.gfx.cityx.pack/1')return document;
  const b=base?.encoding==='hp.gfx.cityx.pack/1'?base:null;
  if(!document.base||document.base.buffers!==(b?.buffers.length||0)||document.base.faces!==(b?.faces.length||0))throw Error('packing: base dictionary mismatch');
  const buffers=[...(b?.buffers||[]),...document.buffers].map(v=>{
    const bytes=atobBytes(v.data),width=TYPES[v.type].BYTES_PER_ELEMENT,n=bytes.length/width,out=new Uint8Array(bytes.length);
    for(let k=0;k<width;k++)for(let i=0;i<n;i++)out[i*width+k]=bytes[k*n+i]^(i>=v.size?out[(i-v.size)*width+k]:0);
    const {codec,...rest}=v;return {...rest,data:binaryBase64(out)};
  });
  const faces=[...(b?.faces||[]),...document.faces],entries=[...(b?.entries||[]),...(document.entries||[])],active=new Set();
  const visit=v=>{
    if(!v||typeof v!=='object')return v;
    if('$entry' in v){const i=v.$entry;if(active.has(i))throw Error('packing: invalid $entry reference');active.add(i);const e=visit(entries[i]);active.delete(i);return e;}
    if('$buffer' in v)return buffers[v.$buffer];if('$faces' in v)return faces[v.$faces];
    return Array.isArray(v)?v.map(visit):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));
  };
  return visit(document.data);
}
function typedReference(value,memo=new WeakMap()){
  if(!value||typeof value!=='object')return value;
  if(memo.has(value))return memo.get(value);
  if(value.type&&typeof value.data==='string'){
    const {data,codec,...rest}=value,bytes=atobBytes(data),out={...rest,array:new TYPES[value.type](bytes.buffer)};memo.set(value,out);return out;
  }
  const out=Array.isArray(value)?[]:{};memo.set(value,out);
  for(const [key,v]of Object.entries(value))Object.defineProperty(out,key,{value:typedReference(v,memo),enumerable:true,writable:true,configurable:true});
  return out;
}

async function fingerprint(value){
  const rows=[],cache=new WeakMap();
  async function walk(v,p){
    if(!v||typeof v!=='object')return;
    if(ArrayBuffer.isView(v.array)){
      let digest=cache.get(v.array);if(!digest){digest=await hash(new Uint8Array(v.array.buffer,v.array.byteOffset,v.array.byteLength));cache.set(v.array,digest);}
      rows.push([p,v.type,v.size,v.array.byteLength,digest]);return;
    }
    for(const [k,x]of Object.entries(v))await walk(x,ptr(p,k));
  }
  await walk(value,'');rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  return {rows,sha256:await hash(new TextEncoder().encode(JSON.stringify(rows)))};
}

async function load(mainURL,fullURL){
  let start=performance.now();
  const responses=await Promise.all([fetch(mainURL),...(fullURL?[fetch(fullURL)]:[])]);
  for(const r of responses)if(!r.ok)throw Error('payload HTTP '+r.status);
  const blobs=await Promise.all(responses.map(r=>r.blob())),fetchMs=performance.now()-start;
  start=performance.now();
  const texts=await Promise.all(blobs.map(b=>new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text())),gunzipMs=performance.now()-start;
  start=performance.now();const main=JSON.parse(texts[0]),full=texts[1]?JSON.parse(texts[1]):null,parseMs=performance.now()-start;
  return {main,full,metrics:{fetch_ms:fetchMs,gunzip_ms:gunzipMs,parse_ms:parseMs}};
}

self.onmessage=async({data:request})=>{
  const started=performance.now();
  try{
    const {main,full,metrics}=await load(request.mainURL,request.fullURL);
    if(request.mode==='verify'){
      if(!hasNativeBase64()){self.postMessage({id:request.id,status:'unavailable',reason:'Uint8Array.fromBase64 unavailable'});return;}
      const lut=decodeCityxWire(main,{full,impl:'lut'}),native=decodeCityxWire(main,{full,impl:'native'});
      const a=await fingerprint({main:lut.main,full:lut.packed?lut.full:null}),b=await fingerprint({main:native.main,full:native.packed?native.full:null});
      let firstDiff=null;
      for(let i=0;i<Math.max(a.rows.length,b.rows.length);i++)if(JSON.stringify(a.rows[i])!==JSON.stringify(b.rows[i])){firstDiff={pointer:a.rows[i]?.[0]??b.rows[i]?.[0],lut:a.rows[i],native:b.rows[i]};break;}
      const expectedOK=a.sha256===request.expected&&b.sha256===request.expected;
      self.postMessage({id:request.id,status:!firstDiff&&expectedOK?'PASS':'FAIL',arrays:a.rows.length,lutSha256:a.sha256,nativeSha256:b.sha256,expectedSha256:request.expected,firstDiff,expectedOK});return;
    }
    let start=performance.now();
    const refShape={main:decodeReference(main),full:decodeReference(full,main)},refTyped={main:typedReference(refShape.main),full:typedReference(refShape.full)};
    metrics.ref_atob_ms=performance.now()-start;
    // Keep both reference forms alive through the end of the timed allocation.
    if(!refTyped.main)throw Error('reference allocation failed');
    start=performance.now();const lut=decodeCityxWire(main,{full,impl:'lut'});metrics.wire_lut_ms=performance.now()-start;metrics.bounds_lut_ms=lut.stats.ms.bounds;
    let wire=lut;
    if(hasNativeBase64()){
      start=performance.now();wire=decodeCityxWire(main,{full,impl:'native'});metrics.wire_native_ms=performance.now()-start;metrics.bounds_native_ms=wire.stats.ms.bounds;
    }
    metrics.worker_total_lut_ms=metrics.gunzip_ms+metrics.parse_ms+metrics.wire_lut_ms;
    if(hasNativeBase64())metrics.worker_total_native_ms=metrics.gunzip_ms+metrics.parse_ms+metrics.wire_native_ms;
    const transferMiB=wire.stats.bytes/1048576,residualJsonKiB=new TextEncoder().encode(JSON.stringify({main:wire.main,full:wire.full},(_k,v)=>ArrayBuffer.isView(v)?{byteLength:v.byteLength}:v)).byteLength/1024;
    self.postMessage({id:request.id,wire,refShape,metrics,transferMiB,residualJsonKiB,elapsedMs:performance.now()-started},wire.transfer);
  }catch(e){self.postMessage({id:request.id,error:e.stack||e.message});}
};
