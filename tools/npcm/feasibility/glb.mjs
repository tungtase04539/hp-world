import fs from 'node:fs';
import { compose, decompose, identity, matmul, qmul } from './math.mjs';

export const JOINTS = Object.freeze(['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase',
  'RightUpLeg','RightLeg','RightFoot','RightToeBase','Spine02','Spine01','Spine','LeftShoulder',
  'LeftArm','LeftForeArm','LeftHand','neck','Head','head_end','headfront','RightShoulder','RightArm','RightForeArm','RightHand']);
const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const component={5120:[1,'getInt8'],5121:[1,'getUint8'],5122:[2,'getInt16'],5123:[2,'getUint16'],5125:[4,'getUint32'],5126:[4,'getFloat32']};
export function sorted(value) {
  if(Array.isArray(value))return value.map(sorted);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,sorted(value[k])]));
  if(typeof value==='number'&&!Number.isFinite(value))throw Error('nonfinite JSON');
  return value;
}
export function writeJson(file,value) { fs.writeFileSync(file,JSON.stringify(sorted(value),null,2)+'\n'); }
/** Read JSON and BIN only. No image decoding, external resources or network. */
export function readGlb(file) {
  const b=Buffer.isBuffer(file)?file:fs.readFileSync(file);
  if(b.length<20||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)throw Error('invalid GLB header');
  let json,bin=Buffer.alloc(0);
  for(let p=12;p<b.length;){
    if(p+8>b.length)throw Error('truncated chunk');
    const n=b.readUInt32LE(p),kind=b.readUInt32LE(p+4);p+=8;
    if(n%4||p+n>b.length)throw Error('invalid chunk length');
    if(kind===0x4e4f534a){if(json)throw Error('duplicate JSON');json=JSON.parse(b.subarray(p,p+n).toString('utf8'));}
    else if(kind===0x004e4942)bin=b.subarray(p,p+n);
    p+=n;
  }
  if(!json||json.asset?.version!=='2.0')throw Error('missing glTF 2.0');
  if((json.buffers??[]).some(x=>x.uri))throw Error('external buffers forbidden');
  return {json,bin};
}
export function writeGlb(file,json,bin=Buffer.alloc(0)) {
  json=structuredClone(json); if(bin.length)json.buffers=[{byteLength:bin.length}];
  let j=Buffer.from(JSON.stringify(sorted(json)));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);
  const data=Buffer.concat([bin,Buffer.alloc((4-bin.length%4)%4)]),head=Buffer.alloc(20),bh=Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67);head.writeUInt32LE(2,4);head.writeUInt32LE(20+j.length+(data.length?8+data.length:0),8);
  head.writeUInt32LE(j.length,12);head.writeUInt32LE(0x4e4f534a,16);
  bh.writeUInt32LE(data.length);bh.writeUInt32LE(0x004e4942,4);
  const result=Buffer.concat(data.length?[head,j,bh,data]:[head,j]);
  if(file)fs.writeFileSync(file,result); return result;
}
export function readAccessor({json:g,bin},index) {
  const a=g.accessors?.[index];if(!a||!width[a.type]||!component[a.componentType])throw Error('unsupported accessor '+index);
  const [bytes,method]=component[a.componentType],w=width[a.type],result=Array(a.count*w).fill(0);
  function read(viewIndex,offset,count,n,cb,readMethod=method,step=bytes) {
    const v=g.bufferViews[viewIndex];if(v.extensions?.EXT_meshopt_compression)throw Error('compressed accessor unsupported');
    const stride=v.byteStride??n*step,start=(v.byteOffset??0)+offset,dv=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
    if(start+(count-1)*stride+n*step>(v.byteOffset??0)+v.byteLength||start+(count-1)*stride+n*step>bin.length)throw Error('accessor bounds');
    for(let i=0;i<count;i++)for(let c=0;c<n;c++)cb(i,c,dv[readMethod](start+i*stride+c*step,true));
  }
  if(a.bufferView!==undefined)read(a.bufferView,a.byteOffset??0,a.count,w,(i,c,v)=>{result[i*w+c]=v;});
  if(a.sparse){const s=a.sparse,ids=[],[nb,nm]=component[s.indices.componentType];
    read(s.indices.bufferView,s.indices.byteOffset??0,s.count,1,(i,c,v)=>{ids[i]=v;},nm,nb);
    read(s.values.bufferView,s.values.byteOffset??0,s.count,w,(i,c,v)=>{if(ids[i]>=a.count)throw Error('sparse bounds');result[ids[i]*w+c]=v;});}
  if(a.normalized&&a.componentType!==5126){const signed=a.componentType===5120||a.componentType===5122,max=2**(bytes*8-(signed?1:0))-1;return result.map(v=>Math.max(signed?-1:0,v/max));}
  if(result.some(v=>!Number.isFinite(v)))throw Error('nonfinite accessor'); return result;
}
export function extractRest({json:g}) {
  const parents=new Map();g.nodes.forEach((n,i)=>(n.children??[]).forEach(c=>{if(parents.has(c))throw Error('multiple parents');parents.set(c,i);}));
  const cache=new Map(),active=new Set();
  function world(i){
    if(cache.has(i))return cache.get(i);if(active.has(i))throw Error('cyclic nodes');active.add(i);
    const n=g.nodes[i],local=n.matrix?decompose(n.matrix):{translation:n.translation??[0,0,0],rotation:n.rotation??[0,0,0,1],scale:n.scale??[1,1,1]};
    const p=parents.has(i)?world(parents.get(i)):null,m=matmul(p?.matrix??identity(),n.matrix??compose(local.translation,local.rotation,local.scale)),d=decompose(m);
    const item={...local,worldQuaternion:p?qmul(p.worldQuaternion,local.rotation):local.rotation,worldPosition:d.translation,worldScale:d.scale,matrix:m};
    cache.set(i,item);active.delete(i);return item;
  }
  const indices=Object.fromEntries(JOINTS.map(name=>{const ids=g.nodes.flatMap((n,i)=>n.name===name?[i]:[]);if(ids.length!==1)throw Error('missing/duplicate joint '+name);return [name,ids[0]];}));
  const jointSet=new Set(Object.values(indices)),joints={};let rootTransform;
  for(const name of JOINTS){const i=indices[name],p=parents.get(i),v=world(i);joints[name]={parent:jointSet.has(p)?g.nodes[p].name:null,...v};
    if(!jointSet.has(p)){const r=p===undefined?{worldPosition:[0,0,0],worldQuaternion:[0,0,0,1],worldScale:[1,1,1],matrix:identity()}:world(p);
      rootTransform={translation:r.worldPosition,rotation:r.worldQuaternion,scale:r.worldScale,matrix:r.matrix};}}
  return {schema:'npcm-rest/1',units:'metres',rootTransform,joints};
}
export function extractClip(glb,name) {
  const g=glb.json,a=g.animations?.find(a=>a.name===name);if(!a)throw Error('missing clip '+name);
  const channels=a.channels.filter(c=>JOINTS.includes(g.nodes[c.target.node]?.name)).map(c=>{
    const s=a.samplers[c.sampler];return {joint:g.nodes[c.target.node].name,path:c.target.path,times:readAccessor(glb,s.input),values:readAccessor(glb,s.output),interpolation:s.interpolation??'LINEAR'};});
  return {name,duration:Math.max(...channels.flatMap(c=>c.times)),channels};
}
export function accessorBuilder(json) {
  const chunks=[];let size=0;json.accessors=[];json.bufferViews=[];
  return {add(values,type,componentType=5126){
    const C={5126:Float32Array,5123:Uint16Array,5121:Uint8Array,5125:Uint32Array}[componentType];if(!C)throw Error('builder type');
    const pad=(4-size%4)%4;if(pad){chunks.push(Buffer.alloc(pad));size+=pad;}
    const array=new C(values),b=Buffer.from(array.buffer),view=json.bufferViews.length;json.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length});chunks.push(b);size+=b.length;
    const a={bufferView:view,componentType,count:values.length/width[type],type};
    if(type==='SCALAR'){a.min=[Math.min(...values)];a.max=[Math.max(...values)];}
    json.accessors.push(a);return json.accessors.length-1;
  },finish(){return Buffer.concat(chunks);}};
}
/** Keep joint nodes and ancestors, one original clip, and no mesh or image bytes. */
export function clipFixture(glb,sourceName,name='Walk') {
  const g=glb.json,parents=new Map();g.nodes.forEach((n,i)=>(n.children??[]).forEach(c=>parents.set(c,i)));
  const keep=new Set();for(let i=0;i<g.nodes.length;i++)if(JOINTS.includes(g.nodes[i].name)){for(let k=i;k!==undefined;k=parents.get(k))keep.add(k);}
  const ids=[...keep].sort((a,b)=>a-b),map=new Map(ids.map((n,i)=>[n,i])),a=g.animations.find(a=>a.name===sourceName);if(!a)throw Error('clip not found');
  const nodes=ids.map(i=>{const n=g.nodes[i],o={};for(const k of ['name','translation','rotation','scale','matrix'])if(n[k]!==undefined)o[k]=n[k];
    const children=n.children?.filter(c=>keep.has(c)).map(c=>map.get(c));if(children?.length)o.children=children;return o;});
  const out={asset:{version:'2.0',generator:'npcm-feasibility/1'},scene:0,scenes:[{nodes:ids.filter(i=>!keep.has(parents.get(i))).map(i=>map.get(i))}],nodes,animations:[]};
  const builder=accessorBuilder(out),samplers=[],channels=[];
  for(const c of a.channels){if(!map.has(c.target.node))continue;const s=a.samplers[c.sampler],o=g.accessors[s.output];
    channels.push({sampler:samplers.length,target:{node:map.get(c.target.node),path:c.target.path}});
    samplers.push({input:builder.add(readAccessor(glb,s.input),'SCALAR'),output:builder.add(readAccessor(glb,s.output),o.type),interpolation:s.interpolation??'LINEAR'});}
  out.animations=[{name,channels,samplers}];return {json:out,bin:builder.finish()};
}
