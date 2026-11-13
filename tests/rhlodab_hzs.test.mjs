import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from '../lib/three.module.js';
import {horizonSimplifyRings} from '../js/horizon_policy.js';
import {qaAllowed} from '../js/qagate.js';

const cityURL=new URL('../js/horizon_city.js',import.meta.url);
const citySource=fs.readFileSync(cityURL,'utf8');
const poses=[{x:0,y:24,z:0},{x:1700,y:24,z:0},{x:240,y:1300,z:-380}];
// Tile centres cover rings 0-3 at the street and 1.7 km poses; no asset bytes.
const manifest={bounds:[0,0,1,1],core:{file:'core.bin.gz'},files:[],tiles:
  Array.from({length:70},(_,i)=>{const x=i%10-4,z=Math.floor(i/10)-3;return {x,z,file:`${x}_${z}.bin.gz`};})};
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
function serialize(value){
  if(ArrayBuffer.isView(value))return {type:value.constructor.name,byteLength:value.byteLength,
    sha256:sha256(new Uint8Array(value.buffer,value.byteOffset,value.byteLength))};
  if(value instanceof ArrayBuffer)return {type:'ArrayBuffer',byteLength:value.byteLength,sha256:sha256(new Uint8Array(value))};
  if(Array.isArray(value))return value.map(serialize);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,serialize(item)]));
  return value;
}
function withoutHzs(search){
  const params=new URLSearchParams(search);params.delete('hzs');
  return params.size?'?'+params.toString():'';
}
function flagOffCases(){
  // Include both qa values on local/public hosts as well as the required LAN pair.
  const hosts=[['127.0.0.1',''],['127.0.0.1','1'],['192.168.1.2',''],
    ['192.168.1.2','1'],['public.example',''],['public.example','1']];
  const rows=[];
  for(const [hostname,qa] of hosts)for(let tier=0;tier<=3;tier++){
    for(const suffix of ['', '?hz=lite2', '?hzs=inner', '?hzs=OUTER', '?hzs=']){
      const params=new URLSearchParams(suffix);if(qa)params.set('qa',qa);
      rows.push([hostname,params.size?'?'+params.toString():'',tier]);
    }
    for(const hz of [null,'lite2']){
      const params=new URLSearchParams();if(qa)params.set('qa',qa);if(hz)params.set('hz',hz);params.set('hzs','outer');
      const search='?'+params.toString();
      if(tier<=1||!qaAllowed({hostname,search}))rows.push([hostname,search,tier]);
    }
  }
  return rows;
}
function createHarness(t){
  const names=['location','document','Worker','fetch'];
  const previous=new Map(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  const oldLoad=THREE.TextureLoader.prototype.loadAsync;
  t.after(()=>{
    for(const [name,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}
    THREE.TextureLoader.prototype.loadAsync=oldLoad;
  });
  THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
  const silhouetteSource=fs.readFileSync(new URL('../js/horizon_silhouette.js',import.meta.url),'utf8')
    .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`);
  const silhouetteURL='data:text/javascript;base64,'+Buffer.from(silhouetteSource).toString('base64');
  return async function run(raw,hostname,search,tier,updates=poses){
    globalThis.location={hostname,search};
    globalThis.document={baseURI:`http://${hostname}/index.html${search}`};
    globalThis.fetch=async path=>{
      assert.equal(path,'content/horizon/manifest.json','only the synthetic manifest is fetched');
      return new Response(JSON.stringify(manifest));
    };
    const workers=[];
    globalThis.Worker=class {
      constructor(){this.sent=[];workers.push(this);}
      postMessage(job){this.sent.push(structuredClone(job));}
      terminate(){}
    };
    // Same in-memory import rewrites as the NX174 QA URL-gate harness.
    const source=raw.replace("import { TIER } from './device.js';",`const TIER=${tier};`)
      .replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local',ASSETS_SHA='rhlodab';")
      .replaceAll("from 'three'",`from '${new URL('../lib/three.module.js',import.meta.url).href}'`)
      .replaceAll("from './horizon_policy.js'",`from '${new URL('../js/horizon_policy.js',import.meta.url).href}'`)
      .replaceAll("from './horizon_silhouette.js'",`from '${silhouetteURL}'`)
      .replaceAll("from './qagate.js'",`from '${new URL('../js/qagate.js',import.meta.url).href}'`)
      .replaceAll('import.meta.url',JSON.stringify(cityURL.href))+`\n// ${hostname}${search}`;
    const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
    const scene=new THREE.Scene(),city=createHorizonCity(scene,{});
    try{
      await city.start();assert.equal(workers.length,1,'runtime creates one worker');
      const worker=workers[0];assert.equal(worker.sent[0]?.kind,'terrain');
      worker.onmessage({data:{kind:'terrain',pos:new Float32Array([0,0,0,1,0,0,0,0,1]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
      assert.equal(city.ready,true,'synthetic terrain enables updates');
      for(const position of updates){
        const count=worker.sent.length;city.update({position},0,1);
        assert.equal(worker.sent.length,count+1,'each distinct pose sends one merge');
        const job=worker.sent.at(-1);assert.equal(job.kind,'merge');assert.ok(job.entries.length,'nonempty tile selection');
        worker.onmessage({data:{kind:'merged',groups:[],tiles:[]}});
      }
      return serialize(worker.sent);
    }finally{
      city.dispose();
      for(const object of scene.children){object.geometry?.dispose();object.material?.dispose();}
      for(const worker of workers){worker.onmessage=null;worker.onerror=null;worker.terminate();}
    }
  };
}

test('RHLODAB hzs=outer simplifies HLOD rings 2-3 at TIER>=2 only behind the QA gate',async t=>{
  const run=createHarness(t);
  for(const [hostname,search,tier,expected] of [
    ['127.0.0.1','?hzs=outer',2,[2,3]],
    ['127.0.0.1','?hzs=outer',3,[2,3]],
    ['192.168.1.2','?qa=1&hzs=outer',3,[2,3]],
    ['127.0.0.1','?hz=lite2&hzs=outer',3,[2,3]],
    ['192.168.1.2','?hzs=outer',3,[]],
    ['public.example','?qa=1&hzs=outer',3,[]],
    ['127.0.0.1','?hzs=OUTER',3,[]],
    ['127.0.0.1','?hzs=',3,[]],
    ['127.0.0.1','?hzs=outer',1,[]],
    ['127.0.0.1','?qa=1&hz=lite2&hzs=outer',1,[1,2]],
    ['127.0.0.1','?hzs=outer',0,[0]],
    ['public.example','?hzs=outer',0,[0]],
  ]){
    const messages=await run(citySource,hostname,search,tier,[poses[1]]);
    const job=messages.find(message=>message.kind==='merge');
    assert.deepEqual(job.simplify.rings,expected,'RHLODAB hzs rings ' + hostname + search + ' T' + tier);
    if(tier>=2)assert.deepEqual([...new Set(job.entries.map(entry=>entry.ring))].sort(),[0,1,2,3],'fixture covers all four rings');
  }
});

test('RHLODAB flag-off identity: simplify equals horizonSimplifyRings(TIER,{hz}) and messages equal the no-hzs run',async t=>{
  const run=createHarness(t);
  for(const [hostname,search,tier] of flagOffCases()){
    const hz=qaAllowed({hostname,search})?new URLSearchParams(search).get('hz'):null;
    const expected=horizonSimplifyRings(tier,{hz});
    const messages=await run(citySource,hostname,search,tier);
    for(const job of messages)assert.deepEqual(job.simplify.rings,expected,`${hostname}${search} T${tier} ${job.kind}`);
    assert.deepEqual(messages,await run(citySource,hostname,withoutHzs(search),tier),`${hostname}${search} T${tier}: all worker messages`);
  }
});

test('RHLODAB keeps js/horizon_policy.js pinned',()=>{
  const options=JSON.parse(fs.readFileSync(new URL('../docs/gfx/ring_options.json',import.meta.url),'utf8'));
  const pin=options.inputs.find(input=>input.path==='js/horizon_policy.js');assert.ok(pin,'ring_options policy input');
  assert.equal(sha256(fs.readFileSync(new URL('../js/horizon_policy.js',import.meta.url))),pin.sha256);
});
