import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoice,opusLowDelay} from '../../js/voice/client.js';
import {createCloudflareVoice} from '../../js/voice/cloudflare.js';

test('authoritative adult default selects nearby voice without capturing; minor stays opt-in and user choice survives policy refresh',async()=>{
 for(const adult of [false,true]){
  const v=createVoice({send:()=>{}});
  await v.receive({type:'voice.policy',available:false,enabled:false});
  await v.receive({type:'voice.policy',available:true,enabled:true,calls:true,proximity:true,defaultProximity:adult});
  assert.equal(v.snapshot().proximity,adult);assert.equal(v.snapshot().microphone,false);
  v.proximity(false);
  await v.receive({type:'voice.policy',defaultProximity:true});
  assert.equal(v.snapshot().proximity,false);
  v.disconnected();
 }
});
test('coming-soon policy never captures or starts media, including reconnect and stale capability flags',async()=>{
 const sent=[],v=createVoice({send:m=>sent.push(m)});
 for(let i=0;i<2;i++){
  v.connect();await v.receive({type:'voice.policy',available:false,enabled:false,calls:false,proximity:false});
  assert.equal(await v.enable(),false);await v.call(2);await v.answer();v.hold(true);
  assert.equal(v.snapshot().microphone,false);assert.deepEqual(v.snapshot().peers,[]);
  assert.ok(sent.every(m=>m.type==='voice.config'));v.disconnected();
 }
 await v.receive({type:'voice.policy',available:false,enabled:true,calls:true,proximity:true});
 assert.equal(await v.enable(),false);assert.equal(v.snapshot().error,'');
});
test('voice starts only with explicit config; repeated policy cannot create a WS feedback loop', async()=>{
 const sent=[],v=createVoice({send:m=>sent.push(m)});assert.equal(await v.enable(),false);v.connect();v.connect();assert.equal(sent.length,1);
 await v.receive({type:'voice.policy',enabled:true,proximity:true,calls:true,selfId:1,iceServers:[{urls:'stun:example.invalid'}]});
 await v.receive({type:'voice.policy',enabled:true,proximity:true,calls:true});assert.equal(sent.length,1);assert.equal(v.snapshot().policy.iceServers.length,1);
 v.proximity(true);await v.receive({type:'voice.call',action:'incoming',callId:'1',peer:2});assert.equal(sent.at(-1).proximity,false);
 await v.receive({type:'voice.call',action:'ended',callId:'1'});assert.equal(sent.at(-1).proximity,true);
 v.disconnected();assert.equal(v.snapshot().microphone,false);assert.equal(v.snapshot().policy.enabled,undefined);v.connect();assert.equal(sent.at(-1).type,'voice.config');
});
test('voice policy revocation fails closed without trusting a local age or permission claim',async()=>{
 const v=createVoice({send:()=>{}});await v.receive({type:'voice.policy',enabled:false,proximity:true,calls:true});assert.equal(await v.enable(),false);v.hold(true);assert.equal(v.snapshot().microphone,false);v.disable();assert.equal(v.snapshot().held,false);
});
test('Opus munging requests FEC-compatible DTX and twenty millisecond minimum',()=>{
 const s=opusLowDelay('a=fmtp:111 minptime=20;useinbandfec=1;usedtx=0\r\na=ptime:20\r\n');assert.match(s,/useinbandfec=1/);assert.match(s,/minptime=20/);assert.match(s,/usedtx=1/);assert.match(s,/a=ptime:20/);assert.doesNotMatch(s,/usedtx=0/);
});
test('Cloudflare uses server SDP operations and closes every connection on teardown',async()=>{
 const prior=globalThis.RTCPeerConnection,pcs=[],sent=[];
 class FakePC { constructor(){this.iceGatheringState='complete';this.connectionState='connected';pcs.push(this);} addTransceiver(){} getTransceivers(){return [{mid:'0'}];} async createOffer(){return {type:'offer',sdp:'local'};} async createAnswer(){return {type:'answer',sdp:'local'};} async setLocalDescription(d){this.localDescription={...d,toJSON:()=>d};} async setRemoteDescription(d){this.remoteDescription=d;} close(){this.closed=true;} }
 globalThis.RTCPeerConnection=FakePC;let cf;
 try {cf=createCloudflareVoice({send:m=>{sent.push(m);queueMicrotask(()=>cf.receive({reqId:m.reqId,result:m.operation==='publish'?{sessionDescription:{type:'answer',sdp:'remote'}}:m.operation==='subscribe'?{sessionDescription:{type:'offer',sdp:'remote'}}:{}}));},iceServers:[],stream:{getTracks:()=>[{}]},lowDelay:s=>s});
 await cf.subscribe(2,()=>{});assert.ok(sent.every(m=>typeof m.reqId==='string'));assert.deepEqual(sent.map(m=>m.operation),['create','publish','create','subscribe','answer']);assert.deepEqual(sent.map(m=>m.slot),['publish','publish',2,2,2]);assert.ok(sent.every(m=>!Object.keys(m).some(k=>/secret|token|sessionId/i.test(k))));cf.stop();assert.ok(pcs.every(p=>p.closed));await assert.rejects(cf.subscribe(2,()=>{}));}
 finally {globalThis.RTCPeerConnection=prior;cf?.stop();}
});
