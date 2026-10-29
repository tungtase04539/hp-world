import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3, Color, Material } from 'three';
import { buildRoadNet } from '../../js/roadnet.js';
import { ROADS_DT } from '../../js/mapdata.js';
import { OSM_SIGNALS, OSM_CROSSINGS, ROAD_MARK_EVIDENCE } from '../../js/roadmarks.js';
import { signalPhase } from '../../js/traffic_rules.js';
import { createTrafficSignals, createSignalCountdown, SIGNAL_SLOTS } from '../../js/traffic_signals.js';

const deps={groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE};
const net=buildRoadNet(ROADS_DT,deps);
const masks=[63,6,91,79,102,109,125,7,127,111];
const m=new Matrix4(),a=new Color(),b=new Color();
function matrix(heads,pole,slot){heads.lamps.getMatrixAt(pole*SIGNAL_SLOTS.count+slot,m);return m;}
function scaleAt(heads,pole,slot){return new Vector3().setFromMatrixColumn(matrix(heads,pole,slot),0).length();}
function displayedNumber(heads,pole){
  let text='';
  for(let digit=0;digit<2;digit++) {
    let mask=0;for(let k=0;k<7;k++)if(scaleAt(heads,pole,SIGNAL_SLOTS.digits+digit*7+k)>1e-6)mask|=1<<k;
    if(!mask){assert.equal(text,'','no blank after first digit');continue;}
    assert.ok(masks.includes(mask),`invalid seven-segment glyph ${mask}`);text+=masks.indexOf(mask);
  }
  return text===''?null:+text;
}
function bruteUntil(s,t){
  const color=signalPhase(s,t).vehicle;
  // Independent fine-step oracle, with no cache or forecasting code under test.
  for(let delta=.05;delta<=150;delta+=.05)if(signalPhase(s,t+delta).vehicle!==color)return delta;
  return null;
}

test('every real-network pole at 200 seeded random times: repeaters, transverse pedestrian figures, countdown glyphs',()=>{
  const heads=createTrafficSignals(net.signals);
  assert.ok(heads.signals.length>50);
  let seed=2901026;const times=Array.from({length:200},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32*1200;}).sort((a,b)=>a-b);
  let checks=0;const seen=new Set();
  for(const t of times) {
    heads.update(t);
    for(let i=0;i<heads.signals.length;i++) {
      const s=heads.signals[i],expected=signalPhase(s,t);seen.add(expected.vehicle);
      const high=SIGNAL_SLOTS.high+expected.vehicle,low=SIGNAL_SLOTS.low+expected.vehicle;
      heads.lamps.getColorAt(i*SIGNAL_SLOTS.count+high,a);heads.lamps.getColorAt(i*SIGNAL_SLOTS.count+low,b);
      assert.ok(a.equals(b),`head colors diverge at pole ${i}, ${t}s`);
      const colors=[[1,.12,.06],[1,.62,0],[.1,1,.45]];
      const expectedColor=new Color(...colors[expected.vehicle]);
      assert.ok(['r','g','b'].every(c=>Math.abs(a[c]-expectedColor[c])<1e-6));
      for(let k=0;k<3;k++)for(const start of [SIGNAL_SLOTS.high,SIGNAL_SLOTS.low])assert.equal(scaleAt(heads,i,start+k)>0,k===expected.vehicle,'exactly one visible aspect per head');
      const vehicleNormal=new Vector3(0,0,-1).transformDirection(matrix(heads,i,high));
      const pedNormal=new Vector3(0,0,-1).transformDirection(matrix(heads,i,SIGNAL_SLOTS.pedestrian));
      assert.ok(Math.abs(vehicleNormal.dot(pedNormal))<=Math.sin(20*Math.PI/180));
      assert.ok(pedNormal.dot(new Vector3(s.nx,0,s.nz))>.99,'pedestrian front faces across road');
      assert.ok(vehicleNormal.dot(new Vector3(s.dx,0,s.dz))>.99,'vehicle front faces arriving drivers');
      const highY=matrix(heads,i,high).elements[13]-s.y,lowY=matrix(heads,i,low).elements[13]-s.y;
      assert.ok(Math.abs((highY-lowY)-(5.7-.62-2.75))<1e-5,'both lamps move to the same aspect slot');
      const seconds=displayedNumber(heads,i),real=bruteUntil(s,t);
      if(real===null)assert.equal(seconds,null);else assert.ok(Math.abs(seconds-real)<=1.1,`${seconds} vs ${real} at ${t}`);
      for(let digit=0;digit<14;digit++) {
        heads.lamps.getColorAt(i*SIGNAL_SLOTS.count+SIGNAL_SLOTS.digits+digit,b);assert.ok(a.equals(b),'countdown uses active vehicle color including amber');
      }
      const onPed=SIGNAL_SLOTS.pedestrian+(expected.pedestrian?9:0),offPed=SIGNAL_SLOTS.pedestrian+(expected.pedestrian?0:9);
      heads.lamps.getColorAt(i*SIGNAL_SLOTS.count+onPed,b);
      if(!s.blink)assert.ok(expected.pedestrian?b.g>.9:b.r>.9);
      heads.lamps.getColorAt(i*SIGNAL_SLOTS.count+offPed,b);assert.ok(b.r<.02&&b.g<.02);
      checks++;
    }
  }
  assert.equal(seen.size,3);console.log(JSON.stringify({poles:heads.signals.length,times:times.length,checks}));
});

test('one-way outbound arms have no pole; every two-way/inbound candidate is preserved',()=>{
  for(const s of net.signals) {
    const way=ROADS_DT[s.ri],oneway=way.traffic?.oneway||0;
    assert.ok(!oneway||oneway===(s.dir>0?2:1),`outbound-only pole on original OSM way ${s.ri}`);
  }
  // Independent geometry oracle: remove one-way restrictions, so all sidewalk-valid
  // arms are candidates; filter by the ORIGINAL way tags and opposite arm direction.
  const all=buildRoadNet(ROADS_DT.map(r=>({...r,traffic:{...r.traffic,oneway:0}})),deps);
  const expected=all.signals.filter(s=>{const one=ROADS_DT[s.ri].traffic?.oneway||0;return !one||one===(s.dir>0?2:1);});
  const key=s=>[s.ri,s.dir,s.jx,s.jz,s.x,s.z].join(',');
  assert.deepEqual(net.signals.map(key).sort(),expected.map(key).sort());
  assert.ok(all.signals.length>net.signals.length);
  for(const oneway of [0,1,2]) {
    const roads=[{c:'s',pts:[[-80,0],[0,0],[80,0]],traffic:{oneway}},{c:'s',pts:[[0,-80],[0,0],[0,80]]}];
    const fixture=buildRoadNet(roads,{...deps,OSM_SIGNALS:[[0,0]]});
    const eastWest=fixture.signals.filter(s=>s.ri===0);
    assert.equal(eastWest.length,oneway?1:2);
    if(oneway)assert.equal(eastWest[0].dir,oneway===1?-1:1);
  }
});

test('countdown probes at most twice/second/node, repeaters share cache, smooth numbers, seek reset',()=>{
  const signals=[{jx:0,jz:0,phase:0},{jx:0,jz:0,phase:0},{jx:0,jz:0,phase:1}];
  const cache=createSignalCountdown(signals);
  for(let frame=0;frame<240;frame++)cache.update(frame/60);
  assert.equal(cache.probes,8);
  const heads=createTrafficSignals(signals.map((s,i)=>({...s,x:i*4,y:2,z:0,dx:1,dz:0,nx:0,nz:1})));
  let previous=null;
  for(let frame=0;frame<120*60;frame++) {
    const t=frame/60;heads.update(t);const s=heads.signals[0];
    if(previous&&previous.on===s.on&&previous.seconds!==null)assert.ok(s.seconds<=previous.seconds&&s.seconds>=previous.seconds-1,'countdown is monotone, one second at a time');
    previous={on:s.on,seconds:s.seconds};
  }
  for(const t of [35.001,37.999,38.001,79.999,80.001,99.999,100.001,-100,2e9]) {
    heads.update(t);
    assert.ok(Math.abs(displayedNumber(heads,0)-bruteUntil(heads.signals[0],t))<=1);
  }
});

test('forecast follows arbitrary phase lengths, blank for steady state, LITE hides distant figures only, no shader additions',()=>{
  const signals=[{x:0,y:2,z:0,dx:0,dz:1,nx:-1,nz:0,jx:0,jz:0,phase:0}];
  const read=(s,t)=>({vehicle:(t%17)<6?2:(t%17)<7.25?1:0,pedestrian:(t%17)>=14});
  const heads=createTrafficSignals(signals,{readPhase:read,lite:true});
  for(let t=0;t<50;t+=.1) {
    heads.update(t);let delta=.01;while(delta<=150&&read(signals[0],t+delta).vehicle===read(signals[0],t).vehicle)delta+=.01;
    assert.ok(Math.abs(displayedNumber(heads,0)-delta)<=1.1);
  }
  heads.update(51,{x:1000,z:1000});assert.equal(scaleAt(heads,0,SIGNAL_SLOTS.pedestrian),0);assert.ok(scaleAt(heads,0,read(signals[0],51).vehicle)>0);
  heads.update(52,{x:0,z:0});assert.ok(scaleAt(heads,0,SIGNAL_SLOTS.pedestrian)>0);
  for(const mesh of [heads.poles,heads.lamps]) {
    assert.ok(mesh.isInstancedMesh);assert.equal(mesh.material.onBeforeCompile,Material.prototype.onBeforeCompile);
    assert.equal(mesh.material.map,null);
  }
  assert.equal(heads.atlas.masks.length,10);
  const steady=createTrafficSignals(signals,{readPhase:()=>({vehicle:2,pedestrian:false})});
  steady.update(0);assert.equal(displayedNumber(steady,0),null);
});


test('countdown reads left-to-right, with glyph right strokes on the driver right',()=>{
  const signals=[{x:0,y:2,z:0,dx:0,dz:1,nx:-1,nz:0,jx:0,jz:0,phase:0}];
  const heads=createTrafficSignals(signals,{readPhase:()=>({vehicle:2,remaining:23,walkRemaining:0,pedestrian:false,walk:false})});
  heads.update(0);
  const right=new Vector3(1,0,0),pos=slot=>new Vector3().setFromMatrixPosition(matrix(heads,0,slot)).dot(right);
  // Camera is south of the pole looking north; screen-right is world +X.
  const digit0=pos(SIGNAL_SLOTS.digits),digit1=pos(SIGNAL_SLOTS.digits+7);
  assert.ok(digit0<digit1,'tens must appear on the driver left of units');
  assert.ok(pos(SIGNAL_SLOTS.digits+1)>digit0,'upper-right segment must be on the driver right of the glyph center');
  assert.ok(pos(SIGNAL_SLOTS.digits+5)<digit0,'upper-left segment must be on the driver left of the glyph center');
});
