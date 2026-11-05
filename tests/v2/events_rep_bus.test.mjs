import test from 'node:test';
import assert from 'node:assert/strict';
import {zoneEventsForDay,activeEvents,eventModifiers,validateStreetEvent} from '../../js/shared/v2/events.js';
import {BOARDS,WEEKLY_CUPS,jobBoardScore,shopBoardCount,voteAllowed,cupForDay,cupReward,weekKey,CUP_REWARD_SCHEMA} from '../../js/shared/v2/rep.js';
import {BUS_EVENTS,validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S,vnWeekday} from '../../js/shared/v2/clock.js';
import {shiftPay} from '../../js/shared/v2/econ.js';
import {CLUB_BRACKETS} from '../../js/shared/club_tournament.js';
import {loadTables} from './harness.mjs';
const tables={...loadTables(),...loadTables(undefined,['events'])};
test('street schedule agrees online and solo across seeds, zones, days, intervals and active boundaries',()=>{
 const signatures=new Set();
 for(let seed=0;seed<12;seed++)for(let d=0;d<20;d++)for(let z=1;z<=8;z++){
  const zone=`K${z}`,events=zoneEventsForDay(tables.events,zone,d,seed);assert.deepEqual(events,zoneEventsForDay(tables.events,zone,d,seed));assert.ok(events.length>=1&&events.length<=2);signatures.add(JSON.stringify(events));
  for(const [i,e]of events.entries()){assert.ok(e.durationGameHours>=1&&e.durationGameHours<=3);assert.equal(e.endHour-e.startHour,e.durationGameHours);assert.ok(e.startHour>=0&&e.endHour<=24);if(i)assert.ok(events[i-1].endHour<=e.startHour);assert.ok(tables.events.rows.find(r=>r.id===e.type).zoneWeights[zone]>0);
   const mid=V2_CLOCK_EPOCH_MS+Math.round((d+(e.startHour+.5)/24)*GAME_DAY_S*1000);assert.ok(activeEvents(tables.events,zone,mid,seed).some(x=>x.id===e.id));
  }
 }
 assert.ok(signatures.size>1000);assert.equal(zoneEventsForDay(tables.events,'K9',0,1).ok,false);assert.equal(validateStreetEvent({}).ok,false);
 assert.ok(Array.isArray(zoneEventsForDay(tables.events,'K1',-1,1)));
 assert.deepEqual(activeEvents(tables.events,'K1',V2_CLOCK_EPOCH_MS-1000,1),zoneEventsForDay(tables.events,'K1',-1,1).filter(e=>e.startHour<=24-24/GAME_DAY_S&&24-24/GAME_DAY_S<e.endHour));
});
test('event, hour and weather bonuses share the real additive shiftPay cap',()=>{
 const modifiers=eventModifiers(tables.events,[{id:'k6.0.0',type:'tau_vao'},{id:'k6.0.0',type:'tau_vao'}],'boc_xep');assert.deepEqual(modifiers,[.2]);
 const args={rank:'hoc_viec',seconds:600,quality:1,dailyCap:tables.economy.dailyCaps.first};const capped=shiftPay(tables.economy,{...args,modifiers:[...modifiers,.1,.25]});assert.equal(capped,43875);assert.equal(capped,shiftPay(tables.economy,{...args,modifiers:[.35]}));
 assert.equal(eventModifiers(tables.events,[{id:'bad',type:'missing'}],'boc_xep').ok,false);
});
test('five reputation boards and nonfinancial cup rewards; job score excludes abnormal shifts',()=>{
 assert.equal(BOARDS.length,5);assert.equal(new Set(BOARDS.map(b=>b.id)).size,5);
 function noFinancialKeys(o){if(!o||typeof o!=='object')return;for(const [k,v]of Object.entries(o)){assert.doesNotMatch(k,/money|wallet/i);noFinancialKeys(v);}}
 noFinancialKeys(BOARDS);noFinancialKeys(WEEKLY_CUPS);noFinancialKeys(CUP_REWARD_SCHEMA);
 const shifts=Array.from({length:25},(_,i)=>({valid:true,quality:i<5?.8:1.1}));shifts.push({valid:true,quality:1.25,abnormal:true},{valid:false,quality:1.25},{valid:true,quality:1.25,flags:['too_fast']});
 const score=jobBoardScore(shifts);assert.equal(score.shiftCount,25);assert.equal(score.sampleCount,20);assert.ok(Math.abs(score.meanQuality-1.1)<1e-12);assert.deepEqual(jobBoardScore([]),{meanQuality:0,shiftCount:0,sampleCount:0});
 const strongest=BOARDS.find(b=>b.id==='strongest_club');assert.equal(strongest.reset,false);assert.equal(strongest.formWeeks,4);assert.equal(strongest.decorationSeasonWeeks,2);
});
test('shop real customers, quality, receipt deduplication and home vote limits',()=>{
 const week='2026-11-02',visit=(id,extra={})=>({id,weekKey:week,kind:'player',customerId:'a',ownerId:'owner',quality:1,trust:1,sameDevice:false,...extra});
 const rows=[visit('1'),visit('2'),visit('3'),visit('1'),visit('4',{customerId:'b',trust:0}),visit('5',{customerId:'owner'}),visit('6',{customerId:'c',sameDevice:true}),visit('7',{kind:'npc',quality:1.25}),visit('8',{weekKey:'2026-10-26'})];
 assert.deepEqual(shopBoardCount(rows,{weekKey:week}),{customers:3,weighted:3.25,players:2,npcs:1});
 let votes=[];for(let i=0;i<3;i++){assert.equal(voteAllowed(votes,'a','b',week,{trust:1,sameDevice:false}),true);votes.push({voter:'a',target:'b',weekKey:week});}assert.equal(voteAllowed(votes,'a','b',week,{trust:1,sameDevice:false}),false);
 for(const args of [['a','a',{trust:1,sameDevice:false}],['a','b',{trust:0,sameDevice:false}],['a','b',{trust:1,sameDevice:true}]])assert.equal(voteAllowed([],args[0],args[1],week,args[2]),false);
 assert.ok(voteAllowed(votes,'a','b','2026-11-09',{trust:1,sameDevice:false}));
});
test('weekly cup weekdays, existing talent divisions, Google link and VN Monday boundary',()=>{
 assert.deepEqual(Array.from({length:7},(_,d)=>cupForDay(WEEKLY_CUPS,d).kind),['delivery_relay','job','job','fishing','fishing','chess','chess']);
 assert.equal(cupForDay(WEEKLY_CUPS,3).fishCount,3);assert.equal(cupForDay(WEEKLY_CUPS,0).legs,4);assert.equal(WEEKLY_CUPS.googleLinkRequired,true);assert.equal(WEEKLY_CUPS.closedCircuitSeparate,true);
 assert.deepEqual(WEEKLY_CUPS.divisions.map(r=>[r.id,r.title.vi]),CLUB_BRACKETS.map(r=>r.slice(0,2)));
 for(const kind of ['job','fishing','chess','delivery_relay'])assert.deepEqual(Object.keys(cupReward(WEEKLY_CUPS,kind)),['decoration','title','reputationPoints']);
 assert.equal(cupReward({rewards:{job:{decoration:null,title:null,reputationPoints:25,money:1}}},'job').ok,false);
 assert.equal(weekKey(Date.UTC(2026,10,8,16,59,59,999)),'2026-11-02');assert.equal(weekKey(Date.UTC(2026,10,8,17)),'2026-11-09');assert.equal(vnWeekday(Date.UTC(2026,10,8,17)),1);
});
test('every bus sample validates; unknown, malformed, extra text and invalid values never throw',()=>{
 for(const [kind,row]of Object.entries(BUS_EVENTS)){assert.match(kind,/^[a-z0-9]+(\.[a-z0-9_]+)+$/);assert.equal(validateBusEvent(kind,row.sample),true,kind);
  for(const key of Object.keys(row.fields)){const missing={...row.sample};delete missing[key];assert.equal(validateBusEvent(kind,missing).ok,false,`${kind}.${key}`);}
  assert.equal(validateBusEvent(kind,{...row.sample,chat:'hello'}).ok,false);
 }
 for(const [kind,payload]of [['unknown.kind',{}],[null,null],['v2.shift.done',{}],['v2.till.filled',{accountId:'a',shopId:'s',amount:NaN}],['v2.street.start',{...BUS_EVENTS['v2.street.start'].sample,endHour:25}]]){let result;assert.doesNotThrow(()=>result=validateBusEvent(kind,payload));assert.equal(result.ok,false);}
});
