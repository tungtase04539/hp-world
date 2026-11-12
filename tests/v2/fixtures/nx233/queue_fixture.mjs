import assert from 'node:assert/strict';
import {withTestDOM} from '../../../../tools/qa/i1d_test_support.mjs';
import {mountI1Phone} from '../../../../js/v2/phone/lifecycle.js';
import {mountQueue} from '../../../../js/phone/shop4_queue.js';
import {loadTables} from '../../harness.mjs';

export const MINUTE=60000, HOUR=60*MINUTE, DAY=24*HOUR;
export const tables=loadTables(undefined,['shops','places']);
export const SERVER_NOW=1800000000000;
export const frontOffer=(zone='k1',duration=3*DAY)=>({zone,lotId:`lot.${zone}.fixture_front`,expiresAt:SERVER_NOW+duration});
export const action=(row,key)=>row.querySelector(`[data-action="${key}"]`);
export const detail=row=>row.querySelector('.v2k-detail')?.textContent;
export const actions=row=>row.querySelectorAll('[data-action]').map(b=>({action:b.dataset.action,text:b.textContent,disabled:b.disabled}));

// The shared CPU DOM has no bubbling. Deliver the property handler first,
// then ancestor listeners synchronously, before awaiting its returned promise.
export async function click(button){
 assert.ok(button,'visible action exists');
 if(button.disabled)return;
 let stopped=false;
 const event={target:button,preventDefault(){},stopPropagation(){stopped=true;}};
 const pending=button.onclick?.(event);
 for(let parent=button.parentNode;parent&&!stopped;parent=parent.parentNode)parent._listeners?.click?.(event);
 await pending;
}

export async function withQueue(t,options,check){
 await withTestDOM(async({host})=>{
  let wall=SERVER_NOW+8*HOUR,monotonic=10000,serial=0,account='fixture-owner';
  const timers=new Map(),scheduled=[],cleared=[],sent=[];
  t.mock.method(Date,'now',()=>wall);
  t.mock.method(performance,'now',()=>monotonic);
  t.mock.method(globalThis,'setInterval',(callback,ms)=>{
   const id=++serial;timers.set(id,callback);scheduled.push({id,ms,callback});return id;
  });
  t.mock.method(globalThis,'clearInterval',id=>{if(timers.delete(id))cleared.push(id);});
  const state={solo:false,wallet:tables.shops.places.find(p=>p.id==='front').buy,queues:{},offers:[frontOffer()],places:[],catalog:tables.shops,serverNow:SERVER_NOW,...options.state};
  const lang=options.lang??'en',zones=options.zones??tables.places.zones;
  const game={net:{online:true,economyAccountId:()=>account}};
  const f={host,state,lang,sent,timers,scheduled,cleared,view:null,
   jumpWall:ms=>{wall+=ms;},advance:ms=>{monotonic+=ms;},
   tick:()=>{for(const callback of [...timers.values()])callback();},
   changeAccount:()=>{account='next-fixture-owner';},
   rows:()=>host.querySelectorAll('.v2k-queue-card'),
  };
  const send=(kind,args)=>{sent.push({kind,...args});return {ok:true};};
  let stop;
  const queueOptions={state,lang,zones,send,onBack:()=>stop()};
  if(options.direct)stop=mountQueue(host,queueOptions);
  else stop=mountI1Phone(host,{game,lang,tables},{},{enabled:true,app:'shop4',initialize:view=>{
   f.view=view;
   if(options.deferRun){f.pending=[];view.run=fn=>{f.pending.push(fn);};}
   return mountQueue(view.content,{...queueOptions,view});
  }});
  f.stop=stop;
  try{
   assert.equal(typeof stop,'function','the disposer is synchronous');
   await stop.ready;
   assert.equal(host.querySelector('.v2k-error-chip'),null,'real lifecycle and G14 kit mounted successfully');
   await check(f);
  }finally{
   stop();stop();
   assert.equal(timers.size,0,'all queue intervals are released');
   t.mock.restoreAll();
  }
 });
}
