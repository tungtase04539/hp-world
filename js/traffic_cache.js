// Bounded numeric caches for physical movement geometry. Hash collisions are
// checked against the compact signature; a collision can only cause a miss.
const bits=new Float64Array(1),words=new Uint32Array(bits.buffer);
export function numericKey(values){
  let h=2166136261,g=0x9e3779b9;
  for(let i=0;i<values.length;i++){
    bits[0]=values[i];h=Math.imul(h^words[0],16777619);h=Math.imul(h^words[1],16777619);
    g=Math.imul(g^words[1],0x85ebca6b);g=Math.imul(g^words[0],0xc2b2ae35);
  }
  return (h&0x1fffff)*4294967296+(g>>>0);
}
export function sameSignature(a,b){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
}
export class NumericLRU {
  constructor(limit,bytes=Infinity){this.limit=limit;this.maxBytes=bytes;this.bytes=0;this.map=new Map();this.evicted=0;this.newest=undefined;}
  get(key){const value=this.map.get(key);if(value&&key!==this.newest){this.map.delete(key);this.map.set(key,value);this.newest=key;}return value;}
  set(key,value){
    this.delete(key);this.map.set(key,value);this.newest=key;this.bytes+=value.bytes||0;
    while(this.map.size>this.limit||this.bytes>this.maxBytes){const oldest=this.map.keys().next().value;this.delete(oldest);this.evicted++;}
    return value;
  }
  delete(key){const value=this.map.get(key);if(!value)return false;this.bytes-=value.bytes||0;if(key===this.newest)this.newest=undefined;return this.map.delete(key);}
  clear(){this.map.clear();this.bytes=0;this.newest=undefined;}
  get size(){return this.map.size;}
  [Symbol.iterator](){return this.map[Symbol.iterator]();}
}
