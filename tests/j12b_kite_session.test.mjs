import {test} from 'node:test';import assert from 'node:assert/strict';
import {createKiteSession,kiteHand} from '../js/hobby/kite_session.js';
import {init} from '../js/hobby/kite_install.js';
import {KITE_SPOTS} from '../js/shared/kite_spots.js';
import {interactions} from '../js/gamehooks.js';
function fixture({online=false,linked=false,hooks=true,reply=null}={}){
 const calls=[],events=[],holds=[],memory={best:0,flights:0,lastKite:null};let visible=false,hud=false,posed=false,overlay=false;
 const game={pState:{pos:{x:0,y:0,z:0},mounted:null,phoneOpen:false},input:{forward:0,right:0},cam:{yaw:.3,pitch:.34,dist:13},weather:{current:{wind:.4,precipitation:0}},dayNight:{hours:21},player:{animate(){}},releaseKeys(){},resident:{signal:s=>events.push(s)},life2:{},net:{online,weatherClock:()=>({now:1000}),life2:async b=>{calls.push(b);return reply?reply(b):{ok:true,data:{nearbyKites:[]}};}}};
 if(hooks){game.player.setHold=x=>holds.push(x);game.life2.progress=()=>memory;game.life2.recordProgress=(kind,p)=>Object.assign(memory,p);}
 const io={hand:o=>{o.x=0;o.y=1.18;o.z=0;},ground:()=>0,obstacle:()=>-Infinity,show(){visible=true;},hide(){visible=false;},showHud(){hud=true;},removeHud(){hud=false;},addPose(){posed=true;},releasePose(){posed=false;},draw(){},updateHud(){},message:s=>events.push(s),experience:id=>events.push('complete:'+id),overlayOpen:()=>overlay,setRemote:r=>events.push('remote'),adjustWind:w=>{w.ms=5;}};
 const session=createKiteSession(game,io,{linked,memory});
 return {game,session,calls,events,holds,memory,io,visible:()=>visible,hud:()=>hud,posed:()=>posed,overlay:v=>{overlay=v;}};
}
const spot={id:'test',x:0,z:0,r:30,kind:'park'};
test('every exit releases pose, hold, HUD and camera; return finishes and repeated stop is harmless',async()=>{
 for(const hooks of [false,true])for(const reason of ['button','key','escape','provider','mount','phone','phone-tray','activity','photo','interior','relocation','weather','destroy']){
  const f=fixture({online:true,linked:true,hooks});assert.ok(f.session.start(spot,'life2_kite_phuong'));await f.session.leasePending();
  f.game.cam.pitch=.12;f.game.cam.dist=9;
  if(reason==='phone')f.game.pState.phoneOpen=true;
  else if(reason==='phone-tray')f.io.phoneOpen=()=>true;
  else if(reason==='mount')f.game.pState.mounted={};
  else if(reason==='activity')f.overlay(true);
  else if(reason==='photo')f.game.photoMode={};
  else if(reason==='interior')f.game.interior={active:true};
  else if(reason==='relocation')f.game.pState.pos.x=2;
  else if(reason==='weather')f.game.weather.current.precipitation=.3;
  else f.session.endFlight(reason);
  assert.equal(f.session.pose(),null,reason);assert.equal(f.session.active(),false,reason);
  for(let i=0;i<45;i++)f.session.update(.05,0);
  f.session.endFlight(reason);await new Promise(r=>setImmediate(r));
  assert.equal(f.visible(),false,reason);assert.equal(f.hud(),false);assert.equal(f.posed(),false);assert.deepEqual(f.game.cam,{yaw:.3,pitch:.34,dist:13});
  if(hooks)assert.equal(f.holds.at(-1),null);
  assert.equal(f.calls.filter(b=>b?.action==='kite_stop').length,1,reason);f.session.destroy();
 }
});
test('offline flight sends no stop; progress stays in memory without J12a',()=>{
 const f=fixture({hooks:false});f.session.start(spot,'life2_kite_sao');f.session.state.L=40;
 for(let i=0;i<1000;i++)f.session.update(1/60,i/60);
 assert.equal(f.events.filter(e=>e==='complete:test').length,1);assert.equal(f.events.filter(e=>e==='life:activity').length,1);
 f.session.endFlight('button');assert.equal(f.memory.flights,1);assert.equal(f.memory.lastKite,'life2_kite_sao');assert.ok(f.memory.best>=10);assert.equal(f.calls.length,0);f.session.destroy();
});
test('standalone fallback fetches remote leases, linked provider does not duplicate polling',async()=>{
 for(const linked of [false,true]){const f=fixture({online:true,linked});f.session.start(spot,'life2_kite_phuong');await new Promise(r=>setImmediate(r));assert.equal(f.calls.filter(x=>x===undefined).length,linked?0:1);f.session.destroy();}
});
test('late lease completion is followed by exactly one stop, never a resurrected flight',async()=>{
 let resolve;const pending=new Promise(r=>{resolve=r;});const f=fixture({online:true,linked:true,reply:b=>b?.action==='kite'?pending:{ok:true}});
 f.session.start(spot,'life2_kite_phuong');f.session.endFlight('phone');assert.equal(f.calls.length,1);
 resolve({ok:true});await new Promise(r=>setImmediate(r));assert.deepEqual(f.calls.map(b=>b.action),['kite','kite_stop']);assert.equal(f.session.active(),false);f.session.destroy();
});
test('lease rejection ends flight and does not leak a renewal timer',async()=>{
 const f=fixture({online:true,linked:true,reply:()=>({ok:false,error:'kite_weather_required'})});f.session.start(spot,'life2_kite_phuong');await new Promise(r=>setImmediate(r));assert.equal(f.session.active(),false);assert.equal(f.calls.filter(b=>b?.action==='kite_stop').length,1);f.session.destroy();
});
test('installer consumes all optional J12a hooks and read-only solo / GET ownership fallbacks',async()=>{
 const oldDocument=globalThis.document,oldStorage=globalThis.localStorage;
 globalThis.document={documentElement:{lang:'vi'}};
 try{
  for(const kind of ['hooks','solo','online','broken-save']){
   const s=KITE_SPOTS.find(s=>s.zone==='core'),started=[],registered=[];let loads=0,market=0;
   globalThis.localStorage={getItem:()=>kind==='broken-save'?'{':JSON.stringify({items:{life2_kite_sao:1}}),setItem(){throw Error('must not write a save');}};
   const game={pState:{pos:{x:s.x,z:s.z}},weather:{current:{wind:0,precipitation:0}},ui:{toast(){}},life2:{},net:{online:kind==='online',life2:async()=>({ok:true,data:{items:[{item_id:'life2_kite_song',quantity:1}],nearbyKites:[]}})}};
   if(kind==='hooks')Object.assign(game.life2,{useKite:p=>registered.push(p),count:id=>id==='life2_kite_phuong'?1:0,progress:()=>({lastKite:'life2_kite_phuong'})});
   const world={active:()=>false,canLaunch:()=>true,setRemote(){},start:(s,id)=>{started.push(id);return true;},endFlight(){},destroy(){}};
   const provider=init(game,{load:async()=>{loads++;return {createKiteWorld:async()=>world};},market:async()=>{market++;}});
   assert.equal(loads,0);assert.ok(interactions(game.pState.pos,game).some(x=>x.kind==='kite'));
   await provider.open({spotId:s.id});assert.equal(loads,kind==='broken-save'?0:1);
   if(kind==='broken-save')assert.equal(market,1);else assert.equal(started[0],{hooks:'life2_kite_phuong',solo:'life2_kite_sao',online:'life2_kite_song'}[kind]);
   assert.equal(registered.length,kind==='hooks'?1:0);provider.destroy();
  }
 }finally{globalThis.document=oldDocument;if(oldStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=oldStorage;}
});

test('rig palm hook may return void; absent hook uses the exact local fallback',()=>{
 const v={x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}},calls=[];
 const player={group:{updateWorldMatrix(a,b){calls.push([a,b]);},localToWorld(p){p.x+=10;p.y+=2;p.z+=20;return p;}}};
 assert.equal(kiteHand(player,v),v);assert.deepEqual([v.x,v.y,v.z],[9.78,3.1799999999999997,20.38]);
 player.palmWorld=(side,p)=>{assert.equal(side,'R');p.set(11,3,21);};
 assert.equal(kiteHand(player,v),v);assert.deepEqual([v.x,v.y,v.z],[11,3,21]);assert.equal(calls.length,2);
});
test('tangle holds for 0.8 seconds, returns in two seconds and gates the next launch for five seconds without consuming gear',t=>{
 let now=1000;t.mock.method(Date,'now',()=>now);const f=fixture({hooks:false});f.io.obstacle=()=>100;
 f.session.start(spot,'life2_kite_sao');f.session.update(.05,0);assert.equal(f.session.state.mode,'tangled');assert.equal(f.session.active(),false);assert.equal(f.visible(),true);assert.equal(f.session.canLaunch(),false);
 for(let i=0;i<21;i++)f.session.update(.05,0);assert.equal(f.visible(),true);
 for(let i=0;i<47;i++)f.session.update(.05,0);assert.equal(f.visible(),false);now=5999;assert.equal(f.session.canLaunch(),false);now=6000;assert.equal(f.session.canLaunch(),true);assert.equal(f.memory.lastKite,'life2_kite_sao');assert.equal(f.calls.length,0);f.session.destroy();
});
test('entering another scene during the return hides the kite immediately without another lease stop',async()=>{
 const f=fixture({online:true,linked:true});f.session.start(spot,'life2_kite_phuong');await f.session.leasePending();
 f.session.endFlight('button');assert.equal(f.visible(),true);assert.equal(f.session.returning(),true);
 f.session.endFlight('interior');assert.equal(f.visible(),false);assert.equal(f.session.returning(),false);
 await new Promise(r=>setImmediate(r));assert.equal(f.calls.filter(b=>b?.action==='kite_stop').length,1);f.session.destroy();
});

test('legacy square pin (discover) offers a route to the generated opera spot once the old prompt is gone',async()=>{
 const oldDocument=globalThis.document;globalThis.document={documentElement:{lang:'vi'}};
 try{
  const routes=[],game={pState:{pos:{x:60,z:80}},weather:{current:{wind:.1,precipitation:0}},ui:{toast(){}},life2:{},net:{online:false}};
  const provider=init(game,{load:async()=>{throw Error('must not load the world just to route');},route:s=>routes.push(s.id)});
  const hit=interactions(game.pState.pos,game).find(x=>x.kind==='kite');assert.ok(hit);assert.match(hit.label,/Quảng trường Nhà hát lớn/);
  assert.equal(await hit.run(),false);assert.deepEqual(routes,['square']);
  game.pState.pos={x:60+86,z:80};assert.equal(interactions(game.pState.pos,game).some(x=>x.kind==='kite'),false);
  provider.destroy();
 }finally{globalThis.document=oldDocument;}
});
