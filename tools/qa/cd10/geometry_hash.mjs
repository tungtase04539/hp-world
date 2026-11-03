// Preserve every JSON-visible field and repeated/cyclic object reference.
// Signal plans contain arm/node cycles; plain JSON.stringify cannot audit them.
import {createHash} from 'node:crypto';
export function objectHash(value){
  const seen=new Map();
  const text=JSON.stringify(value,(_,v)=>{
    if(v&&typeof v==='object'){
      if(seen.has(v))return {$ref:seen.get(v)};
      seen.set(v,seen.size);
    }
    return v;
  });
  return createHash('sha256').update(text).digest('hex');
}
export function displayHashes(net){
  const hash=createHash('sha256');
  for(const [key,tile] of net.tiles){hash.update(key);for(const kind of ['roads','sidewalk']){
    const mesh=tile[kind];hash.update(kind);if(!mesh)continue;
    for(const [name,array] of Object.entries(mesh)){
      hash.update(name);hash.update(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
    }
  }}
  return {roadBatches:hash.digest('hex'),signalLines:objectHash(net.signalLines),poles:objectHash(net.signals)};
}
