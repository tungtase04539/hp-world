await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {makeDocument,makeStorage}=await import('../net/dom_stub.mjs');
const {t,tf,onLangChange}=await import('../../js/i18n.js');
const {ACTION,ACTION_RESULT,CAPS,EVENT,CLOSE}=await import('../../js/shared/protocol.js');
globalThis.document=makeDocument();
globalThis.window={addEventListener(){},removeEventListener(){},innerWidth:1280,innerHeight:720};
globalThis.location={search:'',hostname:'localhost',href:'http://test.local/',hash:''};
let worker;
globalThis.Worker=class {constructor(){worker=this;this.sent=[];}postMessage(m){this.sent.push(m);}terminate(){}};
const {createNet}=await import('../../js/net/net.js');
const pause=()=>new Promise(r=>setTimeout(r,0));
const feed=m=>worker.onmessage({data:m});
test('client keeps legacy CAPS until opt-in; ACK alone cannot send; proof, DOM event clock, listeners and reconnect',async()=>{
  globalThis.document=makeDocument();globalThis.localStorage=makeStorage(new Map());
  const account={id:'fixture-m4',kind:'guest',nickname:'Fixture',displayName:'Fixture',ageBand:'18+'};
  localStorage.setItem('hp3d.mp.v1',JSON.stringify({'http://test.local':{refreshToken:'fixture',account}}));
  let rotation=0; // SESS1: a successful auth fixture must consume its refresh token.
  globalThis.fetch=async url=>({ok:true,status:200,headers:{get:()=>null},json:async()=>String(url).endsWith('/v1/auth/refresh')?
    {accessToken:'fixture',accessExpiresIn:900,refreshToken:'fixture-rotation-'+ ++rotation,account}:{ticket:'fixture',serverTime:Date.now()}});
  const net=createNet({cfg:{label:'test.local',http:'http://test.local',origin:'http://test.local',ws:'ws://test.local/play',untrusted:false},
    ui:{notice(){},toast(){},registerModal(){},isAnyModalOpen(){return false;}},tier:0,i18n:{t,tf,onLangChange},
    input:{input:{isTouch:false,run:false,forward:0,right:0},releaseKeys(){},onChatKey(){}},audioGesture(){}});
  assert.ok(net);
  const btn=document.getElementById('startBtn');
  for(const fn of document.getElementById('titleScreen')._listeners.get('click')||[])fn({target:btn,currentTarget:btn,stopPropagation(){},preventDefault(){}});
  for(let i=0;i<2000&&!worker?.sent.some(m=>m.t==='connect');i++)await pause();
  assert.ok(worker?.sent.some(m=>m.t==='connect'));
  try{
    net.onStart();const welcome=resumed=>({t:'welcome',netId:7,serverTime:Date.now(),dayEpoch:0,dayLength:1440,spawn:{x:0,z:0,yaw:0},resumed});
    feed(welcome(false));
    const caps=()=>worker.sent.filter(m=>m.t==='action'&&m.type===ACTION.CAPS).at(-1);
    assert.equal(caps().arg&CAPS.M4,0);assert.equal(net.match.supported(),false);assert.equal(net.match.send(16),false);
    feed({t:'event',type:EVENT.M4_CAPS,args:[1,1]});assert.equal(net.match.supported(),false,'unsolicited proof ignored before opt-in');
    net.match.enable();assert.ok(caps().arg&CAPS.M4);
    feed({t:'event',type:EVENT.ACTION_RESULT,args:[caps().reqId,ACTION_RESULT.OK]});assert.equal(net.match.supported(),false);
    feed({t:'event',type:EVENT.M4_CAPS,args:[1,1]});assert.equal(net.match.supported(),true);
    feed({t:'clock',off:123,rtt:47,rttMed:45});
    const stamp=performance.now()-37;
    assert.equal(net.match.send(16,8,0,{timeStamp:stamp}),true);
    const sent=worker.sent.at(-1);assert.equal(sent.t,'match');assert.equal(sent.a,8);
    assert.equal(sent.tMs,Math.trunc(performance.timeOrigin+stamp+123)>>>0);
    assert.equal(net.match.rttMs(),45);
    let calls=0;const off=net.match.on(m=>{calls++;assert.equal(m.matchRef,6);});
    feed({t:'match',kind:3,matchRef:6,seq:1,serverMs:1,vals:[1]});assert.equal(calls,1);off();
    feed({t:'match',kind:3,matchRef:6,seq:2,serverMs:2,vals:[1]});assert.equal(calls,1);
    feed(welcome(true));assert.ok(caps().arg&CAPS.M4);assert.equal(net.match.supported(),false);assert.equal(net.match.send(16),false);
  }finally{feed({t:'status',s:'closed',code:CLOSE.KICKED});worker.terminate();}
});
