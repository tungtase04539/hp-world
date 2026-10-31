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
// Touching a cached geometry updates links, not the Map's hash table. This
// retains exact LRU order without repeated hash-table tombstones and rebuilds.
export class NumericLRU {
  constructor(limit,bytes=Infinity){this.limit=limit;this.maxBytes=bytes;this.bytes=0;this.map=new Map();this.evicted=0;this.head=null;this.tail=null;}
  unlink(node){
    if(node.prev)node.prev.next=node.next;else this.head=node.next;
    if(node.next)node.next.prev=node.prev;else this.tail=node.prev;
  }
  append(node){
    node.prev=this.tail;node.next=null;
    if(this.tail)this.tail.next=node;else this.head=node;
    this.tail=node;
  }
  get(key){
    const node=this.map.get(key);if(!node)return;
    if(node!==this.tail){this.unlink(node);this.append(node);}
    return node.value;
  }
  set(key,value){
    let node=this.map.get(key);
    if(node){this.bytes-=node.value.bytes||0;this.unlink(node);node.value=value;}
    else {node={key,value,prev:null,next:null};this.map.set(key,node);}
    this.append(node);this.bytes+=value.bytes||0;
    while(this.map.size>this.limit||this.bytes>this.maxBytes){this.delete(this.head.key);this.evicted++;}
    return value;
  }
  delete(key){
    const node=this.map.get(key);if(!node)return false;
    this.bytes-=node.value.bytes||0;this.unlink(node);node.prev=node.next=null;
    return this.map.delete(key);
  }
  clear(){this.map.clear();this.bytes=0;this.head=this.tail=null;}
  get newest(){return this.tail?.key;}
  get size(){return this.map.size;}
  *[Symbol.iterator](){for(let node=this.head;node;){const next=node.next;yield [node.key,node.value];node=next;}}
}
