import test from 'node:test';import assert from 'node:assert/strict';
import { grassBudget,createGrass,createLawnSampler } from '../js/gfx/veg/grass.js';
import { litterBudget,createLitter } from '../js/gfx/veg/litter.js';
import * as THREE from 'three';
test('XB6 understory profile and triangle caps',()=>{
 for(const [p,cap] of [['T3',120000],['T2',60000],['T2M',0],['T1',0],['T0',0]])assert.ok(grassBudget(p).triangles<=cap);
 assert.equal(litterBudget('T1'),0);assert.equal(litterBudget('T0'),0);assert.ok(litterBudget('T3')<=6000);
});
test('XB6 grass one mesh, static camera no rebuild, real-map exclusion',async()=>{
 const sample=await createLawnSampler();let checked=0;for(let i=0;i<2500;i++){const x=(i*97%3000)-1500,z=(i*193%3000)-1500;const s=sample.inspect(x,z);if(s.road||s.water||s.footprint||!s.lawn){assert.equal(sample(x,z),false);checked++;}}assert.ok(checked>=2000);
 const actual=createGrass({profile:'T3',sample,groundHeight:()=>2});actual.update(-234,166);assert.ok(actual.mesh.count>=2000);
 for(let i=0;i<actual.mesh.count;i++){const m=actual.mesh.instanceMatrix.array,s=sample.inspect(m[i*16+12],m[i*16+14]);assert.ok(s.lawn&&!s.road&&!s.water&&!s.footprint,'every emitted tuft stays on unblocked lawn');}actual.dispose();
 const grass=createGrass({THREE,profile:'T3',sample:()=>true,groundHeight:()=>2});grass.update(0,0);const n=grass.stats().rebuilds;grass.update(1,1);assert.equal(grass.stats().rebuilds,n);grass.update(9,0);assert.equal(grass.stats().rebuilds,n+1);assert.ok(grass.mesh.isInstancedMesh);assert.ok(grass.stats().triangles<=120000);
});

test('XB6 full coverage and litter caps hold for every profile and camera cell offset',async()=>{
 const {createSeason}=await import('../js/gfx/veg/season.js');const season=createSeason({now:()=>Date.parse('2026-12-28')});
 for(const profile of ['T3','T2','T2M','T1','T0']){
 const grass=createGrass({profile,sample:()=>true,groundHeight:()=>2});for(const [x,z] of [[0,0],[7.99,7.99],[8,0],[-8,-8]]){grass.update(x,z);const st=grass.stats();assert.ok(st.triangles<=({T3:108000,T2:48000}[profile]||0));}
 const recs=Array.from({length:2500},(_,i)=>({x:i%50-25,z:Math.floor(i/50)-25,sp:1,Rf:4,park:1}));const litter=createLitter({profile,recs,season,groundHeight:()=>2});litter.update(0,0,.23);
 assert.ok((litter.mesh?.count||0)<=litterBudget(profile));if(['T1','T0'].includes(profile)){assert.equal(grass.mesh,null);assert.equal(litter.mesh,null);}else assert.ok(litter.mesh.isInstancedMesh);
 grass.dispose?.();litter.dispose?.();
 }
});
