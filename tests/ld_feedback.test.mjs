import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackSubmit, initDemoFeedback, safeFeedbackDiagnostics } from '../js/demo_feedback.js';

const draft = (overrides={}) => ({kind:'bug',description:'Lỗi chuyển cảnh',steps:'Mở bản đồ rồi đóng',
  withImage:false,diagnostics:()=>({version:'fixture',logs:[]}),...overrides});

test('offline keeps the draft in RAM, makes zero requests, and explicit retry succeeds',async()=>{
  let online=false, calls=0;
  const d=draft();
  const s=createFeedbackSubmit({online:()=>online,capture:()=>assert.fail('no capture'),request:async body=>{
    calls++;assert.match(body.description,/Bước tái hiện:\nMở bản đồ rồi đóng/);return {ok:true,id:17};
  }});
  assert.equal((await s.submit(d)).state,'offline');assert.equal(calls,0);
  online=true;assert.equal((await s.submit(d)).state,'sent');assert.equal(calls,1);
  assert.equal(d.description,'Lỗi chuyển cảnh');
});

test('double click shares one in-flight request and unknown result needs explicit repeat',async()=>{
  let done,calls=0;
  const s=createFeedbackSubmit({online:()=>true,capture:()=>null,request:()=>{
    calls++;return new Promise(resolve=>{done=resolve;});
  }});
  const first=s.submit(draft());
  assert.equal((await s.submit(draft())).state,'busy');assert.equal(calls,1);
  done({ok:false,error:'network'});assert.equal((await first).state,'uncertain');
  assert.equal((await s.submit(draft())).state,'uncertain');assert.equal(calls,1);
  const retry=s.submit(draft(),true);done({ok:true,id:18});
  assert.equal((await retry).state,'sent');assert.equal(calls,2);
});

test('clear 400/401/429 failures allow retry; 500 and missing receipt remain uncertain',async()=>{
  for(const error of ['bad_request','unauthorized','rate_limited']) {
    let calls=0;
    const s=createFeedbackSubmit({online:()=>true,capture:()=>null,request:async()=>{calls++;return {ok:false,error};}});
    assert.deepEqual(await s.submit(draft()),{state:'rejected',error});
    assert.equal(s.uncertain,false);await s.submit(draft());assert.equal(calls,2);
  }
  for(const response of [{ok:false,error:'internal'}, {ok:true}]) {
    let calls=0;
    const s=createFeedbackSubmit({online:()=>true,capture:()=>null,request:async()=>{calls++;return response;}});
    assert.equal((await s.submit(draft())).state,'uncertain');
    await s.submit(draft());assert.equal(calls,1);
  }
});

test('failed or expired image never silently drops from the request',async()=>{
  let calls=0,captures=0;
  const s=createFeedbackSubmit({online:()=>true,capture:async()=>{captures++;return null;},request:async body=>{
    calls++;assert.equal(body.screenshot,null);return {ok:true,id:19};
  }});
  assert.equal((await s.submit(draft({withImage:true}))).state,'image_failed');
  assert.equal(captures,1);assert.equal(calls,0);
  assert.equal((await s.submit(draft({withImage:false}))).state,'sent');assert.equal(calls,1);
  const broken=createFeedbackSubmit({online:()=>true,capture:()=>{throw Error('canvas unavailable');},request:()=>assert.fail('no upload')});
  assert.equal((await broken.submit(draft({withImage:true}))).state,'image_failed');
});

test('public solo never creates feedback UI or performs network requests',()=>{
  let calls=0;
  assert.equal(initDemoFeedback({solo:true,net:{demo(){calls++;}}}),null);
  assert.equal(initDemoFeedback({net:null}),null);assert.equal(calls,0);
});

test('VI/EN input bound includes reproduction steps without collecting unrelated data',async()=>{
  let sent;
  const s=createFeedbackSubmit({online:()=>true,capture:()=>null,request:async body=>{sent=body;return {ok:true,id:20};}});
  assert.equal((await s.submit(draft({description:'Đèn nhấp nháy / Flickering light',steps:'Bước 1: đi bộ 🚶'}))).state,'sent');
  assert.match(sent.description,/Bước 1: đi bộ 🚶/);
  assert.equal(sent.screenshot,null);assert.equal(Object.hasOwn(sent,'audio'),false);
  assert.equal((await s.submit(draft({description:'a'.repeat(2000),steps:'x'}))).state,'too_long');
});

test('automatic diagnostic attachment excludes chat, mic, credentials and URL query',()=>{
  const out=safeFeedbackDiagnostics(['boot','[hp chat] private','voice stream','recovery code 123',
    'GPU https://example.test/path?token=secret','Bearer abc'], 'token: private');
  assert.deepEqual(out.logs,['boot']);
  assert.equal(out.lastError,'');
});
