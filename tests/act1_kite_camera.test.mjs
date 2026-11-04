import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {fixture} from './helpers/act1_kite.mjs';
import {kiteWind} from '../js/shared/kite.js';
import {launchKite,stepKite,kitePosition} from '../js/hobby/kite_sim.js';
import * as THREE from '../lib/three.module.js';
const traces=readdirSync(new URL('./fixtures/',import.meta.url)).filter(f=>/^act1_kite_dt_.*\.json$/.test(f)).map(f=>({name:f,dt:JSON.parse(readFileSync(new URL('./fixtures/'+f,import.meta.url),'utf8')).dt}));
const clocks=[20,30,60].map(hz=>({name:hz+'Hz',dt:Array(90).fill(1/hz)})).concat(traces);
for(const clock of clocks)test('ACT1 portrait launch: combined rotation and safe planes '+clock.name,t=>{
  const rows=[];
  for(const seed of [1793481600000,1793481700000,1793481800000])for(const yaw of [-Math.PI,-2,-1,0,1,2,Math.PI]){
    const f=fixture(yaw),s=f.session.state,w=f.session.wind;launchKite(s);let elapsed=0,max=0,capFrames=0,lastSign=0,changes=0,x=0,unsafe=0,firstUnsafe=null;
    for(let i=0;i<90;i++){
      const dt=clock.dt[i%clock.dt.length];elapsed+=dt;kiteWind(seed+elapsed*1000,{wind:.1},10,0,w);stepKite(s,dt,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});
      const r=f.tick(dt);max=Math.max(max,r.angle);if(r.angle>=7.9)capFrames++;x=Math.max(x,Math.abs(r.kite[0]));
      const sign=s.mode==='launch'&&Math.abs(r.angular)>1e-6?Math.sign(r.angular):0;if(sign&&lastSign&&sign!==lastSign)changes++;if(sign)lastSign=sign;
      if(!r.safe){unsafe++;firstUnsafe??={frame:i,mode:s.mode,...r};}
    }
    rows.push({seed,yaw,max,capFrames,changes,kiteX:x,unsafe,firstUnsafe});
  }
  t.diagnostic(JSON.stringify(rows));
  assert.ok(rows.every(r=>r.max<=8.000001),'8 degree hard cap');
  assert.ok(rows.every(r=>r.capFrames<=2),'no sustained cap saturation');
  assert.ok(rows.every(r=>r.unsafe===0),'head, feet and kite inside every safe plane');
  assert.ok(rows.every(r=>r.kiteX<=.820001),'keep a margin inside the baseline .84 horizontal edge');
  assert.ok(rows.every(r=>r.changes<=1),'no yaw oscillation');
});
for(const clock of clocks)test('ACT1 portrait restore: at most six degrees and finishes '+clock.name,t=>{
  const f=fixture(-2.8);f.view.rotation.set(.4,1.2,0);f.view.updateMatrixWorld();f.capture();f.session.active=()=>false;
  let max=0,elapsed=0,frames=0;
  for(;frames<300&&f.hook.pending();frames++){const dt=clock.dt[frames%clock.dt.length];elapsed+=dt;max=Math.max(max,f.tick(dt).angle);}
  const result=f.view.quaternion.clone();f.orbit();const residual=result.angleTo(f.view.quaternion)*180/Math.PI;
  t.diagnostic(JSON.stringify({clock:clock.name,max,elapsed,frames,residual}));
  assert.ok(max<=6.000001,'portrait restore cap');assert.ok(residual<=.5,'restore completes');assert.equal(f.hook.pending(),false);
});

for(const hz of [20,30,60])test('ACT1 PC launch uses the framing spring below the eight-degree ceiling '+hz+'Hz',t=>{
  const rows=[];
  for(const seed of [1793481600000,1793481700000,1793481800000])for(const yaw of [-Math.PI,-2,-1,0,.6,1,2,Math.PI]){
    const f=fixture(yaw,{width:1280,height:720,touch:false}),s=f.session.state,w=f.session.wind;launchKite(s);let max=0,capFrames=0;
    for(let i=0;i<90;i++){
      const dt=1/hz;kiteWind(seed+(i+1)*dt*1000,{wind:.1},10,0,w);stepKite(s,dt,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});
      const r=f.tick(dt);max=Math.max(max,r.angle);if(r.angle>=7.9)capFrames++;
    }
    rows.push({seed,yaw,max,capFrames});
  }
  t.diagnostic(JSON.stringify(rows));assert.ok(rows.every(r=>r.max<=8.000001));assert.ok(rows.every(r=>r.capFrames<=2));
});

test('ACT1 post-simulation safety correction translates without spending another rotation',()=>{
  const f=fixture(.6),s=f.session.state,w=f.session.wind,p=f.game.pState.pos;launchKite(s);
  for(let i=0;i<30;i++){
    kiteWind(1793481600000+i*50,{wind:.1},10,0,w);stepKite(s,.05,w.ms,0,1);kitePosition(s,w,{x:0,y:3.55,z:.42});f.tick(.05);
  }
  s.x+=2;const q=f.view.quaternion.clone();
  f.framing.protect(f.view,s.x,s.y,s.z,p.x,p.y,p.z,p.x,p.y+1.8,p.z);
  assert.ok(q.angleTo(f.view.quaternion)<1e-7);
  const kite=new THREE.Vector3(s.x,s.y,s.z).project(f.view);
  assert.ok(Math.abs(kite.x)<=.84&&kite.y>=-.48&&kite.y<=.56);
  for(const y of [0,1.8]){const v=p.clone().add(new THREE.Vector3(0,y,0)).project(f.view);assert.ok(Math.abs(v.x)<=.84&&v.y>=-.34&&v.y<=.94);}
});
