import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';
import {createTransportPlugins} from '../../js/shared/v2/jobs/transport/index.js';
import {truckRules} from '../../js/shared/v2/jobs/transport/xe_tai.js';
import {scoreLog} from '../../js/shared/v2/jobs_api.js';

export const tables = loadTables();
export const fleetTables = {...tables, running: loadTables(undefined, ['fleet_running']).fleet_running};
export function fixture() {
  const table = structuredClone(loadTables(undefined, ['jobs_transport']).jobs_transport);
  table.roads.selectionComponent = 'main';
  table.roads.segments = [{id: 90001, oneway: 0, selectable: true, componentIds: ['main','main'], points: [[0,0],[0,4000]]}];
  const anchor = (id, z) => ({id, x: 0, z, zone: 'k1', selectable: true, name: {vi: id, en: id},
    access: {roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0}});
  table.anchors.pickups = [anchor('pickup.fixture', 0)];
  table.anchors.stops = [anchor('stop.fixture', 2000)];
  table.anchors.fronts = [100,230,420,850,1200,1700,2100,2500,3000,3500].map((z,i) => ({...anchor('f'+i,z),
    door: {x: 0,z}, address: {number: i+1, fictional: true, label: {vi: 'Phố thử', en: 'Test street'}}}));
  const port = {gate: {id: 'gate', x: 0, z: 0, h: 0},
    bays: Array.from({length: 6}, (_,i) => ({id: 'bay'+i, x: 0,z: 1998.5,h: 0,width: 3.2})),
    docks: Array.from({length: 2}, (_,i) => ({id: 'dock'+i,x: 0,z: 2000,h: 0,width: 2.6})),
    loading: {id: 'load',x: 0,z: 0,h: 0,durationS: 8}};
  // Explicit host geometry/loading fixtures, never production defaults.
  const ports = {jobs: tables.jobs, potholeRadiusM: .6, loadingDurationS: 8, port};
  return {table, ports, plugins: createTransportPlugins(table, ports),
    ctx: {position: {x: 0,z: 0}, initialObservation: {atMs: 0,x: 0,z: 0,v: 0,h: 0}, vehicle: {kind: 'bike', owned: true}, weather: {rain: false}}};
}
export function recording(task) {
  const events = [], steps = [1003,1081,947,1039];
  let at = 0, z = task.initialObservation.z, x = 0, i = 0;
  const event = (kind, atMs, payload, reactionMs = 421) => ({kind, atMs, payload, reactionMs});
  const tel = (nextZ = z, v = 0, nextX = x) => {
    const dt = steps[i++ % steps.length]; at += dt; z = nextZ; x = nextX;
    events.push(event('tel', at, {x,z,v,h: 0,...(task.trailer ? {a: 0} : {})},dt));
  };
  const rest = until => { while (at < until) tel(); };
  const beat = (kind,payload) => { events.push(event(kind,at+431,payload)); tel(); };
  function drive(target, speed, avoidHoles = false) {
    const from = z, sign = Math.sign(target-z) || 1, length = Math.abs(target-z), start = at;
    const ramp = speed/2, duration = length/speed+ramp;
    while (at < start+duration*1000) {
      const s = Math.min(duration,(at-start+steps[i%steps.length])/1000);
      const d = s<ramp ? s*s : s>duration-ramp ? length-(duration-s)**2 : speed*(s-ramp/2);
      tel(from+sign*d, sign*Math.max(0,Math.min(2*s,speed,2*(duration-s))), avoidHoles ? Math.max(0,Math.min(1,d/4,(length-d)/4)) : 0);
    }
    tel(target,0,0); tel();
  }
  rest(2000);
  if (['taxi','xe_om'].includes(task.jobId)) {
    const hand = (item,action) => beat('hand',{targetId: task.passengerId,item,action});
    if (task.jobId === 'xe_om') { hand('helmet','give'); if(task.weather.rain) hand('poncho','give'); }
    hand('passenger','board'); if(task.jobId === 'taxi') beat('meter',{on: true});
    drive(task.destination.z,task.jobId === 'taxi' ? 10 : 9,true);
    if(task.jobId === 'taxi') beat('meter',{on: false}); hand('passenger','alight'); tel();
  } else if (task.jobId === 'giao_hang') {
    const order = task.stops.map(s=>s.id);
    if (task.bulky) beat('tie',{strapId: task.rack.solutionId,action: 'tighten',order});
    for (const [index,s] of task.stops.entries()) {
      drive(s.door.z, Math.min(task.vmax*.65,8)); rest((s.windowS[0]+1)*1000);
      beat('drop',{stopId: s.id,frontId: s.frontId,...(!task.bulky && !index ? {order} : {})});
    }
  } else {
    for (const strapId of task.straps) beat('tie',{strapId,action: 'tighten'});
    if(task.slip) {
      for(const field of Object.keys(task.slip.truth)) beat('slip',{field,match: task.slip.truth[field]===task.slip.shown[field]});
      beat('stamp',{}); beat('hitch',{action: 'attach'}); rest(at+task.loading.durationS*1000+2000);
    }
    const end = task.parking.z + (task.trailer ? 1.5 : 0);
    drive(end + (task.requireReverse ? 2 : 0),6);
    if (task.requireReverse) drive(end,1);
  }
  rest(Math.max(at+2000,(task.minDurationS??0)*1000+3000));
  return events;
}
for (const id of ['xe_om','giao_hang','taxi','xe_tai']) test(`G5gcFU G1 ${id}: real route/scorer, stored task, trusted finish and bot rejection`, () => {
  const f = fixture(), p = f.plugins.find(p=>p.id===id);
  const kinds = {xe_om:'motorbike',taxi:'car',giao_hang:'bike',xe_tai:'ba_gac'};
  const task = p.makeTask(42,'hoc_viec',{...f.ctx,vehicle: {kind:kinds[id],owned:true}}), before = structuredClone(task);
  assert.equal(task.jobId,id,JSON.stringify(task));
  const log = recording(task), position = log.findLast(e=>e.kind==='tel').payload;
  const score = scoreLog(tables.jobs,p,log,task);
  assert.equal(score.valid,true,JSON.stringify(score));
  assert.equal(p.validate(log,task,{position}).ok,true);
  assert.equal(p.validate(log,task,{position:{x:position.x+31,z:position.z}}).code,'pos_mismatch');
  assert.equal(p.validate(log,task,{}).code,'trusted_position_missing');
  const bot = structuredClone(log); bot[0].reactionMs=119;
  assert.equal(scoreLog(tables.jobs,p,bot,task).valid,false);
  assert.deepEqual(task,before); assert.deepEqual(scoreLog(tables.jobs,p,structuredClone(log),structuredClone(task)),score);
});
test('G5gcFU G1 tractor finish uses REAL G5b trailer replay and rejects false articulation', () => {
  const f=fixture(),p=f.plugins.find(p=>p.id==='xe_tai');
  const task=p.makeTask(42,'tho_ca',{...f.ctx,vehicle:{kind:'container_tractor'}}),log=recording(task);
  const position=log.findLast(e=>e.kind==='tel').payload;
  assert.equal(p.validate(log,task,{position}).ok,true);
  const bad=structuredClone(log);bad.findLast(e=>e.kind==='tel').payload.a=.5;
  assert.equal(p.validate(bad,task,{position}).ok,false);
});

test('G5gcFU G1 initial observation is mandatory and is preserved without invented stationary evidence',()=>{
  const f=fixture(),p=f.plugins.find(p=>p.id==='taxi'),ctx={...f.ctx,vehicle:{kind:'car'},initialObservation:{atMs:0,x:0,z:0,v:1,h:.1}};
  assert.deepEqual(p.makeTask(42,'hoc_viec',ctx).initialObservation,ctx.initialObservation);
  delete ctx.initialObservation;assert.equal(p.makeTask(42,'hoc_viec',ctx).code,'initial_observation_required');
});

test('G5gcFU G1 dispatch table generates all four offers with real directed routes',()=>{
  const table=loadTables(undefined,['jobs_transport']).jobs_transport;
  const plugins=createTransportPlugins(table,{jobs:tables.jobs,potholeRadiusM:.6,loadingDurationS:8});
  for(const p of plugins) {
    const start=p.id==='xe_tai' ? truckRules.portAnchors(table,8).gate.access : table.anchors.pickups.find(p=>p.selectable).access;
    const kind={xe_om:'motorbike',taxi:'car',giao_hang:'bike',xe_tai:'ba_gac'}[p.id];
    const task=p.makeTask(42,'hoc_viec',{initialObservation:{atMs:0,x:start.x,z:start.z,v:0,h:0},vehicle:{kind},weather:{rain:false}});
    assert.equal(task.jobId,p.id,JSON.stringify(task));assert.ok(task.route.distanceM>0);assert.ok(task.etaS>=240&&task.etaS<=480);
    assert.ok(task.route.roadIds.every(id=>table.roads.segments.some(r=>r.id===id)));
  }
});
