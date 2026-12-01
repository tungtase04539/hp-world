import test from 'node:test';
import assert from 'node:assert/strict';
import { photoPlugin } from '../../js/shared/v2/jobs/service/photo.js';
import { encodeShot, decodeShot, shotMetrics } from '../../js/shared/v2/jobs/service/photo_geom.js';
import { SERVICE_DESIGN } from '../../js/shared/v2/jobs/service/design.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { definePlugin, scoreLog } from '../../js/shared/v2/jobs_api.js';
import { guidePlugin } from '../../js/shared/v2/jobs/service/guide.js';
import { loadTables, runTask, replayLog } from './harness.mjs';

const tables=loadTables();
export function photoCapture(task,grade='perfect',id='capture-1') {
  const view=structuredClone(task.view);
  if(grade==='sloppy') {view.camera.qx=0;view.camera.qy=1;view.camera.qz=0;view.camera.qw=0;}
  return {version:1,capturedAtMs:1000000,width:1600,height:900,photoId:id,blob:new Blob(['png'],{type:'image/png'}),landmarkId:task.checkinId,tags:[],...view};
}
export function photoEvents(task,grade='perfect',shots=1) {
  const log=[],add=(kind,payload,atMs,scheduledMs)=>log.push({atMs,reactionMs:atMs-scheduledMs,kind,payload});
  add('pose',{i:grade==='good'?(task.brief.poseIndex+1)%3:task.brief.poseIndex},task.poseCue.targetAtMs,task.poseCue.scheduledMs);
  if(task.brief.tripod) add('tripod',{on:1},log.at(-1).atMs+450,log.at(-1).atMs+task.actionDelayMs);
  for(let s=1;s<=shots;s++) add('shot',encodeShot(photoCapture(task,grade,`cap-${s}`),s),log.at(-1).atMs+1700+s*53,log.at(-1).atMs+task.actionDelayMs);
  add('deliver',{s:shots},task.delivery.targetAtMs,task.delivery.scheduledMs);
  return log;
}

test('G6c photo plugin/rank/offer contexts are deterministic, frozen and CHECKINS based',()=>{
  assert.equal(definePlugin(photoPlugin).id,'chup_anh');
  for(const rank of ['hoc_viec','tho','tho_ca','chu']) {
    const ctx={gameHour:rank==='hoc_viec'?12:23,weatherState:'showers'};
    const t=photoPlugin.makeTask('opaque:photo',rank,ctx);
    assert.equal(t.kind,'service_task');assert.ok(CHECKINS.some(c=>c.id===t.checkinId));assert.ok(Object.isFrozen(t.subjects[0]));
    assert.equal(t.maxShots,SERVICE_DESIGN.parameters.photoShots.maxShots);assert.deepEqual(t.zoom,SERVICE_DESIGN.parameters.photoZoom);
    assert.ok(t.durationMs>=240000&&t.durationMs<=480000);assert.ok(photoPlugin.minDurationS(t)>=240);
    if(rank==='hoc_viec')assert.equal(t.subjects.length,1);
    if(rank==='tho')assert.ok(t.subjects.length>=2&&t.subjects.length<=12);
    if(['tho_ca','chu'].includes(rank))assert.equal(t.brief.tripod,true);
    assert.deepEqual(t,photoPlugin.makeTask('opaque:photo',rank,ctx));
  }
  assert.equal(photoPlugin.makeTask(1,'hoc_viec',{gameHour:23}).code,'no_eligible_brief');
  assert.equal(photoPlugin.makeTask(1,'tho_ca',{gameHour:12,weatherState:'clear'}).code,'no_eligible_brief');
  assert.equal(photoPlugin.makeTask(1,'bad').ok,false);
  assert.equal(photoPlugin.makeTask(1,'tho',{role:'wrong'}).ok,false);
});

test('G6c photo perfect/good/sloppy 1.25/1/.8 runTask/replay through G0; time is offer-only',()=>{
  for(const [grade,quality] of [['perfect',1.25],['good',1],['sloppy',.8]]) {
    const r=runTask(tables,photoPlugin,{seed:'photo:grade',rank:'tho',ctx:{gameHour:7},makeEvents:t=>photoEvents(t,grade)});
    assert.equal(r.score.valid,true,JSON.stringify(r.score));assert.ok(Math.abs(r.score.quality-quality)<=.03);
    assert.deepEqual(r.score,replayLog(tables,photoPlugin,r.task,r.events));
    assert.equal(r.task.tolerances.good.predicates.some(p=>p.metric==='timeRow'),false);
    assert.ok(r.events.every(e=>Buffer.byteLength(JSON.stringify(e))<=256));
  }
});

test('G6c pose replay, selected delivery and five-shot limit recompute geometry from stored task',()=>{
  const t=photoPlugin.makeTask(11,'tho',{gameHour:7}),e=photoEvents(t,'perfect',5);
  assert.equal(scoreLog(tables.jobs,photoPlugin,e,t).valid,true);
  const duplicated=structuredClone(e);duplicated[2].payload.s=1;assert.equal(photoPlugin.score(duplicated,t).valid,false);
  const sixth=structuredClone(e);sixth.splice(-1,0,{...sixth.at(-2),atMs:sixth.at(-2).atMs+1000,payload:{...sixth.at(-2).payload,s:6}});assert.equal(photoPlugin.score(sixth,t).valid,false);
  const noPose=e.filter(x=>x.kind!=='pose');assert.equal(photoPlugin.score(noPose,t).valid,false);
  const claims=structuredClone(e);claims[1].payload.quality=1.25;assert.equal(photoPlugin.score(claims,t).valid,false);
  assert.equal(photoPlugin.score(e,{kind:'tour_photo',inner:t}).valid,false);
  const incomplete=e.slice(0,-1);assert.equal(photoPlugin.score(incomplete,t).valid,false);
  const backwards=structuredClone(e);backwards[1].payload.c[5]=0;backwards[1].payload.c[4]=100000;backwards[1].payload.c[6]=0;
  backwards.at(-1).payload.s=1;assert.ok(photoPlugin.score(backwards,t).quality<1.2);
});

test('G6c photo reacts to copied task/design tolerances; group fails when one real target is outside',()=>{
  const design=structuredClone(SERVICE_DESIGN);design.rows.find(r=>r.id==='chup_anh').beats[0].tolerances.perfect.predicates.find(p=>p.metric==='subjectFill').min=.59;
  const base=photoPlugin.makeTask('tolerance','tho',{gameHour:7}),changed=photoPlugin.makeTask('tolerance','tho',{gameHour:7,design});
  assert.ok(photoPlugin.score(photoEvents(base),base).quality>photoPlugin.score(photoEvents(changed),changed).quality);
  const t=structuredClone(base);t.subjects.at(-1).x+=1000;
  const shot=decodeShot(encodeShot(photoCapture(t),1));assert.equal(shotMetrics(t,shot).subjectRow,false);
  assert.equal(photoPlugin.score(photoEvents(t),t).quality,t.grades.miss);
});

test('G6c photo rejects forged reaction, bot, envelope/range/order/role, omitted delivery and overlong logs',()=>{
  const t=photoPlugin.makeTask(42,'tho',{gameHour:7}),events=photoEvents(t,'perfect',4);
  for(const change of [e=>e[0].reactionMs=119,e=>e[1].reactionMs+=t.stimulusToleranceMs+1,e=>e[1].atMs=e[0].atMs,e=>e[1].payload.c[0]=Infinity,e=>e.at(-1).payload.s=5,e=>e.push(e[0]),e=>e[0].payload.i=12,e=>e[1].payload.wh=[1,0],e=>e[0].extra=1]) {
    const e=structuredClone(events);change(e);assert.notEqual(scoreLog(tables.jobs,photoPlugin,e,t).valid,true);
  }
  const jitter=structuredClone(events),delta=t.delivery.targetAtMs/(jitter.length-1);
  for(let i=0;i<jitter.length;i++){jitter[i].atMs=1000+i*delta;jitter[i].reactionMs=i===0?1000:i===jitter.length-1?jitter[i].atMs-t.delivery.scheduledMs:delta-t.actionDelayMs;}
  assert.ok(scoreLog(tables.jobs,photoPlugin,jitter,t).flags.includes('zero_jitter'));
});

test('G6c group photo recomputes every tourist from stored shared tourSim context, never a count',()=>{
  const tourTask=guidePlugin.makeTask('photo:tour','hoc_viec',{gameHour:7,soUnlocked:[]});
  const t=photoPlugin.makeTask('photo:tour','tho',{gameHour:7,tour:{task:tourTask,actions:[]}});
  const events=photoEvents(t);assert.equal(photoPlugin.score(events,t).quality,t.grades.perfect);
  const outside=structuredClone(t),c=t.view.camera,p=outside.tour.task.tourists.at(-1).position;
  p.x+=200*(1-2*(c.qy*c.qy+c.qz*c.qz));p.z+=400*(c.qx*c.qz-c.qw*c.qy);
  assert.equal(photoPlugin.score(events,outside).quality,t.grades.miss);
  const claimed=structuredClone(events);claimed.find(e=>e.kind==='shot').payload.count=t.tour.task.tourists.length;
  assert.equal(photoPlugin.score(claimed,t).valid,false);
});
