import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import NAMETAGS from '../content/v2/ui/nametags.json' with {type:'json'};
import {contentTable,contentText,uiFormat,drawUiText} from '../js/shared/ui_text.js';
import {mountGearBag} from '../js/hobby/gear_bag.js';
import {createSoloFundsWallet,readSoloFunds} from '../js/interior/solo-shop.js';
const uiTextDependencies={mountGearBag,createSoloFundsWallet,readSoloFunds,soloLifeWalletRef:()=>null,PUBLIC_SOLO_SITE:false,TIER:0,activityIsOpen:()=>false,NAMETAGS,contentTable,contentText,uiFormat,drawUiText};
import * as contract from '../js/shared/life2.js';
import {FishSession,canFishAt} from '../js/hobby/fish_state.js';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const input=read('../js/ui3/activity-overlay.js');
const bindActivityInput=new Function(input.slice(input.indexOf('export function bindActivityInput'),input.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
const executable=read('../js/life2.js').replace(/^import .*;\r?\n/gm,'').replace('export function initLife2','function initLife2').replaceAll("import('./hobby/gear_hint.js')","Promise.resolve({createGearHints:()=>({enabled:()=>true,enable(){},dispose(){}})})").replaceAll("import('./hobby/fish_world.js')",'loadWorld()').replaceAll("import('./hobby/fish_remote.js')",'loadRemote()');
const worldExecutable=read('../js/hobby/fish_world.js').replace(/^import .*;\r?\n/gm,'').replace('export function createFishWorld','function createFishWorld');
const original=read('./act_style_b_hobby.test.mjs');const start=original.indexOf('class Element');
let body=original.slice(start,original.indexOf('\ntest(',start));
body=body.replace('this.style={};',"this.style={setProperty(){}};this.complete=true;this.naturalWidth=48;this.hidden=false;");
body=body.replace('let section,frame;', 'let section,frame,interact,world;const intervals=[],loads=[],layers=new Map(),destinations=[],openings=[],remoteCalls=[];');
body=body.replace('head:new Element(\'head\'),',"body:new Element('body'),head:new Element('head'),getElementById:()=>null,addEventListener(){},removeEventListener(){},");
body=body.replace('globalThis.setInterval=()=>1;', 'globalThis.setInterval=cb=>{intervals.push(cb);return intervals.length;};');
body=body.replace('on:(name,cb)=>{frame=cb;',"on:(name,cb)=>{if(name==='frame')frame=cb;");
body=body.replace('addInteraction:()=>()=>{}','addInteraction:cb=>{interact=cb;return()=>{};}');
body=body.replace('registerLayer(){},unregisterLayer(){}',"registerLayer:(id,layer)=>layers.set(id,layer),unregisterLayer:id=>layers.delete(id)");
body=body.replace('setDestination(){}','setDestination:dest=>destinations.push(dest)');
body=body.replace('openActivity(){}','openActivity:(id,params)=>openings.push({id,params})');
body=body.replace('const dependencies={',`const dependencies={loadWorld:async()=>{loads.push('fish_world.js');return {createFishWorld:(g,a)=>{world=makeWorld(g,a);return world;}};},loadRemote:async()=>{loads.push('fish_remote.js');return {createFishRemote:()=>({setRemote:r=>remoteCalls.push(r),update(){},destroy(){}})};},`);
body=body.replace(' const init=new Function',` Object.assign(game,{world:{},player:{group:new Obj(),setHold(){},animate(){}},releaseKeys(){},isTouch:()=>false,ui:{toast(){}},input:{forward:0,right:0},cam:{yaw:0,pitch:.22,dist:6,lastDrag:0}});if(game.net)game.net.weatherClock=()=>({now:Date.now()});
 const mesh={start(){},stop(){},release(){},burst(){},catchFish(){},retrieve(){},update(){},updateRemote(){},setRemote(){},destroy(){}};
 const wd={...dependencies,FishSession,canFishAt,createFishMeshes:()=>mesh,icon:()=>new Element('svg'),activityIsOpen:()=>false};
 const makeWorld=new Function(...Object.keys(wd),worldExecutable+';return createFishWorld;')(...Object.values(wd));
 const init=new Function`);
body=body.replace('return {root,game,requests,frame,store,','return {root,game,requests,frame,store,layers,loads,destinations,openings,remoteCalls,get world(){return world;},get section(){return section;},interact:pos=>interact(pos),poll:()=>intervals[0](),');
const fixture=new Function('uiTextDependencies','bindActivityInput','contract','executable','worldExecutable','FishSession','canFishAt',body+';return fixture;')(uiTextDependencies,bindActivityInput,contract,executable,worldExecutable,FishSession,canFishAt);
const flush=()=>new Promise(r=>setImmediate(r));
const spot=contract.FISHING_SPOTS[0],items={life2_rod:1,life2_bait:5};
async function startFish(f,target=spot){const hit=f.interact(target).find(h=>h.kind==='life2-fish');assert.ok(hit);hit.run();await flush();}
test('F5 solo cast, Escape, restart and cast immediately succeeds through the real LIFE2 receipt path',async()=>{
 const f=await fixture({pos:{...spot},items});try{await startFish(f);f.world.session.press();f.world.session.step(.55,Date.now());await flush();assert.ok(f.world.session.cast);const bait=f.game.life2.count('life2_bait');f.listeners.get('keydown')({key:'Escape',preventDefault(){},stopImmediatePropagation(){}});assert.equal(f.world.active(),false);await startFish(f);f.world.session.press();f.world.session.step(.55,Date.now());await flush();assert.ok(f.world.session.cast,'stowed local receipt must be cleared');assert.equal(f.game.life2.count('life2_bait'),bait);}finally{f.cleanup();}
});
test('F5 live online receipt at the same spot resumes without another cast command',async()=>{
 const f=await fixture({online:true,pos:{...spot},items});const now=Date.now(),cast={spot_id:spot.id,cast_at:new Date(now-1000).toISOString(),bite_at:new Date(now+2000).toISOString(),expires_at:new Date(now+4800).toISOString()};
 try{f.game.net.life2=async body=>{if(body)f.requests.push(body);return {ok:true,data:{items:[{item_id:'life2_rod',quantity:1},{item_id:'life2_bait',quantity:0}],stamps:[],cast}};};await startFish(f);assert.equal(f.world.active(),true);assert.equal(f.world.session.phase,'floating');assert.equal(f.world.session.cast?.biteAt,cast.bite_at);assert.equal(f.requests.length,0);}finally{f.cleanup();}
});
test('F6 fishing layer includes only loaded zones and clusters by water; far is never visible',async()=>{
 const f=await fixture();try{const projectCalls=[],draws=[],counts=[],ctx={save(){},restore(){},drawImage:i=>draws.push(i.src),beginPath(){},arc(){},fill(){},fillText:n=>counts.push(+n)};const draw=metres=>{projectCalls.length=draws.length=counts.length=0;f.layers.get('fishing')?.draw({ctx,width:1000,height:1000,project:(x,z)=>{projectCalls.push([x,z]);return [500,500];},metres,large:true});};assert.equal(f.layers.get('fishing')?.label,'Câu cá');draw(1200);assert.equal(draws.length,contract.FISHING_SPOTS.filter(s=>s.zone==='core').length);assert.ok(draws.every(s=>s.endsWith('day-48.svg')));
  f.game.world.cityx={};f.frame(.016,1);draw(1200);assert.equal(draws.length,contract.FISHING_SPOTS.filter(s=>s.zone!=='far').length);for(const s of contract.FISHING_SPOTS.filter(s=>s.zone==='far'))assert.ok(!projectCalls.some(p=>p[0]===s.x&&p[1]===s.z));draw(1600);assert.equal(counts.reduce((a,b)=>a+b,0),contract.FISHING_SPOTS.filter(s=>s.zone!=='far').length);assert.equal(draws.length,new Set(contract.FISHING_SPOTS.filter(s=>s.zone!=='far').map(s=>s.water)).size);
 }finally{f.cleanup();}
});
test('F6 directory starts with the nearest hero and its primary directions button',async()=>{
 const f=await fixture({pos:{...spot}});try{f.directory();const hero=f.find('a4-fish-hero');assert.ok(hero);assert.equal(hero.style.background,'var(--sun-soft)');assert.ok(hero.children.some(e=>e.textContent==='Gần bạn nhất'));const route=hero.children.find(e=>e.textContent==='Chỉ đường');assert.ok(route);route.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});assert.equal(f.destinations.at(-1).id,spot.id);}finally{f.cleanup();}
});
test('F15 far directory name deep-link routes to the clicked stand, not the nearest bank',async()=>{
 const f=await fixture({pos:{...spot}});try{f.directory();const target=contract.FISHING_SPOTS.find(s=>s.zone==='core'&&Math.hypot(s.x-spot.x,s.z-spot.z)>500);const view=f.buttons().find(b=>b.dataset.coach==='life.view.'+target.id);view.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});const params=f.openings.at(-1).params;assert.equal(params.spot,target.id);f.section.mount(f.root,{}, {...params,overlay:true});await flush();assert.equal(f.destinations.at(-1).x,target.x);assert.equal(f.destinations.at(-1).z,target.z);}finally{f.cleanup();}
});
test('F17 first nearby cast poll loads only the remote renderer without any fishing session',async()=>{
 const f=await fixture({online:true});try{assert.deepEqual(f.loads,[]);const casts=[{spot_id:spot.id,bite_at:new Date(Date.now()+4000).toISOString(),expires_at:new Date(Date.now()+6800).toISOString()}];f.game.net.life2=async()=>({ok:true,data:{items:[],stamps:[],nearbyCasts:casts}});await f.poll();await flush();assert.deepEqual(f.loads,['fish_remote.js']);assert.equal(f.world,undefined);assert.deepEqual(f.remoteCalls.at(-1),casts);await f.poll();assert.deepEqual(f.loads,['fish_remote.js']);}finally{f.cleanup();}
});
