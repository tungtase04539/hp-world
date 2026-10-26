import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
test('single traffic controller extends resident roads and immediately removes unloaded actors',()=>{
 let loaded=true,revision=0;
 const core={id:1,c:'s',pts:[[-200,72],[200,72]],w:10,sw:3};
 const extra={id:2,c:'s',pts:[[2000,0],[2000,400]],w:10,sw:3};
 const scene=new Scene(),traffic=createTraffic(scene,{groundHeight:()=>2,footSurfaceY:()=>2.25,trafficRoads:()=>[core]},
  {residentRoads:()=>loaded?[core,extra]:[core],roadRevision:()=>revision,
   canOccupy:(x,z)=>Math.hypot(x,z)<1600||loaded});
 const meshes=scene.children.slice();
 let disposed=0;for(const o of meshes)o.geometry?.addEventListener('dispose',()=>disposed++);
 traffic.update(.05,0,{x:2000,z:200,y:100});
 assert(traffic.agents.some(a=>a.type==='bike'&&a.x>1900));
 assert(traffic.agents.some(a=>a.type==='walk'&&a.x>1900));
 assert(traffic.graph.edges.some(e=>e.osmId===2));
 loaded=false;revision++;
 traffic.update(.05,1,{x:2000,z:200,y:100});
 assert(traffic.agents.every(a=>Math.hypot(a.x,a.z)<1600));
 assert(!traffic.graph.edges.some(e=>e.osmId===2));
 assert.deepEqual(scene.children,meshes);assert.equal(disposed,0);
 assert.equal(traffic.check().outside,0);
});
