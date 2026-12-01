import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {npcStateAt,npcsNear} from '../../js/shared/v2/npc_schedule.js';
import {gameTime,gameHourFloat,GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {content} from './fixtures/nx74/nx74_content.mjs';
import {seededRandom} from './harness.mjs';
import {serialize,safety,RADIUS} from '../../tools/npc80_paths.mjs';
import {checkpoint} from './fixtures/nx74/nx74_control.mjs';
const time=ms=>({...gameTime(ms),hourFloat:gameHourFloat(ms)});
test('G12 two independent schedulers agree at 500 seeded instants, all 80, rain and dry, over three days',async()=>{
 await checkpoint('schedule:before-independent-schedulers');
 const independent=await import('../../js/shared/v2/npc_schedule.js?independent');
 const {records,anchors,paths}=content(),random=seededRandom(12080);
 for(let n=0;n<500;n++){
  const t=time(V2_CLOCK_EPOCH_MS+random()*3*GAME_DAY_S*1000);
  for(const record of records)for(const raining of [false,true]){
   const s=npcStateAt(record,anchors,paths,t,{raining});assert.notEqual(s.ok,false,record.id);
   assert.deepEqual(s,independent.npcStateAt(record,anchors,paths,t,{raining}));
   const later=npcStateAt(record,anchors,paths,time(V2_CLOCK_EPOCH_MS+(t.day+t.hourFloat/24)*GAME_DAY_S*1000+1000),{raining});
   assert.ok(Math.hypot(later.x-s.x,later.z-s.z)<=6+.5,record.id+' fixed-weather motion bound');
   assert.equal(s.talkable,s.activity!=='sleep');assert.equal(s.atWork,s.activity==='work');assert.equal(s.offHours,!s.atWork);
  }
 }
 assert.deepEqual(npcsNear(records,anchors,paths,time(V2_CLOCK_EPOCH_MS),NaN,0,2),[]);
 assert.equal(npcStateAt(null,null,null,{}).ok,false);
 assert.equal(npcStateAt(records[0],anchors,paths,{day:0,hourFloat:NaN}).ok,false);
 for(const options of [null,true,[],1,'rain',{raining:1}]){
  assert.equal(npcStateAt(records[0],anchors,paths,time(V2_CLOCK_EPOCH_MS),options).ok,false);
  assert.deepEqual(npcsNear(records,anchors,paths,time(V2_CLOCK_EPOCH_MS),0,0,2000,options),[]);
 }
});
test('G12 every boundary and midnight is continuous at bounded speed; subminute commute is continuous',()=>{
 const {records,anchors,paths}=content();let moving=0;
 for(const record of records)for(const raining of [false,true])for(const b of record.schedule){
  for(const h of [b.from,b.to]){
   const ms=V2_CLOCK_EPOCH_MS+h*GAME_DAY_S*1000/24;
   const a=npcStateAt(record,anchors,paths,time(ms-100),{raining}),c=npcStateAt(record,anchors,paths,time(ms+100),{raining});
   const bound=Math.max(6,...record.schedule.map((b,i)=>{const key=paths.npcBlocks[record.id][raining?'wet':'dry'][i];return paths.routes[key].length/((b.to-b.from)*GAME_DAY_S/24);}));
   assert.ok(Math.hypot(a.x-c.x,a.z-c.z)<=bound*.2+.5,`${record.id} ${h} ${raining}`);
  }
  if(b.activity==='commute'){
   const ms=V2_CLOCK_EPOCH_MS+(b.from+.5*(b.to-b.from))*GAME_DAY_S*1000/24;
   const a=npcStateAt(record,anchors,paths,time(ms),{raining}),c=npcStateAt(record,anchors,paths,time(ms+250),{raining});
   if(a.moving){moving++;assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>0);}
  }
 }
 assert.ok(moving>60);
});
test('G12 anchors, shelters and every dry/wet route pass terrain, footprint, carriageway and spacing predicates',()=>{
 const {anchors,paths}=content(),safe=safety();
 for(const p of Object.values(anchors.points)){
  assert.ok(Math.hypot(p.x,p.z)<RADIUS);assert.ok(safe.safe(p.x,p.z),JSON.stringify(p));
  if(p.shelterFor){const a=anchors.points[p.shelterFor];assert.ok(Math.hypot(p.x-a.x,p.z-a.z)<=12);assert.ok(safe.edge(p));}
 }
 const work=Object.values(anchors.npcs).map(n=>anchors.points[n.work]);
 for(let a=0;a<work.length;a++)for(let b=a+1;b<work.length;b++)assert.ok(Math.hypot(work[a].x-work[b].x,work[a].z-work[b].z)>=1.5);
 for(const route of Object.values(paths.routes)){
  assert.equal(route.cum[0],0);assert.equal(route.length,route.cum.at(-1));
  for(let i=1;i<route.points.length;i++){const [x,z]=route.points[i-1],[bx,bz]=route.points[i];assert.ok(safe.segment({x,z},{x:bx,z:bz}),route.from+'>'+route.to);}
 }
 assert.deepEqual(anchors.findings.unresolved,[]);
 assert.ok(fs.statSync(new URL('../../content/v2/npc80/paths.json',import.meta.url)).size<=600*1024);
});
test('G12 generation is byte identical twice and exactly matches both checked-in outputs',()=>{
 const a=serialize(),b=serialize();assert.deepEqual(a,b);
 for(const name of ['anchors','paths'])assert.equal(a[name],fs.readFileSync(new URL('../../content/v2/npc80/'+name+'.json',import.meta.url),'utf8'));
});
