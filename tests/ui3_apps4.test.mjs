import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {readLeanPreferences,saveLeanPreferences} from '../js/ui/lean-hud-state.js';
import { appBody, node, group, action, toggle, choices } from '../js/phone/apps4-ui.js';

class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.attributes = {}; this.style = { setProperty() {} }; this.classList = { add() {}, remove() {} }; this.listeners = {}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k,v) { this.attributes[k] = v; }
  addEventListener(k,v) { this.listeners[k] = v; }
  querySelectorAll(tag) { return this.children.flatMap(n => [ ...(n.tagName === tag ? [n] : []), ...(n.querySelectorAll?.(tag) || []) ]); }
  setPointerCapture() {}
}

test('Settings connects theme choices, persists display, releases listeners and stops late mic streams', async () => {
  const previous = Object.fromEntries(['document','window','localStorage','navigator','__apps4Test'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const values = new Map(), events = new Map(), captures = [], duck = [];
  let mode = 'auto', theme = 'night', solid = false;
  const document = { createElement:tag=>new Element(tag), createElementNS:(_,tag)=>new Element(tag), createTextNode:text=>({textContent:text}), querySelector:()=>null, getElementById:()=>null, head:new Element('head'), documentElement:new Element('html') };
  const window = { hp3dTheme:{getMode:()=>mode,getTheme:()=>theme,setMode:v=>{mode=v;theme=v==='auto'?'night':v;for(const fn of events.values())fn();},setSolid:v=>solid=v}, addEventListener:(e,fn)=>events.set(e,fn), removeEventListener:e=>events.delete(e) };
  const globals={document,window,localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},navigator:{mediaDevices:{getUserMedia:()=>new Promise(resolve=>captures.push(resolve))}}};
  for (const [key,value] of Object.entries(globals)) Object.defineProperty(globalThis,key,{value,configurable:true});
  globalThis.__apps4Test={readLeanPreferences,saveLeanPreferences,appBody,node,group,action,toggle,choices,audioSettings:()=>null,setDucking:(value)=>duck.push(value),loadTimeMode:()=> 'vietnam',saveTimeMode(){},experienceOptions:()=>({signs:true,toasts:true}),setExperienceOption(){},setLang(){}};
  const source=fs.readFileSync(new URL('../js/phone/settings4.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
  const deps='const {appBody,node,group,action,toggle,choices,audioSettings,setDucking,loadTimeMode,saveTimeMode,experienceOptions,setExperienceOption,setLang,readLeanPreferences,saveLeanPreferences}=globalThis.__apps4Test;\n';
  try {
    const {mountSettings,unmountSettings,restoreDisplay}=await import('data:text/javascript;base64,'+Buffer.from(deps+source).toString('base64'));
    const host=new Element('main'); mountSettings(host,{lang:'vi',solo:true,game:{cam:{}}});
    const inputs=host.querySelectorAll('input'), radios=inputs.filter(n=>n.type==='radio');
    radios[1].checked=true;radios[1].onchange(); assert.equal(mode,'day');
    radios[2].checked=true;radios[2].onchange(); assert.equal(theme,'night');
    assert.equal(radios[1].checked,false);assert.equal(radios[2].checked,true);
    const solidToggle=inputs.filter(n=>n.type==='checkbox').at(-1);solidToggle.checked=true;solidToggle.onchange();assert.equal(solid,true);
    solid=false;restoreDisplay();assert.equal(solid,true,'saved solid preference survives remount/reload');
    const mic=host.querySelectorAll('button').at(-1);
    mic.onpointerdown({preventDefault(){},pointerId:1});
    unmountSettings();assert.equal(events.size,0);
    let stopped=0;captures[0]({getTracks:()=>[{stop:()=>stopped++}]});await new Promise(resolve=>setImmediate(resolve));
    assert.equal(stopped,1,'late permission response cannot leak a mic after unmount');assert.equal(duck.includes(true),false);
    mountSettings(host,{lang:'vi',solo:true,game:{cam:{}}});
    const keyboardMic=host.querySelectorAll('button').at(-1);
    keyboardMic.onkeydown({key:' ',preventDefault(){}});captures[1]({getTracks:()=>[{stop:()=>stopped++}]});await new Promise(resolve=>setImmediate(resolve));
    assert.equal(duck.at(-1),true);keyboardMic.onkeyup({key:' ',preventDefault(){}});assert.equal(duck.at(-1),false);assert.equal(stopped,2);unmountSettings();
  } finally {
    for(const [key,descriptor] of Object.entries(previous)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});

test('P-APPS4 CSS has no new colour literals, blur, emoji, or unscoped legacy rules', () => {
  const css=fs.readFileSync(new URL('../css/ui3/apps4.css',import.meta.url),'utf8');
  assert.doesNotMatch(css,/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|backdrop-filter|\p{Extended_Pictographic}/u);
  const tokens=fs.readFileSync(new URL('../css/ui3/tokens.css',import.meta.url),'utf8');
  for(const [,name] of css.matchAll(/var\(--([\w-]+)/g))assert.ok(name==='pc-size-text-scale'||name.startsWith('a4-')||tokens.includes('--'+name+':'),'unknown token '+name);
  const app=fs.readFileSync(new URL('../js/phone/system4.js',import.meta.url),'utf8');
  assert.match(app,/ctx\.game\.openPhoto\(params \?\? ctx\.game\.tourPhoto\)/,'camera keeps the real owned cosmetics and tour capture path');
});

test('photo labels preserve all owned titles, use original HTML typography and ship intact', () => {
  const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url));
  const manifest=JSON.parse(read('assets/ui3/photo-labels.json'));
  assert.equal(manifest.rows.length,32);assert.equal(manifest.rows[1],'d4_title_lamplighter');
  for(let i=1;i<=30;i++)assert.equal(manifest.rows[i+1],'d4_title_'+i);
  for(const entry of [...manifest.inputs,...manifest.outputs]){const data=entry.normalization==='LF'?read(entry.file).toString().replace(/\r\n/g,'\n'):read(entry.file);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),entry.sha256,entry.file);}
  for(const entry of manifest.outputs)assert.equal(read(entry.file).toString('ascii',8,12),'WEBP');
  const photo=read('js/ui/photo4.js').toString();assert.doesNotMatch(photo,/\.fillText\(|\.strokeText\(/);
  assert.match(photo,/entitlements\(\)\.includes\(selectedTitle\)/);
  assert.match(photo,/ctx\.net\.platform\('photos','POST'/);
});
