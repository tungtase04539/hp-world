import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { guidePlugin, guideCards } from '../../js/shared/v2/jobs/service/guide.js';
import { tourSim } from '../../js/shared/v2/jobs/service/tour_sim.js';
import { SERVICE_DESIGN, TOUR_ENTRIES } from '../../js/shared/v2/jobs/service/design.js';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables, runTask, replayLog } from './harness.mjs';

const tables=loadTables(),rows=JSON.parse(fs.readFileSync(new URL('./fixtures/g6c_prose.json',import.meta.url))).rows;
export const guideContext=()=>({gameHour:12,soUnlocked:TOUR_ENTRIES.map(e=>e.id),prose:{get:id=>structuredClone(rows[id]??null)}});
export function guideEvents(task,grade='perfect') {
  const out=[],add=(kind,payload,atMs,scheduledMs)=>out.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
  for(const stop of task.stops) {
    const p={stop:stop.i,role:task.role};
    add('walk_start',{...p,stimulusId:stop.walk.id,pace:'normal'},stop.walk.startAtMs,stop.walk.scheduledMs);
    add('walk_end',{...p,stimulusId:stop.walk.id},stop.walk.endAtMs,stop.walk.startAtMs);
    if(grade!=='sloppy')add('gather',{...p,stimulusId:stop.gather.id},stop.gather.targetAtMs+(grade==='good'?task.tuning.goodGatherDelayMs:0),stop.gather.scheduledMs);
    if(stop.story&&grade!=='sloppy') {
      const card=grade==='good'?stop.story.cards.find(c=>c.zone===stop.zone&&!c.taggedStop):stop.story.cards.find(c=>c.taggedStop);
      add('story',{...p,stimulusId:stop.story.id,id:(card??stop.story.cards[0]).id},stop.story.targetAtMs,stop.story.scheduledMs);
    }
    if(stop.question&&grade!=='sloppy')add('answer',{...p,stimulusId:stop.question.id,id:grade==='perfect'?stop.question.correctId:stop.question.choices.find(c=>c.id!==stop.question.correctId)?.id??stop.question.correctId},stop.question.targetAtMs,stop.question.scheduledMs);
    add('stop_done',{...p,stimulusId:stop.done.id},stop.done.targetAtMs,stop.done.scheduledMs);
  }
  return out;
}

test('G6c guide ranks use G6a tourStops, 3/5 stops, night/food variants and bounded route schedules',()=>{
  assert.equal(definePlugin(guidePlugin).id,'huong_dan');
  for(const rank of ['hoc_viec','tho','tho_ca','chu']) {
    const t=guidePlugin.makeTask('guide:ranks',rank,guideContext());assert.equal(t.kind,'service_task');
    assert.equal(t.stops.length,rank==='hoc_viec'?3:5);assert.ok(t.stops.every(s=>SERVICE_DESIGN.tourStops.some(x=>x.id===s.id)));
    assert.ok(t.durationMs>=240000&&t.durationMs<=480000);assert.ok(guidePlugin.minDurationS(t)>=240);
    assert.ok(t.tourists.length>=4&&t.tourists.length<=12);assert.ok(Object.isFrozen(t.sim.cues[0]));
    assert.deepEqual(t,guidePlugin.makeTask('guide:ranks',rank,guideContext()));
  }
  assert.equal(guidePlugin.makeTask(1,'tho_ca',{...guideContext(),gameHour:23}).variant,'night');
  assert.equal(guidePlugin.makeTask(1,'tho_ca',guideContext()).variant,'am_thuc');
  assert.equal(guidePlugin.makeTask(1,'chu',{...guideContext(),gameHour:23}).variant,'night');
  const design=structuredClone(SERVICE_DESIGN);for(let i=0;i<design.landmarks.length;i++)design.landmarks[i].x=i*100000;
  assert.equal(guidePlugin.makeTask(2,'tho',{...guideContext(),design}).code,'route_too_long');
  assert.equal(guidePlugin.makeTask(1,'bad').ok,false);
});

test('G6c offered cards are a frozen <=3 subset; empty unlock omits stories AND dependent questions',()=>{
  const unlocked=['so.stories.cc01','so.cong_trinh.ct02'];
  const cards=guideCards(SERVICE_DESIGN.tourStops[0],unlocked,'subset');
  assert.ok(cards.length<=3&&cards.every(c=>unlocked.includes(c.id)));assert.ok(Object.isFrozen(cards));
  const ctx={...guideContext(),soUnlocked:[]},t=guidePlugin.makeTask('empty','hoc_viec',ctx);
  assert.ok(t.stops.every(s=>!s.story&&!s.question));
  assert.equal(scoreLog(tables.jobs,guidePlugin,guideEvents(t),t).valid,true);
  assert.equal(scoreLog(tables.jobs,guidePlugin,guideEvents(t),t).quality,t.grades.perfect);
  const first=guidePlugin.makeTask(72,'tho',guideContext()),snapshot=structuredClone(first);
  const changed=guideContext();changed.soUnlocked=[];guidePlugin.makeTask(72,'tho',changed);assert.deepEqual(first,snapshot);
});

test('G6c each question and correct answer come from SAME offered unlocked authored guideFact',()=>{
  const t=guidePlugin.makeTask('guide:facts','hoc_viec',guideContext());let count=0;
  for(const s of t.stops)if(s.question){count++;const q=s.question;assert.ok(s.story.cards.some(c=>c.id===q.entryId));assert.equal(q.correctId,q.entryId);assert.deepEqual(q.choices.find(c=>c.id===q.correctId).fact,rows[q.entryId].guideFact);assert.deepEqual(q.title,rows[q.entryId].title);assert.ok(q.choices.every(c=>s.story.cards.some(x=>x.id===c.id)));}
  assert.ok(count>0);
});

test('G6c guide perfect/good/sloppy G0 runTask replay quality and missing beats retain weight',()=>{
  for(const [grade,want] of [['perfect',1.25],['good',1],['sloppy',.8]]) {
    const ctx=guideContext();ctx.soUnlocked=TOUR_ENTRIES.filter(e=>e.id.startsWith('so.cong_trinh')).map(e=>e.id);
    const r=runTask(tables,guidePlugin,{seed:'guide:quality',rank:'hoc_viec',ctx,makeEvents:t=>guideEvents(t,grade)});
    assert.equal(r.score.valid,true,JSON.stringify(r.score));assert.ok(Math.abs(r.score.quality-want)<=.03,`${grade} ${JSON.stringify(r.score)}`);
    assert.deepEqual(r.score,replayLog(tables,guidePlugin,r.task,r.events));assert.ok(r.events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
    if(grade==='sloppy')assert.equal(r.events.some(e=>e.kind==='story'),false);
  }
});

test('G6c guide invalid cards/roles/stimuli/order/duplicates/teleport and reaction/bot claims fail',()=>{
  const t=guidePlugin.makeTask('guide:reject','hoc_viec',guideContext()),base=guideEvents(t);
  const outside=TOUR_ENTRIES.find(row=>!t.stops[0].story.cards.some(c=>c.id===row.id)).id;
  for(const mutation of [e=>e.find(x=>x.kind==='story').payload.id=outside,e=>e[0].payload.role='tho_anh',e=>e[0].payload.stimulusId='forged',e=>e[0].payload.stop=1,e=>e[0].reactionMs=119,e=>e[2].reactionMs+=t.stimulusToleranceMs+1,e=>e[1].atMs=e[0].atMs+1,e=>e[1].payload.count=12,e=>e.splice(2,0,{...e[1],atMs:e[1].atMs+1}),e=>e.pop()]) {
    const e=structuredClone(base);mutation(e);assert.notEqual(scoreLog(tables.jobs,guidePlugin,e,t).valid,true,String(mutation));
  }
  assert.equal(guidePlugin.score(base,{kind:'tour_photo',guide:t}).valid,false);
  const dropped=base.filter(e=>e.kind!=='story'&&e.kind!=='answer');assert.ok(guidePlugin.score(dropped,t).quality<guidePlugin.score(base,t).quality);
});

test('G6c tourSim deterministic render/scorer schedule, cohesion ring and lost >=20s outside25m',()=>{
  const task=guidePlugin.makeTask('sim:shared','tho',guideContext()),events=guideEvents(task);
  const a=tourSim(task,events,task.durationMs),b=tourSim(structuredClone(task),structuredClone(events),task.durationMs);
  assert.deepEqual(a,b);assert.deepEqual(a.scheduledCues,task.sim.cues);assert.equal(a.tourists.length,task.tourists.length);assert.ok(Object.isFrozen(a));
  const probe=structuredClone(task);probe.sim.cues=[{id:'stuck',touristId:probe.tourists[0].id,scheduledMs:0,pauseMs:100000}];
  const end=probe.stops[1].walk.endAtMs;const snap=tourSim(probe,events,end+20000);
  assert.ok(snap.lostIds.includes(probe.tourists[0].id));
  const altered=structuredClone(task);altered.parameters.ring.radiusM=.01;
  assert.notDeepEqual(tourSim(task,events,task.stops[1].walk.startAtMs+6000),tourSim(altered,events,task.stops[1].walk.startAtMs+6000));
});

test('G6c guide changed cloned design tolerance changes grades and task is pure/frozen',()=>{
  const base=guidePlugin.makeTask(61,'hoc_viec',{...guideContext(),soUnlocked:[]}),e=guideEvents(base);
  const d=structuredClone(SERVICE_DESIGN);d.rows.find(r=>r.id==='huong_dan').beats.find(b=>b.id==='gather').tolerances.perfect.predicates.find(p=>p.metric==='gatherMs').value=1;
  const changed=guidePlugin.makeTask(61,'hoc_viec',{...guideContext(),soUnlocked:[],design:d});
  assert.ok(guidePlugin.score(e,base).quality>guidePlugin.score(guideEvents(changed),changed).quality);
});

test('G6c guide exact 8s gather, 25m/20s loss boundaries and zero-jitter G0 gate',()=>{
  const t=guidePlugin.makeTask('edges:tour','hoc_viec',{gameHour:12,soUnlocked:[]});
  for(const [delay,want] of [[8000,1.25],[8001,1]]) {
    const e=guideEvents(t);for(const a of e)if(a.kind==='gather'){a.atMs=t.stops[a.payload.stop].gather.scheduledMs+delay;a.reactionMs=delay;}
    const r=scoreLog(tables.jobs,guidePlugin,e,t);assert.equal(r.valid,true,JSON.stringify(r));assert.equal(r.quality,want);
  }
  const probe=structuredClone(t);probe.origin={x:0,y:0,z:0};
  probe.tourists.forEach((p,i)=>{p.position={x:i===0?25:0,y:1,z:0};p.offset={x:0,z:0};});
  probe.sim.cues=probe.tourists.map(p=>({id:`hold:${p.id}`,touristId:p.id,scheduledMs:0,pauseMs:100000}));
  assert.deepEqual(tourSim(probe,[],20000).lostIds,[]);
  probe.tourists[0].position.x=25.001;
  assert.deepEqual(tourSim(probe,[],19999).lostIds,[]);assert.deepEqual(tourSim(probe,[],20000).lostIds,[probe.tourists[0].id]);
  const e=guideEvents(t),interval=Math.floor(t.durationMs/(e.length-1));e.forEach((a,i)=>{a.atMs=1000+i*interval;a.reactionMs=500;});
  assert.ok(scoreLog(tables.jobs,guidePlugin,e,t).flags.includes('zero_jitter'));
});

test('G6c am_thuc variant snapshots only unlocked authored tasting cards; empty/locked foods add no beat',()=>{
  const food='so.am_thuc.mon01',ctx={...guideContext(),soUnlocked:[...guideContext().soUnlocked,food]};
  const t=guidePlugin.makeTask('tour:food','tho_ca',ctx),stops=t.stops.filter(s=>s.tasting);
  assert.ok(stops.length>0);assert.ok(stops.every(s=>s.tasting.cards.length<=3&&s.tasting.cards.every(c=>c.id===food&&c.zone===s.zone)));
  for(const s of stops)assert.deepEqual(s.tasting.cards[0].title,rows[food].title);
  const e=guideEvents(t);for(const s of stops)e.push({atMs:s.tasting.targetAtMs,reactionMs:s.tasting.targetAtMs-s.tasting.scheduledMs,kind:'taste',payload:{stop:s.i,role:t.role,stimulusId:s.tasting.id,id:food}});
  e.sort((a,b)=>a.atMs-b.atMs);const result=scoreLog(tables.jobs,guidePlugin,e,t);assert.equal(result.valid,true,JSON.stringify(result));
  const bad=structuredClone(e);bad.find(a=>a.kind==='taste').payload.id='so.am_thuc.mon02';assert.equal(guidePlugin.score(bad,t).valid,false);
  assert.ok(guidePlugin.score(e.filter(a=>a.kind!=='taste'),t).quality<result.quality);
  const locked=guidePlugin.makeTask('tour:food','tho_ca',guideContext());assert.ok(locked.stops.every(s=>!s.tasting));
  const night=guidePlugin.makeTask('tour:food','tho_ca',{...ctx,gameHour:23});assert.ok(night.stops.every(s=>!s.tasting));
});
