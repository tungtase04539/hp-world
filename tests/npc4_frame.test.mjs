import test from 'node:test';
import assert from 'node:assert/strict';
import {createActorFrame} from '../js/npc4_frame.js';

test('scratch pool preserves legacy identity/order across camera jumps and staged named actors',()=>{
  const scratch=createActorFrame(), named=[{id:'named',home:{x:10000,z:10000}}], actors=Array.from({length:200},(_,id)=>({id}));
  const cells=new Map();for(let i=0;i<actors.length;i++){const key=`${i%20-10}:${Math.floor(i/20)-5}`;cells.set(key,[actors[i],named[0]]);}
  let previous=new Set();
  for(const point of [{x:0,z:0},{x:1000,z:-1000},{x:-192,z:128},{x:0,z:0}]){
    const expected=new Set([...named,...previous]),ix=Math.floor(point.x/64),iz=Math.floor(point.z/64);
    for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)for(const actor of cells.get(`${ix+dx}:${iz+dz}`)??[])expected.add(actor);
    const actual=scratch.local(point,named,previous,cells,64);
    assert.deepEqual(actual,[...expected]);assert.equal(actual[0],named[0]);
    previous=new Set(actual.slice(-5));
  }
});

test('selection and interaction priority match legacy at every tier, boundary and budget',()=>{
  const scratch=createActorFrame();
  const pool=Array.from({length:160},(_,id)=>({id,open:id%7!==0,interactingNow:id%19===0,inView:id%5!==0,camDist:[83.999,84,143.999,144,20,20,200][id%7],namedRef:id%3===0?{}:null}));
  for(const tier of [0,1,2,3])for(const limit of [0,1,6,56,160])for(const interacting of [false,true]){
    const expected=pool.filter(a=>a.open&&(a.interactingNow||a.inView&&a.camDist<(tier===0?84:144)))
      .sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)||Number(!!b.namedRef)-Number(!!a.namedRef)||a.camDist-b.camDist).slice(0,limit);
    assert.deepEqual([...scratch.select(pool,tier,limit)],expected);
    assert.deepEqual(scratch.candidates,expected);
    assert.deepEqual(scratch.order(pool,interacting),interacting?[...pool].sort((a,b)=>Number(b.interactingNow)-Number(a.interactingNow)):pool);
  }
  scratch.select([],3,10);assert.deepEqual(scratch.candidates,[]);
});

test('independent controllers can sample the same actors without stamp collisions',()=>{
  const a=createActorFrame(),b=createActorFrame(),named=[{id:'shared'}];
  for(let i=0;i<4;i++)for(const frame of [a,b])assert.deepEqual(frame.local({x:0,z:0},named,new Set(),new Map(),64),named);
});
