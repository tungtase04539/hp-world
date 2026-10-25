import { buildTile } from './build.js';
import { decodeTile } from './codec.js';
import { groundHeightNoDeck } from '../terrain.js';
self.onmessage = async ({data}) => {
  const {id,url,sha256,maxBytes}=data;
  try {
    const response=await fetch(url); if(!response.ok)throw Error(`Tile HTTP ${response.status}`);
    const size=Number(response.headers.get('content-length'));
    if(size>maxBytes)throw Error('Tile response exceeds byte limit');
    // Stream cap bounds malformed/untrusted responses even without Content-Length.
    const reader=response.body.getReader(),chunks=[];let n=0;
    for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>maxBytes){await reader.cancel();throw Error('Tile response exceeds byte limit');}chunks.push(value);}
    const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length;}
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',all)),v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==sha256)throw Error('Tile checksum mismatch');
    const result=buildTile(await decodeTile(all.buffer),groundHeightNoDeck,{tier:data.tier??1,landmarks:data.landmarks??false});
    self.postMessage({id,result},[...result.meshes.flatMap(m=>[m.positions.buffer,m.normals.buffer,...(m.uv?[m.uv.buffer,m.modules.buffer]:[])]),...result.instances.map(m=>m.matrices.buffer)]);
  } catch(e) { self.postMessage({id,error:String(e.message||e)}); }
};
