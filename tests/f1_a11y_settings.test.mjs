import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { appBody, node, group, action, toggle, choices } from '../js/phone/apps4-ui.js';

const KEY='hp3d.ui3.display', read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.style={setProperty(){}};this.classList={add(){},remove(){}};this.listeners={};}
  append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this.attributes[k]=v;} addEventListener(k,v){this.listeners[k]=v;}
  querySelectorAll(tag){return this.children.flatMap(n=>[...(n.tagName===tag?[n]:[]),...(n.querySelectorAll?.(tag)||[])]);}
  setPointerCapture(){} focus(){this.onfocus?.();} blur(){this.onblur?.();}
}
let serial=0;
const defaults={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',interact:'KeyE'};
async function fixture(){
  const names=['document','window','localStorage','navigator','location','__f1'],previous=new Map(names.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const storage=new Map(),events=new Map(),clicks=[];let writes=0;
  const document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),createTextNode:text=>({textContent:text}),head:new Element('head'),documentElement:new Element('html'),querySelector:s=>s==='[data-coach="social.settings"]'||s==='.pc-platform-launch'?{click:()=>clicks.push(s)}:null,getElementById:()=>null,dispatchEvent(){}};
  const window={hp3dTheme:{getMode:()=> 'auto',getTheme:()=> 'day',setMode(){},setSolid(){}},addEventListener:(k,fn)=>{if(!events.has(k))events.set(k,new Set());events.get(k).add(fn);},removeEventListener:(k,fn)=>events.get(k)?.delete(fn)};
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>{writes++;storage.set(k,v);}};
  for(const [k,v] of Object.entries({document,window,localStorage,navigator:{maxTouchPoints:0,userAgent:'test'},location:{search:'',hostname:'localhost'}}))Object.defineProperty(globalThis,k,{value:v,configurable:true});
  const loadInput=async()=>{events.delete('keydown');events.delete('keyup');const input=await import(new URL('../js/input.js?n='+ ++serial,import.meta.url));input.initInput();return input;};
  let input=await loadInput();
  const deps={appBody,node,group,action,toggle,choices,audioSettings:()=>null,setDucking(){},loadTimeMode:()=> 'vietnam',saveTimeMode(){},experienceOptions:()=>({signs:true,toasts:true}),setExperienceOption(){},setLang(){},readLeanPreferences:()=>({noFade:false}),saveLeanPreferences(){},saveBindings:(...a)=>input.saveBindings(...a)};
  globalThis.__f1=deps;
  const loadSettings=()=>import('data:text/javascript;base64,'+Buffer.from('const {'+Object.keys(deps).join(',')+'}=globalThis.__f1;\n'+read('js/phone/settings4.js').replace(/^import .*;\r?\n/gm,'')).toString('base64')+'#?n='+ ++serial);
  let settings=await loadSettings();
  return {storage,clicks,document,writeCount:()=>writes,get input(){return input;},get settings(){return settings;},saved:()=>JSON.parse(storage.get(KEY)||'{}'),
    mount(touch=false,solo=true,cam={}){const host=new Element('main');settings.mountSettings(host,{lang:'vi',solo,game:{cam,isTouch:()=>touch},openApp(){}});return {host,cam,inputs:host.querySelectorAll('input'),buttons:host.querySelectorAll('button'),selects:host.querySelectorAll('select')};},
    async reload(){settings.unmountSettings();input=await loadInput();settings=await loadSettings();},
    fire(type,code){const e={code,target:{tagName:'BODY'},preventDefault(){}};for(const fn of events.get(type)||[])fn(e);},
    close(){settings.unmountSettings();for(const [k,d]of previous){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}
  };
}
const capture=async(control,code)=>{assert.ok(control,'solo PC binding control exists');let prevented=0,stopped=0;await control.onkeydown({code,key:code==='Escape'?'Escape':code,preventDefault(){prevented++;},stopPropagation(){stopped++;}});assert.equal(prevented,1);assert.equal(stopped,1);};

test('F1 solo PC: all six bindings apply, persist across input reload, reject conflicts and reset',async()=>{
 const f=await fixture();try{
  let m=f.mount();const next={forward:'KeyI',back:'KeyK',left:'KeyJ',right:'KeyL',jump:'KeyU',interact:'KeyO'};
  for(const [action,code]of Object.entries(next)){const control=m.inputs.find(n=>n.dataset.binding===action);assert.ok(control?.attributes['aria-label'],action+' has an accessible control');control.onfocus?.();assert.ok(m.host.querySelectorAll('p').some(n=>/phím|key/i.test(n.textContent||'')),'visible capture help');await capture(control,code);assert.equal(control.value,code.replace(/^Key/,''));}
  assert.deepEqual(f.saved().keys,next);
  const control=m.inputs.find(n=>n.dataset.binding==='forward'),before=f.writeCount();
  for(const code of ['KeyK','F12']){await capture(control,code);assert.equal(control.value,'I');assert.equal(f.writeCount(),before);assert.ok(m.host.querySelectorAll('p').some(n=>n.attributes.role==='status'&&n.textContent),'visible validation message');}
  await capture(control,'Escape');assert.equal(control.value,'I');assert.equal(f.writeCount(),before);
  await f.reload();m=f.mount();
  for(const [action,code]of Object.entries(next)){
   assert.equal(m.inputs.find(n=>n.dataset.binding===action).value,code.replace(/^Key/,''));f.fire('keydown',code);
   if(action==='jump')assert.equal(f.input.consumeJump(),true);else if(action==='interact')assert.equal(f.input.consumeInteract(),true);else assert.equal(f.input.input[['left','right'].includes(action)?'right':'forward'],['back','left'].includes(action)?-1:1,action);
   f.fire('keyup',code);f.fire('keydown',defaults[action]);
   if(action==='jump')assert.equal(f.input.consumeJump(),false);else if(action==='interact')assert.equal(f.input.consumeInteract(),false);else assert.equal(f.input.input[['left','right'].includes(action)?'right':'forward'],0,action+' old key released');f.fire('keyup',defaults[action]);
  }
  const reset=m.buttons.find(n=>n.dataset.bindingsReset==='');assert.ok(reset,'Defaults control');await reset.onclick();assert.deepEqual(f.saved().keys,defaults);f.fire('keydown','KeyW');assert.equal(f.input.input.forward,1);
 }finally{f.close();}
});

test('F1 camera: PC and touch save immediately; mount and pure boot helper clamp and restore',async()=>{
 const f=await fixture();try{
  let m=f.mount(),s=m.inputs.find(n=>n.dataset.cameraSensitivity!==undefined);assert.ok(s,'solo PC sensitivity slider');assert.deepEqual([+s.min,+s.max,+s.step],[.2,3,.1]);s.value='2.5';s.oninput();assert.equal(m.cam.sensitivity,2.5);assert.equal(f.saved().cameraSensitivity,2.5);
  const invert=m.inputs.find(n=>n.dataset.invertCamera!==undefined);assert.ok(invert);invert.checked=true;invert.onchange();assert.equal(m.cam.invert,true);assert.equal(f.saved().invertCamera,true);
  await f.reload();m=f.mount();assert.equal(+m.inputs.find(n=>n.dataset.cameraSensitivity!==undefined).value,2.5);assert.deepEqual(m.cam,{sensitivity:2.5,invert:true});
  m=f.mount(true);s=m.inputs.find(n=>n.dataset.cameraSensitivity!==undefined);assert.deepEqual([+s.min,+s.max,+s.step],[.25,2,.05]);s.value='1.75';s.oninput();assert.equal(m.cam.sensitivity,1.75);assert.equal(f.saved().cameraSensitivity,1.75);
  await f.reload();m=f.mount(true);assert.equal(+m.inputs.find(n=>n.dataset.cameraSensitivity!==undefined).value,1.75);
  f.storage.set(KEY,JSON.stringify({cameraSensitivity:99,invertCamera:false}));const cam={};f.settings.applyStoredCamera(cam);assert.deepEqual(cam,{sensitivity:3,invert:false});
  f.storage.set(KEY,JSON.stringify({cameraSensitivity:-4,invertCamera:true}));f.settings.applyStoredCamera(cam);assert.equal(cam.sensitivity,.2);assert.equal(cam.invert,true);
  f.storage.delete(KEY);const unchanged={sensitivity:1.2,invert:true};f.settings.applyStoredCamera(unchanged);assert.deepEqual(unchanged,{sensitivity:1.2,invert:true});
 }finally{f.close();}
});

test('F1 solo display: enum and large subtitles persist and restore at boot; solid stays last',async()=>{
 const f=await fixture();try{
  const m=f.mount(),color=m.selects.find(n=>n.dataset.colorVision!==undefined);assert.ok(color,'solo colour-vision selector');assert.deepEqual(color.children.map(n=>n.value),['normal','red-green','blue-yellow']);
  for(const mode of ['red-green','blue-yellow','normal']){color.value=mode;color.onchange();assert.equal(f.document.documentElement.dataset.pcColor,mode);assert.equal(f.saved().colorVision,mode);}
  color.value='red-green';color.onchange();const subtitles=m.inputs.find(n=>n.dataset.largeSubtitles!==undefined);assert.ok(subtitles);subtitles.checked=true;subtitles.onchange();assert.equal(f.document.documentElement.dataset.pcSubtitle,'large');assert.equal(f.saved().largeSubtitles,true);
  assert.notEqual(m.inputs.filter(n=>n.type==='checkbox').at(-1),subtitles);
  await f.reload();f.document.documentElement.dataset={};f.settings.restoreDisplay();assert.equal(f.document.documentElement.dataset.pcColor,'red-green');assert.equal(f.document.documentElement.dataset.pcSubtitle,'large');
  f.storage.set(KEY,JSON.stringify({colorVision:'invalid',largeSubtitles:'yes'}));f.settings.restoreDisplay();assert.equal(f.document.documentElement.dataset.pcColor,'normal');assert.equal(f.document.documentElement.dataset.pcSubtitle,'normal');
 }finally{f.close();}
});

test('F1 online precedence and POST keys remain the base account contract',()=>{
 const source=read('js/ui/platform.js'),boundary=source.match(/function applySettings\(v\)\{[\s\S]*?\n\}/);assert.ok(boundary);
 const root={style:{setProperty(){}},dataset:{}},cam={},calls=[];
 vm.runInNewContext(boundary[0]+';applySettings({colorVision:"normal",largeSubtitles:false,cameraSensitivity:1,keys:{}})',{localStorage:{getItem:()=>JSON.stringify({colorVision:'red-green',largeSubtitles:true,cameraSensitivity:2.5,invertCamera:true,keys:{forward:'KeyI'}})},document:{documentElement:root},ctx:{cam},setBindings:k=>calls.push(k),setLargeText(){}});
 assert.equal(root.dataset.pcColor,'normal');assert.equal(root.dataset.pcSubtitle,'normal');assert.equal(cam.sensitivity,1);assert.equal(cam.invert,false);assert.deepEqual(JSON.parse(JSON.stringify(calls)),[{}]);
 const expression=source.match(/const next=(\{\.\.\.v,uiTheme:[^;]+\});/);assert.ok(expression);const value={value:1,checked:false};const next=vm.runInNewContext('('+expression[1]+')',{v:{},window:{},keys:{},sensitivity:value,textScale:value,color:{value:'normal'},invert:value,subtitle:value,motion:value});
 assert.deepEqual(Object.keys(next).sort(),['uiTheme','keys','cameraSensitivity','textScale','colorVision','invertCamera','largeSubtitles','subtitleBackdrop','reduceMotion'].sort());
});

test('F1 online Settings keeps the existing desk button and never applies local camera or controls',async()=>{
 const f=await fixture();try{
  f.storage.set(KEY,JSON.stringify({cameraSensitivity:2.5,invertCamera:true}));const m=f.mount(false,false,{sensitivity:1,invert:false});
  assert.equal(m.inputs.some(n=>n.dataset.binding!==undefined),false);assert.equal(m.selects.some(n=>n.dataset.colorVision!==undefined),false);assert.deepEqual(m.cam,{sensitivity:1,invert:false});
  const desk=m.buttons.find(n=>n.children.some(c=>c.textContent==='Đổi phím & độ nhạy máy ảnh'));assert.ok(desk);desk.onclick();assert.deepEqual(f.clicks,['.pc-platform-launch','[data-coach="social.settings"]']);
 }finally{f.close();}
});

test('F1 malformed stored bindings fall back silently and preserve unrelated display preferences',async()=>{
 const f=await fixture();try{for(const keys of [{forward:'KeyS'},{forward:'F12'},'bad',null]){f.storage.set(KEY,JSON.stringify({keys,textScale:1.3}));await f.reload();f.fire('keydown','KeyW');assert.equal(f.input.input.forward,1);f.fire('keyup','KeyW');assert.equal(f.saved().textScale,1.3);}}finally{f.close();}
});
