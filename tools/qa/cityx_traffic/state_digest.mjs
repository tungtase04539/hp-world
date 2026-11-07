// Typed full-state digest. Reuse storage and immutable field-name encodings;
// inspect every dynamic value on every call, without JSON object allocation.
import {createHash} from 'node:crypto';
const shapes=new Map(),strings=new Map(),costKeys=new Set(['ms','msEMA','buildMs','cpuMs','meanMs','p95Ms','startupMs']);
let storage=Buffer.allocUnsafe(262144);
export function stateDigest(value,{agents=[],cost=false,references=new Map()}={}){
 let offset=0;const seen=new Map(),ids=new Map(agents.map((a,i)=>[a,i]));
 const room=n=>{if(offset+n>storage.length){const next=Buffer.allocUnsafe(Math.max(storage.length*2,offset+n));storage.copy(next,0,0,offset);storage=next;}};
 const tag=v=>{room(1);storage[offset++]=v;};
 const u32=v=>{room(4);storage.writeUInt32LE(v,offset);offset+=4;};
 const number=v=>{room(8);storage.writeDoubleLE(v,offset);offset+=8;};
 const bytes=b=>{room(b.length);b.copy(storage,offset);offset+=b.length;};
 const string=s=>{s=String(s);let b=strings.get(s);if(!b){b=Buffer.from(s);strings.set(s,b);}u32(b.length);bytes(b);};
 function visit(v,key='',nested=false){
  if(v===undefined){tag(0);return;}if(v===null){tag(1);return;}if(v===false){tag(2);return;}if(v===true){tag(3);return;}
  if(typeof v==='number'){tag(4);number(v);return;}if(typeof v==='string'){tag(5);string(v);return;}if(typeof v==='function'){tag(6);return;}
  if(references.has(v)){tag(7);string(references.get(v));return;}
  if(key==='agents'&&Array.isArray(v)){tag(15);u32(v.length);for(const a of v)visit(a,'',false);return;}
  if(nested&&ids.has(v)){tag(8);u32(ids.get(v));visit(v.audioId);return;}
  if(v.isColor){tag(9);number(v.r);number(v.g);number(v.b);return;}
  if(v.isObject3D||v.isBufferGeometry||v.isMaterial||v.isTexture){tag(10);string(v.name);string(v.type);return;}
  if(seen.has(v)){tag(11);u32(seen.get(v));return;}seen.set(v,seen.size);
  if(ArrayBuffer.isView(v)){tag(12);string(v.constructor.name);u32(v.byteLength);bytes(Buffer.from(v.buffer,v.byteOffset,v.byteLength));return;}
  if(v instanceof Map){tag(13);u32(v.size);for(const [k,x]of v){visit(k,'',true);visit(x,'',true);}return;}
  if(v instanceof Set){tag(14);u32(v.size);for(const x of v)visit(x,'',true);return;}
  if(Array.isArray(v)){tag(15);u32(v.length);for(const x of v)visit(x,'',nested);return;}
  const signature=Object.keys(v).join('\0')+(cost?'\0cost':'');let shape=shapes.get(signature);
  if(!shape){const keys=Object.keys(v).sort().filter(k=>!cost||!costKeys.has(k));shape={keys,digest:createHash('sha256').update(JSON.stringify(keys)).digest()};shapes.set(signature,shape);}
  tag(16);bytes(shape.digest);
  for(const k of shape.keys){
   if(k==='grp'){
    const g=v[k];if(seen.has(g)){tag(11);u32(seen.get(g));}else{seen.set(g,seen.size);tag(17);string(g.key);number(g.cap);u32(g.list.length);for(const a of g.list)visit(a.audioId);}
   }else visit(v[k],k,true);
  }
 }
 visit(value);return createHash('sha256').update(storage.subarray(0,offset)).digest('hex');
}
