import test from 'node:test';
import assert from 'node:assert/strict';
import {withTestDOM,turn,deferred} from '../../tools/qa/i1d_test_support.mjs';
import {mountJournal} from '../../js/v2/so_view.js';
import {catalog,canonicalState,presentationState,entry} from './fixtures/nx232/journal.mjs';

const count=host=>host.querySelector('.so16-progress-card').children[1].querySelector('strong').textContent;
const earned=host=>host.querySelector('.so16-earned');
const paragraphs=host=>host.querySelectorAll('.so16-earned p').map(p=>p.textContent);
const names=(host,lang='en',cat=catalog)=>paragraphs(host).filter(label=>Object.values(cat.pages.frames.frames).some(frame=>frame[lang]===label));
const pageTile=(host,id)=>host.querySelector('[data-page="'+id+'"]');
const immutable=value=>{if(value&&typeof value==='object'){Object.freeze(value);for(const child of Object.values(value))immutable(child);}return value;};

function serviceFor(state,{cat=catalog,ready=Promise.resolve(),titles={}}={}){
 const listeners=new Set(),stale=[];
 const service={enabled:true,online:false,status:'ready',state,content:{catalog:cat,titles,authored:async()=>null},ready,
  current:()=>true,subscribe(fn){listeners.add(fn);stale.push(fn);return ()=>listeners.delete(fn);},
  refresh(){for(const fn of [...listeners])fn();},
  api:{command:()=>assert.fail('Journal must not issue reward commands'),persistence:()=>({persistent:true})},
 };
 return {service,listeners,stale};
}
async function withJournal(state,fn,{lang='en',params={},navigation=true,...options}={}){
 return withTestDOM(async({doc,host,storage})=>{
  const fixture=serviceFor(state,options),opened=[];
  storage.setItem=()=>assert.fail('Journal must not write storage');
  storage.removeItem=()=>assert.fail('Journal must not remove storage');
  const ctx={lang,...(navigation?{openApp:(...args)=>opened.push(args)}:{})};
  const stop=mountJournal(host,ctx,params,fixture.service);
  try{await turn();return await fn({...fixture,doc,host,opened,stop});}finally{stop();}
 });
}

test('NX232 supplied progress total and earned frame are visible together on the index',async()=>{
 const state=immutable(presentationState());
 await withJournal(state,({host})=>{
  assert.deepEqual({count:count(host),frames:names(host)},
   {count:'13 / 317 entries',frames:state.rewards.frames.map(id=>catalog.pages.frames.frames[id].en)});
 });
});

test('NX232 real catalogue keeps the canonical 281 total and free frames as owned choices',async()=>{
 const state=canonicalState();
 assert.deepEqual(state.progress.overall,{confirmed:0,total:281,pct:0});
 await withJournal(state,({host})=>{
  assert.equal(count(host),'0 / 281 entries');
  const ring=host.querySelector('[role="progressbar"]');
  assert.equal(ring.getAttribute('aria-valuemax'),'281');
  assert.equal(ring.getAttribute('aria-valuenow'),'0');
  assert.deepEqual(names(host),state.rewards.frames.map(id=>catalog.pages.frames.frames[id].en));
  assert.equal(earned(host).querySelector('h4').textContent,'Owned photo frames');
  assert.equal(earned(host).textContent.includes('Mission stamp'),false);
  assert.equal(earned(host).textContent.includes('Harbour night'),false);
  assert.equal(earned(host).textContent.includes('Bàng-leaf border (winter)'),false);
 });
});

test('NX232 page text, native maximum, page heading and ring use the supplied snapshot',async()=>{
 const state=presentationState();
 await withJournal(state,({host})=>{
  const tile=pageTile(host,'ca'),bar=tile.querySelector('progress');
  assert.equal(tile.querySelector('small').textContent,'13 / 52');
  assert.equal(bar.max,52);assert.equal(bar.value,13);
  const ring=host.querySelector('[role="progressbar"]');
  assert.equal(ring.getAttribute('aria-valuemax'),'317');
  assert.equal(ring.getAttribute('aria-valuenow'),'13');
  assert.equal(ring.querySelector('strong').textContent,'4.1 %');
  tile.click();assert.equal(host.querySelector('.so16-page-heading small').textContent,'13 / 52');
 });
});

test('NX232 absent overall or page progress stays unknown with indeterminate accessible bars',async()=>{
 for(const lang of ['vi','en'])for(const state of [null,{entries:{}},{...canonicalState(),progress:{pages:{}}}]){
  await withJournal(state,({host})=>{
   const label=lang==='en'?'Loading progress…':'Đang tải tiến độ…';
   assert.equal(count(host),label);
   const ring=host.querySelector('[role="progressbar"]');
   assert.equal(ring.getAttribute('aria-valuenow'),null);assert.equal(ring.getAttribute('aria-valuemax'),null);
   assert.equal(ring.getAttribute('aria-valuetext'),label);
   assert.equal(ring.querySelector('small').textContent,lang==='en'?'Loading':'Đang tải');
   for(const tile of host.querySelectorAll('.so16-page-tile')){
    assert.equal(tile.querySelector('small').textContent,label);
    assert.equal(tile.querySelector('progress').value,'');
    assert.equal(tile.querySelector('progress').getAttribute('aria-valuetext'),label);
   }
   pageTile(host,'ca').click();assert.equal(host.querySelector('.so16-page-heading small').textContent,label);
   assert.equal(host.querySelector('.so16-progress-card').textContent.includes('281'),false);
  },{lang});
 }
});

test('NX232 invalid progress is unknown and a missing page does not borrow a definition total',async()=>{
 for(const value of [{confirmed:0,total:0,pct:0},{confirmed:-1,total:281,pct:0},{confirmed:282,total:281,pct:100},{confirmed:1,total:281,pct:NaN},{confirmed:1,total:281,pct:101},{confirmed:1,total:'281',pct:1}]){
  const state=structuredClone(canonicalState());state.progress.overall=value;state.progress.pages.ca=value;
  await withJournal(state,({host})=>{
   assert.equal(count(host),'Loading progress…');assert.equal(pageTile(host,'ca').querySelector('small').textContent,'Loading progress…');
   assert.equal(host.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'),null);
  });
 }
 const state=structuredClone(canonicalState());delete state.progress.pages.ca;
 await withJournal(state,({host})=>{
  assert.equal(count(host),'0 / 281 entries');assert.equal(pageTile(host,'ca').querySelector('small').textContent,'Loading progress…');
  assert.equal(pageTile(host,'cong_trinh').querySelector('progress').max,40);
 });
});

test('NX232 pending sightings remain separate from the confirmed numerator in both languages',async()=>{
 const id='so.ca.ca01',state=canonicalState({[id]:entry(id,'seen_unconfirmed')});
 assert.equal(state.progress.overall.confirmed,0);
 for(const lang of ['vi','en'])await withJournal(state,({host})=>{
  assert.equal(count(host),lang==='en'?'0 / 281 entries':'0 / 281 mục');
  assert.equal(host.querySelector('.so16-progress-card p').textContent,lang==='en'?'Awaiting confirmation 1':'Đang chờ xác nhận 1');
  assert.equal(pageTile(host,'ca').querySelector('small').textContent,'0 / 16');
 },{lang});
});

test('NX232 alias, locked-region and six-extra-kite fixture displays shared authority totals verbatim',async()=>{
 const ids=['so.landmarks.passport_opera','so.landmarks.tour_opera','so.photos.checkin_opera','so.photos.spot_opera','so.photos.m_opera',
  'so.dieu.dk01',...catalog.rows.filter(row=>row.page==='dieu'&&row.countsTowardProgress===false).map(row=>row.id)];
 assert.equal(catalog.rows.filter(row=>row.page==='dieu'&&row.countsTowardProgress===false).length,6);
 const entries=Object.fromEntries(ids.map(id=>[id,entry(id)]));
 for(const row of catalog.rows.filter(row=>row.waiting))entries[row.id]=entry(row.id,'seen_unconfirmed');
 const state=canonicalState(entries);
 assert.equal(state.progress.overall.total,281);assert.equal(state.progress.overall.confirmed,3);
 assert.equal(state.progress.pages.landmarks.confirmed,1);assert.equal(state.progress.pages.photos.confirmed,1);assert.equal(state.progress.pages.dieu.confirmed,1);
 await withJournal(immutable(state),({host})=>{
  assert.equal(count(host),'3 / 281 entries');
  for(const [id,progress]of Object.entries(state.progress.pages)){
   const tile=pageTile(host,id);assert.equal(tile.querySelector('small').textContent,progress.confirmed+' / '+progress.total);
   assert.equal(tile.querySelector('progress').max,progress.total);assert.equal(tile.querySelector('progress').value,progress.confirmed);
  }
 });
});

test('NX232 frames are deduplicated by ID, catalogue checked and limited to supplied ownership',async()=>{
 const state={...canonicalState(),rewards:{titles:[],prints:[],frames:['ca_ky_luc','ca_ky_luc','missing_frame','__proto__','constructor','polaroid']}};
 await withJournal(state,({host})=>{
  assert.deepEqual(names(host),['Record-catch frame','Instant print']);
  for(const value of ['missing_frame','__proto__','constructor','Mission stamp','Harbour night'])assert.equal(earned(host).textContent.includes(value),false);
 });
 const onlyUnknown={...state,rewards:{frames:['missing_frame','__proto__']}};
 await withJournal(onlyUnknown,({host})=>assert.equal(earned(host),null));
});

test('NX232 frames-only rewards survive missing titles and prints arrays in VI and EN',async()=>{
 const state={...canonicalState(),rewards:{frames:['ca_ky_luc']}};
 for(const lang of ['vi','en'])await withJournal(state,({host})=>{
  assert.deepEqual(names(host,lang),[catalog.pages.frames.frames.ca_ky_luc[lang]]);
  assert.equal(earned(host).querySelector('h3').textContent,lang==='en'?'Milestones kept':'Dấu mốc đã giữ');
 },{lang});
});

test('NX232 title and print information survives each other reward list being empty or absent',async()=>{
 const titles={kept:{title:{vi:'Dấu mốc thử',en:'Kept milestone'}}};
 for(const rewards of [{titles:['kept']},{titles:['kept'],frames:[],prints:[]},{prints:[{id:'print.fixture'}]},{prints:[{id:'print.fixture'}],frames:[],titles:[]},{titles:['kept'],prints:[{id:'print.fixture'}],frames:['ca_ky_luc']}]){
  await withJournal({...canonicalState(),rewards},({host})=>{
   if(rewards.titles?.length)assert.equal(paragraphs(host).includes('Kept milestone'),true);
   if(rewards.prints?.length)assert.equal(paragraphs(host).includes('1 architectural prints'),true);
   if(rewards.frames?.length)assert.deepEqual(names(host),['Record-catch frame']);
  },{titles});
 }
 for(const rewards of [undefined,{}, {titles:[],prints:[],frames:[]}])await withJournal({...canonicalState(),rewards},({host})=>assert.equal(earned(host),null));
});

test('NX232 catalogue names stay HTML text',async()=>{
 const cat=structuredClone(catalog),label='<img src=x onerror=throw(1)> & frame';
 cat.pages.frames.frames.ca_ky_luc.en=label;
 await withJournal({...canonicalState(),rewards:{frames:['ca_ky_luc']}},({host})=>{
  assert.equal(paragraphs(host).includes(label),true);assert.equal(earned(host).querySelector('img'),null);
 },{cat});
});

test('NX232 paired Album guidance navigates once without a claim or storage mutation',async()=>{
 for(const lang of ['vi','en']){
  const state=immutable({...canonicalState(),rewards:{frames:['ca_ky_luc']}}),before=structuredClone(state);
  await withJournal(state,({host,opened})=>{
   assert.equal(earned(host).querySelector('small').textContent,lang==='en'?'Use these frames in Album.':'Dùng các khung ảnh này trong Album.');
   const buttons=earned(host).querySelectorAll('button');assert.equal(buttons.length,1);
   assert.equal(buttons[0].textContent,lang==='en'?'Open Album':'Mở Album');buttons[0].click();
   assert.deepEqual(opened,[['album']]);assert.deepEqual(state,before);
  },{lang});
 }
 await withJournal({...canonicalState(),rewards:{frames:['ca_ky_luc']}},({host,service})=>{
  service.refresh();assert.ok(earned(host));assert.equal(earned(host).querySelectorAll('button').length,0);
 },{navigation:false});
});

test('NX232 refresh updates totals and frames; disposal ignores notifications and late ready',async()=>{
 const ready=deferred();
 await withJournal(presentationState(),async({host,service,listeners,stale,stop})=>{
  const next=presentationState(293);next.rewards={frames:['tem']};service.state=next;service.refresh();
  assert.equal(count(host),'13 / 293 entries');assert.deepEqual(names(host),['Mission stamp']);
  assert.equal(pageTile(host,'ca').querySelector('small').textContent,'13 / 28');
  assert.equal(host.querySelector('[role="progressbar"]').getAttribute('aria-valuemax'),'293');
  service.state={entries:{}};service.refresh();assert.equal(count(host),'Loading progress…');assert.equal(earned(host),null);
  service.state=next;service.refresh();assert.equal(count(host),'13 / 293 entries');assert.deepEqual(names(host),['Mission stamp']);
  stop();stop();assert.equal(listeners.size,0);assert.equal(host.querySelector('.so16'),null);
  host.textContent='Replacement';service.state=canonicalState();for(const fn of stale)fn();ready.resolve();await turn();
  assert.equal(host.textContent,'Replacement');
 },{ready:ready.promise});
});

test('NX232 real phone adapter keeps rewards through MutationObserver upgrades and refresh',async()=>{
 const {mount}=await import('../../js/phone/so.js');
 await withTestDOM(async({doc,host})=>{
  const oldObserver=globalThis.MutationObserver,Original=doc.defaultView.MutationObserver;
  let callbacks=0,active=0;
  class Observer extends Original{
   constructor(fn){super((...args)=>{callbacks++;fn(...args);});this.connected=false;}
   observe(...args){if(!this.connected){active++;this.connected=true;}return super.observe(...args);}
   disconnect(){if(this.connected){active--;this.connected=false;}return super.disconnect();}
  }
  globalThis.MutationObserver=doc.defaultView.MutationObserver=Observer;
  const phone=doc.createElement('div');phone.id='phone';doc.body.append(phone);phone.append(host);
  const {service,listeners}=serviceFor({...canonicalState(),rewards:{frames:['ca_ky_luc']}});
  const game={v2:{getV2Enabled:()=>true},net:{online:false}};
  let stop;
  try{
   stop=mount(host,{game,lang:'en'},{service,page:'ca'});await stop.ready;await turn();
   assert.equal(host.querySelector('.i1-phone-status').textContent,'');assert.equal(host.querySelector('.so16-heading'),null);
   assert.deepEqual(names(host),['Record-catch frame']);assert.ok(host.querySelector('.so16-entry[data-i1-kit="true"]'));
   const before=callbacks;service.state=presentationState();service.refresh();await turn();
   assert.ok(callbacks>before);assert.deepEqual(names(host),service.state.rewards.frames.map(id=>catalog.pages.frames.frames[id].en));
   assert.equal(count(host),'13 / 317 entries');assert.equal(host.querySelector('.so16-page-heading small').textContent,'13 / 52');
   stop();assert.equal(active,0);assert.equal(listeners.size,0);assert.equal(host.querySelector('.i1-phone'),null);
   service.refresh();await turn();assert.equal(host.textContent,'');
  }finally{stop?.();if(oldObserver===undefined)delete globalThis.MutationObserver;else globalThis.MutationObserver=oldObserver;}
 });
});
