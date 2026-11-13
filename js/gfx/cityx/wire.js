// Opt-in CPU decoder. Dictionary objects and their arrays are shared read-only.
export const CITYX_WIRE_VERSION='hp.gfx.cityx.wire/1';

const TYPES={Float32Array,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array};
let alphabetLut;

export function hasNativeBase64(){
  return typeof Uint8Array.fromBase64==='function';
}

function implementation(impl){
  if(impl==='auto')return hasNativeBase64()?'native':'lut';
  if(impl!=='native'&&impl!=='lut')throw Error('packing: invalid base64 implementation');
  if(impl==='native'&&!hasNativeBase64())throw Error('packing: native base64 unavailable');
  return impl;
}

function lookup(){
  if(!alphabetLut){
    const table=new Int16Array(256);table.fill(-1);
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    for(let i=0;i<64;i++)table[alphabet.charCodeAt(i)]=i;
    alphabetLut=table;
  }
  return alphabetLut;
}

// Same language as the reference regex; tail bits are deliberately unchecked.
function base64Length(text,table,scan=true){
  if(typeof text!=='string'||text.length%4)throw Error('packing: malformed buffer');
  const length=text.length;
  let end=length,padding=0;
  if(length&&text.charCodeAt(length-1)===61){padding++;end--;if(text.charCodeAt(length-2)===61){padding++;end--;}}
  if(scan)for(let i=0;i<end;i++){const c=text.charCodeAt(i);if(c>255||table[c]<0)throw Error('packing: malformed buffer');}
  return length/4*3-padding;
}

export function base64Bytes(text,{impl='auto'}={}){
  const mode=implementation(impl),table=lookup(),length=base64Length(text,table,mode==='native');
  if(mode==='native')return Uint8Array.fromBase64(text,{lastChunkHandling:'loose'});
  const out=new Uint8Array(length);
  const end=text.length-(text.endsWith('=')?4:0);
  let j=0,i=0;
  for(;i<end;i+=4,j+=3){
    const ac=text.charCodeAt(i),bc=text.charCodeAt(i+1),cc=text.charCodeAt(i+2),dc=text.charCodeAt(i+3);
    const a=table[ac],b=table[bc],c=table[cc],d=table[dc];
    if((ac|bc|cc|dc)>255||(a|b|c|d)<0)throw Error('packing: malformed buffer');
    out[j]=(a<<2)|(b>>4);out[j+1]=(b<<4)|(c>>2);out[j+2]=(c<<6)|d;
  }
  if(i<text.length){
    const ac=text.charCodeAt(i),bc=text.charCodeAt(i+1),a=table[ac],b=table[bc];
    if((ac|bc)>255||(a|b)<0)throw Error('packing: malformed buffer');
    out[j++]=(a<<2)|(b>>4);
    if(j<length){const cc=text.charCodeAt(i+2),c=table[cc];if(cc>255||c<0)throw Error('packing: malformed buffer');out[j]=(b<<4)|(c>>2);}
  }
  return out;
}

export function unshuffle(bytes,type,size){
  const C=typeof type==='string'&&Object.hasOwn(TYPES,type)?TYPES[type]:null;
  if(!C||!Number.isInteger(size)||size<1)throw Error('packing: malformed buffer');
  const width=C.BYTES_PER_ELEMENT,length=bytes.length;
  if(length%width)throw Error('packing: byte alignment');
  const n=length/width,out=new Uint8Array(length),first=Math.min(size,n),stride=size*width;
  for(let k=0;k<width;k++){
    const start=k*n;
    let i=0,j=k;
    for(;i<first;i++,j+=width)out[j]=bytes[start+i];
    for(;i<n;i++,j+=width)out[j]=bytes[start+i]^out[j-stride];
  }
  return new C(out.buffer);
}

function dictionary(doc,base,decoded,stats,transfer,impl){
  if(!doc.base||!Number.isInteger(doc.base.buffers)||!Number.isInteger(doc.base.faces)||doc.base.buffers<0||doc.base.faces<0)throw Error('packing: invalid base counts');
  if(doc.base.buffers!==(base?.buffers.length||0)||doc.base.faces!==(base?.faces.length||0))throw Error('packing: base dictionary mismatch');
  if((doc.base.entries||0)!==(base?.entries?.length||0)||!Number.isInteger(doc.base.entries||0)||(doc.base.entries||0)<0||doc.entries!==undefined&&!Array.isArray(doc.entries))throw Error('packing: entry dictionary mismatch');
  if(!Array.isArray(doc.buffers)||!Array.isArray(doc.faces))throw Error('packing: dictionary shape');
  const buffers=decoded?decoded.buffers.slice():[];
  for(const v of doc.buffers){
    if(typeof v?.type!=='string'||!Object.hasOwn(TYPES,v.type)||!Number.isInteger(v.size)||v.size<1||v.codec!=='xor-shuffle/1'||typeof v.data!=='string')throw Error('packing: malformed buffer');
    const start=performance.now(),bytes=base64Bytes(v.data,{impl}),middle=performance.now();
    const array=unshuffle(bytes,v.type,v.size),end=performance.now();
    stats.ms.base64+=middle-start;stats.ms.unshuffle+=end-middle;
    const {data,codec,...rest}=v;
    buffers.push({...rest,array});transfer.push(array.buffer);stats.decoded++;stats.bytes+=array.byteLength;
  }
  stats.buffers+=doc.buffers.length;stats.faces+=doc.faces.length;stats.entries+=(doc.entries||[]).length;
  return {buffers,faces:[...(decoded?.faces||[]),...doc.faces],entries:[...(decoded?.entries||[]),...(doc.entries||[])]};
}

function tree(value,dict){
  const active=new Set();
  const visit=v=>{
    if(!v||typeof v!=='object')return v;
    if('$entry' in v){
      const i=v.$entry;
      if(Object.keys(v).length!==1||!Number.isInteger(i)||i<0||i>=dict.entries.length||active.has(i))throw Error('packing: invalid $entry reference');
      active.add(i);const entry=visit(dict.entries[i]);active.delete(i);return entry;
    }
    if('$buffer' in v){const i=v.$buffer;if(Object.keys(v).length!==1||!Number.isInteger(i)||i<0||i>=dict.buffers.length)throw Error('packing: invalid $buffer reference');return dict.buffers[i];}
    if('$faces' in v){const i=v.$faces;if(Object.keys(v).length!==1||!Number.isInteger(i)||i<0||i>=dict.faces.length)throw Error('packing: invalid $faces reference');return dict.faces[i];}
    if(Array.isArray(v))return v.map(visit);
    // Define keys as data, including __proto__, just as Object.fromEntries does.
    return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,visit(x)]));
  };
  return visit(value);
}

function positionBounds(a){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<a.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[i+k]);max[k]=Math.max(max[k],a[i+k]);}
  const empty=max[0]<min[0]||max[1]<min[1]||max[2]<min[2];
  const center=empty?[0,0,0]:min.map((v,k)=>(v+max[k])*.5);
  let radiusSq=0;
  for(let i=0;i<a.length;i+=3){const x=center[0]-a[i],y=center[1]-a[i+1],z=center[2]-a[i+2];radiusSq=Math.max(radiusSq,x*x+y*y+z*z);}
  return {min,max,center,radius:Math.sqrt(radiusSq)};
}

function collectBounds(value,pointer,out,skipped,cache){
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value)||value.array&&ArrayBuffer.isView(value.array))return;
  for(const attribute of ['position','positions'])if(Object.hasOwn(value,attribute)){
    const p=value[attribute];
    if(p?.size===3&&p.array instanceof Float32Array){
      let b=cache.get(p);if(!b){b=positionBounds(p.array);cache.set(p,b);}out[pointer]=b;
    }else skipped.push({pointer,attribute,reason:'requires size-3 Float32Array'});
  }
  for(const key of Object.keys(value))collectBounds(value[key],pointer+'/'+key.replaceAll('~','~0').replaceAll('/','~1'),out,skipped,cache);
}

export function decodeCityxWire(main,{full=null,impl='auto',bounds=true}={}){
  if(main?.encoding!=='hp.gfx.cityx.pack/1')return {packed:false,main};
  const mode=implementation(impl),transfer=[],stats={buffers:0,decoded:0,entries:0,faces:0,bytes:0,impl:mode,ms:{base64:0,unshuffle:0,tree:0,bounds:0},boundsSkipped:[]};
  const mainDict=dictionary(main,null,null,stats,transfer,mode);
  let start=performance.now();const mainTree=tree(main.data,mainDict);stats.ms.tree+=performance.now()-start;
  let fullTree=full;
  if(full?.encoding==='hp.gfx.cityx.pack/1'){
    const fullDict=dictionary(full,main,mainDict,stats,transfer,mode);
    start=performance.now();fullTree=tree(full.data,fullDict);stats.ms.tree+=performance.now()-start;
  }
  const boxes={};
  if(bounds){
    start=performance.now();const cache=new WeakMap();
    collectBounds(mainTree,'/main',boxes,stats.boundsSkipped,cache);
    collectBounds(fullTree,'/full',boxes,stats.boundsSkipped,cache);
    stats.ms.bounds=performance.now()-start;
  }
  return {packed:true,main:mainTree,full:fullTree,transfer,bounds:boxes,stats};
}
