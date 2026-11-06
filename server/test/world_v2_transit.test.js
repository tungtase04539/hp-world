import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { acceptedActor, sessionPurchaseEligibility, BOARDING_AVAILABLE } from '../src/game/transit.js';
import { busStateAt, ferryStateAt, busPlan } from '../../js/shared/v2/world/schedule.js';
import { purchaseEligibility } from '../../js/shared/v2/world/objects.js';
import { V2_CLOCK_EPOCH_MS as EPOCH, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { MODE } from '../../js/shared/constants.js';
import { Validator, createVehicles, vehicleAllowed, MV_NAMES } from '../src/game/validate.js';
import { qPos, dqPos } from '../../js/shared/quant.js';
const tables = Object.fromEntries(['transit','transit_geo','world_v2','objects','events'].map(name => [name, JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`, import.meta.url)))]));
const session = (x,z,t,state=0) => ({conn:{},state:'active',entity:{x,z,state,mode:state&7},v:{pending:false},lastAcceptT:t});
const edge = (box, beyond=0) => ({x:box.c[0]+box.u[0]*(box.hu+beyond),z:box.c[1]+box.u[1]*(box.hu+beyond)});

test('G15b transit: all canonical buses including low-tier-hidden indices; stop margin and ±3s from server clock', () => {
  const before = JSON.stringify(tables), stop=tables.transit_geo.stops.find(s=>s.id===tables.transit.routes[0].stops[0]);
  for (const route of tables.transit.routes) for (let index=0;index<tables.world_v2.busesPerRoute[route.id];index++) {
    const t=Math.floor(EPOCH+index*busPlan(tables,route.id).headwayS*1000-10000), state=busStateAt(tables,route.id,index,t);
    const s=tables.transit_geo.stops.find(row=>row.id===state.stopId), p=edge(s.stopZone,1.49), actor=session(p.x,p.z,t);
    const req={kind:'bus',objectId:state.stopId,routeId:route.id,busIndex:index,reqId:'bus_probe1'};
    assert.equal(purchaseEligibility(tables,req,actor.entity,t).code,'outside_stop');
    assert.equal(sessionPurchaseEligibility(tables,req,actor,t).ok,true,JSON.stringify(req));
    const outside=edge(s.stopZone,1.51);Object.assign(actor.entity,outside);
    assert.equal(sessionPurchaseEligibility(tables,req,actor,t).code,'outside_stop');
  }
  const req={kind:'bus',objectId:stop.id,routeId:'01',busIndex:0,reqId:'bus_probe2'};
  const p=edge(stop.stopZone), eligible=t=>sessionPurchaseEligibility(tables,req,session(p.x,p.z,t),t);
  assert.equal(eligible(EPOCH+2999).ok,true);assert.equal(eligible(EPOCH+3001).code,'bus_not_docked');
  assert.equal(eligible(EPOCH-22999).ok,true);assert.equal(eligible(EPOCH-23001).code,'bus_not_docked');
  assert.equal(sessionPurchaseEligibility(tables,{...req,busIndex:1},session(p.x,p.z,EPOCH-10000),EPOCH-10000).code,'bus_not_docked','a different canonical bus is not the halted bus at this stop');
  for(const patch of [{routeId:'03'},{busIndex:99},{busIndex:NaN},{busIndex:-1},{objectId:'missing'},{pier:'south'},{time:EPOCH}]) assert.equal(sessionPurchaseEligibility(tables,{...req,...patch},session(p.x,p.z,EPOCH-10000),EPOCH-10000).ok,false);
  assert.equal(JSON.stringify(tables),before,'tolerance never mutates injected tables');
});

test('G15b transit: ferry selected pontoon+1m, open/docked only, wrong pier and moving boat refused', () => {
  const t=Math.ceil(EPOCH+5*GAME_DAY_S/24*1000+97000), state=ferryStateAt(tables,0,t), pier=state.pier;
  assert.equal(state.phase,'docked');
  const req={kind:'ferry',objectId:tables.objects.positions.find(o=>o.kind==='ferry').id,pier,reqId:'ferry_001'};
  const box=tables.transit_geo.ferry[pier].pontoon,p=edge(box,.99),s=session(p.x,p.z,t);
  assert.equal(purchaseEligibility(tables,req,s.entity,t).code,'outside_pontoon');
  assert.equal(sessionPurchaseEligibility(tables,req,s,t).ok,true);
  Object.assign(s.entity,edge(box,1.01));assert.equal(sessionPurchaseEligibility(tables,req,s,t).code,'outside_pontoon');
  Object.assign(s.entity,edge(box));
  for(const at of [EPOCH,Math.ceil(EPOCH+5*GAME_DAY_S/24*1000+10000),Math.ceil(state.departureMs),EPOCH+GAME_DAY_S*1000-1]) {
    s.lastAcceptT=at;assert.equal(sessionPurchaseEligibility(tables,req,s,at).code,'ferry_not_docked');
  }
  s.lastAcceptT=t;
  assert.equal(sessionPurchaseEligibility(tables,{...req,pier:pirOther(pier)},s,t).code,'outside_pontoon');
  assert.equal(sessionPurchaseEligibility(tables,{...req,busIndex:1},s,t).code,'invalid_request');
  assert.equal(sessionPurchaseEligibility(tables,{...req,pier:'west'},s,t).code,'invalid_pier');
});
const pirOther=p=>p==='south'?'north':'south';

test('G15b accepted session: no client position/time/class, finite fresh active sample required', () => {
  const t=EPOCH,s=session(0,0,t,MODE.MOTO);
  assert.equal(acceptedActor(s,t).vehicleClass,'motorbike');
  s.entity.state=MODE.MOTO|64;assert.equal(acceptedActor(s,t).vehicleClass,'car');
  for(const bad of [null,{...s,conn:null},{...s,state:'closed'},{...s,state:'limbo'},{...s,connectedAt:t,lastAcceptT:t-1},{...s,connectedAt:t+.5,lastAcceptT:t+.25},{...s,lastAcceptT:t-2001},{...s,lastAcceptT:undefined},{...s,lastAcceptT:Infinity},{...s,lastAcceptT:t+1},{...s,v:{pending:true}},{...s,entity:{x:NaN,z:0}},{...s,entity:null}]) assert.equal(acceptedActor(bad,t),null);
});

test('G15b boarding guard: real 120s ride plan fails default Validator, no skip flags or artificial driver', () => {
  const plans=[{kind:'bus',start:EPOCH-10000,at:t=>busStateAt(tables,'01',0,t)},
    {kind:'ferry',start:Math.ceil(EPOCH+5*GAME_DAY_S/24*1000+122000),at:t=>ferryStateAt(tables,0,t)}];
  for(const plan of plans) for(const mode of [MODE.SIT,MODE.WALK,MODE.PILLION]) {
    const q=x=>dqPos(qPos(x)),v=new Validator(),vehicles=createVehicles(),p0=plan.at(plan.start);
    const s=session(q(p0.x),q(p0.z),1000000,mode);v.reset(s.entity.x,s.entity.z,mode,1000000,false);
    let reject;
    for(let k=1;k<=1800;k++) {
      const dt=k*1000/15,now=1000000+dt,p=plan.at(Math.floor(plan.start+dt));
      const ok=vehicleAllowed(vehicles,null,s,mode,0,now),r={...v.onState(Math.floor(5000+dt)&65535,q(p.x),q(p.z),mode,now,ok)};
      if(!r.accepted){reject={seconds:dt/1000,reason:MV_NAMES[r.violation]};break;}
      Object.assign(s.entity,{x:q(p.x),z:q(p.z)});s.lastAcceptT=now;
    }
    assert.equal(v.extraFlags,0);assert.equal(vehicles.size,0);
    assert.ok(reject,`${plan.kind}/${mode} unexpectedly supports riding: re-audit authority before enabling`);
    console.log('G15b REAL movement reject',plan.kind,mode,JSON.stringify(reject));
  }
  assert.equal(BOARDING_AVAILABLE,false,'first fares/boarding must remain disabled after the failed probe');
});
