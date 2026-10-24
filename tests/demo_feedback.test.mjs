import test from 'node:test';
import assert from 'node:assert/strict';
import { createEventQueue, redactDiagnostic } from '../js/demo_feedback.js';
import { createVoiceEvidence } from '../js/demo_voice_evidence.js';
import { installDemoDiagnostics,diagnosticState } from '../js/demo_diagnostics.js';

test('D2 client keeps no events without consent and clears queued data on revocation',()=>{
  const q=createEventQueue();q.push({type:'position'});assert.deepEqual(q.take(),[]);
  q.set(true);for(let i=0;i<150;i++)q.push({type:'quest',id:String(i)});
  assert.equal(q.take().length,30);q.set(false);q.set(true);assert.deepEqual(q.take(),[]);
  assert.equal(redactDiagnostic('Bearer abc https://host/p?access=abc'),'[redacted] https://host/p');
  assert.match(redactDiagnostic('phone 0912345678'),/\[phone\]/);
});

test('D2 mic capture is opt-in, bounded, expired evidence omitted and disabling stops recorder',async()=>{
  let now=0,starts=0,stops=0,rec;
  class Recorder {
    static isTypeSupported(){return true;}
    constructor(){rec=this;this.state='inactive';}
    start(){starts++;this.state='recording';}
    stop(){stops++;this.state='inactive';this.onstop?.();}
  }
  const b=createVoiceEvidence({now:()=>now,Recorder});
  b.attach({netId:1,stream:{}});assert.equal(starts,0);
  b.enable(true);assert.equal(starts,1,'enabling also captures an already attached remote stream');
  rec.ondataavailable({data:new Blob([new Uint8Array([0x1a,0x45,0xdf,0xa3,1,2,3,4])])});
  const e=await b.evidence(1);assert.equal(e.audio.length,1);assert.equal(e.noticeAccepted,true);
  now=31000;assert.equal(await b.evidence(1),null);
  b.enable(false);assert.equal(stops,1);assert.equal(await b.evidence(1),null);
});

test('D2 early errors/unhandled rejections are deduplicated and diagnostics exclude chat',async()=>{
  const oldWindow=globalThis.window,oldInterval=globalThis.setInterval,originals={log:console.log,warn:console.warn,error:console.error};
  const w=new EventTarget();let flush;const sent=[];
  globalThis.window=w;globalThis.setInterval=fn=>{flush=fn;return 0;};
  try {
    installDemoDiagnostics(async body=>{sent.push(body);return {ok:true};});
    const e=new Event('error');e.message='TypeError https://host/p?token=secret';w.dispatchEvent(e);w.dispatchEvent(e);
    const r=new Event('unhandledrejection');r.reason=new Error('Promise failed');w.dispatchEvent(r);
    const before=diagnosticState.logs.length;console.log('[hp chat] PRIVATE');assert.equal(diagnosticState.logs.length,before);
    await flush();await flush();assert.equal(sent.length,2);
    assert.equal(sent[0].occurrences,2);
    assert.equal(sent[0].message,'TypeError https://host/p');assert.equal(sent[1].message,'Promise failed');
    assert.equal(diagnosticState.errors.length,0);
  }finally{globalThis.window=oldWindow;globalThis.setInterval=oldInterval;Object.assign(console,originals);}
});
