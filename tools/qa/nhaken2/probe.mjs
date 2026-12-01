await import('../../../tests/net/register.mjs');
import assert from 'node:assert/strict';
import { ROOT, requireMigration, production } from './fixture.mjs';

requireMigration();
const flag=process.argv[2]??'only:nhaken';
globalThis.location={hostname:'localhost',search:flag?'?qa=1&lmproc='+flag:'?qa=1',hash:'#475,-153',origin:'http://localhost',href:'http://localhost/'};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.matchMedia=()=>({matches:true});
const THREE=await production('lib/three.module.js');
const {buildProcLandmarks}=await production('js/lm/index.js');
const {makeDeckIndex}=await production('js/bridges.js');
const {groundHeightNoDeck}=await production('js/terrain.js');
const world={lmMasses:[],facadeMats:[],decks:makeDeckIndex([]),roadNet:null,farHideList:[]};
const scene=new THREE.Scene(),solids=[],colliders=[],plants=[];
const deps={world,LAND_H:2,groundHeightNoDeck,lmSolids:solids,colliders,
  lmSolid(ring,key){solids.push({ring,key});},addCollider(x,z,r){colliders.push({x,z,r});},
  veg:{plant(...args){plants.push(args);}}};
const state=await buildProcLandmarks(scene,deps);
state.releaseIdle?.();await state.done;
assert.ok(!state.error,state.error);
const floor=scene.children.filter(o=>o.name==='lmp_nhaken_nhaken_floor');
const meshes=scene.children.filter(o=>o.name.startsWith('lmp_nhaken_'));
const intended=!['off','only:quanhoa'].includes(flag);
assert.equal(floor.length,intended?1:0,'exactly one installed pavilion floor when enabled');
assert.equal(Object.keys(state.built).filter(n=>n==='nhaken').length,intended?1:0);
assert.equal(meshes.length,intended?2:0,'lenses join the local atlas, no duplicate pavilion');
const terraces=world.decks.terraces.filter(t=>t.id.startsWith('nhaken_'));
assert.equal(terraces.length,intended?3:0,'terraces published through actual landmark hook');
assert.equal(world.lmMasses.filter(m=>m.key==='nhaken').length,intended?17:0);
assert.equal(solids.filter(s=>s.key==='nhaken').length,intended?14:0);
assert.equal(colliders.filter(c=>Math.hypot(c.x-475,c.z+153)<.1&&c.r===5.4).length,0);
const sitePlants=plants.filter(([,x,z])=>Math.hypot(x-475,z+153)<12);
assert.equal(sitePlants.length,intended?4:0,'four royal palms published through the hook');
assert.equal(new Set(sitePlants.map(([,x,z])=>x+','+z)).size,sitePlants.length,'no duplicate setting vegetation');
console.log('NHAKEN2_PROBE '+JSON.stringify({root:ROOT,flag,tier:state.tier,fallback:state.fallback,
  count:floor.length,meshes:meshes.length,terraces:terraces.length,solids:solids.filter(s=>s.key==='nhaken').length,
  built:state.built.nhaken,plantsAdded:sitePlants.length,signMove:state.signMove?.nhaken,anchor:[475,-153]}));
