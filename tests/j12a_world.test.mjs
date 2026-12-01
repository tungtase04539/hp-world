import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FishSession,canFishAt} from '../js/hobby/fish_state.js';
import {FISHING_SPOTS,GEAR,MARKET,FISH,RODS,BAITS,ownsGear} from '../js/shared/life2.js';
const source=fs.readFileSync(new URL('../js/hobby/fish_world.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function createFishWorld','function createFishWorld');
const input=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(input.slice(input.indexOf('export function bindActivityInput'),input.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
class Element{
 constructor(){this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={add(){},remove(){}};this.attrs={};this.hidden=false;}
 append(...a){for(const e of a){this.children.push(e);e.parent=this;}}
 replaceChildren(...a){this.children=[];this.append(...a);}
 setAttribute(k,v){this.attrs[k]=v;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);}
}
function fixture(gear=true,language='vi'){
 const globals=['window','document','performance','setInterval','clearInterval','setTimeout','clearTimeout'],old=Object.fromEntries(globals.map(k=>[k,globalThis[k]]));
 const events=new Map(),hooks=new Map(),timers=[];let stamp=0,timerId=0,overlay=false,hold=null,stops=0,commands=0,alive=false;
 const deadlines=new Map(),toasts=[];const advance=ms=>{stamp+=ms;for(const [id,t]of deadlines)if(t.at<=stamp){deadlines.delete(id);t.fn();}};
 const body=new Element(),head=new Element();globalThis.document={body,head,createElement:()=>new Element(),getElementById:()=>null,addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:n=>events.delete(n)};
 globalThis.window={addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:n=>events.delete(n)};globalThis.performance={now:()=>stamp};globalThis.setInterval=fn=>{timers.push(fn);return timers.length;};globalThis.clearInterval=()=>{};globalThis.setTimeout=(fn,ms)=>{deadlines.set(++timerId,{fn,at:stamp+ms});return timerId;};globalThis.clearTimeout=id=>deadlines.delete(id);
 const spot=FISHING_SPOTS[0],pos={x:spot.x+Math.cos(spot.yaw)*2.9,y:2,z:spot.z-Math.sin(spot.yaw)*2.9};
 const game={world:{},pState:{pos},player:{group:{position:{copy(){}},rotation:{}},setHold:s=>hold=s,animate(){}},surfaceY:()=>2,releaseKeys(){},isTouch:()=>false,ui:{toast:text=>toasts.push(text)},input:{forward:0,right:0},cam:{yaw:1,pitch:.5,dist:12,lastDrag:-10000}};
 const meshes={start(){alive=true;hold={};},stop(){stops++;alive=false;},release(){},burst(){},catchFish(){},update(){},updateRemote(){},setRemote(){},destroy(){alive=false;}};
 const api={count:()=>gear?1:0,command:async()=>{commands++;return null;},now:()=>stamp,sound:{play(){}},message:()=>'',progress:()=>({}),recordProgress(){}};
 const deps={on:(n,fn)=>{hooks.set(n,fn);return()=>hooks.delete(n);},bindActivityInput,activityIsOpen:()=>overlay,setDestination(){},openPhone(){},icon:()=>new Element(),lang:language,NIGHT_U:{value:0},GEAR,MARKET,FISH,RODS,BAITS,ownsGear,FishSession,canFishAt,createFishMeshes:()=>meshes};
 const make=new Function(...Object.keys(deps),source+';return createFishWorld;')(...Object.values(deps));const world=make(game,api);
 return {world,game,spot,body,head,events,hooks,timers,api,toasts,advance,find(cls){const all=e=>[e,...e.children.flatMap(all)];return all(body).find(e=>e.className===cls);},step(ms){advance(ms);world.frame(ms/1000,stamp/1000);},overlay(){overlay=true;},get state(){return {hold,alive,stops,commands,hud:body.children.some(e=>e.id==='hobbyHud')};},close(){world.destroy();for(const k of globals)globalThis[k]=old[k];}};
}
test('world adapter snaps an authorized start from 2.9 m before enforcing relocation; implicit defaults work with no stored gear',()=>{
 const f=fixture();try{assert.equal(f.world.start(f.spot),true);assert.equal(f.game.pState.pos.x,f.spot.x);assert.equal(f.world.pose().sit,false);assert.equal(f.state.hud,true);f.game.pState.pos.x+=1.51;assert.equal(f.world.pose(),null);assert.equal(f.state.hud,false);assert.equal(f.state.hold,null);assert.equal(f.state.commands,0);}finally{f.close();}
 const g=fixture(false);try{assert.equal(g.world.start(g.spot),true);assert.ok(g.world.pose());assert.equal(g.state.alive,true);assert.equal(g.state.hud,true);}finally{g.close();}
});
test('actual adapter releases its pose, grip, HUD, scene and camera for every external lifecycle exit',()=>{
 for(const reason of ['walk','escape','mount','phone','phone-tray','overlay','photo','interior','home','unload','destroy']){
  const f=fixture();try{f.world.start(f.spot);
   if(reason==='walk'){f.game.input.forward=1;f.step(249);assert.equal(f.world.active(),true);f.step(1);}
   else if(reason==='escape')f.events.get('keydown')({key:'Escape',preventDefault(){},stopImmediatePropagation(){}});
   else if(reason==='mount')f.hooks.get('mount')({});
   else if(reason==='unload')f.events.get('pagehide')();
   else if(reason==='phone'){f.game.pState.phoneOpen=true;f.timers[0]();}
   else if(reason==='phone-tray'){assert.equal(!!f.game.pState.phoneOpen,false);f.events.get('hp3d:phone-open')();}
   else if(reason==='overlay')f.events.get('hp3d:activity-open')();
   else if(reason==='photo'){f.game.photoMode={};f.timers[0]();}
   else if(reason==='interior'||reason==='home'){f.game[reason]={active:true};f.timers[0]();}
   else f.world.destroy();
   assert.equal(f.world.active(),false,reason);assert.equal(f.world.pose(),null,reason);assert.equal(f.state.hud,false,reason);assert.equal(f.state.hold,null,reason);assert.equal(f.state.alive,false,reason);assert.equal(f.state.commands,0,reason);
   assert.equal(f.game.cam.yaw,1);assert.equal(f.game.cam.pitch,.5);assert.equal(f.game.cam.dist,12);
  }finally{f.close();}
 }
});

test('server gear_required notice leaves on movement or relocation without a lingering pose',async()=>{
 for(const mode of ['walk','relocation']){const f=fixture(false);try{f.api.error=()=> 'gear_required';assert.equal(f.world.start(f.spot),true);await f.world.session.sendCast();assert.equal(f.world.pose(),null);assert.equal(f.state.hud,true);if(mode==='walk'){f.game.input.forward=1;f.step(300);}else{f.game.pState.pos.x+=2;f.step(10);}assert.equal(f.state.hud,false);}finally{f.close();}}
});

test('camera ease yields to zoom or drag immediately and restores the original view on exit',()=>{
 for(const action of ['zoom','drag','recent']){const f=fixture();try{
  if(action==='recent')f.game.cam.lastDrag=0;
  f.world.start(f.spot);f.step(100);
  if(action==='recent')assert.equal(f.game.cam.dist,12);
  else{assert.ok(f.game.cam.dist<12&&f.game.cam.dist>6);if(action==='zoom')f.game.cam.dist=9;else f.game.cam.lastDrag=100;const expected={...f.game.cam};f.step(100);assert.deepEqual(f.game.cam,expected);f.step(100);assert.deepEqual(f.game.cam,expected);}
  f.world.stop('close');assert.equal(f.game.cam.yaw,1);assert.equal(f.game.cam.pitch,.5);assert.equal(f.game.cam.dist,12);
 }finally{f.close();}}
});

async function caught(f){f.world.start(f.spot);const s=f.world.session;s.command=async()=>({caught:true,fishId:'fish_ca_doi'});await s.sendReel();return s;}
test('F3 catch card survives ready, closes on primary or exactly eight seconds, without a duplicate toast',async()=>{
 for(const close of ['primary','timeout']){const f=fixture();try{const s=await caught(f),card=f.find('fish-reward');assert.equal(card.hidden,true);f.step(1200);assert.equal(s.phase,'ready');assert.equal(card.hidden,false);assert.equal(f.toasts.length,0);
  if(close==='primary'){f.events.get('keydown')({code:'Space',preventDefault(){},stopImmediatePropagation(){}});assert.equal(card.hidden,true);}
  else{f.advance(7999);assert.equal(card.hidden,false);f.advance(1);assert.equal(card.hidden,true);}
 }finally{f.close();}}
});
test('F9 ready/catch/miss status describes the current outcome with concise Vietnamese copy',async()=>{
 const f=fixture();try{f.world.start(f.spot);assert.equal(f.find('fish-status').children[1].textContent,'Sẵn sàng · thả câu');await caught(f);assert.equal(f.find('fish-status').children[1].textContent,'Được cá!');f.world.session.reelSent=false;f.world.session.command=async()=>({caught:false});await f.world.session.sendReel();assert.equal(f.find('fish-status').children[1].textContent,'Cá sổng mất');assert.equal(f.toasts.length,0);for(const text of ['Sẵn sàng · thả câu','Được cá!','Cá sổng mất'])assert.ok([...text].length<=30);
 }finally{f.close();}
});
test('F7 HUD separates the glyph, label, Space chip, stow pill and spot/bait pill',()=>{
 const f=fixture();try{f.world.start(f.spot);const primary=f.find('fish-primary');assert.equal(primary.dataset.coach,'life.fish.cast');assert.equal(primary.children[0].children.length,1);assert.ok(f.find('fish-label-text'));assert.equal(f.find('fish-key').textContent,'Space');assert.equal(f.find('fish-exit').children[1].textContent,'Cất cần');assert.equal(f.find('fish-spot-name').textContent,f.spot.vi);assert.match(f.find('fish-bait').textContent,/Mồi cám ∞/);
 }finally{f.close();}
});
test('F5 online live cast resumes floating/nibble/bite without casting, and other spots count down',()=>{
 for(const offset of [-2000,-1100,100]){const f=fixture();try{const live={spotId:f.spot.id,castAt:new Date(-4000).toISOString(),biteAt:new Date(-offset).toISOString(),expiresAt:new Date(5000).toISOString()};f.api.liveCast=()=>live;f.world.start(f.spot);assert.equal(f.world.session.phase,offset===100?'bite':offset===-1100?'nibble':'floating');assert.equal(f.state.commands,0);}finally{f.close();}}
 const f=fixture();try{f.api.liveCast=()=>({spotId:'another',expiresAt:new Date(5000).toISOString()});f.world.start(f.spot);const status=f.find('fish-status').children[1];assert.equal(status.textContent,'Phao cũ còn 5 s');f.advance(1001);f.timers[0]();assert.equal(status.textContent,'Phao cũ còn 4 s');f.events.get('keydown')({code:'Space',preventDefault(){},stopImmediatePropagation(){}});assert.equal(f.state.commands,0);f.advance(4000);f.timers[0]();assert.equal(status.textContent,'Sẵn sàng · thả câu');let ended=0;f.api.endSession=()=>ended++;f.world.stop('escape');assert.equal(ended,1);}finally{f.close();}
});

test('F3/F9 English catch uses the spot name and game clock, and misses stay in the status pill',async()=>{
 const f=fixture(true,'en');try{f.game.dayNight={hours:21.5};f.world.start(f.spot);assert.equal(f.find('fish-status').children[1].textContent,'Ready · cast');await caught(f);assert.equal(f.find('fish-place').textContent,f.spot.en+' · at 21:30');assert.equal(f.find('fish-status').children[1].textContent,'Got one!');f.world.session.reelSent=false;f.world.session.command=async()=>({caught:false});await f.world.session.sendReel();assert.equal(f.find('fish-status').children[1].textContent,'It got away');assert.equal(f.toasts.length,0);}finally{f.close();}
});

test('F5 the old-float countdown also wins over missing bait and expires into an immediate legal recast',()=>{
 const f=fixture();try{f.api.count=id=>id===GEAR.rod.id?1:0;f.api.liveCast=()=>({spotId:'elsewhere',expiresAt:new Date(2000).toISOString()});assert.equal(f.world.start(f.spot),true);assert.equal(f.find('fish-status').children[1].textContent,'Phao cũ còn 2 s');f.api.count=()=>1;f.advance(2001);f.events.get('keydown')({code:'Space',preventDefault(){},stopImmediatePropagation(){}});assert.equal(f.world.session.phase,'casting');}finally{f.close();}
});
