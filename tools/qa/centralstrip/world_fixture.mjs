import fs from 'node:fs';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {ROOT,production} from './fixture.mjs';
import {outsideTreeHash} from './tree_hash.mjs';
export async function fullWorld(){
 // The immutable CENTRALSTRIP census predates release 1995c369 (NQ/schools ON).
 // Keep that OFF scenario explicit, including when the caller supplied ON flags.
 const query=new URLSearchParams(location.search);
 for(const flag of ['nq2011','nq2011sync','schools2011','v2'])query.set(flag,'0');
 location.search='?'+query.toString();
 globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.matchMedia=()=>({matches:true});
 globalThis.fetch=async input=>{const u=new URL(input,'http://localhost/');if(!['file:','http:'].includes(u.protocol)||u.protocol==='http:'&&u.origin!=='http://localhost')throw Error('offline world fixture');const p=u.protocol==='file:'?fileURLToPath(u):path.join(ROOT,u.pathname);try{return new Response(await readFile(p));}catch{return new Response('',{status:404});}};
 const create=document.createElement;
 document.createElementNS=(_ns,tag)=>({...create(tag),addEventListener(){},removeEventListener(){},setAttribute(){}});
 const T=await production('lib/three.module.js');
 const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');MeshoptDecoder.useWorkers=()=>{};
 const {buildWorld}=await import(pathToFileURL(path.join(ROOT,'js/world.js')).href+'?centralstrip-world');
 if(typeof buildWorld!=='function')throw Error('full production world was replaced by a loader stub');
 const scene=new T.Scene(),world=await buildWorld(scene);world.lmProc?.releaseIdle?.();await world.lmProc?.done;
 const roadmarks=await production('js/roadmarks.js');
 return {T,scene,world,roadmarks};
}
export function census({scene,world,roadmarks}){
 const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
 const outside=r=>r.x< -340||r.x>560||r.z< -240||r.z>260;
 const recs=world.trees.recs,stats=world.trees.stats(),byKit=stats.kitTris;
 const vegetationTris=recs.reduce((n,r)=>n+(byKit[r.kit]?.[1]||0)+6,0);
 const outsideTrees=recs.filter(outside);
 let staticTris=0,meshCalls=0;scene.traverse(o=>{if(o.isMesh&&o.geometry){meshCalls++;staticTris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});
 const signals=world.roadNet.signals,ids=signals.map(s=>s.id??[s.jx,s.jz,s.phase,s.x,s.z].join(':'));
 const scalar=o=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>v===null||['string','number','boolean'].includes(typeof v)));
 // Topology refs point back to arms/nodes. Hash every scalar placement/control
 // field and the authority phase schedule, excluding those cyclic references.
 const record=s=>({...scalar(s),plan:s.plan?{...scalar(s.plan),phases:s.plan.phases?.map(scalar),walk:s.plan.walk}:null});
 const paint=createHash('sha256');
 let markingMeshes=0;
 scene.traverse(mesh=>{if(!/^roads_/.test(mesh.name)||!mesh.geometry)return;markingMeshes++;paint.update(mesh.name);for(const field of ['position','uv','aSurf','aZeb','index']){const a=(field==='index'?mesh.geometry.index:mesh.geometry.attributes[field]).array;paint.update(field);paint.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}});
 const traffic={count:signals.length,duplicateIds:ids.length-new Set(ids).size,signalsHash:hash(signals.map(record)),markingMeshes,markingBuffersHash:paint.digest('hex'),crossingsHash:hash(roadmarks.OSM_CROSSINGS),zebraArms:world.roadNet.stats.zebraArms};
 return {tier:+process.env.HP_TIER,outsideTrees:{count:outsideTrees.length,hash:outsideTreeHash(outsideTrees)},vegetation:{trees:recs.length,triangles:vegetationTris,calls:stats.drawGroups},wholeScene:{triangles:staticTris,calls:meshCalls},updaters:world.updaters.length,
  exactTrees:recs.filter(r=>r.src===1411),strip:world.centralstrip,
  traffic,lmProc:{complete:world.lmProc?.complete,pending:world.lmProc?.pending,error:world.lmProc?.error,fallback:world.lmProc?.fallback},
  protectedPalms:recs.filter(r=>r.sp===5&&Math.hypot(r.x-475,r.z+153)<28).map(r=>({x:r.x,z:r.z,H:r.H,Rr:r.Rr}))};
}
