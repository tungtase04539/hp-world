import test from 'node:test';
import assert from 'node:assert/strict';
import { structuralDoc, publishedKitDouble } from './g6a_client.test.mjs';
import { photoPlugin } from '../../js/shared/v2/jobs/service/photo.js';
import { guidePlugin } from '../../js/shared/v2/jobs/service/guide.js';
import { tourSim } from '../../js/shared/v2/jobs/service/tour_sim.js';
import { mountPhoto, mount as photoMount } from '../../js/jobs4/service/photo.js';
import { mountGuide, mount as guideMount } from '../../js/jobs4/service/guide.js';
import { photoCapture } from './g6c_photo.test.mjs';
import { guideContext } from './g6c_guide.test.mjs';
import { scoreLog } from '../../js/shared/v2/jobs_api.js';
import { loadTables } from './harness.mjs';

const tables=loadTables();
function environment(task){
  const doc=structuralDoc(),root=doc.createElement('main'),captureTarget=doc.createElement('div'),log=[],clean=[];let elapsed=0,finished=0,cancelled=0;
  doc.body.append(root);let camera=structuredClone(task.view??{position:{x:0,y:0,z:0},camera:{x:0,y:2,z:12,qx:0,qy:0,qz:0,qw:1,fov:50},tags:[],landmarkId:null});
  const opts={root,task,captureTarget,kit:publishedKitDouble(doc),clock:{now:()=>elapsed,captureToElapsedMs:t=>t-1000000},
    runner:{record:e=>log.push(structuredClone(e)),finish:()=>finished++,cancel:()=>cancelled++},input:{target:root},
    camera:{read:()=>structuredClone(camera),setPose:p=>{camera={...camera,...p,camera:{...camera.camera,...p.camera},position:{...camera.position,...p.position}};},enter:()=>({update(){},dispose:()=>clean.push('camera')})},
    scene:{mount:()=>({update(){},dispose:()=>clean.push('scene')}),set(){}},prose:guideContext().prose,sfx:{stopAll:()=>clean.push('sfx'),play(){}},settings:{}};
  return {opts,root,doc,log,clean,captureTarget,at:t=>elapsed=t,get finished(){return finished;},get cancelled(){return cancelled;},click(action){const b=root.querySelector(`[data-service-action="${action}"]`);assert.ok(b,action);b.dispatchEvent({type:'click'});},key(type,code){root.dispatchEvent({type,code});},shot(detail){captureTarget.dispatchEvent({type:'hp-photo-shot',detail});}};
}

test('G6c photo mount alias, openCamera and capturedAt mapping feed actual pose/shot/delivery to scorer',()=>{
  assert.equal(photoMount,mountPhoto);const task=photoPlugin.makeTask('client:photo','tho',{gameHour:7}),env=environment(task);
  let opens=0;env.opts.openCamera=()=>{opens++;};const m=mountPhoto(env.opts);
  env.at(task.poseCue.targetAtMs);env.click(`pose-${task.brief.poseIndex}`);
  env.at(2000);env.click('camera');assert.equal(opens,1);
  const capture=photoCapture(task);capture.capturedAtMs=1002000;env.at(9000);env.shot(capture);
  assert.equal(env.log.at(-1).kind,'shot');assert.equal(env.log.at(-1).atMs,2000);
  assert.equal(env.log.at(-1).payload.s,1);assert.equal(m.inspect().retainedCaptures,1);
  assert.equal(JSON.stringify(env.log).includes('capture-1'),false);assert.equal(JSON.stringify(env.log).includes('blob'),false);
  env.at(task.delivery.targetAtMs);m.update();env.click('deliver');assert.equal(env.finished,1);
  assert.equal(scoreLog(tables.jobs,photoPlugin,env.log,task).valid,true);assert.equal(m.inspect().listenerActive,false);
  const n=env.log.length;env.shot({...capture,photoId:'late'});assert.equal(env.log.length,n);
  m.dispose();m.dispose();assert.equal(env.root.children.length,0);assert.equal(m.inspect().retainedCaptures,0);assert.deepEqual(env.clean.sort(),['camera','scene','sfx']);
});

test('G6c photo rejects unsolicited/duplicate/stale/post-pose captures, invalid clock/ranges and caps five attempts',()=>{
  const task=photoPlugin.makeTask(82,'tho',{gameHour:7}),env=environment(task);let opens=0;env.opts.openCamera=()=>opens++;
  const m=mountPhoto(env.opts),shot=photoCapture(task);env.shot(shot);assert.equal(env.log.length,0);
  env.at(task.poseCue.targetAtMs);env.click(`pose-${task.brief.poseIndex}`);
  for(let i=1;i<=5;i++){
    env.at(2000*i);env.click('camera');
    env.shot({...shot,capturedAtMs:1000000+2000*i-1,photoId:`stale-${i}`});assert.equal(m.inspect().attempts,i-1);
    env.shot({...shot,capturedAtMs:1000000+2000*i,photoId:`photo-${i}`});assert.equal(m.inspect().attempts,i);
    env.shot({...shot,capturedAtMs:1000000+2000*i,photoId:`photo-${i}`});assert.equal(m.inspect().attempts,i);
  }
  env.at(14000);env.click('camera');assert.equal(opens,5);
  env.shot({...shot,capturedAtMs:1014000,photoId:'six'});assert.equal(m.inspect().attempts,5);
  env.key('keydown','Escape');assert.equal(env.cancelled,1);assert.equal(m.inspect().listenerActive,false);m.dispose();
  const other=environment(task);other.opts.openCamera=()=>{};const fresh=mountPhoto(other.opts);
  other.at(task.poseCue.targetAtMs);other.click(`pose-${task.brief.poseIndex}`);other.at(2000);other.click('camera');
  other.at(3000);other.click(`pose-${(task.brief.poseIndex+1)%3}`);other.shot({...shot,capturedAtMs:1002000});assert.equal(fresh.inspect().attempts,0);
  fresh.dispose();
});

test('G6c photo full frozen capture remains local, disposed task cannot receive a later task capture',()=>{
  const t=photoPlugin.makeTask('local:freeze','tho',{gameHour:7}),env=environment(t);env.opts.openCamera=()=>{};const m=mountPhoto(env.opts);
  env.at(t.poseCue.targetAtMs);env.click(`pose-${t.brief.poseIndex}`);env.at(2000);env.click('camera');
  const s=photoCapture(t);s.capturedAtMs=1002000;env.shot(s);s.camera.x=999999;
  assert.notEqual(env.log.at(-1).payload.c[0],99999900);m.dispose();const count=env.log.length;env.shot({...s,photoId:'another'});assert.equal(env.log.length,count);
});

test('G6c guide mount alias uses real UI walk holds/cards/gather and shares tourSim with scorer',()=>{
  assert.equal(guideMount,mountGuide);const task=guidePlugin.makeTask('mount:guide','hoc_viec',guideContext()),env=environment(task),m=mountGuide(env.opts);
  const plan=m.qaPlan({input:'keyboard'});assert.ok(plan.length>3);
  for(const a of plan){env.at(a.atMs);m.update();if(a.type==='key') {env.key('keydown',a.code);env.key('keyup',a.code);}else if(a.type==='keyDown'||a.type==='keyUp')env.key(a.type==='keyDown'?'keydown':'keyup',a.code);else if(a.type==='tap')env.click(a.selector.match(/="([^"]+)"/)[1]);else throw Error(`unexpected ${a.type}`);}
  assert.equal(env.finished,1);const scored=scoreLog(tables.jobs,guidePlugin,env.log,task);assert.equal(scored.valid,true,JSON.stringify(scored));
  assert.deepEqual(m.inspect().simulation,tourSim(task,env.log,task.durationMs));
  const n=env.log.length;m.dispose();m.dispose();env.key('keydown','Space');assert.equal(env.log.length,n);assert.equal(env.root.children.length,0);
});

test('G6c guide card prose/HUD use task tolerance and cancellation cleans all ports',()=>{
  const task=structuredClone(guidePlugin.makeTask(71,'hoc_viec',guideContext()));task.parameters.ring.radiusM=9;
  const env=environment(task),m=mountGuide(env.opts);assert.ok(env.root.textContent.includes('9 m'));
  m.setSettings({leftHanded:true,tapToHold:true,reducedMotion:true});assert.equal(env.root.children[0].dataset.leftHanded,'true');
  env.click('cancel');assert.equal(env.cancelled,1);assert.equal(env.root.children.length,0);m.dispose();assert.deepEqual(env.clean.sort(),['camera','scene','sfx']);
});

test('G6c photo invalid epoch conversion/metadata rejected and expiry removes capture listener',()=>{
  const task=photoPlugin.makeTask('expiry:photo','tho',{gameHour:7}),env=environment(task);env.opts.openCamera=()=>{};
  const m=mountPhoto(env.opts);env.at(task.poseCue.targetAtMs);env.click(`pose-${task.brief.poseIndex}`);env.at(2000);env.click('camera');
  const shot=photoCapture(task);shot.capturedAtMs=1002000;
  const convert=env.opts.clock.captureToElapsedMs;env.opts.clock.captureToElapsedMs=()=>NaN;env.shot(shot);assert.equal(m.inspect().attempts,0);env.opts.clock.captureToElapsedMs=convert;
  for(const change of [s=>s.width=0,s=>{s.camera.qx=s.camera.qy=s.camera.qz=s.camera.qw=0;},s=>s.blob=new Blob([],{type:'image/png'}),s=>s.tags=['dup','dup'],s=>s.quality=1.25]){
    const s={...shot,camera:{...shot.camera},position:{...shot.position},tags:[...shot.tags]};change(s);env.shot(s);assert.equal(m.inspect().attempts,0);
  }
  env.at(task.maxDurationMs+1);m.update();assert.equal(m.inspect().listenerActive,false);assert.equal(m.inspect().disposed,true);assert.equal(env.root.children.length,0);
});

test('G6c master guide tasting UI uses authored unlocked prose and yields a replayable log',()=>{
  const ctx=guideContext();ctx.soUnlocked.push('so.am_thuc.mon01');
  const task=guidePlugin.makeTask('mount:food','tho_ca',ctx),env=environment(task),m=mountGuide(env.opts);
  assert.ok(task.stops.some(s=>s.tasting));
  for(const a of m.qaPlan({input:'keyboard'})){
    env.at(a.atMs);m.update();
    if(a.type==='key'){env.key('keydown',a.code);env.key('keyup',a.code);}else env.key(a.type==='keyDown'?'keydown':'keyup',a.code);
  }
  assert.equal(env.finished,1);assert.ok(env.log.some(e=>e.kind==='taste'));
  const score=scoreLog(tables.jobs,guidePlugin,env.log,task);assert.equal(score.valid,true,JSON.stringify(score));
  assert.ok(score.quality>=1.2);m.dispose();
});

test('G6c guide hold does not announce a finished beat until actual release',()=>{
  const task=guidePlugin.makeTask('hold:feedback','hoc_viec',guideContext()),env=environment(task),m=mountGuide(env.opts),s=task.stops[0];
  env.at(s.walk.startAtMs);m.update();env.key('keydown','KeyW');
  assert.equal(env.root.querySelector('.g6-feedback-word').textContent,'');
  env.at(s.walk.endAtMs);m.update();env.key('keyup','KeyW');
  assert.ok(env.root.querySelector('.g6-feedback-word').textContent.length>0);m.dispose();
});

test('G6c cloned task scoring tolerances drive photo bands and guide gather HUD directly',()=>{
  const task=structuredClone(photoPlugin.makeTask('hud:photo','tho',{gameHour:7}));
  const predicates=task.tolerances.perfect.predicates;
  Object.assign(predicates.find(p=>p.metric==='subjectFill'),{min:.4,max:.5});predicates.find(p=>p.metric==='horizonDeg').value=2;
  const env=environment(task),mounted=mountPhoto(env.opts);assert.ok(env.root.textContent.includes('40–50%'));assert.ok(env.root.textContent.includes('±2°'));mounted.dispose();
  const guide=structuredClone(guidePlugin.makeTask('hud:guide','hoc_viec',guideContext()));
  guide.tolerances.gather.perfect.predicates.find(p=>p.metric==='gatherMs').value=1000;
  const other=environment(guide),m=mountGuide(other.opts);assert.ok(other.root.textContent.includes('≤1 s'));m.dispose();
});

test('G6c photo preserves caller camera until a pose starts the capture session, then restores on dispose',()=>{
  const t=photoPlugin.makeTask('camera:entry','tho',{gameHour:7}),env=environment(t),port=env.opts.camera;
  port.setPose({position:{x:2,y:0,z:3},camera:{x:2,y:4,z:12,qx:0,qy:0,qz:0,qw:1,fov:48},landmarkId:null,tags:[]});
  const before=port.read();port.enter=()=>({dispose:()=>port.setPose(before)});
  const m=mountPhoto(env.opts);assert.deepEqual(port.read(),before);
  env.at(t.poseCue.targetAtMs);env.click(`pose-${t.brief.poseIndex}`);assert.deepEqual(port.read().camera,t.view.camera);
  m.dispose();assert.deepEqual(port.read(),before);
});
