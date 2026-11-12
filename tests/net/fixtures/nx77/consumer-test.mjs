import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Scene} from 'three';
import {createTraffic} from '../../../../js/traffic.js';
import {trafficNow} from '../../../../js/traffic_rules.js';
import {KIT_U} from '../../../../js/models_kit.js';
import {fixture} from './fixture.mjs';

const cleanups=[];let competitor,started=false,index=0,sharedDisposed=0;
const trace=(event,data={})=>{
  const row={event,pid:process.pid,at:Date.now(),...data};
  if(process.env.NX77_STATE_FILE)appendFileSync(process.env.NX77_STATE_FILE,JSON.stringify(row)+'\n');
};
function ready(){
  if(started)return;started=true;
  const owner=fixture({after:fn=>cleanups.push(fn)},()=>17);
  // This is a live fixture in THIS module realm. Its initial update advances
  // the original module's default RNG. No cross-process clock claim is made.
  competitor=owner.create(createTraffic,{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>[
    {c:'s',pts:[[-100,72],[0,72],[100,72]],traffic:{lanes:4}},
    {c:'s',pts:[[0,-28],[0,72],[0,172]],traffic:{lanes:4}},
  ]});
  const steps=process.env.NX77_COMPETE==='1'?4:1;
  for(let i=0;i<steps;i++)competitor.traffic.update(.05,i*.05,{x:-60,z:80,y:100});
  const mats=new Set(competitor.scene.children.filter(o=>o.name!=='traffic_shadow').map(o=>o.material));
  for(const mat of mats)mat.addEventListener('dispose',()=>sharedDisposed++);
  trace('ready',{schedule:process.env.NX77_COMPETE==='1'?'contended':'regression',steps,clock:trafficNow(),seed:'0x5eed1234',population:competitor.traffic.agents.reduce((o,a)=>(o[a.type]=(o[a.type]||0)+1,o),{}),meshes:competitor.scene.children.length});
}

after(()=>{for(const fn of cleanups.reverse())fn();trace('competitor-closed',{children:competitor?.scene.children.length,sharedDisposed});});
export default function consumerTest(name,body){
  test(name,async t=>{
    ready();const number=index++;
    const networkView=name.startsWith('actual central road network,');
    const inject=process.env.NX77_TARGET==='traffic16_sim'?networkView:number===0;
    const fault=inject?process.env.NX77_FAULT:null;
    trace('consumer-start',{name,number,fault:fault||null,clock:trafficNow(),seed:'0x5eed1234'});
    if(fault==='resource_kill'){
      assert.ok(process.env.NODE_TEST_CONTEXT,'the resource fault must run inside the owned test worker');
      trace('fault-fired',{name,number,fault});
      // Kill this scenario's runner, leaving a stopped worker for its owner to
      // reap. Both are in runProcess's private process group.
      process.kill(process.ppid,'SIGKILL');process.kill(process.pid,'SIGSTOP');
    }
    const scenes=new Set(),geometries=new Map(),shadows=new Map(),add=Scene.prototype.add,ok=assert.ok;
    const restore=()=>{assert.ok=ok;Scene.prototype.add=add;};
    t.after(restore);
    const kitBefore=KIT_U.uKitTime.value;
    const injected=new assert.AssertionError({message:`NX77 injected ${fault} at real consumer boundary`});
    let fired=false;
    Scene.prototype.add=function(...objects){
      const result=add.apply(this,objects);
      if(this!==competitor.scene){
        scenes.add(this);
        for(const object of objects){
          if(object.geometry&&!geometries.has(object.geometry)){geometries.set(object.geometry,0);object.geometry.addEventListener('dispose',()=>geometries.set(object.geometry,geometries.get(object.geometry)+1));}
          if(object.name==='traffic_shadow'&&!shadows.has(object.material)){shadows.set(object.material,0);object.material.addEventListener('dispose',()=>shadows.set(object.material,shadows.get(object.material)+1));}
        }
      }
      if(fault==='allocation'&&!fired&&this!==competitor.scene){fired=true;throw injected;}
      return result;
    };
    if(fault==='assertion')assert.ok=function(...args){ok(...args);if(!fired){fired=true;throw injected;}};
    try{
      if(fault){await assert.rejects(async()=>body(t),error=>error===injected);assert.equal(fired,true);}
      else await body(t);
    }finally{restore();}
    // Registered after the consumer's own hooks: a thrown assertion is expected
    // by this test, but cleanup failures remain ordinary failing assertions.
    const outcome=[...scenes].map(scene=>scene.children.map(object=>{
      const values=object.instanceMatrix?.data?.array||object.instanceMatrix?.array;
      return {name:object.name,count:object.count,matrices:values?createHash('sha256').update(new Uint8Array(values.buffer,values.byteOffset,values.byteLength)).digest('hex'):null};
    }));
    t.after(()=>{
      const state={name,number,fault:fault||null,fired,clock:trafficNow(),kitBefore,kitAfter:KIT_U.uKitTime.value,
        outcome,geometryDisposals:[...geometries.values()],shadowDisposals:[...shadows.values()],sceneChildren:[...scenes].map(s=>s.children.length),competitorChildren:competitor.scene.children.length,sharedDisposed};
      trace('consumer-cleanup',state);
      assert.equal(state.clock,17,'the real consumer must restore the competing fixture clock');
      assert.equal(state.kitAfter,kitBefore,'the real consumer must restore the shared shader time');
      assert.deepEqual(state.sceneChildren,state.sceneChildren.map(()=>0),'all owned scene objects must detach, even on a thrown assertion/allocation');
      assert.ok(state.geometryDisposals.every(n=>n===1),'each owned geometry wrapper must be released exactly once');
      assert.ok(state.shadowDisposals.every(n=>n===1),'each owned shadow material must be released exactly once');
      assert.ok(state.competitorChildren>0,'cleanup must preserve the competing fixture');
      assert.equal(sharedDisposed,0,'cleanup must preserve shared kit materials');
    });
  });
}
