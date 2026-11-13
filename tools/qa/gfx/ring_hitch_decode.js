// Browser/Node pure decoder. No fetch, Three, Buffer, or server-side decoding.
const TYPES={Float32Array,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array};
export function decodeRingPayload(doc,{base=null,profile='T3',base64='from'}={}){
 if(!['from','fromBase64'].includes(base64))throw Error('Unknown base64 variant');
 if(base64==='fromBase64'&&typeof Uint8Array.fromBase64!=='function'){const e=Error('Uint8Array.fromBase64 unavailable');e.code='BASE64_UNAVAILABLE';throw e;}
 const clock=()=>performance.now(),start=clock(),phases={base64:0,unshuffle:0,assemble:0,bounds:0};
 const packed=doc?.encoding==='hp.gfx.cityx.pack/1',b=base?.encoding==='hp.gfx.cityx.pack/1'?base:null;
 function check(d,parent){if(d?.encoding!=='hp.gfx.cityx.pack/1')throw Error('packing: encoding');if(!d.base||!Array.isArray(d.buffers)||!Array.isArray(d.faces)||d.entries!==undefined&&!Array.isArray(d.entries))throw Error('packing: dictionary shape');for(const k of ['buffers','faces','entries']){const n=d.base[k]??0;if(!Number.isInteger(n)||n<0||n!==(parent?.[k]?.length??0))throw Error('packing: base dictionary mismatch');}}
 if(packed){if(b)check(b,null);check(doc,b);}
 const buffers=[...(b?.buffers??[]),...(packed?doc.buffers:[])],faces=[...(b?.faces??[]),...(packed?doc.faces:[])],entries=[...(b?.entries??[]),...(packed?(doc.entries??[]):[])];
 const decoded=new Map(),entryCache=new Map(),active=new Set(),transfer=[];
 function array(v,key=v){if(decoded.has(key))return decoded.get(key);const T=TYPES[v?.type];if(!T||!Number.isInteger(v.size)||v.size<1||typeof v.data!=='string'||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(v.data)||v.codec!==undefined&&v.codec!=='xor-shuffle/1')throw Error('packing: malformed buffer');
  let t=clock();const raw=base64==='from'?Uint8Array.from(atob(v.data),c=>c.charCodeAt(0)):Uint8Array.fromBase64(v.data);phases.base64+=clock()-t;
  const width=T.BYTES_PER_ELEMENT;if(raw.byteLength%width||raw.byteLength/width%v.size)throw Error('packing: byte alignment');
  let bytes=raw;if(v.codec){t=clock();const n=raw.byteLength/width;bytes=new Uint8Array(raw.byteLength);for(let k=0;k<width;k++)for(let i=0;i<n;i++)bytes[i*width+k]=raw[k*n+i]^(i>=v.size?bytes[(i-v.size)*width+k]:0);phases.unshuffle+=clock()-t;}
  // Native fromBase64 creates an owned byte array; preserve its offset if any.
  if(bytes.byteOffset%width||bytes.byteLength!==bytes.buffer.byteLength)bytes=bytes.slice();
  const out=new T(bytes.buffer,bytes.byteOffset,bytes.byteLength/width);decoded.set(key,out);if(!transfer.includes(out.buffer))transfer.push(out.buffer);return out;
 }
 function visit(v){if(!v||typeof v!=='object')return v;for(const key of ['$buffer','$faces','$entry'])if(key in v){const list=key==='$buffer'?buffers:key==='$faces'?faces:entries,i=v[key];if(Object.keys(v).length!==1||!Number.isInteger(i)||i<0||i>=list.length||key==='$entry'&&active.has(i))throw Error('packing: invalid '+key+' reference');if(key==='$buffer')return array(list[i],i);if(key==='$faces')return list[i];if(entryCache.has(i))return entryCache.get(i);active.add(i);const e=visit(list[i]);active.delete(i);entryCache.set(i,e);return e;}if(v.type&&typeof v.data==='string')return array(v);return Array.isArray(v)?v.map(visit):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));}
 // Visit selected levels only. Shared main/FULL dictionary buffers decode once.
 const rawMain=b?b.data:packed?doc.data:doc,rawFull=b?doc.data:null;
 const mainKit=rawMain.kit??rawMain,fullKit=rawFull?.kit??rawFull;
 const selected=[[1,['T3','T2'].includes(profile)&&fullKit?.lod1?fullKit.lod1:mainKit.lod1],[2,mainKit.lod2]],chunks=[],bounds=[];
 for(const [lod,level]of selected)for(const rawEntry of level?.entries??[]){const e=visit(rawEntry);for(const c of [...(e.chunks??[]),...(e.emit?[e.emit]:[])]){const arrays=Object.fromEntries(Object.entries(c).filter(([,v])=>ArrayBuffer.isView(v))),index=chunks.length;
   chunks.push({entry:e.id,entryIds:e.ids??[],kind:c.kind,lod,poolKey:c.poolKey,uids:c.uids??[],cardSets:c.cardSets??[],cardFaces:c.cardFaces??[],arrays});
   const t=clock(),p=arrays.positions,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];if(p)for(let i=0;i<p.length;i++){const k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);}bounds[index]=p?.length?{min,max,center:min.map((v,k)=>(v+max[k])/2),radius:Math.hypot(...min.map((v,k)=>(max[k]-v)/2))}:null;phases.bounds+=clock()-t;
 }}
 phases.assemble=Math.max(0,clock()-start-phases.base64-phases.unshuffle-phases.bounds);
 return {chunks,bounds,transfer,phases};
}
