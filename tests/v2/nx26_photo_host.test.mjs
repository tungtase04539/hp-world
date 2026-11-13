import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fixture} from './fixtures/nx26/node.mjs';
import {startI1Client} from '../../js/v2/integration/boot.js';
import {encodeShot,decodeShot} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {eventsHash} from '../../js/shared/v2/jobs/score_util.js';

async function start(f,{delay=0,offset=0}={}){
  await f.boot();const offer=f.offer();assert.equal(offer.available,true,offer.reason);f.nearby(offer.task);f.game.pState.pos.x+=offset;
  const runner=f.client.jobs.runner('chup_anh'),before=f.mono,pending=runner.start(offer,{root:f.root});
  f.advance(delay);await pending;
  assert.equal(runner.snapshot().startedAt,before+delay);
  return {runner,offer,task:offer.task};
}
async function poseAndOpen(f,task){
  f.advance(task.poseCue.targetAtMs);f.click(`pose-${task.brief.poseIndex}`);
  f.advance(1753);f.click('camera');await f.turn();
}
const shotEvents=f=>{const list=[];f.events.addEventListener('hp-photo-shot',e=>list.push(e.detail));return list;};

test('NX26 default I1 accepts a real G6 photo offer and logs the existing Photo4 producer',async()=>fixture(async f=>{
  await f.boot();const offer=f.offer();assert.equal(offer.available,true,offer.reason);f.nearby(offer.task);
  const runner=f.client.jobs.runner('chup_anh');
  try{await runner.start(offer,{root:f.root});}
  catch(error){assert.fail('default I1 must mount Photo4 before G2 accept; base rejects '+error.message);}
  f.advance(offer.task.poseCue.targetAtMs);f.click(`pose-${offer.task.brief.poseIndex}`);
  f.advance(1753);f.click('camera');await f.turn();
  await f.shutter();await f.encode();
  assert.equal(runner.mount.inspect().attempts,1);
  assert.equal(runner.snapshot().eventCount,2);
  runner.dispose();
}));

test('NX26 Provides version 1 and all required integration seams remain present',async()=>{
  const file='js/jobs4/service/photo_host.js',source=await readFile(file,'utf8'),host=await import('../../'+file);
  assert.match(source,/export const PHOTO_JOB_HOST_VERSION\s*=\s*1\b/);
  assert.match(source,/export function createPhotoJobHost\(/);assert.equal(host.PHOTO_JOB_HOST_VERSION,1);
  const requires=[['js/ui/photo4.js',/export function createPhotoMode\(/],['js/ui/photo4.js',/hp-photo-shot/],
    ['js/dot3q.js',/ctx\.openPhoto = openPhoto/],['js/jobs4/service/photo.js',/export function mountPhoto\(/],
    ['js/jobs4/service/photo.js',/clock\.captureToElapsedMs\(d\.capturedAtMs\)/],
    ['js/jobs4/service/frame.js',/camera\?\.enter\?\.\(\{ root: body, task,/],
    ['js/jobs4/service/frame.js',/cameraHandle\?\.update\?\.\(elapsedMs\)/],
    ['js/v2/integration/jobs.js',/serviceMount=options\.serviceMount\?\.\(\{game,task:offer\.task,root:args\?\.root\}\)/],
    ['js/v2/integration/jobs.js',/service_capture_port_required/],
    ['js/v2/integration/boot.js',/jobs=await createI1ClientJobs\(game,\{\.\.\.deps\.jobs,/],
    ['js/v2/world.js',/export function createWorldClock\(/],
    ['js/jobs4/service/photo.js',/const captureTarget = options\.captureTarget/],
    ['js/v2/integration/boot.js',/export function isI1V2Enabled\(game\)/],['js/jobs4/runner.js',/started = now\(\)/]];
  for(const [path,pattern]of requires)assert.match(await readFile(path,'utf8'),pattern,path);
});

test('NX26 first-use readiness awaits lazy Photo4 without showing or replacing the single instance',async()=>fixture(async f=>{
  assert.equal(f.opens,0);assert.equal(f.doc.querySelector('.d4-photo'),null);
  await f.boot();assert.deepEqual(await f.game.photoJobHost.ready,{ok:true});
  const one=f.photo,root=f.doc.querySelector('.d4-photo');assert.ok(one);assert.equal(root.hidden,true);
  assert.equal(f.game.photoMode,undefined);assert.equal(f.doc.body.classList.contains('d4-photograph'),false);
  assert.equal(f.opens,1);await f.game.photoJobHost.prepare();assert.equal(f.photo,one);
  assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);assert.equal(root.hidden,true);
}));

test('NX26 boot before dot3q entry appears prepares once on the existing frame hook, without manual retry',async()=>fixture(async f=>{
  const entry=f.game.openPhoto;delete f.game.openPhoto;await f.boot();
  assert.equal((await f.game.photoJobHost.ready).code,'photo_entry_unavailable');assert.equal(f.opens,0);
  f.game.openPhoto=entry;f.frame();await f.turn();await f.turn();
  assert.equal(f.opens,1);assert.deepEqual(await f.game.photoJobHost.ready,{ok:true});assert.equal(f.doc.querySelector('.d4-photo').hidden,true);
  for(let i=0;i<3;i++){f.frame();await f.turn();}assert.equal(f.opens,1);
  const offer=f.offer();f.nearby(offer.task);const runner=f.client.jobs.runner('chup_anh');await runner.start(offer,{root:f.root});
  assert.equal(runner.mount.inspect().disposed,false);runner.dispose();
}));

test('NX26 swallowed registration failure refuses before real G2 accept, cleans up, and retries',async()=>{
  let broken=true;await fixture(async f=>{
    await f.boot();const host=f.game.photoJobHost;
    assert.deepEqual(await host.ready,{ok:false,code:'photo_registration_unavailable'});
    const offer=f.offer();f.nearby(offer.task);
    await assert.rejects(f.client.jobs.runner('chup_anh').start(offer,{root:f.root}),/photo_registration_unavailable/);
    assert.equal(f.client.jobs.state().active,null);assert.equal(f.doc.querySelector('.d4-photo'),null);
    broken=false;assert.deepEqual(await host.prepare(),{ok:true});
    const r=f.client.jobs.runner('chup_anh');await r.start(offer,{root:f.root});
    assert.equal(f.client.jobs.state().active.taskId,offer.taskId);r.dispose();
  },{registrationFailure:()=>broken});
});

test('NX26 missing entry, timeout, abort and late preparation stay hidden and permit a fresh prepare',async()=>fixture(async f=>{
  const {createPhotoJobHost}=await import('../../js/jobs4/service/photo_host.js');
  const entry=f.game.openPhoto;delete f.game.openPhoto;
  const missing=createPhotoJobHost(f.game);assert.equal((await missing.ready).code,'photo_entry_unavailable');
  assert.throws(()=>missing.serviceMount({task:{jobId:'chup_anh'}}),/photo_entry_unavailable/);missing.dispose();
  let release;f.game.openPhoto=opts=>new Promise(resolve=>{release=()=>entry(opts).then(resolve);});
  const h=createPhotoJobHost(f.game,{readyTimeoutMs:10});assert.equal((await h.ready).code,'photo_ready_timeout');
  await release();assert.equal(f.game.photoMode,undefined);assert.equal(f.doc.querySelector('.d4-photo').hidden,true);
  f.game.openPhoto=entry;assert.deepEqual(await h.prepare(),{ok:true});h.dispose();
  const controller=new AbortController();f.game.openPhoto=()=>new Promise(()=>{});
  const a=createPhotoJobHost(f.game,{signal:controller.signal,readyTimeoutMs:100});controller.abort();
  assert.equal((await a.ready).code,'photo_session_unavailable');a.dispose();
}));

test('NX26 location feedback precedes G2 acceptance; nearby evidence is always the actual avatar',async()=>fixture(async f=>{
  await f.boot();const offer=f.offer();
  f.game.pState.pos.set(100000,0,100000);const before=f.game.pState.pos.clone();
  await assert.rejects(f.client.jobs.runner('chup_anh').start(offer,{root:f.root}),/photo_location_required/);
  assert.deepEqual(f.game.pState.pos,before);assert.equal(f.client.jobs.state().active,null);
  assert.match(f.messages.at(-1),/Quá xa điểm chụp.*hãy lại gần hơn/);
  f.nearby(offer.task);f.game.pState.pos.x+=1.25;const actual=f.game.pState.pos.clone();
  const r=f.client.jobs.runner('chup_anh');await r.start(offer,{root:f.root});
  const shots=shotEvents(f);await poseAndOpen(f,offer.task);await f.shutter();await f.encode();
  assert.deepEqual(shots[0].position,{x:actual.x,y:actual.y,z:actual.z});
  assert.notEqual(shots[0].position.x,offer.task.view.position.x);assert.deepEqual(f.game.pState.pos,actual);r.dispose();
}));

test('NX26 delayed accept and delayed toBlob bind actual runner zero; wall jumps and later pose do not retimestamp pixels',async()=>fixture(async f=>{
  const {runner:r,task,offer}=await start(f,{delay:5234}),shots=shotEvents(f);
  await poseAndOpen(f,task);f.advance(127);f.wallJump(6*3600000);
  const actual=f.game.pState.pos.clone(),camera=f.game.photoMode.camera;
  await f.shutter();const copied=f.encodings[0].copiedMono,savedCamera=camera.clone();
  const expectedElapsed=copied-r.snapshot().startedAt;
  f.advance(6789);camera.position.x+=2;camera.fov=72;f.game.pState.pos.x+=3;
  await f.encode();assert.equal(shots.length,1);assert.equal(shots[0].camera.x,savedCamera.position.x);
  assert.equal(shots[0].camera.fov,savedCamera.fov);assert.equal(shots[0].position.x,actual.x);
  assert.equal(r.mount.inspect().attempts,1);assert.ok(r.snapshot().elapsedMs-expectedElapsed>6000);
  f.photo.hide();assert.equal(r.mount.inspect().selected,1);assert.equal(f.doc.activeElement,f.root);
  f.advance(task.durationMs-r.snapshot().elapsedMs);r.update();f.click('deliver');await f.turn();await f.turn();
  assert.equal(r.snapshot().result?.finished,true);
  const expected=[{atMs:task.poseCue.targetAtMs,reactionMs:task.poseCue.targetAtMs,kind:'pose',payload:{i:task.brief.poseIndex}},
    {atMs:expectedElapsed,reactionMs:expectedElapsed-task.poseCue.targetAtMs-task.actionDelayMs,kind:'shot',payload:encodeShot(shots[0],1)},
    {atMs:task.durationMs,reactionMs:task.durationMs-task.delivery.scheduledMs,kind:'deliver',payload:{s:1}}];
  const row=f.client.jobs.state().tasks.find(x=>x.taskId===offer.taskId);
  assert.equal(row.eventsHash,eventsHash(expected),'G2 committed log has the producer time, not encoding completion');
  assert.equal(r.snapshot().result.valid,true,JSON.stringify(r.snapshot().result));
  const evidence={startedAt:r.snapshot().startedAt,acceptDelayMs:5234,pixelCopyMonotonicMs:copied,
    capturedAtMs:shots[0].capturedAtMs,expectedElapsedMs:expectedElapsed,encodingDelayMs:6789,
    committedEvents:expected,alignmentErrorMs:0,wallJumpMs:6*3600000,result:r.snapshot().result};
  if(process.env.NX26_EVIDENCE)await writeFile(process.env.NX26_EVIDENCE+'/clock.json',JSON.stringify(evidence,null,2));
}));

test('NX26 partial pose, normalized quaternion and lens survive orbit frames; release restores only its own camera/focus',async()=>fixture(async f=>{
  await f.boot();const task=f.offer().task;f.nearby(task);
  const ports=f.game.photoJobHost.serviceMount({game:f.game,task,root:f.root});
  const ordinary=f.game.camera.clone(),handle=ports.camera.enter({task,root:f.root});
  const rendered=f.game.photoMode.camera;
  assert.ok(rendered.position.distanceTo(f.game.pState.pos.clone().add({x:0,y:1.7,z:0}))<=12+1e-8,'enter constrains the real clone before its first frame');
  ports.camera.setPose({camera:{qx:0,qy:2,qz:0,qw:2,fov:37,x:f.game.pState.pos.x+100,y:-100}});
  const camera=rendered.clone(),p=f.game.pState.pos;
  assert.ok(Math.abs(rendered.quaternion.length()-1)<1e-10);assert.ok(rendered.position.distanceTo(p.clone().add({x:0,y:1.7,z:0}))<=12+1e-8);
  assert.ok(rendered.position.y>=.5);f.frame();assert.ok(rendered.position.distanceTo(camera.position)<1e-8);assert.equal(rendered.fov,37);
  assert.deepEqual(rendered.quaternion.toArray(),camera.quaternion.toArray());assert.deepEqual(f.game.camera.position,ordinary.position);
  assert.deepEqual(ports.camera.read().position,{x:p.x,y:p.y,z:p.z});
  assert.throws(()=>ports.camera.setPose({camera:{qx:0,qy:0,qz:0,qw:0}}),/photo_pose_invalid/);
  const replacement={camera:{replacement:true}},focus=f.doc.createElement('button');f.doc.body.append(focus);focus.focus();f.game.photoMode=replacement;
  handle.dispose();assert.equal(f.game.photoMode,replacement);assert.equal(f.doc.activeElement,focus);
}));

test('NX26 a foreign camera owner prevents input/focus restoration even while Photo4 still has focus',async()=>fixture(async f=>{
  const {runner:r,task}=await start(f);await poseAndOpen(f,task);
  let focusRestored=0,inputReleased=0;f.root.focus=()=>{focusRestored++;};f.game.releaseKeys=()=>{inputReleased++;};
  const replacement={camera:{replacement:true}};f.game.photoMode=replacement;r.dispose();
  assert.equal(f.game.photoMode,replacement);assert.equal(focusRestored,0);assert.equal(inputReleased,0);
}));

test('NX26 fractional pixel time agrees with the actual runner within one millisecond',async()=>fixture(async f=>{
  f.advance(.375);const {runner:r,task,offer}=await start(f,{delay:1234.625}),shots=shotEvents(f);
  await poseAndOpen(f,task);f.advance(.8125);await f.shutter();
  const actual=f.encodings[0].copiedMono-r.snapshot().startedAt;
  f.advance(2197.125);await f.encode();assert.equal(r.mount.inspect().attempts,1);f.photo.hide();
  f.advance(task.durationMs-r.snapshot().elapsedMs);r.update();f.click('deliver');await f.turn();await f.turn();
  const quantized=Math.round(actual),events=[
    {atMs:task.poseCue.targetAtMs,reactionMs:task.poseCue.targetAtMs,kind:'pose',payload:{i:task.brief.poseIndex}},
    {atMs:quantized,reactionMs:quantized-task.poseCue.targetAtMs-task.actionDelayMs,kind:'shot',payload:encodeShot(shots[0],1)},
    {atMs:task.durationMs,reactionMs:task.durationMs-task.delivery.scheduledMs,kind:'deliver',payload:{s:1}}];
  const row=f.client.jobs.state().tasks.find(x=>x.taskId===offer.taskId);
  assert.equal(row.eventsHash,eventsHash(events));assert.ok(Math.abs(quantized-actual)<=1);
  if(process.env.NX26_EVIDENCE)await writeFile(process.env.NX26_EVIDENCE+'/clock-fractional.json',JSON.stringify({startedAt:r.snapshot().startedAt,pixelElapsedMs:actual,recordedAtMs:quantized,alignmentErrorMs:quantized-actual,eventsHash:row.eventsHash},null,2));
}));

test('NX26 Photo4 orbit controls move the borrowed camera explicitly and release restores its original lens',async()=>fixture(async f=>{
  const {runner:r,task}=await start(f),shots=shotEvents(f);await poseAndOpen(f,task);
  const rendered=f.game.photoMode.camera,prior=rendered.position.clone(),lens=rendered.fov;
  const orbit=f.doc.querySelector('.a4-photo-controls').querySelector('input');orbit.value='1.2';orbit.oninput();
  assert.ok(rendered.position.distanceTo(prior)>1);assert.equal(rendered.fov,lens);
  const positioned=rendered.position.clone();f.frame();assert.ok(rendered.position.distanceTo(positioned)<1e-8);
  await f.shutter();orbit.value='.8';orbit.oninput();await f.encode();await f.turn();
  assert.equal(shots.length,0,'changing the actual Photo4 pose invalidates an unfinished encoding without aborting the task');
  assert.equal(r.mount.inspect().attempts,0);
  f.photo.hide();await f.turn();r.dispose();
  await f.game.openPhoto({tags:['tour'],landmarkId:'opera'});f.frame();assert.equal(f.game.photoMode.camera.fov,60);
  assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);f.photo.hide();
}));

test('NX26 forged public DTOs, duplicate shutters, old task DTOs and replay cannot reach the private G6 channel',async()=>fixture(async f=>{
  const {runner:r,task}=await start(f),shots=shotEvents(f);await poseAndOpen(f,task);
  const forged={version:1,photoId:'forged',blob:new Blob(['png'],{type:'image/png'}),capturedAtMs:Date.now(),width:640,height:360,...structuredClone(task.view)};
  f.events.dispatchEvent(new CustomEvent('hp-photo-shot',{detail:forged}));assert.equal(r.mount.inspect().attempts,0);
  await f.shutter();await f.shutter();assert.equal(f.encodings.length,1);await f.encode();assert.equal(r.mount.inspect().attempts,1);
  const committed=shots.at(-1);assert.equal(Object.keys(committed).length,10);assert.ok(Object.isFrozen(committed.camera));
  f.photo.hide();await f.turn();f.advance(1753);r.update();f.click('camera');await f.turn();
  for(const dto of [committed,{...committed,photoId:'other-task'},{...committed,capturedAtMs:committed.capturedAtMs-1000}])f.events.dispatchEvent(new CustomEvent('hp-photo-shot',{detail:dto}));
  assert.equal(r.mount.inspect().attempts,1);f.advance(3);await f.shutter();await f.encode();assert.equal(r.mount.inspect().attempts,2);r.dispose();
}));

test('NX26 close during encoding invalidates unfinished shot and reopen retains the same G6 task',async()=>fixture(async f=>{
  const {runner:r,task}=await start(f),shots=shotEvents(f);await poseAndOpen(f,task);await f.shutter();
  f.photo.hide();await f.turn();await f.encode();assert.equal(shots.length,0);assert.equal(r.mount.inspect().attempts,0);
  f.advance(1753);r.update();f.click('camera');await f.turn();f.advance(10);await f.shutter();await f.encode();
  assert.equal(r.mount.inspect().attempts,1);f.photo.hide();assert.equal(r.mount.inspect().selected,1);r.dispose();
  assert.equal(f.game.photoMode,undefined);
}));

test('NX26 changed pose and abort invalidate encoding before a second task can borrow the instance',async()=>fixture(async f=>{
  const {runner:r,task,offer}=await start(f),shots=shotEvents(f);await poseAndOpen(f,task);await f.shutter();
  f.advance(1753);f.click(`pose-${(task.brief.poseIndex+1)%3}`);r.dispose();
  const next=f.client.jobs.runner('chup_anh');await next.start({...offer,status:'accepted',acceptedAt:f.client.jobs.state().active.acceptedAt},{root:f.root});
  assert.equal(f.doc.querySelectorAll('.d4-photo').length,1);await f.encode();assert.equal(shots.length,0);assert.equal(next.mount.inspect().attempts,0);
  next.dispose();assert.equal(f.game.photoMode,undefined);
}));

test('NX26 account/session change drops in-flight producer and releases G6 listeners and owned fields',async()=>fixture(async f=>{
  const {runner:r,task}=await start(f),shots=shotEvents(f);await poseAndOpen(f,task);await f.shutter();
  const mount=r.mount;f.game.net.online=true;f.events.dispatchEvent(new Event('storage'));
  assert.equal(f.client.signal.aborted,true);assert.equal(mount.inspect().listenerActive,false);
  await f.encode();assert.equal(shots.length,0);assert.equal(f.game.photoMode,undefined);assert.equal(f.game.photoJobHost,undefined);
}));

test('NX26 flag-off gates precede every fetch, hook, DOM, clock and host option read',async()=>{
  const {createPhotoJobHost}=await import('../../js/jobs4/service/photo_host.js');
  const game=new Proxy({v2:{search:'?v2=0'}},{get(target,key){if(key==='v2')return target.v2;throw Error('off game read '+String(key));}});
  const deps=new Proxy({},{get(_t,key){throw Error('off option read '+String(key));}});
  const result=await startI1Client(game,deps),host=createPhotoJobHost(game,deps);
  assert.equal(result.enabled,false);assert.equal(host.enabled,false);assert.equal(host.serviceMount({task:{jobId:'chup_anh'}}),undefined);host.dispose();result.dispose();
});

test('NX26 caller mounts for other services and complete injected camera ports pass through unchanged',async()=>fixture(async f=>{
  const {createPhotoJobHost}=await import('../../js/jobs4/service/photo_host.js');let calls=0;
  const supplied={camera:{read(){},setPose(){},capture(){}},clock:{captureToElapsedMs(){}},scene:{mount(){},set(){}},assets:{resolve(){}}};
  const h=createPhotoJobHost(f.game,{serviceMount:()=>{calls++;return supplied;}});await h.ready;
  assert.equal(h.serviceMount({task:{jobId:'nghe_si'}}),supplied);
  assert.equal(h.serviceMount({task:{jobId:'chup_anh'}}),supplied);assert.equal(calls,2);h.dispose();
  const scene={set(){},mount(){return {dispose(){}};}},assets={acquire(){return {dispose(){}};}};
  const original=f.game.openPhoto;
  const h2=createPhotoJobHost(f.game,{serviceMount:()=>({scene,assets})});await h2.ready;
  const task=(await import('../../js/shared/v2/jobs/service/photo.js')).photoPlugin.makeTask(7,'hoc_viec',{gameHour:10});f.nearby(task);
  assert.throws(()=>h2.serviceMount({task,root:f.root}),/photo_clock_port_required/);assert.equal(f.game.openPhoto,original);h2.dispose();
}));

test('NX26 capture converter rejects unbound, duplicate, stale UTC and regressing monotonic samples',async()=>fixture(async f=>{
  const {createPhotoJobHost}=await import('../../js/jobs4/service/photo_host.js');
  const {photoPlugin}=await import('../../js/shared/v2/jobs/service/photo.js');
  const task=photoPlugin.makeTask(71,'hoc_viec',{gameHour:10});f.nearby(task);
  let mono=5000.25,utc=1000005,latest;
  const h=createPhotoJobHost(f.game,{sampleClock:()=>{latest={value:mono,utc};return mono;},latestClock:()=>latest});
  await h.ready;const ports=h.serviceMount({task,root:f.root}),handle=ports.camera.enter({task});
  assert.ok(Number.isNaN(ports.clock.captureToElapsedMs(utc)));
  let opened=ports.openCamera();opened.catch(()=>{});await f.turn();await f.shutter();
  await assert.rejects(opened,/photo_capture_cancelled/);assert.equal(f.encodings.length,0,'unbound producer never encodes');
  latest={value:mono,utc};handle.update(123.25);
  mono+=400.75;utc+=401;opened=ports.openCamera();opened.catch(()=>{});await f.turn();
  let detail,converted;ports.captureTarget.addEventListener('hp-photo-shot',e=>{detail=e.detail;converted=ports.clock.captureToElapsedMs(e.detail.capturedAtMs);});
  await f.shutter();await f.encode();await opened;
  assert.ok(detail);assert.equal(converted,524,'converter retains the exact producer sample through UTC quantization');
  assert.ok(Number.isNaN(ports.clock.captureToElapsedMs(detail.capturedAtMs)),'same stamp cannot be converted twice');
  assert.ok(Number.isNaN(ports.clock.captureToElapsedMs(detail.capturedAtMs-1)));
  mono+=100;utc+=3600000;opened=ports.openCamera();opened.catch(()=>{});await f.turn();await f.shutter();
  await assert.rejects(opened,/photo_capture_cancelled/);assert.equal(f.encodings.length,0,'stale UTC is rejected at producer boundary');
  handle.dispose();h.dispose();
  let sample={value:500,utc:1000000};
  const h2=createPhotoJobHost(f.game,{sampleClock:()=>sample.value,latestClock:()=>sample});await h2.ready;
  const p2=h2.serviceMount({task,root:f.root}),lease=p2.camera.enter({task});lease.update(0);
  sample={value:499,utc:1000000};lease.update(1);assert.equal(p2.camera.read(),null);
  assert.ok(Number.isNaN(p2.clock.captureToElapsedMs(1000000)));lease.dispose();h2.dispose();
}));

test('NX26 a removed entry or unreachable surface is refused before acceptance and null encoding can retry',async()=>fixture(async f=>{
  await f.boot();const offer=f.offer();f.nearby(offer.task);const entry=f.game.openPhoto;
  await assert.rejects(f.client.jobs.runner('chup_anh').start(offer,{}),/photo_root_required/);
  assert.equal(f.client.jobs.state().active,null);
  delete f.game.openPhoto;
  await assert.rejects(f.client.jobs.runner('chup_anh').start(offer,{root:f.root}),/photo_entry_unavailable/);
  assert.equal(f.client.jobs.state().active,null);f.game.openPhoto=entry;
  f.game.surfaceY=()=>100;
  await assert.rejects(f.client.jobs.runner('chup_anh').start(offer,{root:f.root}),/photo_camera_surface_unreachable/);
  assert.equal(f.client.jobs.state().active,null);f.game.surfaceY=()=>0;
  const r=f.client.jobs.runner('chup_anh');await r.start(offer,{root:f.root});await poseAndOpen(f,offer.task);
  await f.shutter();await f.encodings.shift().done(null);await f.turn();assert.equal(r.mount.inspect().attempts,0);
  f.photo.hide();f.advance(1753);r.update();f.click('camera');await f.turn();await f.shutter();await f.encode();
  assert.equal(r.mount.inspect().attempts,1);r.dispose();
}));

test('NX26 boot chains caller scene/assets and restores previous owned host descriptor on disposal',async()=>{
  let calls=0,mounts=0,sets=0,releases=0,assetReleases=0;
  const scene={mount(){mounts++;return {dispose(){releases++;}};},set(){sets++;}},assets={acquire(){return {dispose(){assetReleases++;}};}};
  const prior={prior:true};
  let activeFixture,clockReads=0;
  const jobOptions={clock:()=>{clockReads++;return activeFixture.mono;},serviceMount(){calls++;return {scene,assets};}};
  await fixture(async f=>{
    activeFixture=f;await f.boot();jobOptions.clock=()=>{throw Error('caller options were read again after boot');};
    const {runner:r,task}=await start(f);assert.notEqual(f.game.photoJobHost,prior);
    assert.equal(calls,1);assert.equal(mounts,1);assert.ok(sets>0);
    f.advance(task.poseCue.targetAtMs);f.click(`pose-${task.brief.poseIndex}`);assert.ok(sets>1);
    r.dispose();assert.equal(releases,1);assert.ok(assetReleases>0);assert.ok(clockReads>0);f.client.dispose();assert.equal(f.game.photoJobHost,prior);
  },{game:{photoJobHost:prior},deps:{jobs:jobOptions}});
});

test('NX26 boot warm-up of a failed preparePhoto stays silent and leaves game.ui.toast untouched',async()=>fixture(async f=>{
  const {createPhotoJobHost}=await import('../../js/jobs4/service/photo_host.js');
  const toast=f.game.ui.toast;f.game.openPhoto=async()=>{f.game.ui.toast('Chưa mở được chế độ ảnh');};
  f.game.preparePhoto=async()=>undefined;
  const before=f.messages.length;
  const h=createPhotoJobHost(f.game);assert.equal((await h.ready).code,'photo_registration_unavailable');
  assert.equal(f.messages.length,before);assert.equal(f.game.ui.toast,toast);h.dispose();
}));
