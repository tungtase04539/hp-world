import assert from 'node:assert/strict';
import { openGame,args } from './launch.mjs';
const A=args();
const g=await openGame({port:A.get('port','9662'),quality:'lite'});
try {
  const p=g.pg;
  await p.locator('#demoFeedbackButton').click();
  await p.locator('#demoFeedbackDialog').waitFor({state:'visible'});
  assert.equal(await p.locator('#demoFeedbackDialog textarea').count(),1);
  await p.getByRole('button',{name:/Cài đặt dữ liệu|Data settings/}).click();
  assert.match(await p.locator('#demoFeedbackDialog').innerText(),/30/);
  assert.equal(await p.locator('#demoFeedbackDialog input[type=checkbox]').isChecked(),false);
  await p.keyboard.press('Escape');
  // Exercise actual render capture and UI submission with an in-page transport.
  // Authentication/storage/size limits are covered against the real HTTP server by node:test.
  await p.evaluate(async()=>{
    document.getElementById('demoFeedbackButton').remove();document.getElementById('demoFeedbackDialog').remove();
    const {initDemoFeedback}=await import('/js/demo_feedback.js');
    window.__d2sent=[];
    const hp=window.__hp;
    initDemoFeedback({renderer:hp.renderer,pState:hp.pState,cam:{yaw:0},tier:hp.tier,input:{},ui:{toast(){}},
      net:{online:false,demo:async(path,method,body)=>{window.__d2sent.push({path,method,body});return path==='config'?{ok:true}:{ok:true,enabled:body?.enabled};}},
    });
  });
  await p.locator('#demoFeedbackButton').click();
  await p.locator('#demoFeedbackDialog textarea').fill('QA feedback');
  await p.getByRole('button',{name:/^Gửi góp ý$|^Send feedback$/}).click();
  await p.waitForFunction(()=>window.__d2sent.some(r=>r.path==='feedback'));
  const payload=await p.evaluate(()=>window.__d2sent.find(r=>r.path==='feedback').body);
  assert.match(payload.screenshot,/^data:image\/jpeg;base64,/);
  assert.ok(payload.screenshot.length<=140000);
  assert.equal(payload.description,'QA feedback');assert.ok(Number.isFinite(payload.diagnostics.position.x));
  await p.keyboard.press('Escape');
  await p.setViewportSize({width:390,height:844});
  await p.locator('#rotateHint').waitFor({state:'visible'});
  await p.locator('#rotateDismiss').click();
  await p.locator('#demoFeedbackButton').click();
  const size=await p.locator('#demoFeedbackDialog').boundingBox();
  assert.ok(size.x>=0 && size.width<=390,'mobile dialog stays inside viewport');
  await p.getByRole('button',{name:/Khảo sát cuối buổi|End-session survey/}).click();
  assert.equal(await p.locator('#demoFeedbackDialog textarea').count(),2);
  await p.getByRole('button',{name:/Bỏ qua|Skip/}).click();
  const voice=await p.evaluate(async()=>{
    const {createVoiceEvidence}=await import('/js/demo_voice_evidence.js');
    const ac=new AudioContext(),source=ac.createOscillator(),dest=ac.createMediaStreamDestination();
    source.connect(dest);source.start();
    const b=createVoiceEvidence();
    try {b.enable(true);b.attach({netId:123,stream:dest.stream});await new Promise(r=>setTimeout(r,5500));const e=await b.evidence(123);return {segments:e?.audio.length,mime:e?.mime};}
    finally{b.enable(false);source.stop();await ac.close();}
  });
  assert.ok(voice.segments>0,'real MediaRecorder produces independently playable evidence');
  assert.equal(g.errors.length,0,JSON.stringify(g.errors));
  console.log('D2 desktop/mobile modal, JPEG payload, consent notice, synthetic voice recorder, survey skip: OK; 0 JS errors');
} finally {await g.close();}
