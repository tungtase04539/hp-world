import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setBenchesV2,activeBenches,benchSeatWorld} from '../../js/shared/benches.js';
import {ACTION,ACTION_RESULT,BENCH_KIND,EVENT} from '../../js/shared/protocol.js';
import {Writer,encodeEvent,decodeS2C} from '../../js/shared/codec.js';
import {V2_CLOCK_EPOCH_MS as E} from '../../js/shared/v2/clock.js';
import * as hooks from '../../js/gamehooks.js';
import * as legacy from '../../js/ui/bench.js';
const read=n=>JSON.parse(fs.readFileSync(new URL(`../../content/v2/${n}.json`,import.meta.url)));
const tables=Object.fromEntries(['transit','transit_geo','world_v2','objects','events','economy','needs','world_copy'].map(n=>[n,read(n)]));
const api=()=>import('../../js/v2/world_objects.js');
const boot=()=>import('../../js/v2/world.js');
function fakeHooks(){const listeners=new Map(),providers=[],poses=[];return {on(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);return ()=>listeners.get(name).delete(fn);},emit(name,...args){for(const f of [...(listeners.get(name)||[])])f(...args);},addInteraction(fn){providers.push(fn);return ()=>providers.splice(providers.indexOf(fn),1);},addPose(fn){poses.push(fn);return ()=>poses.splice(poses.indexOf(fn),1);},providers,poses,listeners};}
function fixture({online=true}={}) {
  const subs=new Map(),sends=[],chatSends=new Set();let channels=[{id:'say',label:'Say'},{id:'dm',label:'DM'}],channel='dm',resolve;
  const chat={mode:'preset',modeReason:0,modeWaitMin:0,channels:()=>channels.map(c=>({...c})),channel:()=>channel,setChannels:v=>{channels=v.map(c=>({...c}));channel=channels[0].id;},setChannel:v=>{channel=v;},onSend(fn){chatSends.add(fn);return ()=>chatSends.delete(fn);},system(){},setMode(){}};
  const net={online,conn:'live',chat:()=>chat,social:{enabled:()=>true,sendBench:text=>{sends.push(['chat',text]);return true;},on(name,fn){if(!subs.has(name))subs.set(name,new Set());subs.get(name).add(fn);return ()=>subs.get(name).delete(fn);},action(...a){sends.push(a);if(a[0]===ACTION.SIT)return new Promise(r=>resolve=r);return Promise.resolve(ACTION_RESULT.OK);}}};
  net.cfg={v2:true};net.economyAccountId=()=> 'fixture';const game={scene:{},camera:{},tier:1,pState:{pos:{x:0,y:2,z:0},yaw:0,mounted:null},net,input:{forward:0,right:0},surfaceY:()=>2,ui:{toast(){}},v2:{search:'?v2=1'}};
  const ctx={scene:game.scene,camera:game.camera,tier:1,solo:!online,player:{pos:()=>game.pState.pos},tables,nowMs:()=>E,map:{registerLayer(){},setDestination(){}},toast(){},buy:async()=>({ok:true}),icons:{}};
  return {game,ctx,sends,chat,chatSends,resolve:v=>resolve(v),subs,emit(p){for(const fn of subs.get('bench')||[])fn(p);},at(i,seat=0){Object.assign(game.pState.pos,benchSeatWorld(i,seat));}};
}
test('G15c importing world modules has no DOM, fetch, timer or interaction effects',async()=>{
  const saved=new Map(['document','fetch','setInterval','setTimeout'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),effects=[];
  try{
    Object.defineProperty(globalThis,'document',{configurable:true,get(){effects.push('document');throw Error('import_time_dom');}});
    for(const name of ['fetch','setInterval','setTimeout'])Object.defineProperty(globalThis,name,{configurable:true,value(){effects.push(name);throw Error(`import_time_${name}`);}});
    const before=hooks.interactions({x:0,z:0},{});
    for(const name of ['world','world_objects','world_meshes','street_events','solo/world'])await import(`../../js/v2/${name}.js?import_probe`);
    assert.deepEqual(effects,[]);assert.deepEqual(hooks.interactions({x:0,z:0},{}),before);assert.equal(activeBenches().length,16);
  }finally{for(const [name,descriptor]of saved){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];}}
});
test('G15c extension 16/81 waits for ACK, refuses busy, stand/walk/mount/disconnect/dispose clean pose and chat',async()=>{
  const {createExtendedSeating,extendedSeatPose}=await api();setBenchesV2(true);const f=fixture(),h=fakeHooks();let stands=0;const seating=createExtendedSeating(f.ctx,f.game,{hooks:h,legacyStand:()=>stands++});
  try{
    for(const i of [16,81]){f.at(i);const promise=seating.sit(i,0);assert.equal(seating.state(),null);assert.deepEqual(f.sends.at(-1),[ACTION.SIT,i+1,0]);f.emit({kind:BENCH_KIND.SEATED,benchIdx:i,seat:0,freeHere:true});assert.equal(seating.state().index,i);f.resolve(ACTION_RESULT.OK);assert.equal(await promise,true);assert.equal(f.chat.channels()[0].id,'bench');assert.equal(f.chatSends.size,1);const pose=h.poses[0]();assert.equal(pose.y,2+(i===16?.44:.28)-.86);assert.deepEqual({x:pose.x,z:pose.z}, {x:benchSeatWorld(i,0).x,z:benchSeatWorld(i,0).z});seating.stand();assert.equal(seating.state(),null);assert.equal(f.chat.channel(),'dm');assert.deepEqual(f.chat.channels().map(c=>c.id),['say','dm']);assert.equal(f.chatSends.size,0);}
    assert.equal(stands,2);assert.equal(extendedSeatPose(15,0,2),null);assert.equal(await seating.sit(16,[-.7,0]),false);assert.equal(extendedSeatPose(16,[-.7,0],2),null);
    f.at(16);let promise=seating.sit(16,0);f.resolve(ACTION_RESULT.BUSY);assert.equal(await promise,false);assert.equal(seating.state(),null);
    promise=seating.sit(16,0);f.emit({kind:BENCH_KIND.SEATED,benchIdx:16,seat:0,freeHere:true});f.emit({kind:BENCH_KIND.LEFT,benchIdx:16,seat:0});f.resolve(ACTION_RESULT.OK);assert.equal(await promise,false,'late OK cannot revive a seat already LEFT');assert.equal(seating.state(),null);assert.equal(f.chatSends.size,0);
    for(const cause of ['walk','mount','disconnect']){f.game.net.conn='live';f.game.pState.mounted=null;f.game.input.forward=0;f.at(16);promise=seating.sit(16,0);f.resolve(ACTION_RESULT.OK);await promise;if(cause==='walk')f.game.input.forward=1;else if(cause==='mount')h.emit('mount',{});else f.game.net.conn='closed';h.emit('frame');assert.equal(seating.state(),null,cause);assert.equal(f.chatSends.size,0);}
    f.game.net.conn='live';f.game.input.forward=0;f.at(81);promise=seating.sit(81,0);seating.dispose();f.resolve(ACTION_RESULT.OK);assert.equal(await promise,false);assert.equal(seating.state(),null);assert.equal(h.providers.length,0);assert.equal(h.poses.length,0);assert.equal(f.subs.get('bench').size,0);
  }finally{seating.dispose();setBenchesV2(false);}
});

test('G15c real legacy-vs-extension handoff uses same bench channel and full protocol ACK payload',async()=>{
  const {createExtendedSeating}=await api();setBenchesV2(true);const f=fixture({online:false});legacy.init(f.game);const seating=createExtendedSeating(f.ctx,f.game,{hooks});
  try{
    f.at(0);assert.equal(await legacy.sitAt(f.game,0,0),true);assert.equal(hooks.pose(f.game).i,0);
    f.at(16);assert.equal(await seating.sit(16,0),true);assert.equal(hooks.pose(f.game).index,16);assert.equal(hooks.interactions(f.game.pState.pos,f.game).some(p=>p.kind==='stand'),false,'legacy old seat cleared');
    f.at(15);await legacy.sitAt(f.game,15,0);const stand=hooks.interactions(f.game.pState.pos,f.game).find(p=>p.kind==='stand');assert.ok(stand);hooks.emit('prompt',stand);assert.equal(seating.state(),null);assert.equal(hooks.pose(f.game).i,15);
    legacy.standUp(f.game);f.ctx.solo=false;f.game.net.online=true;f.at(81);const pending=seating.sit(81,0);
    // Wire fixture roundtrip through the same public codec used by net.js.
    const w=new Writer(64),bytes=encodeEvent(w,EVENT.BENCH,[BENCH_KIND.SEATED,82,0,1,0]);assert.ok(bytes.byteLength>0);
    const decoded=decodeS2C(bytes);assert.equal(decoded.type,EVENT.BENCH);assert.deepEqual(decoded.args,[BENCH_KIND.SEATED,82,0,1,0]);
    const a=decoded.args;f.emit({kind:a[0],benchIdx:a[1]-1,seat:a[2],freeHere:!!a[3],netId:a[4]});f.resolve(ACTION_RESULT.OK);await pending;assert.equal(seating.state().index,81);
    f.emit({kind:BENCH_KIND.SEATED,benchIdx:1,seat:0,freeHere:false});assert.equal(seating.state(),null);assert.equal(hooks.pose(f.game).i,1);assert.equal(f.chat.channels().some(c=>c.id==='bench'),false,'extension restored original channel before legacy frame installs its own');hooks.emit('frame',0,0,f.game);assert.equal(f.chat.channels().some(c=>c.id==='bench'),true);
    const originalSender=f.game.net.social.sendBench;
    f.at(16);const online=seating.sit(16,0);f.resolve(ACTION_RESULT.OK);await online;
    assert.equal(f.chatSends.size,2,'legacy keeps its real subscriber after standing');
    const before=f.sends.filter(v=>v[0]==='chat').length;
    for(const send of [...f.chatSends])send('bench','Một tin ghế');
    assert.equal(f.sends.filter(v=>v[0]==='chat').length,before+1,'one bench message across legacy fanout');
    await Promise.resolve();for(const send of [...f.chatSends])send('bench','Một tin ghế');
    assert.equal(f.sends.filter(v=>v[0]==='chat').length,before+2,'next user event still sends');
    f.emit({kind:BENCH_KIND.SEATED,benchIdx:16,seat:0,freeHere:true});assert.equal(f.chat.channels()[0].id,'bench','later freeHere acknowledgement updates existing channel');
    seating.stand();assert.equal(f.game.net.social.sendBench,originalSender);assert.equal(f.chatSends.size,1,'extension leaves the legacy subscriber intact');
  }finally{seating.dispose();legacy.standUp(f.game);setBenchesV2(false);}
});

test('G15c world objects route purchases once with stable reqId on retry; pump calls refill once without second buy',async()=>{
  const {createObjectActions,registerFuelTank,startWorldObjects}=await api();let buys=0,refills=0,resolve;const bodies=[];const ctx={...fixture({online:false}).ctx,buy:async(k,b)=>{buys++;bodies.push([k,b]);return {ok:buys>1};}};
  const actions=createObjectActions(ctx);await Promise.all([actions.use('tea','obj.tea_stall.k3.01','tea'),actions.use('tea','obj.tea_stall.k3.01','tea')]);assert.equal(buys,1);await actions.use('tea','obj.tea_stall.k3.01','tea');assert.equal(buys,2);assert.equal(bodies[0][1].reqId,bodies[1][1].reqId);assert.deepEqual(Object.keys(bodies[0][1]).sort(),['itemId','objectId','reqId']);
  registerFuelTank(null);assert.equal((await actions.refill('obj.fuel.k3.01')).code,'fuel_unavailable');registerFuelTank({vehicleClass:()=> 'motorbike',missingKm:()=>4.125,refill:km=>{assert.equal(km,4.125);refills++;return new Promise(r=>resolve=r);}});
  const a=actions.refill('obj.fuel.k3.01'),b=actions.refill('obj.fuel.k3.01');await Promise.resolve();resolve({ok:true});await Promise.all([a,b]);assert.equal(refills,1);assert.equal(buys,2);
  const f=fixture({online:false}),h=fakeHooks(),layers=new Map(),removed=[];f.ctx.map.registerLayer=(id,l)=>layers.set(id,l);setBenchesV2(true);const objects=startWorldObjects(f.ctx,f.game,{hooks:h,unregisterLayer:id=>removed.push(id),document:null});
  const fuel=tables.transit_geo.objects.find(p=>p.kind==='fuel'),tap=tables.transit_geo.objects.find(p=>p.kind==='public_tap');Object.assign(f.game.pState.pos,fuel.interaction);assert.ok(objects.interactions(f.game.pState.pos).some(p=>p.kind==='v2object:fuel'));registerFuelTank(null);assert.equal(objects.interactions(f.game.pState.pos).some(p=>p.kind==='v2object:fuel'),false);Object.assign(f.game.pState.pos,tap.interaction);assert.ok(objects.interactions(f.game.pState.pos).some(p=>p.kind==='v2object:public_tap'));assert.equal(layers.get('v2objects').enabled,false);objects.dispose();assert.equal(h.providers.length,0);assert.deepEqual(removed,['v2objects']);setBenchesV2(false);actions.dispose();
});

test('G15c explicit gate, exact ctx, authenticated buy normalization and monotonic/synced clock',async()=>{
  const {createWorldBootstrap,createWorldContext,createWorldClock,normalizeWorldBuy,worldEnabled}=await boot();let effects=0;const start=createWorldBootstrap({loadTables(){effects++;throw Error('must not load');},styles(){effects++;}});const off=await start({v2:{search:'?v2=0'}});assert.equal(off.enabled,false);assert.equal(effects,0);assert.equal(activeBenches().length,16);
  const oldLocation=globalThis.location;globalThis.location={search:'?v2=1'};try{assert.equal(worldEnabled({v2:{getV2Enabled:()=>false}}),false,'explicit false registry overrides URL');assert.equal(worldEnabled({v2:{getV2Enabled:()=> 'true'}}),false);}finally{if(oldLocation===undefined)delete globalThis.location;else globalThis.location=oldLocation;}
  const f=fixture(),map={registerLayer(){},setDestination(){}},prompts={show(){},hide(){}},icons={},nowMs=()=>E;
  f.game.worldV2Ports={buy:async(k,b)=>({ok:true,data:{ok:true,balance:42,replay:true}}),uiState:()=>({minigame:false,dialogue:false,currentJob:null}),view:{releaseCamera(){}}};
  const c=createWorldContext(f.game,{tables,map,prompt:prompts,icons,nowMs,uiState:f.game.worldV2Ports.uiState});assert.deepEqual(Object.keys(c).sort(),['scene','camera','tier','solo','nowMs','player','prompt','toast','map','tables','buy','icons','uiState','notify','view'].sort());assert.deepEqual(Object.keys(c.map).sort(),['registerLayer','setDestination']);assert.equal(c.scene,f.game.scene);assert.equal(c.player.pos(),f.game.pState.pos);assert.equal(c.view,f.game.worldV2Ports.view);assert.equal(c.player.setRiding('bus'),false);assert.equal(c.player.setRiding(null),true);assert.deepEqual(await c.buy('tea',{}),{ok:true,balance:42,replay:true});delete f.game.worldV2Ports.buy;assert.equal((await c.buy('tap',{})).code,'world_unavailable');assert.deepEqual(normalizeWorldBuy({ok:false,status:409,error:'fuel_unavailable'}),{ok:false,code:'fuel_unavailable'});
  const local=fixture({online:false});let localDebits=0;const soloCtx=createWorldContext(local.game,{tables,map,prompt:prompts,icons,nowMs,soloWorld:{buy:async()=>{localDebits++;return {ok:true};}}});assert.equal((await soloCtx.buy('tea',{})).ok,true);local.game.net.online=true;assert.equal((await soloCtx.buy('tea',{})).code,'world_unavailable');assert.equal(localDebits,1,'pre-join solo adapter never buys after joining online');
  f.game.net.online=false;f.game.worldV2Ports.buy=async()=>{throw Error('must not fall back to online transport');};assert.equal((await c.buy('tea',{})).code,'world_unavailable');
  let utc=E,mono=100;const clock=createWorldClock({net:{online:false}},{utc:()=>utc,monotonic:()=>mono});mono+=2500;utc+=999999;assert.equal(clock(),E+2500);mono-=2000;assert.equal(clock(),E+2500);let sync=E+10;const online=createWorldClock({net:{online:true,weatherClock:()=>({now:sync,dayLength:1})}},{utc:()=>E,monotonic:()=>100});assert.equal(online(),E+10);sync=E+20.8;assert.equal(online(),E+20);
});

test('G15c startup deduplicates, restores bench state and releases transit completing after disposal',async()=>{
  const {createWorldBootstrap,attachWorldTransit}=await boot();let styles=0,releaseCSS=0,loads=0,starts=0,objects=0,events=0,meshes=0,transitRelease=0,resolve,consumers;const h=fakeHooks(),f=fixture({online:false}),opened=[];
  const start=createWorldBootstrap({loadTables:async()=>{loads++;return tables;},loadIcons:async()=>({icons:[]}),styles:()=>{styles++;return ()=>releaseCSS++;},loadModules:async()=>[{startWorldObjects:(_ctx,_game,options)=>{consumers=options.consumers;return {dispose(){objects++;}};}},{startStreetEvents:()=>({dispose(){events++;}})},{startWorldMeshes:()=>({update(){},dispose(){meshes++;}})},{createSoloWorld(){throw Error('no wallet injected');}},h,{registerLayer(){},unregisterLayer(){},setDestination(){}},{visiblePhoneApps:()=>[{id:'jobs4'},{id:'so'}],openPhone:id=>opened.push(id)}],loadTransit:async()=>({startTransit(){starts++;return new Promise(r=>resolve=r);}})});
  const [a,b]=await Promise.all([start(f.game),start(f.game)]);assert.equal(a,b);assert.equal(loads,1);assert.equal(styles,1);assert.equal(starts,1);assert.equal(activeBenches().length,82);a.dispose();a.dispose();resolve({dispose(){transitRelease++;}});assert.equal((await a.ready).code,'world_disposed');assert.equal(transitRelease,1);assert.equal(objects,1);assert.equal(events,1);assert.ok(meshes>=1);assert.equal(releaseCSS,1);assert.equal(activeBenches().length,16);assert.equal(h.providers.length,0);
  assert.equal(consumers.jobs.available(),true);assert.equal(consumers.so.available(),true);consumers.jobs.open();consumers.so.open();assert.deepEqual(opened,['jobs4','so'],'existing G2/G16 consumers use the registered IDs');
  const late=await start(f.game);
  resolve({dispose(){transitRelease++;}});
  queueMicrotask(()=>late.dispose()); // after attach resolves, before world installs it
  assert.equal((await late.ready).code,'world_disposed');assert.equal(transitRelease,2);assert.equal(activeBenches().length,16);assert.equal(h.providers.length,0);
  const changing=await start(f.game);f.game.net.online=true;h.emit('frame');resolve({dispose(){transitRelease++;}});assert.equal((await changing.ready).code,'world_disposed');assert.equal(transitRelease,3);assert.equal(activeBenches().length,16,'network mode transition disposes the previous wallet/seat context');assert.equal(h.providers.length,0);
  const warnings=[];const missing=await attachWorldTransit({}, {load:async()=>{const e=Error("Cannot find module '/work/repo/js/v2/transit.js' imported from /work/repo/js/v2/world.js");e.code='ERR_MODULE_NOT_FOUND';throw e;},report:(...a)=>warnings.push(a)});assert.equal(missing.code,'transit_missing');assert.equal(warnings.length,1);
  assert.equal((await attachWorldTransit({}, {load:async()=>({startTransit(){throw Error('broken vehicle geometry');}}),report(){}})).code,'transit_init_failed');let transitStarted=false;assert.equal((await attachWorldTransit({}, {load:async()=>({startTransit(){transitStarted=true;}}),isDisposed:()=>true,report(){}})).code,'world_disposed');assert.equal(transitStarted,false);
  assert.equal((await attachWorldTransit({}, {load:async()=>{const e=Error("Cannot find module '/work/repo/js/shared/broken.js' imported from /work/repo/js/v2/transit.js");e.code='ERR_MODULE_NOT_FOUND';throw e;},report(){}})).code,'transit_import_failed','an absent dependency inside an existing transit module is not transit_missing');
});

test('G15c icon aliases reuse the G16a sprite and legacy boot gets no new static v2 imports',async()=>{
  const {createWorldIcons}=await boot();const manifest=JSON.parse(fs.readFileSync(new URL('../../assets/v2/d2-icons.json',import.meta.url)));const icons=createWorldIcons(manifest,null);assert.equal(icons.resolve('obj-ghe-da').symbol,'d2-need-nghi');assert.match(icons.resolve('evt-mua-rao').href,/assets\/v2\/d2-icons.svg#d2-evt-mua-rao$/);assert.equal(icons.resolve('no_such_art'),null);
  const source=fs.readFileSync(new URL('../../js/main.js',import.meta.url),'utf8');assert.equal(/import\s+[^;]*from\s*['"][^'"]*v2\/(?:world|world_objects|world_meshes|street_events|solo\/world)\.js/.test(source),false);
});
