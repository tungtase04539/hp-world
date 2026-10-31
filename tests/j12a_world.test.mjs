import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FishSession,canFishAt} from '../js/hobby/fish_state.js';
import {FISHING_SPOTS,GEAR,MARKET,FISH} from '../js/shared/life2.js';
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
function fixture(gear=true){
 const globals=['window','document','performance','setInterval','clearInterval'],old=Object.fromEntries(globals.map(k=>[k,globalThis[k]]));
 const events=new Map(),hooks=new Map(),timers=[];let stamp=0,overlay=false,hold=null,stops=0,commands=0,alive=false;
 const body=new Element(),head=new Element();globalThis.document={body,head,createElement:()=>new Element(),getElementById:()=>null,addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:n=>events.delete(n)};
 globalThis.window={addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:n=>events.delete(n)};globalThis.performance={now:()=>stamp};globalThis.setInterval=fn=>{timers.push(fn);return timers.length;};globalThis.clearInterval=()=>{};
 const spot=FISHING_SPOTS[0],pos={x:spot.x+Math.cos(spot.yaw)*2.9,y:2,z:spot.z-Math.sin(spot.yaw)*2.9};
 const game={world:{},pState:{pos},player:{group:{position:{copy(){}},rotation:{}},setHold:s=>hold=s,animate(){}},surfaceY:()=>2,releaseKeys(){},isTouch:()=>false,ui:{toast(){}},input:{forward:0,right:0},cam:{yaw:1,pitch:.5,dist:12,lastDrag:-10000}};
 const meshes={start(){alive=true;hold={};},stop(){stops++;alive=false;},release(){},burst(){},catchFish(){},update(){},updateRemote(){},setRemote(){},destroy(){alive=false;}};
 const api={count:()=>gear?1:0,command:async()=>{commands++;return null;},now:()=>stamp,sound:{play(){}},message:()=>'',progress:()=>({}),recordProgress(){}};
 const deps={on:(n,fn)=>{hooks.set(n,fn);return()=>hooks.delete(n);},bindActivityInput,activityIsOpen:()=>overlay,setDestination(){},openPhone(){},icon:()=>new Element(),lang:'vi',NIGHT_U:{value:0},GEAR,MARKET,FISH,FishSession,canFishAt,createFishMeshes:()=>meshes};
 const make=new Function(...Object.keys(deps),source+';return createFishWorld;')(...Object.values(deps));const world=make(game,api);
 return {world,game,spot,body,head,events,hooks,timers,step(ms){stamp+=ms;world.frame(ms/1000,stamp/1000);},overlay(){overlay=true;},get state(){return {hold,alive,stops,commands,hud:body.children.some(e=>e.id==='hobbyHud')};},close(){world.destroy();for(const k of globals)globalThis[k]=old[k];}};
}
test('world adapter snaps an authorized start from 2.9 m before enforcing relocation; missing gear never poses',()=>{
 const f=fixture();try{assert.equal(f.world.start(f.spot),true);assert.equal(f.game.pState.pos.x,f.spot.x);assert.equal(f.world.pose().sit,false);assert.equal(f.state.hud,true);f.game.pState.pos.x+=1.51;assert.equal(f.world.pose(),null);assert.equal(f.state.hud,false);assert.equal(f.state.hold,null);assert.equal(f.state.commands,0);}finally{f.close();}
 const g=fixture(false);try{assert.equal(g.world.start(g.spot),false);assert.equal(g.world.pose(),null);assert.equal(g.state.alive,false);assert.equal(g.state.hold,null);assert.equal(g.state.hud,true);}finally{g.close();}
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

test('missing-gear notice also leaves on movement or relocation without posing or sending commands',()=>{for(const reason of ['walk','relocation']){const f=fixture(false);try{f.world.start(f.spot);assert.equal(f.state.hud,true);if(reason==='walk'){f.game.input.forward=1;f.step(250);}else{f.game.pState.pos.z+=2;f.step(20);}assert.equal(f.state.hud,false);assert.equal(f.world.pose(),null);assert.equal(f.state.commands,0);}finally{f.close();}}});

test('camera ease yields to zoom or drag immediately and restores the original view on exit',()=>{
 for(const action of ['zoom','drag','recent']){const f=fixture();try{
  if(action==='recent')f.game.cam.lastDrag=0;
  f.world.start(f.spot);f.step(100);
  if(action==='recent')assert.equal(f.game.cam.dist,12);
  else{assert.ok(f.game.cam.dist<12&&f.game.cam.dist>6);if(action==='zoom')f.game.cam.dist=9;else f.game.cam.lastDrag=100;const expected={...f.game.cam};f.step(100);assert.deepEqual(f.game.cam,expected);f.step(100);assert.deepEqual(f.game.cam,expected);}
  f.world.stop('close');assert.equal(f.game.cam.yaw,1);assert.equal(f.game.cam.pitch,.5);assert.equal(f.game.cam.dist,12);
 }finally{f.close();}}
});
