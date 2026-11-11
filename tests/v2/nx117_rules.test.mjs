import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextStreetNews} from '../../js/npc80/street_news.js';
import {relLevel} from '../../js/shared/v2/npc80/rel.js';
import {streetScheduleForDay} from '../../js/shared/v2/world/street.js';
import {read} from './fixtures/g12_content.mjs';
import {instant} from './fixtures/nx117/context.mjs';
import {newsWithSchedule} from './fixtures/nx117/schedule_probe.mjs';

const tables=Object.fromEntries(['events','world_v2'].map(name=>[name,read('content/v2/'+name+'.json')]));
const input={tables,record:{zone:'K3'},level:'quen',nowMs:instant(2,18)};
const news=changes=>nextStreetNews({...input,...changes});

for(const points of [0,20,59,60,61,139,140,259,260,500])test(`NX117 shared tinPho gate at ${points} points`,()=>{
  const result=news({level:relLevel(points)});
  if(points<60)assert.equal(result,null);
  else{assert.equal(result.id,'k3.2.1');assert.equal(result.title.vi,'Xe chết máy giữa đường');assert.equal(result.title.en,'Vehicle breakdown');}
});

test('NX117 earliest future occurrence uses the real G15 schedule and exact authored title only',()=>{
  const before=JSON.stringify(tables),result=news();
  const authored=tables.events.rows.find(r=>r.id==='xe_chet_may').title;
  assert.deepEqual(result.title,authored);assert.equal(result.startHour,20);assert.equal(result.gameDay,2);assert.equal(result.day,2);
  assert.equal(result.zone,'K3');assert.equal(result.id,streetScheduleForDay(tables,'K3',2)[1].id);
  assert.ok(Object.isFrozen(result));assert.ok(Object.isFrozen(result.title));
  assert.equal(JSON.stringify(tables),before,'borrowed tables remain unchanged');
  const changed=structuredClone(tables);changed.events.variants=[{typeId:'xe_chet_may',lead:{vi:'Không dùng {hours}',en:'Never use {hours}'}}];
  changed.world_copy={variants:[{typeId:'xe_chet_may',lead:{vi:'Không dùng nội dung này',en:'Do not use this lead'}}]};
  assert.deepEqual(news({tables:changed}).title,authored);
});

for(const [day,hour,id]of [[0,0,'k3.0.0'],[0,12,'k3.1.0'],[0,15,'k3.1.0'],[0,23.25,'k3.1.0'],[1,0,'k3.2.0'],[2,21,'k3.3.0'],[2,23.25,'k3.3.0'],[3,0,'k3.4.0']])test(`NX117 active/ended exclusion and +24 rollover at day ${day} hour ${hour}`,()=>{
  const result=news({nowMs:Math.floor(instant(day,hour))});
  assert.equal(result.id,id);assert.equal(result.day,day);
});

test('NX117 exact start is excluded while the preceding millisecond remains future',()=>{
  const at=instant(0,12);assert.ok(Number.isSafeInteger(at));
  assert.equal(news({nowMs:at-1}).id,'k3.0.0');
  assert.equal(news({nowMs:at}).id,'k3.1.0');
});

for(const nowMs of [undefined,null,NaN,Infinity,-Infinity,-1,'1793552400000',instant(2,18)+.5,8e15,Number.MAX_SAFE_INTEGER])test(`NX117 unavailable or invalid time ${String(nowMs)}`,()=>assert.equal(news({nowMs}),null));
for(const zone of [undefined,null,'','K0','K9','k3',3,{},['K3']])test(`NX117 invalid zone ${JSON.stringify(zone)}`,()=>assert.equal(news({record:{zone}}),null));
for(const level of [undefined,null,'','Quen','unknown',60])test(`NX117 invalid level ${String(level)}`,()=>assert.equal(news({level}),null));

test('NX117 missing/invalid schedules and no zone affinity produce no news',()=>{
  assert.equal(nextStreetNews(),null);assert.equal(nextStreetNews(null),null);assert.equal(news({record:null}),null);
  for(const value of [undefined,null,{},[],{events:tables.events},{world_v2:tables.world_v2}])assert.equal(news({tables:value}),null);
  for(const edit of [t=>{t.world_v2.streetSeed='invalid';},t=>{t.events.rows=[];},t=>{t.events.rows.push(structuredClone(t.events.rows[0]));},t=>{t.events.rows.forEach(r=>{r.zoneWeights.K3=0;});},t=>{t.events.rows[0].durationGameHours=[1,4];}]){
    const next=structuredClone(tables);edit(next);assert.equal(news({tables:next}),null);
  }
});

for(const value of [undefined,null,'','  ',42,{}])test(`NX117 malformed VI/EN title ${JSON.stringify(value)} supplies no row`,()=>{
  for(const lang of ['vi','en']){
    const next=structuredClone(tables);next.events.rows.find(r=>r.id==='xe_chet_may').title[lang]=value;
    assert.equal(news({tables:next}),null);
  }
});

test('NX117 plain title copy retains malicious strings and ignores unrelated fields',()=>{
  const next=structuredClone(tables),title={vi:'<img src=x onerror=alert(1)> & phố',en:'<script>bad()</script> & street'};
  next.events.rows.find(r=>r.id==='xe_chet_may').title={...title,other:'unrelated'};
  assert.deepEqual(news({tables:next}).title,title);
});

test('NX117 deterministic ID tie-break is independent of schedule order',async()=>{
  const a={id:'a-occurrence',type:'mua_rao',zone:'K3',gameDay:2,startHour:20,endHour:21};
  const z={...a,id:'z-occurrence',type:'xe_chet_may'};
  for(const rows of [[z,a],[a,z]]){
    const select=await newsWithSchedule({2:rows,3:[]});
    assert.equal(select(input).id,a.id);assert.deepEqual(select(input).title,tables.events.rows.find(r=>r.id===a.type).title);
  }
});

test('NX117 empty schedules, unknown event type and malformed occurrences fail closed',async()=>{
  const valid={id:'a',type:'mua_rao',zone:'K3',gameDay:2,startHour:20,endHour:21};
  for(const days of [{2:[],3:[]},{2:{ok:false,code:'unavailable'},3:[]},{2:[{...valid,type:'unknown'}],3:[]},
    ...[null,{...valid,id:''},{...valid,zone:'K4'},{...valid,gameDay:3},{...valid,startHour:null},{...valid,startHour:24},{...valid,endHour:20},{...valid,endHour:25}].map(row=>({2:[row],3:[]}))]){
    assert.equal((await newsWithSchedule(days))(input),null);
  }
});

test('NX117 pure module imports shared code only and accepts no mode-specific inputs',()=>{
  const source=readFileSync(new URL('../../js/npc80/street_news.js',import.meta.url),'utf8');
  const imports=[...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(m=>m[1]);
  assert.ok(imports.length>0);assert.ok(imports.every(p=>p.startsWith('../shared/')));
  assert.deepEqual(news({online:true,epoch:'same'}),news({online:false,epoch:'same'}));
});
