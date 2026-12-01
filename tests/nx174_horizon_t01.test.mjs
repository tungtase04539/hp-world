import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import * as policy from '../js/horizon_policy.js';
import {LM} from '../js/mapdata.js';
import {groundHeightNoDeck} from '../js/terrain.js';
import {qaAllowed} from '../js/qagate.js';
import * as THREE from '../lib/three.module.js';
import {gitHas} from './helpers/env_gate.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const BASE='4c58e16e17da549110219462b060181ced63661f';
const ASSET_SHA=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(new URL('../js/assets.js',import.meta.url),'utf8'))[1];
const manifest=JSON.parse(fs.readFileSync(new URL('../content/horizon/manifest.json',import.meta.url)));
const fingerprints=new Map(manifest.files.map(f=>[f.path,f]));
const packed=new Map();
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
let simplify=null;
try {simplify=await import('../js/horizon_simplify.js');} catch(error) {if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;}

function asset(path){
  if(!packed.has(path)){
    const local=new URL('../'+path,import.meta.url);
    assert.ok(fs.existsSync(local)||gitHas(`${ASSET_SHA}:${path}`,root),`NX174 requires the manifest asset locally or at ${ASSET_SHA}:${path}; this acceptance never skips`);
    const bytes=fs.existsSync(local)?fs.readFileSync(local):execFileSync('git',['show',`${ASSET_SHA}:${path}`],{cwd:root,timeout:30000,maxBuffer:64*1024*1024});
    const pin=fingerprints.get(path);assert.ok(pin,`real manifest entry: ${path}`);
    assert.equal(bytes.length,pin.bytes,path);assert.equal(sha(bytes),pin.sha256,path);
    packed.set(path,bytes);
  }
  return packed.get(path);
}

async function loadWorker(base=false){
  const previous=globalThis.self;globalThis.self={};
  try {
    let url=new URL('../js/horizon_worker.js',import.meta.url).href;
    if(base){
      assert.ok(gitHas(`${BASE}:js/horizon_worker.js`,root),`NX174 requires immutable comparison source ${BASE}; this acceptance never skips`);
      const source=execFileSync('git',['show',`${BASE}:js/horizon_worker.js`],{cwd:root,timeout:30000,encoding:'utf8'})
        .replaceAll("'./terrain.js'",JSON.stringify(new URL('../js/terrain.js',import.meta.url).href))
        .replaceAll("'./gfx/lod/horizon_buffers.js'",JSON.stringify(new URL('../js/gfx/lod/horizon_buffers.js',import.meta.url).href))
        .replaceAll("'./gfx/lod/horizon_data.js'",JSON.stringify(new URL('../js/gfx/lod/horizon_data.js',import.meta.url).href));
      url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
    }
    const module=await import(url);return {module,onmessage:globalThis.self.onmessage};
  } finally {globalThis.self=previous;}
}
const current=await loadWorker(),base=await loadWorker(true);
const c8=JSON.parse(fs.readFileSync(new URL('../tools/qa/gfx/golden_scenes.json',import.meta.url))).scenes.find(s=>s.id==='C8').cameras.high;
const cx=LM[c8.lm][0]+c8.dx,cz=LM[c8.lm][1]+c8.dz;
const cameras=[{id:'C8',x:cx,z:cz,y:groundHeightNoDeck(cx,cz)+c8.eyeAboveGround},
  ...Array.from({length:4},(_,i)=>{const x=1700*Math.sin(i*Math.PI/2),z=1700*Math.cos(i*Math.PI/2);return {id:`compass_${i}`,x,z,y:groundHeightNoDeck(x,z)+24};})];

function entriesFor(camera,tier){
  const resident=policy.horizonResidentTiles(manifest.tiles,camera.x,camera.z,camera.y,tier);
  return [...resident,...policy.horizonLandmarkTiles(manifest.tiles,camera.x,camera.z,tier,resident)].map(t=>({...t,url:`fixture://${tier<=1?'assets_lite':'assets'}/horizon/${t.file}`}));
}

async function merge(worker,entries,rings=[],mode){
  const previous={fetch:globalThis.fetch,self:globalThis.self};let reply;
  globalThis.fetch=async url=>new Response(asset(String(url).replace('fixture://','')));
  globalThis.self={postMessage:message=>{reply=message;}};
  try {
    await worker.onmessage({data:{id:1,kind:'merge',entries,simplify:{rings},...(mode?{mode}:{})}});
    assert.ok(reply,'worker replied');assert.equal(reply.error,undefined,reply.error);
    assert.equal(reply.kind,'merged');return reply.groups;
  } finally {Object.assign(globalThis,previous);}
}
function hashGroups(groups){
  const hash=createHash('sha256');
  for(const g of [...groups].sort((a,b)=>a.key.localeCompare(b.key))){hash.update(JSON.stringify([g.key,g.ring,g.sector,g.n]));hash.update(new Uint8Array(g.b));hash.update(g.core);}
  return hash.digest('hex');
}
function protectedTriangles(g){
  const p=new Float32Array(g.b,4,g.n*3),n=new Int8Array(g.b,4+g.n*12,g.n*3),c=new Uint8Array(g.b,4+g.n*15,g.n*3),out=[];
  for(let i=0;i<g.n;i+=3)if(g.core[i]||g.core[i+1]||g.core[i+2])out.push(JSON.stringify([[...p.slice(i*3,i*3+9)],[...n.slice(i*3,i*3+9)],[...c.slice(i*3,i*3+9)],[...g.core.slice(i,i+3)]]));
  return out;
}

// Independent angular top-edge sampler: intersect each triangle edge with
// fixed horizontal rays and retain the highest interpolated height in metres.
function skyline(g,camera,samples=4096){
  const p=new Float32Array(g.b,4,g.n*3),out=new Float64Array(samples);out.fill(-Infinity);
  const tau=2*Math.PI,step=tau/samples;
  for(let i=0;i<g.n;i+=3){
    const v=Array.from({length:3},(_,j)=>[p[(i+j)*3]-camera.x,p[(i+j)*3+1],p[(i+j)*3+2]-camera.z]);
    const angles=v.map(a=>(Math.atan2(a[0],a[2])+tau)%tau).sort((a,b)=>a-b);
    let gap=-1,start=0;
    for(let j=0;j<3;j++){const size=(j===2?angles[0]+tau:angles[j+1])-angles[j];if(size>gap){gap=size;start=angles[(j+1)%3];}}
    const end=start+tau-gap;
    for(let k=Math.ceil(start/step-.5);k<=Math.floor(end/step-.5);k++){
      const angle=(k+.5)*step,dx=Math.sin(angle),dz=Math.cos(angle);let top=-Infinity;
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3],ex=b[0]-a[0],ez=b[2]-a[2],den=dx*ez-dz*ex;
        if(Math.abs(den)<1e-10)continue;
        const t=(a[0]*dz-a[2]*dx)/den,r=(a[0]*ez-a[2]*ex)/den;
        if(t>=-1e-7&&t<=1+1e-7&&r>=0)top=Math.max(top,a[1]+t*(b[1]-a[1]));
      }
      const at=(k%samples+samples)%samples;out[at]=Math.max(out[at],top);
    }
  }
  return out;
}
function sectorErrors(source,output,camera){
  const a=skyline(source,camera),b=skyline(output,camera),errors=Array(8).fill(0);
  for(let i=0;i<a.length;i++){
    if(!Number.isFinite(a[i])&&!Number.isFinite(b[i]))continue;
    const angle=(i+.5)*Math.PI*2/a.length,sector=policy.horizonSector(Math.sin(angle),Math.cos(angle));
    errors[sector]=Math.max(errors[sector],Math.abs((Number.isFinite(a[i])?a[i]:0)-(Number.isFinite(b[i])?b[i]:0)));
  }
  return errors;
}

test('NX174 Provides and tier policy: T0 default, T1 opt-in, T2/T3 unchanged',()=>{
  assert.ok(simplify,'missing NX174 horizon simplification module');
  assert.equal(simplify.HZ_SIMPLIFY_VERSION,'hz-simplify/1');assert.equal(typeof simplify.simplifyHorizonGroup,'function');
  assert.equal(typeof policy.horizonSimplifyRings,'function');
  for(const flags of [undefined,{}, {hz:'lite2'}, {hz:'other'}]){
    assert.deepEqual(policy.horizonSimplifyRings(0,flags),[0]);
    for(const tier of [2,3])assert.deepEqual(policy.horizonSimplifyRings(tier,flags),[]);
  }
  assert.deepEqual(policy.horizonSimplifyRings(1),[]);assert.deepEqual(policy.horizonSimplifyRings(1,{hz:'lite2'}),[1,2]);
  assert.deepEqual(policy.horizonSimplifyRings(1,{hz:'LITE2'}),[]);
  for(const [file,re]of [['horizon_simplify.js',/export function simplifyHorizonGroup\(/],['horizon_simplify.js',/export const HZ_SIMPLIFY_VERSION\s*=\s*'hz-simplify\/1'/],['horizon_policy.js',/export function horizonSimplifyRings\(/],['horizon_city.js',/lite2/],['horizon_worker.js',/simplifyHorizonGroup/]])assert.match(fs.readFileSync(new URL('../js/'+file,import.meta.url),'utf8'),re,file);
});

test('NX174 T0 real resident groups halve triangles with <=3 m top-edge error in every sector',async t=>{
  let sourceVertices=0;
  for(const mode of [undefined,'gfx2'])for(const camera of cameras){
    const entries=entriesFor(camera,0),source=await merge(base,entries,[],mode),output=await merge(current,entries,[0],mode);
    sourceVertices+=source.reduce((sum,g)=>sum+g.n,0);assert.equal(output.length,source.length);
    const rows=[];
    for(const a of source){
      const b=output.find(g=>g.key===a.key);assert.ok(b);assert.deepEqual(protectedTriangles(b),protectedTriangles(a));
      const errors=sectorErrors(a,b,camera);rows.push({group:a.key,srcTris:a.n/3,outTris:b.n/3,errorPerSectorM:errors});
      assert.ok(b.n<=a.n*.5,`${camera.id}/${mode||'legacy'}/${a.key}: ${b.n/3} > half of ${a.n/3} source triangles`);
      assert.ok(errors.every(e=>e<=3.00001),`${camera.id}/${a.key} top-edge errors ${errors}`);
    }
    t.diagnostic(JSON.stringify({tier:0,mode:mode||'legacy',camera:camera.id,rows}));
  }
  assert.ok(sourceVertices>0,'real T0 geometry across the five fixed cameras');
});

test('NX174 T1 flag-off, T2 and T3 worker output hashes equal immutable base',async t=>{
  for(const mode of [undefined,'gfx2'])for(const tier of [1,2,3])for(const camera of cameras){
    const entries=entriesFor(camera,tier),source=await merge(base,entries,[],mode),output=await merge(current,entries,[],mode);
    assert.equal(hashGroups(output),hashGroups(source),`${tier}/${camera.id}/${mode||'legacy'}`);
    assert.ok(output.every(g=>g.bounds===undefined),'flag-off keeps the original metadata and culling path');
    t.diagnostic(JSON.stringify({tier,camera:camera.id,mode:mode||'legacy',sha256:hashGroups(output)}));
  }
});

test('NX174 T1 lite2 simplifies only rings >=1 and preserves authored landmarks',async t=>{
  let outerSource=0,outerOutput=0;const maxErrorPerSectorM=Array(8).fill(0);
  for(const mode of [undefined,'gfx2'])for(const camera of cameras){
    const entries=entriesFor(camera,1),source=await merge(base,entries,[],mode),output=await merge(current,entries,[1,2],mode);
    for(const a of source){
      const b=output.find(g=>g.key===a.key);assert.ok(b);assert.deepEqual(protectedTriangles(b),protectedTriangles(a));
      if(a.ring===0)assert.equal(hashGroups([b]),hashGroups([a]),'ring zero is byte-identical');
      else {outerSource+=a.n;outerOutput+=b.n;assert.ok(b.n<=a.n);const errors=sectorErrors(a,b,camera);for(let s=0;s<8;s++)maxErrorPerSectorM[s]=Math.max(maxErrorPerSectorM[s],errors[s]);assert.ok(errors.every(e=>e<=3.00001),`${camera.id}/${a.key}: ${errors}`);}
    }
  }
  t.diagnostic(JSON.stringify({outerSrcTris:outerSource/3,outerOutTris:outerOutput/3,maxErrorPerSectorM}));
  assert.ok(outerOutput<outerSource,'lite2 must reduce outer-ring triangles');
});

test('NX174 malformed input falls back to source and valid simplification is deterministic and non-mutating',async()=>{
  assert.ok(simplify,'missing NX174 horizon simplification module');const fn=simplify.simplifyHorizonGroup;
  const entries=entriesFor(cameras[1],0),[g]=await merge(base,entries),before=hashGroups([g]);
  const a=fn(g,{ring:0}),b=fn(g,{ring:0});
  assert.equal(hashGroups([g]),before);assert.equal(hashGroups([{...g,...a}]),hashGroups([{...g,...b}]));
  assert.equal(a.srcTris,g.n/3);assert.equal(a.outTris,a.n/3);assert.ok(a.maxErrorM<=3);
  assert.equal(new DataView(a.b).getUint32(0,true),a.n);assert.equal(a.b.byteLength,4+a.n*18);assert.equal(a.core.length,a.n);
  const badHeader={...g,b:g.b.slice(0)};new DataView(badHeader.b).setUint32(0,g.n+3,true);
  for(const bad of [{...g,n:g.n+1},{...g,b:g.b.slice(0,-1)},{...g,core:new Uint8Array(0)},badHeader,{n:-3,b:new ArrayBuffer(4),core:new Uint8Array(0)},null]){
    const out=fn(bad,{ring:0});assert.equal(out?.b,bad?.b);assert.equal(out?.core,bad?.core);
  }
  const nan={...g,b:g.b.slice(0)};new Float32Array(nan.b,4,nan.n*3)[0]=NaN;
  assert.equal(fn(nan,{ring:0}).b,nan.b);
  for(const options of [{ring:NaN},{ring:0,maxError:NaN},{ring:0,maxError:-1},{ring:0,maxError:0}])assert.equal(fn(g,options).b,g.b);
  const protectedGroup={...g,core:new Uint8Array(g.n).fill(1)};
  const protectedOut=fn(protectedGroup,{ring:0});assert.deepEqual(new Uint8Array(protectedOut.b),new Uint8Array(protectedGroup.b));assert.deepEqual(protectedOut.core,protectedGroup.core);
  const mixed={...g,core:new Uint8Array(g.n)};mixed.core[1]=1;
  assert.deepEqual(protectedTriangles(fn(mixed,{ring:0})),protectedTriangles(mixed),'mixed flag triangle keeps every byte');
  const coreEntries=[{key:'core',x:0,z:0,url:'fixture://assets_lite/horizon/core.bin.gz',ring:0,sector:0,group:'r0s0',core:true}];
  const realCore=await merge(base,coreEntries),coreOutput=await merge(current,coreEntries,[0]);
  assert.ok(realCore[0].n>0,'real manifest core tile');assert.equal(hashGroups(coreOutput),hashGroups(realCore),'real core is byte-identical');
});

test('NX174 footprint proxies keep closed building bodies with consistently wound faces',()=>{
  assert.ok(simplify,'missing NX174 horizon simplification module');
  const boxes=[0,5].map(x=>new THREE.BoxGeometry(4,10.5,4).toNonIndexed().translate(x+2,7.25,2));
  const n=boxes.reduce((sum,g)=>sum+g.attributes.position.count,0),b=new ArrayBuffer(4+n*18),core=new Uint8Array(n);
  new DataView(b).setUint32(0,n,true);
  const pos=new Float32Array(b,4,n*3),normal=new Int8Array(b,4+n*12,n*3),color=new Uint8Array(b,4+n*15,n*3);let cursor=0;
  for(const g of boxes){pos.set(g.attributes.position.array,cursor*3);normal.set(g.attributes.normal.array.map(v=>Math.round(v*127)),cursor*3);cursor+=g.attributes.position.count;g.dispose();}
  for(let i=0;i<n;i++)color.set([180,150,120],i*3);
  const out=simplify.simplifyHorizonGroup({n,b,core},{ring:0}),p=new Float32Array(out.b,4,out.n*3),norm=new Int8Array(out.b,4+out.n*12,out.n*3),edges=new Map();
  assert.ok(out.n<=n/2,'closed proxies still meet the triangle diet');
  assert.ok(Math.min(...p.filter((_,i)=>i%3===1))<2,'facades extend below the source ground');
  assert.ok(out.bounds&&Number.isFinite(out.bounds.radius));
  const distance=k=>Math.hypot(p[k]-out.bounds.center[0],p[k+1]-out.bounds.center[1],p[k+2]-out.bounds.center[2]);
  for(let k=0;k<p.length;k+=3)if(p[k+1]>=2)assert.ok(distance(k)<=out.bounds.radius,'visible vertices stay inside the culling sphere');
  assert.ok([...p.keys()].filter(k=>k%3===0).some(k=>distance(k)>out.bounds.radius),'buried apices do not inflate the visible bound');
  for(let i=0;i<out.n;i+=3){
    const v=Array.from({length:3},(_,j)=>[...p.slice((i+j)*3,(i+j)*3+3)]);
    for(let j=0;j<3;j++){const a=v[j].join(','),b=v[(j+1)%3].join(','),key=a<b?`${a}|${b}`:`${b}|${a}`;edges.set(key,(edges.get(key)||0)+1);}
    const a=v[1].map((x,k)=>x-v[0][k]),b=v[2].map((x,k)=>x-v[0][k]),cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    assert.ok(cross.reduce((sum,v,k)=>sum+v*norm[i*3+k],0)>0,'face winding agrees with its normal');
  }
  assert.ok(edges.size>0);assert.ok([...edges.values()].every(count=>count===2),'each proxy edge closes against exactly two faces');
});

test('NX174 QA URL gate controls lite2 worker jobs on local, LAN and public hosts',async t=>{
  assert.equal(typeof policy.horizonSimplifyRings,'function');
  const raw=fs.readFileSync(new URL('../js/horizon_city.js',import.meta.url),'utf8');
  assert.match(raw,/qaAllowed\(/);assert.match(raw,/simplify/);
  const previous={location:globalThis.location,document:globalThis.document,Worker:globalThis.Worker,fetch:globalThis.fetch};
  const oldLoad=THREE.TextureLoader.prototype.loadAsync;
  const silhouetteSource=fs.readFileSync(new URL('../js/horizon_silhouette.js',import.meta.url),'utf8')
    .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`);
  const silhouetteURL='data:text/javascript;base64,'+Buffer.from(silhouetteSource).toString('base64');
  t.after(()=>{Object.assign(globalThis,previous);THREE.TextureLoader.prototype.loadAsync=oldLoad;});
  THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
  for(const [hostname,search,tier,expected]of [
    ['127.0.0.1','?qa=1&hz=lite2',1,[1,2]],['127.0.0.1','?qa=1',1,[]],['192.168.1.2','?qa=1&hz=lite2',1,[1,2]],
    ['192.168.1.2','?hz=lite2',1,[]],['public.example','?qa=1&hz=lite2',1,[]],
    ['public.example','?hz=lite2',0,[0]],['127.0.0.1','?qa=1&hz=lite2',2,[]],['127.0.0.1','?qa=1&hz=lite2',3,[]]
  ]){
    const loc={hostname,search};const flags=qaAllowed(loc)?{hz:new URLSearchParams(search).get('hz')}:{};
    assert.deepEqual(policy.horizonSimplifyRings(tier,flags),expected);
    globalThis.location=loc;globalThis.document={baseURI:`http://${hostname}/index.html${search}`};
    globalThis.fetch=async()=>new Response(JSON.stringify(manifest));
    const workers=[];globalThis.Worker=class {constructor(){this.sent=[];workers.push(this);}postMessage(job){this.sent.push(job);}terminate(){}};
    const cityURL=new URL('../js/horizon_city.js',import.meta.url);
    const source=raw.replace("import { TIER } from './device.js';",`const TIER=${tier};`)
      .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local',ASSETS_SHA='test';")
      .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`)
      .replaceAll("from './horizon_policy.js'",`from '${new URL('../js/horizon_policy.js',import.meta.url).href}'`)
      .replaceAll("from './horizon_silhouette.js'",`from '${silhouetteURL}'`)
      .replaceAll("from './qagate.js'",`from '${new URL('../js/qagate.js',import.meta.url).href}'`)
      .replaceAll('import.meta.url',JSON.stringify(cityURL.href))+`\n// ${hostname}${search}`;
    const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
    const scene=new THREE.Scene(),city=createHorizonCity(scene,{});await city.start();const worker=workers[0];assert.ok(worker);
    worker.onmessage({data:{kind:'terrain',pos:new Float32Array([0,0,0,1,0,0,0,0,1]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
    city.update({position:{x:1700,y:24,z:0}},0,1);
    const job=worker.sent.find(j=>j.kind==='merge');assert.ok(job,'runtime sends a merge job');
    assert.deepEqual(job.simplify,{rings:expected},`${hostname}${search}/T${tier}`);
    const b=new ArrayBuffer(4+3*18);new DataView(b).setUint32(0,3,true);
    const bounds=expected.length?{center:[11,12,13],radius:14}:null;
    worker.onmessage({data:{kind:'merged',groups:[{key:'qa',ring:0,sector:0,n:3,b,core:new Uint8Array(3),...(bounds?{bounds}:{})}],tiles:[]}});
    const sphere=scene.getObjectByName('horizon_qa').geometry.boundingSphere;
    assert.deepEqual(sphere.center.toArray(),bounds?.center||[0,0,0]);assert.equal(sphere.radius,bounds?.radius||0);city.dispose();
  }
});
