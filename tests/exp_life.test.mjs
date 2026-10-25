import test from 'node:test';
import assert from 'node:assert/strict';
import { planTileLife,createTileLife,LIFE_BUDGETS } from '../js/exp_life.js';
import { signalPhase } from '../js/traffic_rules.js';
const road={id:'road:1',c:'s',w:10,sw:3,pts:[[1750,30],[2000,30]],traffic:{oneway:2,lanes:2,turns:'left|through'}};
const sidewalk={id:'side:1',roadId:road.id,pts:road.pts,inner:5,outer:8,side:1};
const tile=(id='7_0',extra={})=>({id,layers:{roads:[road],sidewalks:[sidewalk],...extra}});
const options={coreRadius:1600,tier:1,ground:()=>2,surfaceAt:()=>0,footprints:{lamp:[[0,0],[.1,0]],bench:[[-1,0],[1,0]]}};
test('HPDT reverse one way, explicit lanes/turns and D16 signal clock are retained',()=>{
  const p=planTileLife([tile()],options);
  assert.equal(p.graph.edges.length,1);assert.equal(p.lanes.length,2);
  assert.ok(p.lanes.every(l=>l.dir===1));assert.equal(p.lanes[0].allows('left'),true);
  assert.equal(p.lanes[0].allows('through'),false);
  const a={jx:1850,jz:30,phase:1};
  for(let t=0;t<204;t++)assert.deepEqual(p.signal(a,t),signalPhase(a,t));
  for(const l of p.lanes){const v=p.lanePoint(l,40);assert.ok(v.z>25&&v.z<35);}
});
test('replicated road features have one graph edge, seeds only belong to their coordinate tile',()=>{
  const seed={id:'tree:1',kind:'tree',at:[1900,37],radius:.3};
  const a=tile('7_0',{trees:[seed]}),b=tile('8_0',{trees:[seed]});
  const p=planTileLife([a,b],options),q=planTileLife([b,a],options);
  assert.equal(p.graph.edges.length,1);assert.equal(p.trees.length,1);assert.equal(p.trees[0].tile,'7_0');
  assert.deepEqual(p.npc,q.npc);assert.deepEqual(p.trees,q.trees);
  assert.equal(planTileLife([b],options).trees.length,0);
});
test('all TIER share topology and signal phases and subtract existing population',()=>{
  let topology;
  for(let tier=0;tier<4;tier++){
    const p=planTileLife([tile()],{...options,tier,coreNpcCount:1000,coreVehicleCount:1000});
    assert.equal(p.npc.length,0);assert.equal(p.budget.vehicles,0);
    assert.deepEqual(p.lanes.map(l=>l.id),topology??=p.lanes.map(l=>l.id));
    assert.equal(p.budget.tiles,LIFE_BUDGETS[tier].tiles);
  }
  assert.throws(()=>planTileLife(Array.from({length:5},(_,i)=>tile(`${i}_0`)),{...options,tier:0}));
});
test('NPC zone roles use residential, retail evidence and explicit park polygons only',()=>{
  const home=planTileLife([tile()],options);assert.ok(home.npc.length>0);
  assert.ok(home.npc.every(n=>n.zone==='residential'));
  const mall={id:'mall',kind:'retail',p:[[1750,45],[1990,45],[1990,55],[1750,55]]};
  const commercial=planTileLife([tile('7_0',{buildings:[mall]})],options);
  assert.ok(commercial.npc.some(n=>n.zone==='commercial'));
  const park={id:'park',kind:'park',p:[[1750,35],[2000,35],[2000,60],[1750,60]]};
  const p=planTileLife([tile('7_0',{landuse:[park]})],options);
  assert.ok(p.npc.every(n=>n.zone==='park'));
  assert.ok(p.npc.every(n=>['26','33','37','38','39'].includes(n.roleId)));
});
test('cross streets, support footprint, water, buildings, underground/bridge and core ownership',()=>{
  const seeds=[{id:'ok',kind:'lamp',at:[1840,36]}, {id:'cross',kind:'lamp',at:[1850,36]},
    {id:'wet',kind:'lamp',at:[1860,36]}, {id:'house',kind:'lamp',at:[1870,36]},
    {id:'arm',kind:'bench',at:[1845.2,36]}, {id:'unknown',kind:'unknown',at:[1880,36]}];
  const cross={id:'cross-road',c:'r',w:8,pts:[[1850,0],[1850,80]]};
  const building={id:'house',p:[[1868,35],[1872,35],[1872,40],[1868,40]]};
  const bridge={...cross,id:'bridge',bridge:true},underground={...cross,id:'tunnel',layer:-1};
  const p=planTileLife([tile('7_0',{roads:[road,cross,bridge,underground],props:seeds,buildings:[building]})],
    {...options,water:x=>x===1860});
  assert.deepEqual(p.props.map(s=>s.id),['ok']);assert.equal(p.roads.length,2);
  assert.ok(p.npc.every(n=>Math.abs(n.x-1850)>4));
  assert.equal(planTileLife([tile()],{...options,coreRadius:3000}).npc.length,0);
});
test('off-pavement props use terrain; pavement adds query height and invalid ground drops seed',()=>{
  const t=tile('7_0',{props:[{id:'p',kind:'lamp',at:[1900,36]}]});
  assert.equal(planTileLife([t],{...options,ground:()=>6}).props[0].y,6);
  assert.equal(planTileLife([t],{...options,ground:()=>6,surfaceAt:()=>.25}).props[0].y,6.25);
  assert.equal(planTileLife([t],{...options,ground:()=>NaN}).props.length,0);
});
test('transactional prepare, release, rollback and dispose own each snapshot once',()=>{
  let active=0,created=0,deleted=0,fail=false;
  const life=createTileLife({...options,consumer:{prepare(p){
    if(fail)throw Error('prepare_failed');created++;
    return {commit(){active=p.counts.tiles;},dispose(){deleted++;}};
  }}});
  const release=life.register('7_0',tile());assert.equal(active,1);
  assert.throws(()=>life.register('7_0',tile()));
  fail=true;assert.throws(()=>life.register('8_0',tile()));assert.equal(life.snapshot().counts.tiles,1);
  fail=false;const release2=life.register('8_0',tile());release();release();assert.equal(active,1);
  release2();assert.equal(active,0);life.dispose();life.dispose();release2();
  assert.equal(life.snapshot(),null);assert.equal(created,deleted);
  assert.throws(()=>life.register('9_0',tile()));
});
test('20 successive tile changes leave no ownership or resource accumulation',()=>{
  let live=0;const life=createTileLife({...options,consumer:{prepare(){live++;return {commit(){},dispose(){live--;}};}}});
  for(let i=7;i<27;i++){
    const x=i*250;const r={...road,id:`r${i}`,pts:[[x,30],[x+250,30]]};
    const release=life.register(`${i}_0`,{layers:{roads:[r]}});assert.equal(live,1);
    release();assert.equal(life.snapshot().counts.tiles,0);assert.equal(live,1);
  }
  life.dispose();assert.equal(live,0);
});
test('failed eviction preparation clears actors instead of retaining an unloaded tile',()=>{
  let fail=false,live=0,errors=0;
  const life=createTileLife({...options,onError(){errors++;},consumer:{prepare(){
    if(fail)throw Error('allocation_failed');live++;return {commit(){},dispose(){live--;}};
  }}});
  const release=life.register('7_0',tile());fail=true;release();release();
  assert.equal(live,0);assert.equal(errors,1);assert.equal(life.snapshot().counts.tiles,0);life.dispose();
});
test('global budgets bound dense sources across all four tiers',()=>{
  const seeds=Array.from({length:1000},(_,i)=>({id:`p${i}`,kind:'lamp',at:[1750+i%250,80+Math.floor(i/250)*4]}));
  for(let tier=0;tier<4;tier++) {
    const p=planTileLife([tile('7_0',{props:seeds,trees:seeds})],{...options,tier});
    assert.equal(p.props.length,LIFE_BUDGETS[tier].props);
    assert.equal(p.trees.length,LIFE_BUDGETS[tier].trees);
    assert.ok(p.npc.length<=p.budget.npcs);assert.ok(p.vehicles.length<=p.budget.vehicles);
  }
});
test('authoritative junction arms wire real D16 controls; HPDT roadIds alone invent no lights',()=>{
  const j={id:'j',x:2000,z:30,h:2,signal:true,rad:8,nSt:3,
    arms:[{c:'s',d:[-1,0],O:[2000,30],spec:{trim:0,zebra:true}}]};
  const p=planTileLife([tile('7_0',{junctions:[j]})],options);
  assert.equal(p.control.controls.size,1);
  assert.equal(p.control.controls.values().next().value.j.signal,true);
  const q=planTileLife([tile('7_0',{junctions:[{id:'j',at:[2000,30],roadIds:['a','b']}]})],options);
  assert.equal(q.control.controls.size,0);
});
