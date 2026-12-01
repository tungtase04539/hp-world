import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('traffic vehicles share one V8 property layout before and after junction admission',()=>{
 const code=String.raw`
 import {Scene} from 'three';
 import {createTraffic} from './js/traffic.js';
 import {setTrafficClock} from './js/traffic_rules.js';
 const fast=new Function('a','return %HasFastProperties(a);');
 const sameMap=new Function('a','b','return %HaveSameMap(a,b);');
 const roads=[{c:'s',pts:[[-100,72],[0,72],[100,72]]},{c:'s',pts:[[0,-28],[0,72],[0,172]]}];
 const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});
 let now=0;setTrafficClock(()=>now*1000);
 for(let f=0;f<600;f++){now=f*.05;t.update(.05,now,{x:-5,z:72,y:100});}
 const vehicles=t.agents.filter(a=>a.type!=='walk');
 const admitted=vehicles.filter(a=>a.controlMovement);
 const layouts=[];for(const a of vehicles)if(!layouts.some(b=>sameMap(a,b)))layouts.push(a);
 console.log(JSON.stringify({vehicles:vehicles.length,admitted:admitted.length,
 layouts:layouts.length,
 slow:vehicles.filter(a=>!fast(a)).map(a=>({id:a.audioId,keys:Object.keys(a)}))}));
 `;
 const r=spawnSync(process.execPath,['--max-old-space-size=512','--allow-natives-syntax','--import','./tests/net/register.mjs','--input-type=module','-e',code],{encoding:'utf8'});
 assert.equal(r.status,0,r.stdout+r.stderr);
 const data=JSON.parse(r.stdout.trim().split('\n').at(-1));
 assert.ok(data.vehicles>0);assert.ok(data.admitted>0,'exercise the fields set by admission');
 assert.deepEqual(data.slow,[]);
 assert.equal(data.layouts,1,'admission should not introduce a second hot property layout');
});
