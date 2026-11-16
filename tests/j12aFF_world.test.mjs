import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FishSession,canFishAt} from '../js/hobby/fish_state.js';
import {FISHING_SPOTS,GEAR,MARKET,FISH,BAITS,RODS,ownsGear} from '../js/shared/life2.js';
const source=fs.readFileSync(new URL('../js/hobby/fish_world.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function createFishWorld','function createFishWorld');
const input=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(input.slice(input.indexOf('export function bindActivityInput'),input.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
class Element{
 constructor(){this.children=[];this.dataset={};this.style={setProperty(){}};const classes=new Set();this.classList={add:(s)=>classes.add(s),remove:(s)=>classes.delete(s),contains:(s)=>classes.has(s)};this.attrs={};this.hidden=false;}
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
 const deps={on:(n,fn)=>{hooks.set(n,fn);return()=>hooks.delete(n);},bindActivityInput,activityIsOpen:()=>overlay,setDestination(){},openPhone(){},icon:()=>new Element(),lang:language,NIGHT_U:{value:0},GEAR,MARKET,FISH,BAITS,RODS,ownsGear,FishSession,canFishAt,createFishMeshes:()=>meshes};
 const make=new Function(...Object.keys(deps),source+';return createFishWorld;')(...Object.values(deps));const world=make(game,api);
 return {world,game,spot,body,head,events,hooks,timers,api,toasts,advance,find(cls){const all=e=>[e,...e.children.flatMap(all)];return all(body).find(e=>e.className===cls);},step(ms){advance(ms);world.frame(ms/1000,stamp/1000);},overlay(){overlay=true;},get state(){return {hold,alive,stops,commands,hud:body.children.some(e=>e.id==='hobbyHud')};},close(){world.destroy();for(const k of globals)globalThis[k]=old[k];}};
}
const press=f=>f.events.get('keydown')({code:'Space',preventDefault(){},stopImmediatePropagation(){}});
async function catchNow(f){f.world.start(f.spot);f.world.session.command=async()=>({caught:true,fishId:'fish_ca_doi'});await f.world.session.sendReel();}
test('G2 catch then press at 300 ms starts casting, resets the reel and closes the card',async()=>{const f=fixture();try{await catchNow(f);f.step(300);press(f);assert.equal(f.world.session.phase,'casting');assert.equal(f.world.session.progress,0);assert.equal(f.world.session.tension,0);assert.equal(f.find('fish-reward').hidden,true);}finally{f.close();}});
test('G5 spot pill keeps the street only and retains the water for a numeric name',()=>{for(const [name,want] of [['Hồ Sen · Đường Vòng Hồ Sen','Đường Vòng Hồ Sen'],['Hồ Sen · 3','Hồ Sen · 3'],['Kè sông Tam Bạc','Kè sông Tam Bạc']]){const f=fixture();try{f.world.start({...f.spot,vi:name});assert.equal(f.find('fish-spot-name').textContent,want);}finally{f.close();}}});
test('G12 card waits for the 1.2 s lift; reduced motion shows it immediately',async()=>{for(const reduced of [false,true]){const f=fixture();try{f.game.cam.reduceMotion=reduced;await catchNow(f);const card=f.find('fish-reward');assert.equal(card.hidden,!reduced);f.step(1199);assert.equal(card.hidden,!reduced);f.step(1);assert.equal(card.hidden,false);f.advance(reduced?6799:7999);assert.equal(card.hidden,false);f.advance(1);assert.equal(card.hidden,true);}finally{f.close();}}});
test('G12 recasting during the lift cancels the pending card',async()=>{const f=fixture();try{await catchNow(f);f.step(300);press(f);f.step(1200);assert.equal(f.find('fish-reward').hidden,true);}finally{f.close();}});
test('G14 fishing class hides the joystick and is removed on every exit',()=>{const css=fs.readFileSync(new URL('../css/ui3/hobby-world.css',import.meta.url),'utf8');assert.match(css,/body\.hobby-active\s+#joystick\s*\{[^}]*visibility:hidden/);for(const reason of ['close','stow','phone','relocation','destroy']){const f=fixture();try{f.world.start(f.spot);assert.equal(f.body.classList.contains('hobby-active'),true);if(reason==='phone')f.events.get('hp3d:phone-open')();else if(reason==='relocation'){f.game.pState.pos.x+=3;f.world.pose();}else if(reason==='destroy')f.world.destroy();else f.world.stop(reason);assert.equal(f.body.classList.contains('hobby-active'),false);}finally{f.close();}}});
