import fs from 'node:fs/promises';import * as THREE from 'three';import {packed} from './synthetic.mjs';
export async function cityHarness({tier=1,search='',profile='T1'}={}){
 const saved={fetch:globalThis.fetch,Worker:globalThis.Worker,document:globalThis.document,location:globalThis.location,__hp:globalThis.__hp,load:THREE.TextureLoader.prototype.loadAsync};
 const workers=[];globalThis.location={search,hostname:'localhost'};globalThis.document={baseURI:'http://localhost/index.html'};globalThis.__hp={gfx:{profile:{id:profile}}};
 globalThis.fetch=async()=>({ok:true,json:async()=>({bounds:[0,0,100,100],core:{file:'core.bin.gz'},tiles:[{x:2,z:0,file:'2_0.bin.gz'},{x:3,z:0,file:'3_0.bin.gz'},{x:-3,z:0,file:'-3_0.bin.gz'}],files:[]})});
 globalThis.Worker=class{constructor(){this.sent=[];workers.push(this);}postMessage(m){this.sent.push(m);}terminate(){this.terminated=true;}};
 THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
 const url=new URL('../../../js/horizon_city.js',import.meta.url);
 let source=await fs.readFile(url,'utf8');source=source.replace("import { TIER } from './device.js';",`const TIER=${tier};`).replace("import { ASSET_SRC, ASSETS_SHA } from './assets.js';","const ASSET_SRC='local',ASSETS_SHA='fixture';").replaceAll("from 'three'",`from '${new URL('../../../lib/three.module.js',import.meta.url).href}'`).replaceAll("from './horizon_policy.js'",`from '${new URL('../../../js/horizon_policy.js',import.meta.url).href}'`).replaceAll("from './horizon_silhouette.js'",`from '${new URL('../../../js/horizon_silhouette.js',import.meta.url).href}'`).replaceAll("import('./gfx/lod/horizon_look.js')",`import('${new URL('../../../js/gfx/lod/horizon_look.js',import.meta.url).href}')`).replaceAll('import.meta.url',JSON.stringify(url.href));
 const {createHorizonCity}=await import('data:text/javascript;base64,'+Buffer.from(source+`\n// fixture ${tier} ${search} ${Math.random()}`).toString('base64'));
 const scene=new THREE.Scene(),camera={position:{x:0,y:60,z:0}},city=createHorizonCity(scene,{});
 const respondTerrain=()=>workers.at(-1).onmessage({data:{kind:'terrain',pos:new Float32Array([0,2,0,100,2,0,0,2,100]),uv:new Float32Array(6),index:new Uint32Array([0,1,2])}});
 const respondGroups=()=>{const job=workers.at(-1).sent.at(-1),b=packed();workers.at(-1).onmessage({data:{kind:'merged',id:job.id,groups:[{key:'r1s2',ring:1,sector:2,n:12,b,core:new Uint8Array(12)}]}});return b;};
 const cleanup=()=>{city.dispose?.();Object.assign(globalThis,{fetch:saved.fetch,Worker:saved.Worker,document:saved.document,location:saved.location,__hp:saved.__hp});THREE.TextureLoader.prototype.loadAsync=saved.load;};
 return {city,scene,camera,workers,respondTerrain,respondGroups,cleanup};
}
