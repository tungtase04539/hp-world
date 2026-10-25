// Real createNet + asynchronous createSession API; transport and HTTP server are
// controlled so an unresolved accessToken Promise must fail authorization.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { makeDocument, makeStorage } from './dom_stub.mjs';
import { t, tf, onLangChange } from '../../js/i18n.js';
import { EVENT, CLOSE } from '../../js/shared/protocol.js';

const workers = [];
globalThis.Worker = class {
  constructor() { this.sent = []; workers.push(this); }
  postMessage(message) { this.sent.push(message); }
  terminate() {}
};
globalThis.document = makeDocument();
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth:1280, innerHeight:720 };
globalThis.location = { search:'', hostname:'localhost', href:'http://test.local/', hash:'' };
register('./loader.mjs', import.meta.url);
const { createNet } = await import('../../js/net/net.js');
const origin = 'http://test.local';
const account = { id:'qa-account', kind:'guest', nickname:'Guest', discriminator:'0001', displayName:'Guest#0001', ageBand:'18+' };
const response = (status, data) => ({ ok:status>=200 && status<300, status, json:async()=>data, headers:{get:()=>null} });
const tick = () => new Promise(resolve=>setTimeout(resolve,0));
async function until(predicate) { for(let i=0;i<400;i++){if(predicate())return;await tick();}assert.fail('network condition timed out'); }

test('D3-24: quest HTTP uses resolved session token; pending intent stays quiet, changed revision publishes state', async()=>{
  globalThis.document=makeDocument();
  globalThis.localStorage=makeStorage(new Map());
  localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:'refresh-one',account}}));
  const requests=[];
  let revision=3, changed=false;
  globalThis.fetch=async(url,init={})=>{
    const path=String(url).replace(origin,'');
    if(path==='/v1/auth/refresh'){
      await tick(); // Real session refresh is asynchronous, as is accessToken().
      return response(200,{accessToken:'resolved-access-token',accessExpiresIn:900,refreshToken:'refresh-two',account});
    }
    if(path==='/v1/join')return response(200,{ticket:'ticket',serverTime:Date.now(),spawnHint:{id:'ga'}});
    if(path==='/v1/resident')return response(200,{progress:{version:1,done:{}},analyticsConsent:false});
    if(path==='/v1/resident/cohort'){
      assert.equal(init.headers?.authorization,'Bearer resolved-access-token');
      assert.deepEqual(JSON.parse(init.body),{});
      return response(200,{members:[],npc:true});
    }
    if(path.startsWith('/v1/quest3/')){
      requests.push({path,authorization:init.headers?.authorization,body:init.body&&JSON.parse(init.body)});
      if(init.headers?.authorization!=='Bearer resolved-access-token')return response(401,{error:'unauthorized'});
      if(path==='/v1/quest3/intent'){
        if(changed)revision++;
        return response(200,{revision,onboarding:{step:changed?1:0,finished:false},pending:!changed});
      }
      return response(200,{revision,onboarding:{step:0,finished:false}});
    }
    return response(404,{error:'not_found'});
  };
  const net=createNet({quest3:true,cfg:{label:'test.local',http:origin,origin,ws:'ws://test.local/play',untrusted:false},
    ui:{toast(){},banner(){},registerModal(){},isAnyModalOpen(){return false;}},tier:0,i18n:{t,tf,onLangChange},
    input:{input:{isTouch:false,run:false,forward:0,right:0},releaseKeys(){},onChatKey(){}},audioGesture(){}});
  const states=[];net.quest3.on('quest3State',state=>states.push(state));
  const title=document.getElementById('titleScreen'),button=document.getElementById('startBtn');
  for(const listener of title._listeners.get('click')||[])listener({target:button,currentTarget:button,stopPropagation(){},preventDefault(){}});
  await until(()=>workers.some(worker=>worker.sent.some(message=>message.t==='connect')));
  const worker=workers.at(-1), feed=message=>worker.onmessage({data:message});
  try{
    feed({t:'welcome',netId:7,serverTime:Date.now(),dayEpoch:0,dayLength:1440,spawn:{x:0,z:0,yaw:0},resumed:false});
    assert.equal(net.quest3.enabled(),false,'WELCOME alone cannot grant quest capability');
    assert.equal((await net.quest3.resident()).ok,true,'learning preferences do not require the legacy quest capability');
    assert.equal((await net.quest3.residentCohort()).data.npc,true,'cohort uses resolved access without legacy quest capability');
    assert.equal((await net.quest3.residentCohort('another-account')).error,'account_changed');
    assert.equal((await net.quest3.resident({version:1,done:{}},undefined,'another-account')).error,'account_changed');
    feed({t:'event',type:EVENT.QUEST_CAPS,args:[1,3]});
    await until(()=>net.quest3.state()?.revision===3);
    assert.equal(net.quest3.enabled(),true);
    const snapshot=await net.quest3.sync();assert.equal(snapshot.ok,true);assert.equal(snapshot.data.revision,3);
    const count=states.length;
    const pending=await net.quest3.intent({kind:'tutorial',targetId:'T0',optionId:'sample'});
    assert.equal(pending.ok,true);assert.equal(pending.data.pending,true);
    assert.equal(states.length,count,'same revision pending response must not trigger a render/state notification');
    changed=true;
    const completed=await net.quest3.intent({kind:'tutorial',targetId:'T0',optionId:'sample'});
    assert.equal(completed.ok,true);assert.equal(completed.data.revision,4);
    assert.equal(states.length,count+1);assert.equal(states.at(-1).onboarding.step,1);
    const intents=requests.filter(request=>request.path.endsWith('/intent'));
    assert.equal(intents.length,2);assert.equal(intents[0].body.kind,'tutorial');
    assert.equal(intents[0].body.targetId,'T0');assert.equal(intents[0].body.sessionRevision,3);
    assert.ok(requests.every(request=>request.authorization==='Bearer resolved-access-token'),'never interpolate the Promise returned by accessToken()');
  }finally{feed({t:'status',s:'closed',code:CLOSE.KICKED});worker.terminate();}
});
