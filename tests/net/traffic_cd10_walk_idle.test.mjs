import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('NPC4 receives zero speed and idle state for a waiting traffic walker',()=>{
 const source=fs.readFileSync(new URL('../../js/npc4.js',import.meta.url),'utf8');
 const start=source.indexOf('  function updateTrafficWalkers('),end=source.indexOf('\n  function update(dt,',start);
 const run=new Function(`const enabled=true,trafficWalkers=new Map(),walkerReserve=1,tier=1,budget={near:2,mid:2,far:2},root={};
 const stats={near:0,mid:0,far:0,total:0},roles=[{base:'P1'}],sessionFallback=false;
 const chooseLOD=()=> 'near',releaseActor=()=>{},renderMeshyActor=a=>{globalThis.__cd10Actor={speed:a.speed,walking:a.walking,state:a.state};return true;};
 ${source.slice(start,end)}return updateTrafficWalkers;`)();
 const a={type:'walk',x:0,z:0,y:2,h:0,audioId:0,v:0,walkV:1.25};
 try{run([a],{x:0,z:0},.05,0,{x:0,z:0});assert.deepEqual(globalThis.__cd10Actor,{speed:0,walking:false,state:'BREAK'});
 a.v=1.1;run([a],{x:0,z:0},.05,0,{x:0,z:0});assert.deepEqual(globalThis.__cd10Actor,{speed:1.1,walking:true,state:'COMMUTE'});}
 finally{delete globalThis.__cd10Actor;}
});
