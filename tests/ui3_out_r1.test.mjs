import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { RELOAD_LOOP, recordBoot, NAV_INTENT_KEY, intentFresh } from '../js/reloadloop.js';
import {createBootSession} from '../js/boot_session.js';

function boot({language='vi',search='?quality=full',failure=true,starts=[]}={}) {
  const elements=new Map(),store=new Map([[RELOAD_LOOP.KEY,JSON.stringify(starts)]]),local=new Map(),timers=[];
  let active=null,reloads=0,imports=0;
  const node=tag=>({tagName:tag.toUpperCase(),children:[],style:{},handlers:{},isConnected:true,
    appendChild(child){this.children.push(child);if(child.id)elements.set(child.id,child);return child;},
    setAttribute(key,value){this[key]=value;},addEventListener(key,fn){(this.handlers[key]??=[]).push(fn);},
    focus(){active=this;},remove(){elements.delete(this.id);this.isConnected=false;},
    click(){for(const fn of this.handlers.click||[])fn({});}});
  const body=node('body'),html=node('html');html.lang=language;
  const document={body,documentElement:html,createElement:node,getElementById:id=>elements.get(id),addEventListener(){},get activeElement(){return active;}};
  const location={href:'https://example.test/'+search,search,reload(){reloads++;}};
  const state=createBootSession({storage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  // Interrupted boots, not successful page visits, populate the guard now.
  if(starts.length){store.set('hp3d.booting.v1',JSON.stringify({at:Date.now()-10}));}
  const context={document,location,history:{replaceState(_s,_t,url){location.href=url;location.search=new URL(url).search;}},URL,URLSearchParams,Date,JSON,RELOAD_LOOP,recordBoot,NAV_INTENT_KEY,intentFresh,
    bootSession:()=>state,beginBoot:()=>state.begin(),
    sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)},
    setTimeout(fn,ms){timers.push({fn,ms});},loadMain(){imports++;return failure?Promise.reject(Error('private source error token=hidden')):Promise.resolve();},
    loadTranslations:()=>Promise.reject(Error('offline'))};
  let dialog=fs.readFileSync(new URL('../js/boot_dialog.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function','function');
  dialog=dialog.replace("import('./i18n.js')",'loadTranslations()');
  const pick=fs.readFileSync(new URL('../js/boot_session.js',import.meta.url),'utf8').split('export function pickBootLite()')[1];
  vm.runInNewContext('function pickBootLite()'+pick+'\n'+dialog,context);
  let source=fs.readFileSync(new URL('../js/bootguard.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
  source=source.replace("import('./main.js')",'loadMain()').replace("import('./i18n.js')",'loadTranslations()');
  vm.runInNewContext(source,context);
  return {elements,local,store,timers,get active(){return active;},get imports(){return imports;},get reloads(){return reloads;},location};
}
const settle=async()=>{await new Promise(r=>setImmediate(r));};
test('failed real bootstrap shows a bilingual recoverable alert with focus and no backend detail',async()=>{
  for(const language of ['vi','en']){
    const r=boot({language});await settle();const box=r.elements.get('bootLoopDialog');
    assert.ok(box);assert.equal(box.role,'alertdialog');assert.equal(r.active.id,'bootLoopRetry');
    assert.match(r.elements.get('boot-loop-title').textContent,language==='en'?/could not load/:/Chưa tải/);
    assert.ok(!JSON.stringify(box.children.map(n=>n.textContent)).includes('hidden'));
    r.elements.get('bootLoopRetry').click();assert.equal(r.reloads,1);assert.equal(r.store.has(RELOAD_LOOP.KEY),false);
  }
});
test('failure Lite retry changes both persisted quality and overriding URL before reload',async()=>{
  const r=boot();await settle();r.elements.get('bootLoopLite').click();
  assert.equal(r.local.get('hp3d.quality'),'lite');assert.equal(new URL(r.location.href).searchParams.get('quality'),'lite');assert.equal(r.reloads,1);
});
test('already-Lite failures omit redundant action; stable boot and loop guard keep their original paths',async()=>{
  const lite=boot({search:'?quality=lite'});await settle();assert.equal(lite.elements.has('bootLoopLite'),false);
  const stable=boot({failure:false});await settle();assert.equal(stable.elements.has('bootLoopDialog'),false);assert.equal(stable.imports,1);
  const loop=boot({failure:false,starts:[Date.now()-1000,Date.now()-500]});await settle();assert.equal(loop.imports,0);assert.match(loop.elements.get('boot-loop-title').textContent,/Tải lại/);
  loop.elements.get('bootLoopRetry').click();assert.equal(loop.imports,1);assert.equal(loop.reloads,0);
});
