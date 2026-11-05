import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import * as THREE from 'three';
import { createVehicles, registerVehicleTemplate, setVehicleEnv } from '../../js/vehicles.js';

// Regression: BASE has no common trailer solver or v2after-driven articulated vehicle.
const { stepTrailer, stepTractorTrailer, predictTrailerPath, trailerPoseError }=await import('../../js/shared/v2/jobs/transport/trailer.js');
const { installTransportVehicles }=await import('../../js/v2/vehicle_kit.js');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<=eps,`${a} vs ${b}`);
const state=(theta=.15)=>({tractor:{x:0,z:1.5,heading:theta},trailer:{x:-1.5*Math.sin(theta),z:1.5-1.5*Math.cos(theta),heading:0}});

test('G5b trailer: D7 signed yaw, kingpin frame, wrap, no mutation, bounded dt and recovering guard',()=>{
  const s=state(.3),copy=structuredClone(s),dt=1e-4;
  const r=stepTractorTrailer(s,{speed:2,turn:0},dt);
  assert.ok(r.ok);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.tractor)&&Object.isFrozen(r.trailer));
  near(r.trailer.heading/dt,2/9.51*Math.sin(.3),1e-5);assert.deepEqual(s,copy);
  const backwards=stepTractorTrailer(s,{speed:-2,turn:0},dt);assert.ok(backwards.trailer.heading<0);
  const single=stepTrailer(s.trailer,{tractorStart:s.tractor,tractorEnd:r.tractor,speed:2},dt);
  near(single.trailer.heading,r.trailer.heading,1e-10);
  near(r.trailer.x,r.tractor.x-1.5*Math.sin(r.tractor.heading));near(r.trailer.z,r.tractor.z-1.5*Math.cos(r.tractor.heading));
  const stationary=stepTractorTrailer(s,{speed:2,turn:1},0);assert.deepEqual(stationary.tractor,s.tractor);assert.deepEqual(stationary.trailer,s.trailer);
  for(const bad of [NaN,Infinity,-1])assert.equal(stepTractorTrailer(s,{speed:1,turn:0},bad).ok,false);
  assert.equal(stepTractorTrailer(s,{speed:NaN,turn:0},.05).ok,false);
  assert.equal(stepTractorTrailer({...s,tractor:{...s.tractor,x:Infinity}},{speed:1,turn:0},.05).ok,false);
  const bounded=stepTractorTrailer(s,{speed:2,turn:.1},1e6);assert.ok(bounded.ok);assert.ok(bounded.dtUsed<=.25);assert.ok(Math.hypot(bounded.tractor.x,bounded.tractor.z-1.5)<=.51);
  const wrapped=stepTractorTrailer(state(2*Math.PI+.15),{speed:0,turn:0},.05);near(wrapped.theta,.15);
  const badTrailer=stepTrailer({...s.trailer,x:NaN},{tractorStart:s.tractor,tractorEnd:r.tractor,speed:2},dt);assert.equal(badTrailer.ok,false);
  assert.equal(trailerPoseError({x:Infinity,z:0,heading:0},{x:0,z:0,heading:0}).ok,false);
  assert.equal(predictTrailerPath(s,{speed:NaN,turn:0}).ok,false);
  assert.equal(predictTrailerPath(s,{speed:1,turn:0},{stepS:1e-12}).ok,false,'prediction must bound sample allocation');
  let folded=state(84*Math.PI/180),guard=false;
  for(let i=0;i<200;i++){const a=stepTractorTrailer(folded,{speed:-2,turn:0},.05);assert.ok(Math.abs(a.theta)<=85*Math.PI/180+1e-10);guard ||= a.guard;folded=a;}
  assert.ok(guard,'further folding must stop');
  const recovery=stepTractorTrailer(folded,{speed:2,turn:0},.25);assert.ok(Math.abs(recovery.theta)<Math.abs(folded.theta),'forward recovery stays available');
  const easing=state(80*Math.PI/180),end={x:easing.tractor.x+.005,z:easing.tractor.z+.005,heading:easing.tractor.heading+.001};
  const observedRecovery=stepTrailer(easing.trailer,{tractorStart:easing.tractor,tractorEnd:end,speed:2},.05);
  assert.equal(observedRecovery.fraction,1,'steering toward the fold is allowed when forward trailer alignment still reduces articulation');
  assert.ok(Math.abs(observedRecovery.theta)<80*Math.PI/180);
  const soft=stepTractorTrailer(state(76*Math.PI/180),{speed:-2,turn:1},.05);assert.ok(soft.controlLimited,'75 degree control limit');
});

test('G5b trailer: 20/30/60 fps converge and prediction covers exactly two seconds, not twelve metres',()=>{
  const results=[];
  for(const fps of [20,30,60]){let s=state(.2);for(let i=0;i<fps*8;i++)s=stepTractorTrailer(s,{speed:i<fps*4?3:-2,turn:.2},1/fps);results.push(s);}
  for(const s of results.slice(1)){assert.ok(Math.hypot(s.trailer.x-results[0].trailer.x,s.trailer.z-results[0].trailer.z)<.03);near(s.trailer.heading,results[0].trailer.heading,.002);}
  const s=state(0),path=predictTrailerPath(s,{speed:-1,turn:0},{stepS:1/30});
  assert.equal(path.seconds,2);assert.ok(Object.isFrozen(path)&&Object.isFrozen(path.samples));assert.equal(path.samples[0].t,0);near(path.samples.at(-1).t,2);
  near(path.samples.at(-1).trailer.z-path.samples[0].trailer.z,-2,.005);
  for(const p of path.samples){assert.ok(Object.isFrozen(p));near(Math.hypot(p.left.x-p.right.x,p.left.z-p.right.z),2.48);}
  const faster=predictTrailerPath(s,{speed:-3,turn:0});near(faster.samples.at(-1).trailer.z,-6,.005);
  assert.deepEqual(s,state(0));
  const aligned=trailerPoseError({x:0,z:0,heading:0},{x:0,z:0,heading:0,width:3.2});assert.ok(aligned.fits);near(aligned.clearanceM,.36);
  const off=trailerPoseError({x:.4,z:.2,heading:2*Math.PI+.1},{x:0,z:0,heading:0,width:3.2});near(off.offsetM,Math.hypot(.4,.2));near(off.angleRad,.1);assert.equal(off.fits,false);
});

// Feedback only: the bot reads pose/velocity and sends actual W/S/A/D or joystick inputs.
// It never writes pose or velocity after the initial seeded spawn/attach.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function command(v,mode,phase,dt,memory){
  const p=v.transport.trailer.pose;
  if(phase==='pullup'){
    const omega=-.5*wrap(v.heading)-.08*v.pos.x;
    const turn=clamp(Math.atan(-omega*2.6/Math.max(.5,v.vel))*(1+Math.abs(v.vel)/15)/.41,-1,1);
    return mapControls(1,turn,mode,dt,memory);
  }
  // Pole placement of [kingpin x, trailer heading, tractor heading] in reverse distance.
  // D7 Lt=9.51, off-axle hitch=-1.50; poles -0.12/-0.20/-0.30 per metre.
  const lt=9.51,offset=1.5,q0=.12*.20*.30,q1=.12*.20+.12*.30+.20*.30,q2=.12+.20+.30;
  const kx=-lt*q0,kt=offset*kx-1/lt-q2,kh=lt*q1-(lt-offset)*kx-kt;
  const omegaPerSpeed=kx*p.x+kh*wrap(p.heading)+kt*wrap(v.heading);
  const turn=clamp(Math.atan(omegaPerSpeed*2.6)*(1+Math.abs(v.vel)/15)/.41,-1,1);
  const stop=p.z<.15;
  const desired=stop?0:-Math.min(2,Math.max(.25,.7*(p.z-.05)));
  const fwd=v.vel>desired+.04?-1:v.vel<desired-.08&&v.vel<-.05?1:0;
  return mapControls(fwd,turn,mode,dt,memory);
}
function mapControls(fwd,turn,mode,dt,memory){
  if(mode==='touch'){
    // Existing joystick: down-positive screen Y -> negative forward; right-positive X -> positive turn.
    const joystick={x:turn,y:-fwd};return {fwd:-joystick.y,turn:joystick.x,joystick};
  }
  // Pulse-density of the physical A/D keys (no fractional PC steering input).
  memory.pulse+=Math.abs(turn)*dt;
  const on=memory.pulse>=dt*.5;if(on)memory.pulse-=dt;
  const keys={KeyW:fwd>0,KeyS:fwd<0,KeyD:on&&turn>0,KeyA:on&&turn<0};
  return {fwd:Number(keys.KeyW)-Number(keys.KeyS),turn:Number(keys.KeyD)-Number(keys.KeyA),keys};
}
function seeded(seed){let x=seed>>>0;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
const scene=new THREE.Scene();setVehicleEnv({wet:0,probe:{at:()=>({kind:'road',top:0,cls:'r',d:0}),pothole:()=>0}});
const engine=createVehicles(scene,()=>2,()=>-2,[],null);
const kit=installTransportVehicles({registerVehicleTemplate,spawn:engine.spawn,profile:'T1'});
const summaries=[];
for(const fps of [20,30,60])for(const mode of ['pc','touch'])for(const seed of [243,992,4107])test(`G5b reverse bay bot seed ${seed} ${fps}fps ${mode} through real vehicle hooks`,()=>{
  const rng=seeded(seed),h=(rng()-.5)*.12,th=h+(rng()-.5)*.16;
  const initial={x:(rng()-.5)*3.2,z:28+rng()*2,heading:h,tractorHeading:th};
  const v=kit.spawn('container_tractor',initial.x+1.5*Math.sin(th),initial.z+1.5*Math.cos(th),th);
  v.mounted=true;kit.attachTrailer(v,{heading:h});
  const dt=1/fps,controls=[],trajectory=[],memory={pulse:0};let attempt=1,phase='reverse',maxTheta=0,success=false;
  for(let i=0;i<fps*180;i++){
    const c=command(v,mode,phase,dt,memory);
    engine.update(v,dt,c.fwd,c.turn,i*dt);
    const p=v.transport.trailer.pose,theta=Math.abs(wrap(v.heading-p.heading));maxTheta=Math.max(maxTheta,theta);
    controls.push({atS:(i+1)*dt,dt,...c,attempt,phase});trajectory.push({atS:(i+1)*dt,tractor:{x:v.pos.x,z:v.pos.z,heading:v.heading},trailer:{...p},v:v.vel,theta});
    assert.ok(theta<=85*Math.PI/180+1e-8,`guard at frame ${i}, theta ${theta}`);
    const residual=trailerPoseError(p,{x:0,z:0,heading:0,width:3.2});
    if(phase==='reverse'&&Math.abs(p.z)<.25&&Math.abs(v.vel)<.06&&residual.offsetM<=.25&&residual.angleRad<=3*Math.PI/180&&residual.fits){success=true;break;}
    if(phase==='reverse'&&((p.z<.15&&Math.abs(v.vel)<.06)||p.z<-.4||v.transport.guard)){
      if(attempt>=3)break;phase='pullup';attempt++;memory.pulse=0;
    }else if(phase==='pullup'&&p.z>=28){phase='reverse';memory.pulse=0;}
  }
  const residual=trailerPoseError(v.transport.trailer.pose,{x:0,z:0,heading:0,width:3.2});
  const summary={seed,fps,mode,initial,success,tries:attempt,frames:controls.length,maxThetaDeg:maxTheta*180/Math.PI,residual};summaries.push(summary);
  if(process.env.G5B_EVIDENCE){const dir=process.env.G5B_EVIDENCE+'/bot';mkdirSync(dir,{recursive:true});writeFileSync(`${dir}/${seed}-${fps}-${mode}.json.gz`,gzipSync(JSON.stringify({summary,controls,trajectory})));writeFileSync(process.env.G5B_EVIDENCE+'/bot_summary.json',JSON.stringify(summaries,null,2)+'\n');}
  v.mounted=false;engine.remove(v);
  assert.ok(success,JSON.stringify(summary));
});
