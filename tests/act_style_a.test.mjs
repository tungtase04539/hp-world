import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const inputSource=fs.readFileSync(new URL('../js/ui3/activity-overlay.js',import.meta.url),'utf8');
const bindActivityInput=new Function(inputSource.slice(inputSource.indexOf('export function bindActivityInput'),inputSource.indexOf('let current=null')).replace('export function','function')+';return bindActivityInput;')();
import {createSoloLife} from '../js/life_solo.js';
import {LIFE_POINTS,DRINKS,LAP_POINTS,morning} from '../js/shared/life.js';
import {CHECKINS} from '../js/shared/life2.js';
import {BENCHES} from '../js/shared/benches.js';

// Execute the production mount closure and real solo reducer without WebGL.
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attrs={};this.events={};this.className='';this.style={setProperty:(k,v)=>this.style[k]=v};this._text='';this.classList={add:(...names)=>{this.className=[...new Set([...this.className.split(' '),...names])].join(' ');},toggle:(name,on)=>{const has=this.className.split(' ').includes(name);on??=!has;this.className=this.className.split(' ').filter(n=>n!==name).concat(on?[name]:[]).join(' ');}};}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
 append(...items){for(const n of items){if(n.parent)n.parent.children=n.parent.children.filter(child=>child!==n);n.parent=this;this.children.push(n);}}
 prepend(...items){for(const n of items)n.parent=this;this.children.unshift(...items);}
 replaceChildren(...items){this.children=[];this._text='';this.append(...items);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k];}
 addEventListener(k,fn){(this.events[k]||=[]).push(fn);}
 removeEventListener(k,fn){this.events[k]=this.events[k].filter(f=>f!==fn);}
 contains(node){return node===this||this.children.some(n=>n.contains(node));}
 matches(selector){return selector.split(',').some(s=>{s=s.trim();if(s.startsWith('.'))return this.className.split(' ').includes(s.slice(1));const attr=s.match(/^\[data-action="([^"]+)"\]$/);if(attr)return this.dataset.action===attr[1];if(s.startsWith('[contenteditable]'))return this.attrs.contenteditable==='true';if(s==='[role=textbox]')return this.attrs.role==='textbox';return this.tagName===s;});}
 closest(selector){return this.matches(selector)?this:this.parent?.closest(selector)||null;}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 querySelectorAll(selector){return this.children.flatMap(n=>[...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
 focus(){this.doc.activeElement=this;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
 get childElementCount(){return this.children.length;}
}
const source=fs.readFileSync(new URL('../js/life.js',import.meta.url),'utf8');
const mountSource=source.slice(source.indexOf('  function mount('),source.indexOf('  function buildWorld('));
function fixture(id,{missing=false,online=false,directory=false}={}){
 let now=100000,renderTimer,cleared=false,closed=0,hasBench=false,chatOpened=false,channel=null;const states=new Map(),calls=[],chessUpdates=[];
 const point=LIFE_POINTS.find(p=>p.id===id),doc={documentElement:{dataset:{}},createElement:tag=>{const e=new Element(tag);e.doc=doc;return e;},createElementNS:(_ns,tag)=>doc.createElement(tag),dispatchEvent(){}};
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 doc.createTextNode=text=>el('span',text);
 const dialog=el('dialog',undefined,'act-overlay'),header=el('header',undefined,'act-header'),shrink=el('button',undefined,'act-shrink'),host=el('div');header.append(shrink);dialog.append(header,host);
 const solo=createSoloLife({storage:{getItem:()=>null,setItem(){}},now:()=>now,hour:()=>6,position:()=>point});
 const command=async(p,action,extra={})=>{calls.push({action,...extra});if(missing)return {ok:true};const r=await solo.command({action,requestId:crypto.randomUUID(),...extra},p);if(r.ok)states.set(p.id,r);return r;};
 const phone={activityOverlay:!directory,lang:'vi',close:()=>closed++,openApp(){},overlay:{setTitle(){}}},app={};
 const deps={bindActivityInput,document:doc,el,initialActive:directory?point:null,ctx:{life2:{stamps:[]},pState:{pos:{...point}},dayNight:{activityHour:()=>6},net:{chat:()=>({channels:()=>hasBench?[{id:'bench'}]:[],setChannel:c=>channel=c,open:()=>chatOpened=true})}},CHECKINS,LIFE_POINTS,DRINKS,LAP_POINTS,BENCHES,morning,states,command,activityNow:()=>now,online:()=>online,ui3Icon:()=>el('svg'),setDestination(){},seatCafe:async(_n,sit)=>sit(),sitAt:async()=>true,standUp(){},sound(){},errors:{missed:['Hụt rồi','Missed']},awards:{cafe_regular:['Khách quen vỉa hè','Regular']},CustomEvent:class{},matchMedia:()=>({matches:false}),setInterval:fn=>{renderTimer=fn;return 1;},clearInterval:()=>cleared=true,app,mountChess:()=>({update:s=>chessUpdates.push(s),tick(){},destroy(){}})};
 const make=new Function('deps',`const {${Object.keys(deps).join(',')}}=deps;let active=initialActive,pending=null,seating=false,options={},rhythmMusic=false,walking=false;${mountSource};return mount;`);
 make(deps)(host,phone,{point:id});
 const flush=async()=>{await new Promise(r=>setImmediate(r));renderTimer();};
 const action=name=>host.querySelector(`[data-action="${name}"]`);
 const press=async name=>{const b=action(name);assert.ok(b,name);b.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});await flush();};
 const space=async(target=shrink,repeat=false)=>{const e={target,key:' ',code:'Space',repeat,preventDefault(){},stopPropagation(){}};for(const fn of dialog.events.keydown||[])fn(e);await flush();};
 return{host,dialog,action,press,flush,space,calls,states,chessUpdates,ctx:deps.ctx,poll:()=>command(point,'poll'),advance:n=>now+=n,setBench:v=>hasBench=v,app,get cleared(){return cleared;},get closed(){return closed;},get chat(){return{opened:chatOpened,channel};},el};
}

test('cafe renders actual prices; selecting never charges and only Order pays once; absent data stays absent',async()=>{
 const f=fixture('opera-tea');await f.flush();assert.equal(f.host.querySelectorAll('.act-life-drink').length,4);
 for(const d of DRINKS){assert.equal(f.action('drink-'+d.id).disabled,true);assert.ok(f.action('drink-'+d.id).textContent.includes(d.price.toLocaleString('vi-VN')));}
 await f.press('join');assert.equal(f.action('drink-tea').disabled,false);
 const before=f.states.get('opera-tea').balance,b=f.action('drink-tea');b.onpointerdown({button:0,pointerType:'mouse',preventDefault(){}});b.onclick({detail:1});await f.flush();
 assert.equal(f.states.get('opera-tea').balance,before,'selection is free');assert.equal(f.calls.filter(c=>c.action==='drink').length,0);assert.equal(f.action('drink-tea').attrs['aria-pressed'],'true');await f.press('order');
 assert.equal(f.states.get('opera-tea').balance,before-3000);assert.equal(f.calls.filter(c=>c.action==='drink').length,1);assert.match(f.host.textContent,/Vừa gọi/);await f.press('leave');assert.equal(f.closed,1);
 const absent=fixture('opera-tea',{missing:true});await absent.flush();for(const cls of ['wallet','presence','awards'])assert.equal(absent.host.querySelector('.act-life-'+cls),null);
});

test('shuttle primary join/kick, flight feedback, Space typing/repeat guard and cleanup',async()=>{
 const f=fixture('shuttle-opera');await f.flush();assert.ok(f.action('join'));assert.equal(f.action('kick'),null);await f.press('join');assert.ok(f.action('kick'));assert.equal(f.action('join'),null);
 assert.equal(f.host.querySelectorAll('.act-life-seat-wrap').length,2);assert.match(f.host.textContent,/Hàng xóm/);
 f.advance(1600);await f.space();assert.equal(f.states.get('shuttle-opera').hits,1);assert.match(f.host.textContent,/Chuẩn!/);
 const kicks=f.calls.filter(c=>c.action==='kick').length;await f.space(f.el('input'));await f.space(undefined,true);assert.equal(f.calls.filter(c=>c.action==='kick').length,kicks);
 f.advance(100);await f.press('kick');assert.match(f.host.textContent,/Hụt rồi/);f.app.unmount();assert.equal(f.cleared,true);assert.equal(f.dialog.events.keydown.length,0);
 const absent=fixture('shuttle-opera',{missing:true});await absent.flush();assert.equal(absent.host.querySelector('.act-life-stat'),null);assert.equal(absent.host.querySelectorAll('.act-life-seat-wrap').length,0);
});

test('cafe chat appears when the real Bench channel becomes available and routes through it',async()=>{
 const f=fixture('opera-tea',{online:true});await f.flush();await f.press('join');assert.equal(f.action('chat'),null);
 f.setBench(true);await f.flush();assert.ok(f.action('chat'));assert.ok(f.action('order').className.includes('act-primary'));
 await f.press('chat');assert.equal(f.closed,1);assert.deepEqual(f.chat,{opened:true,channel:'bench'});
});

test('replaced start controls transfer keyboard focus to the next primary action',async()=>{
 for(const [id,start,next]of [['exercise-lake','exercise','beat-main'],['shuttle-opera','join','kick']]){
  const f=fixture(id);await f.flush();await f.press(start);
  assert.ok(f.action(next).doc.activeElement===f.action(next),'the new primary receives focus after the clicked start is removed');
  const focused=f.action(next);await f.poll();await f.flush();
  assert.ok(f.action(next)===focused,'timestamp-only polls retain the control');
  assert.ok(focused.doc.activeElement===focused);
 }
});

test('exercise starts before beat; accepted offbeat never claims success; walk count needs progress',async()=>{
 const f=fixture('exercise-lake');await f.flush();assert.equal(f.action('beat').disabled,true);assert.equal(f.host.querySelector('.act-life-walk-count'),null);await f.press('exercise');assert.equal(f.action('beat').disabled,false);
 const sameBeat=f.action('beat');f.advance(10);await f.poll();await f.flush();assert.equal(f.action('beat'),sameBeat,'timestamp-only poll retains the focused control and running animation');
 f.advance(990);await f.space();assert.equal(f.states.get('exercise-lake').progress.exercise.hits,1);assert.match(f.host.textContent,/Đúng nhịp!/);
 f.advance(1400);await f.press('beat');assert.equal(f.states.get('exercise-lake').progress.exercise.hits,1);assert.match(f.host.textContent,/Lệch nhịp/);
 await f.press('walk');assert.equal(f.host.querySelector('.act-life-walk-count').textContent,'1/15');await f.press('music');assert.equal(f.action('music').attrs['aria-pressed'],'true');
 f.advance(180001);await f.flush();assert.equal(f.action('beat').disabled,true);assert.equal(f.host.querySelectorAll('[data-action="exercise"]').length,1,'expired exercise exposes a single restart action');
 const absent=fixture('exercise-lake',{missing:true});await absent.flush();assert.equal(absent.host.querySelector('.act-life-stat'),null);
});

test('CSS uses existing UI3 tokens without literal colors or blur',()=>{
 const css=fs.readFileSync(new URL('../css/ui3/act-life.css',import.meta.url),'utf8'),tokens=fs.readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|backdrop-filter/i);
 for(const [,token]of css.matchAll(/var\((--[\w-]+)/g))if(!['--pulse-min','--pulse-delay','--pulse-opacity','--ring-scale','--ring-opacity','--bar-width'].includes(token))assert.ok(tokens.includes(token+':'),token);
});

test('activity text colour pairs keep 4.5:1 in both UI3 themes',()=>{
 const css=fs.readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');
 const blocks=[...css.matchAll(/(?:\[data-theme="(?:day|night)"\])\s*\{([^}]+)\}/g)].map(m=>Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(x=>[x[1],x[2]])));
 const luminance=hex=>{const c=hex.slice(1).match(/../g).map(h=>parseInt(h,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 assert.equal(blocks.length,2);
 for(const tokens of blocks)for(const [text,bg]of [['ink','card'],['ink-2','card'],['ink','glass-solid'],['ink-2','glass-solid'],['green','card'],['teal','card'],['sun-ink','card'],['on-accent','accent'],['on-sun','sun'],['on-alert','alert']]){
  const a=luminance(tokens[text]),b=luminance(tokens[bg]),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);assert.ok(ratio>=4.5,`${text}/${bg}: ${ratio}`);
 }
});

test('synthesized activity audio obeys mute and master/category gain',()=>{
 const soundSource=source.slice(source.indexOf('  function sound('),source.indexOf("  on('frame'")),gains=[];let settings={muted:false,master:.5,sfx:.4,music:.2};
 class Audio{constructor(){this.currentTime=0;}resume(){return Promise.resolve();}createOscillator(){return{frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){return{connect(){}};},start(){},stop(){}};}createGain(){return{gain:{setValueAtTime:v=>gains.push(v),exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}}
 const make=new Function('ctx','window',`let audioContext=null;${soundSource};return sound;`),sound=make({audio:{audioSettings:()=>settings}},{AudioContext:Audio});
 sound('kick');assert.equal(gains[0],.025*.5*.4);sound('beat',true);assert.equal(gains[1],.025*.5*.2);
 settings.muted=true;sound('kick');assert.equal(gains.length,2);settings.muted=false;settings.master=0;sound('beat',true);assert.equal(gains.length,2);
});

test('touch scrolling never selects or spends; a stationary release selects, then Order pays',async()=>{
 const f=fixture('opera-tea');await f.flush();await f.press('join');const before=f.states.get('opera-tea').balance;
 const event={button:0,pointerType:'touch',pointerId:4,clientX:10,clientY:10,preventDefault(){}};
 let b=f.action('drink-tea');b.onpointerdown(event);await f.flush();assert.equal(f.states.get('opera-tea').balance,before);
 b.onpointermove({...event,clientY:40});b.onpointerup({...event,clientY:40});b.onclick({detail:1});await f.flush();assert.equal(f.states.get('opera-tea').balance,before);assert.equal(f.action('order').disabled,true);
 b.onpointerdown(event);b.onpointerup(event);b.onclick({detail:1});await f.flush();assert.equal(f.states.get('opera-tea').balance,before);assert.equal(f.action('order').disabled,false);
 const order=f.action('order');order.onpointerdown(event);order.onpointermove({...event,clientY:40});order.onpointerup({...event,clientY:40});order.onclick({detail:1});await f.flush();assert.equal(f.states.get('opera-tea').balance,before,'scroll across Order is also free');
 order.onpointerdown(event);order.onpointerup(event);order.onclick({detail:1});await f.flush();assert.equal(f.states.get('opera-tea').balance,before-3000);assert.equal(f.calls.filter(c=>c.action==='drink').length,1);
});


test('chess timer retains state by identity and never serializes large history; new responses still update',async()=>{
 const f=fixture('chess-opera');const history={toJSON(){throw Error('history must not serialize');}};
 const state={game:{ply:240,moveLog:history,history},players:2,you:0,seat:0};f.states.set('chess-opera',state);await f.flush();
 const updates=f.chessUpdates.length;for(let i=0;i<20;i++)await f.flush();assert.equal(f.chessUpdates.length,updates);
 f.states.set('chess-opera',{...state,serverAt:1001});await f.flush();assert.equal(f.chessUpdates.length,updates+1);
});

test('directory ignores stale active state and minutes, preserves open details across real distance/stamp changes',async()=>{
 const f=fixture('opera-tea',{directory:true});await f.flush();const details=f.host.querySelector('.a4-life-more');details.open=true;
 f.advance(60000);await f.poll();await f.flush();assert.equal(f.host.querySelector('.a4-life-more'),details);assert.equal(details.open,true);
 f.ctx.pState.pos.x+=50;await f.flush();const moved=f.host.querySelector('.a4-life-more');assert.notEqual(moved,details);assert.equal(moved.open,true);
 f.ctx.life2.stamps.push(CHECKINS[0].id);await f.flush();assert.equal(f.host.querySelector('.a4-life-more').open,true);assert.match(f.host.querySelector('.a4-checkin-card').textContent,/1\/10/);
});
