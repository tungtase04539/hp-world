import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeDocument,makeStorage} from './dom_stub.mjs';
import {installTourStamps} from '../../js/tour/stamps.js';
import {visiblePhoneApps} from '../../js/phone/registry.js';
import {SOLO_KEY} from '../../js/tour/progress.js';

test('stamp tiles select read-only; manual Quán Hoa requires the actual pending request and one click',async()=>{
 const prior={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,localStorage:globalThis.localStorage};
 globalThis.document=makeDocument();document.documentElement.lang='vi';
 const create=document.createElement;document.createElement=tag=>{const e=create(tag);e.prepend=child=>e.insertBefore(child,e.firstChild);return e;};
 globalThis.window=new EventTarget();globalThis.localStorage=makeStorage();
 globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../../'+url,import.meta.url),'utf8'))});
 const container=document.createElement('main'),game={},dispose=installTourStamps(game);
 const app=visiblePhoneApps(true).find(a=>a.id==='tour-stamps');
 const settle=async()=>{for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));};
 const tile=id=>container.descendants().find(e=>e.dataset.stamp===id)?.children.find(e=>e.tagName==='BUTTON');
 try{
  app.mount(container);await settle();
  assert.equal(container.descendants().filter(e=>e.dataset.stamp).length,7);
  tile('stamp.quanhoa').onclick();await settle();assert.equal(localStorage.getItem(SOLO_KEY),null,'selection cannot stamp');
  window.dispatchEvent(new CustomEvent('hp3d:stamp',{detail:{id:'stamp.quanhoa'}}));await settle();
  assert.equal(localStorage.getItem(SOLO_KEY),null,'pending manual request cannot stamp');
  assert.match(tile('stamp.quanhoa').textContent,/Đóng tem/);
  await tile('stamp.quanhoa').onclick();await settle();
  assert.deepEqual(JSON.parse(localStorage.getItem(SOLO_KEY)),['stamp.quanhoa']);
  assert.deepEqual(await game.readTourStamps(),['stamp.quanhoa']);
  await tile('stamp.quanhoa').onclick();await settle();
  assert.deepEqual(JSON.parse(localStorage.getItem(SOLO_KEY)),['stamp.quanhoa'],'reselecting an owned tile cannot award again');
 }finally{app.unmount();dispose();Object.assign(globalThis,prior);}
});
