import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './net/register.mjs';
import {makeDocument, makeStorage, El} from './net/dom_stub.mjs';
import {init} from '../js/v2/registry.js';
import {setLang} from '../js/i18n.js';
import {initHome} from '../js/home.js';
import {createHomeScene} from '../js/interior/home.js';
import {boardModel, renderJobOffers} from '../js/jobs4/board.js';
const furniture=JSON.parse(fs.readFileSync(new URL('../content/v2/furniture.json',import.meta.url)));
const noop=()=>{};
function dom(){
 const doc=makeDocument();doc.head=new El('head');doc.querySelectorAll=s=>doc.body.querySelectorAll(s);
 const create=doc.createElement;doc.createElement=tag=>{const e=create(tag);if(tag==='canvas')e.getContext=()=>new Proxy({measureText:s=>({width:s.length*12}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});return e;};
 globalThis.document=doc;globalThis.localStorage=makeStorage();globalThis.sessionStorage=makeStorage();return doc;
}
const copy={vi:['Công tắc cạnh cửa / cầu thang','Đứng gần công tắc (cạnh cửa / cầu thang) để bật/tắt đèn'],en:['Switch beside the door / stairs','Stand next to the switch (by the door / stairs) to turn the lights on or off']};
for(const language of ['vi','en'])test(`POL1 home hint: real initHome, ${language}, missing/distant/boundary/approach/leave/reopen`,async()=>{
 const doc=dom();setLang(language);init({v2:{search:'?v2=1'}});
 const fetchBefore=globalThis.fetch,intervalBefore=globalThis.setInterval,clearBefore=globalThis.clearInterval;let poll;
 globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(url,'utf8'))});
 globalThis.setInterval=fn=>(poll=fn,1);globalThis.clearInterval=noop;
 const probe=createHomeScene({furniture,houseId:'room',cell:'tro',tier:1}),point=probe.lightSwitch;probe.dispose();assert.ok(point);
 let people=[];const calls=[],errors=[];
 const snapshot=()=>({owner:'me',houseId:'room',cell:'tro',layout:[],revision:0,people:structuredClone(people),messages:[]});
 const game={tier:1,pState:{pos:{x:0,z:0}},ui:{toast:e=>errors.push(e),registerModal:noop},releaseKeys:noop,
 net:{online:true,economyAccountId:()=> 'me',home:async(path,body)=>{calls.push({path,body});if(body?.action==='move')people[0]={...people[0],x:body.x,z:body.z};return {ok:true,data:snapshot()};}}};
 let home;
 const check=(disabled,on=true)=>{
  const hints=doc.body.querySelectorAll('#g7-home-light-hint');assert.equal(hints.length,1,'exactly one visible explanatory hint');
  const hint=hints[0],button=doc.body.querySelector('.g7-room-light').querySelector('button');
  assert.equal(hint.tagName,'SMALL');assert.equal(button.getAttribute('aria-describedby'),hint.id,'description resolves to current hint');
  assert.ok(doc.body.contains(hint));assert.notEqual(hint.hidden,true);assert.equal(hint.style.display,undefined);assert.equal(hint.textContent,copy[language][Number(disabled)]);
  assert.equal(button.disabled,disabled);assert.equal(button.getAttribute('aria-pressed'),String(on));return {hint,button};
 };
 try{
  home=initHome(game);await home.enter();assert.equal(home.active,true);check(true);
  const at=distance=>[{account_id:'me',display_name:'Bạn',x:point.x+distance,z:point.z,cell:'tro',seat:null}];
  people=at(1.50001);await poll();const old=check(true).hint;
  people=at(1.5);await poll();assert.equal(doc.body.contains(old),false,'replaced hint is detached');check(false);
  await check(false).button.onclick();check(false,false);
  people=at(0);await poll();check(false,false);await check(false,false).button.onclick();check(false,true);
  people=at(3);await poll();check(true,true);
  await home.leave();assert.equal(doc.body.querySelectorAll('#g7-home-light-hint').length,0);
  people=at(0);await home.enter();check(false,true);assert.equal(doc.body.querySelectorAll('.homeRoom').length,1);
  assert.deepEqual(errors,[]);assert.ok(calls.some(c=>c.body?.action==='poll'));
 }finally{await home?.leave();globalThis.fetch=fetchBefore;globalThis.setInterval=intervalBefore;globalThis.clearInterval=clearBefore;}
});
for(const language of ['vi','en'])test(`POL1 Jobs4 locked label and reason: real renderJobOffers ${language}, two boards/rerenders/callbacks`,()=>{
 const doc=dom(),roots=[doc.createElement('div'),doc.createElement('div')];doc.body.append(...roots);const accepted=[];
 const offers=[true,false].flatMap(available=>[true,false].map(active=>({jobId:'fixture',taskId:`${available}-${active}`,name:{vi:'Công việc',en:'Work'},rank:'hoc_viec',available,status:active?'accepted':'offered',reason:active?'sea_closed':'unknown'})));
 const expected=language==='vi'?['Tiếp tục ca','Nhận ca','Chưa mở','Chưa mở']:['Continue shift','Accept shift','Locked','Locked'];
 const oldIds=new Set();
 for(let rerender=0;rerender<3;rerender++){
  for(const root of roots)renderJobOffers(root,boardModel(offers),{lang:language,onAccept:id=>accepted.push(id)});
  const reasons=roots.flatMap(root=>root.querySelectorAll('.jobs4-reason')),ids=reasons.map(r=>r.id);assert.equal(new Set(ids).size,4);
  for(const id of ids){assert.equal(oldIds.has(id),false);oldIds.add(id);}
  for(const root of roots){const buttons=root.querySelectorAll('button');assert.deepEqual(buttons.map(b=>b.textContent),expected,'unavailable always says Locked even if active');
   buttons.forEach((b,i)=>{assert.equal(b.disabled,!offers[i].available);assert.ok(b.classList.contains('jobs4-primary'));if(b.disabled){const reason=doc.body.querySelector('#'+b.getAttribute('aria-describedby'));assert.ok(reason);assert.equal(reason.parentNode,b.parentNode);assert.equal(reason.textContent,language==='vi'?(i===2?'Vùng biển chưa mở':'Nghề này sắp mở'):(i===2?'Sea area is not open':'This job is coming soon'));}else{assert.equal(b.getAttribute('aria-describedby'),null);b.onclick();}});
  }
 }
 assert.deepEqual(accepted,Array.from({length:6},()=>['true-true','true-false']).flat());
});
