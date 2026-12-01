import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {ROOT,production,fixture,requirePromenade,buffers,partVertices,recorder,checkRaster,checkUmbrella,checkGlobe,checkBicycle,checkWalk} from './hoanbien_geometry.test.mjs';
const SELF=fileURLToPath(import.meta.url);

async function hookProbe() {
  Object.assign(globalThis.location,{search:'?qa=1'+(process.env.HOANBIEN_FLAG?'&lmproc='+process.env.HOANBIEN_FLAG:''),hostname:'localhost'});
  const [THREE,index,registry,terrain,bridges]=await Promise.all(['lib/three.module.js','js/lm/index.js','js/lm/registry.js','js/terrain.js','js/bridges.js'].map(production));
  const scene=new THREE.Scene(),world={lmMasses:[],facadeMats:[],roadNet:null,decks:bridges.makeDeckIndex([])},solids=[],colliders=[];
  const deps={world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,lmSolids:solids,colliders,
    lmSolid(ring,key){solids.push({ring,key});},addCollider(x,z,r){colliders.push({x,z,r});},veg:{plant(){}}};
  const log=console.info;console.info=()=>{};
  let state;try{state=await index.buildProcLandmarks(scene,deps);state.releaseIdle?.();await state.done;}finally{console.info=log;}
  if(state.error)throw Error(state.error);
  const own=scene.children.filter(o=>o.name.startsWith('lmp_hoanbien_'));
  const hash=array=>createHash('sha256').update(Buffer.from(array.buffer,array.byteOffset,array.byteLength)).digest('hex');
  return {root:ROOT,flag:process.env.HOANBIEN_FLAG||'default',active:registry.lmActiveList().map(([n])=>n),sites:index.lmProcSites().filter(([n])=>n==='hoanbien'),
    built:Object.keys(state.built),own:own.map(o=>({name:o.name,tris:o.geometry.index.count/3,frozen:!o.matrixAutoUpdate,hashes:[...Object.values(o.geometry.attributes),o.geometry.index].map(a=>hash(a.array))})),
    terraces:world.decks.terraces.filter(t=>t.id.startsWith('hoanbien_')),plan:state.planned?.hoanbien,fallback:state.fallback};
}
if(process.argv.includes('--hook-probe')) {
  console.log('HOANBIEN_HOOK '+JSON.stringify(await hookProbe()));
} else {
  for(const tier of [1,3])for(const flag of ['', 'all','only:hoanbien','off','only:ga'])test(`actual hook T${tier} ${flag||'default'} installs the promenade exactly once or zero`,()=>{
    const env={...process.env,HP_TIER:String(tier),HOANBIEN_FLAG:flag};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--import',pathToFileURL(path.join(ROOT,'tests/net/register.mjs')).href,SELF,'--hook-probe'],{cwd:ROOT,env,encoding:'utf8',timeout:90000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
    const p=JSON.parse(r.stdout.split('\n').find(s=>s.startsWith('HOANBIEN_HOOK ')).slice(14)),on=!['off','only:ga'].includes(flag);
    assert.equal(p.active.filter(n=>n==='hoanbien').length,on?1:0,'default/all/only activation membership');
    assert.equal(p.built.filter(n=>n==='hoanbien').length,on?1:0,'exactly one published landmark');
    assert.equal(p.own.length,on?6:0,'actual mesh calls, including flat and all plants');
    assert.equal(p.sites.length,on?1:0,'preclaim before fabric');
    assert.equal(p.fallback,flag==='off'?false:true);
    if(on){assert.ok(p.terraces.length>100);assert.deepEqual(p.plan.terraces,p.terraces);assert.equal(p.plan.plants.length,0);assert.ok(p.own.every(o=>o.frozen));assert.ok(p.own.reduce((n,o)=>n+o.tris,0)<=(tier===1?5000:14000));}
  });

  test('deterministic site and context do not require a live roadNet; no text or frame callbacks',async()=>{
    const c=requirePromenade(await fixture()),{planHoanbien}=c.site,one=planHoanbien(),two=planHoanbien();assert.deepEqual(one,two);
    assert.deepEqual(c.index.siteCentroid(one.site),c.k.centroid);
    assert.ok(c.pend.terraces.length>100);assert.equal(c.pend.plants.length,0);
    for(const file of ['js/lm/hoanbien.js','js/lm/hoanbien_site.js','js/lm/hoanbien_materials.js']){
      const source=fs.readFileSync(path.join(ROOT,file),'utf8');assert.doesNotMatch(source,/\b(?:setInterval|requestAnimationFrame|requestIdleCallback|setTimeout|fillText|strokeText)\s*\(/);
    }
    assert.deepEqual(c.registry.LM_BUDGETS.hoanbien,{3:14000,1:5000,calls:6});
    assert.deepEqual(c.registry.LM_TOTAL_BUDGETS,{3:340000,1:142000});
  });

  test('production geometry codec preserves surfaces, rail, colliders and static plants across cache hydration',async()=>{
    const c=requirePromenade(await fixture()),{validGeometryPacket,hydrateGeometry,publishLandmark}=await production('js/lm/idle_build.js');
    const bb=buffers(c),materials=bb.map((b,id)=>{const m=(c.pend.builders[0].custom.get(b.mk)?.m||new c.THREE.MeshLambertMaterial({vertexColors:true})).clone();m.map=null;const json=m.toJSON();return {id,key:'hoanbien:'+b.mk,json,textures:{}};});
    const plan={frame:c.k.F,info:c.info,solids:c.pend.solids,colliders:c.pend.colliders,plants:c.pend.plants,terraces:c.pend.terraces};
    const packet={name:'hoanbien',plan,materials,tris:bb.reduce((n,b)=>n+b.i.length/3,0),buffers:bb.map((b,id)=>{
      const g=new c.THREE.BufferGeometry();g.setAttribute('position',new c.THREE.Float32BufferAttribute(b.p,3));g.computeBoundingSphere();
      return {...b,frame:c.k.F,nearR:220,material:id,p:new Float32Array(b.p),n:new Float32Array(b.n),c:new Float32Array(b.c),u:new Float32Array(b.u),i:new Uint16Array(b.i),sphere:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]};
    })};
    assert.equal(validGeometryPacket(packet),true);
    const roundtrip=structuredClone(packet);assert.equal(validGeometryPacket(roundtrip),true);const scene=new c.THREE.Scene(),cache=new Map(),it=hydrateGeometry(roundtrip,c.THREE,cache,c.world);let step;do{step=it.next();}while(!step.done);publishLandmark(scene,step.value,c.world);
    assert.equal(scene.children.length,6);
    for(const [i,m]of scene.children.entries()){assert.deepEqual(m.geometry.attributes.position.array,packet.buffers[i].p);assert.deepEqual(m.geometry.attributes.uv.array,packet.buffers[i].u);assert.deepEqual(m.geometry.index.array,packet.buffers[i].i);}
    assert.deepEqual(roundtrip.plan,plan);
    const broken=structuredClone(packet);broken.buffers[0].p[0]=NaN;assert.equal(validGeometryPacket(broken),false);
  });

  test('six semantic mutants are rejected by the same geometry, pixel and support oracles',async()=>{
    const c=requirePromenade(await fixture()),{drawHoanbienPaving}=await production('js/lm/hoanbien_materials.js');
    const wrongLake=structuredClone(c.map.WATER_MP);wrongLake.find(w=>w.id==='r18133682').id='wrong-lake';assert.throws(()=>c.site.planHoanbien({water:wrongLake}),/lake\/island identity/);
    const g=recorder();drawHoanbienPaving(g,512,256);checkRaster(g.image);const redOnly=structuredClone(g.image);for(let i=0;i<redOnly.data.length;i+=4)redOnly.data.set([155,70,45,255],i);assert.throws(()=>checkRaster(redOnly),/granite checker/);
    const umbrella=c.plan.plants.find(p=>p.kind==='umbrella'),v=partVertices(c,umbrella.id);checkUmbrella(v,umbrella.point);const balls=structuredClone(v);for(const q of balls)if(q.p[1]>=4&&q.n[1]<-.7)q.p[1]+=.4;assert.throws(()=>checkUmbrella(balls,umbrella.point),/underside must be flat/);
    const globe=partVertices(c,c.plan.lamps[0].id);checkGlobe(globe);assert.throws(()=>checkGlobe(globe.filter(v=>!v.c.every(x=>x>.6))),/white globe/);
    const bike=partVertices(c,'paint_bicycle');checkBicycle(bike);assert.throws(()=>checkBicycle([]),/bicycle geometry/);
    checkWalk(c);const blocked={...c,pend:{...c.pend,solids:[...c.pend.solids,{ring:c.plan.site,h:3}]}};assert.throws(()=>checkWalk(blocked),/full-site blocker/);
  });
}
