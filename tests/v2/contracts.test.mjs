import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkPurity } from '../../tools/v2/purity_check.mjs';
import * as api from '../../js/shared/v2/index.js';
import { brandHits } from '../../tools/ci_brand_grep.mjs';
import { loadTables, createMemorySoloStore, runTask, replayLog, fakeHost } from './harness.mjs';
import { dummyPlugin, goodEvents } from './fixtures/dummy_plugin.mjs';
import { assertShopLots } from './fixtures/shop_lots_check.mjs';
const tables=loadTables(),start=api.V2_CLOCK_EPOCH_MS,day=n=>api.vnDay(start+n*86400000);
const lot=(id,kind='front',zone='k1')=>({id,kind,zone});
function state(N3=true,solo=false){return api.createOwnershipState(tables,{N3_requireOpenDay:N3,solo,lots:[lot('lot.k1.a'),lot('lot.k1.b'),lot('lot.k2.a','front','k2'),lot('lot.k3.a','front','k3'),lot('lot.k1.s','stall'),lot('lot.k1.s2','stall'),lot('lot.k1.c','cart'),lot('lot.k1.c2','cart'),lot('lot.k1.c3','cart'),lot('lot.hq.guild','hq')],accounts:{a:{wallet:100000000,rank:'tho_ca',deviceId:'da',lastPlayedDay:day(0)},b:{wallet:100000000,rank:'tho_ca',deviceId:'db',lastPlayedDay:day(0)},c:{wallet:100000000,rank:'tho_ca',deviceId:'da',lastPlayedDay:day(0)}}});}
const next=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r.state;};
const claim=(s,l,a='a',hold='buy')=>next(api.claimLot(s,l,a,hold,hold==='buy'?tables.shops.places.find(p=>p.id===s.lots[l].kind).buy:0,start));
function walk(v,visit){visit(v);if(v&&typeof v==='object')for(const x of Object.values(v))walk(x,visit);}
test('all seven content envelopes, localized text, ids, ranges and zero placement rows',()=>{
  assert.equal(Object.keys(tables).length,7);
  for(const [name,t]of Object.entries({...tables,...loadTables(undefined,['foods','recipes','fish','places','npc_index','events','so_index','transit','objects'])})){
    assert.equal(t.version,1);assert.equal(t.owner,'G0');assert.ok(Object.keys(t.rowOwners).length);
    for(const [key,type]of Object.entries(t.schema)){
      assert.ok(Object.hasOwn(t,key),`${name}.${key}`);
      assert.equal(type==='array'?Array.isArray(t[key]):type==='object'?t[key]!==null&&typeof t[key]==='object':type==='number >= 0'?Number.isFinite(t[key])&&t[key]>=0:typeof t[key]===type||type==='id',true,`${name}.${key}`);
    }
    for(const key of Object.keys(t))if(!['version','owner','schema','rowOwners'].includes(key))assert.ok(t.schema[key]);
    const text=JSON.stringify(t);assert.deepEqual(brandHits(text),[]);assert.equal(/\p{Extended_Pictographic}/u.test(text),false);
    walk(t,x=>{if(x&&typeof x==='object'&&('vi'in x||'en'in x)){assert.equal(typeof x.vi,'string');assert.ok(x.vi.trim());assert.equal(typeof x.en,'string');assert.ok(x.en.trim());}if(typeof x==='number')assert.ok(Number.isFinite(x));});
  }
  const expected='boc_xep lai_cau hoa_tieu tho_han phu_bep banh_da_cua nem_cua_be banh_mi_que tra_da ca_phe xe_om giao_hang taxi xe_tai chup_anh huong_dan sua_xe ban_hang_cho ngu_dan_song nghe_si ngu_dan_bien'.split(' ');
  assert.deepEqual(tables.jobs.rows.map(r=>r.id),expected);
  for(const row of tables.jobs.rows){assert.ok(api.validId('job',row.id));assert.ok(['port','food','transport','service'].includes(row.group));assert.ok(tables.ranks.rows.some(r=>r.id===row.rankCap));assert.deepEqual(row.shiftMinutes,[4,8]);for(const w of row.shiftWindows){assert.ok(w.start>=0&&w.start<24&&w.end>=0&&w.end<=24);assert.ok(tables.ranks.rows.some(r=>r.id===w.minRank));}for(const n of Object.values(row.weatherModifiers))assert.ok(n>=.1&&n<=.25);}
  assert.deepEqual(tables.jobs.rows.filter(r=>r.seaGated).map(r=>r.id),['ngu_dan_bien']);
  assertShopLots(tables);assert.equal(tables.shops.rowOwners.lots,'G8/R1');assert.equal(tables.shops.types.length,10);
  assert.equal(tables.houses.homesExclusive,false);assert.equal(tables.shops.inactivity.N3_requireOpenDay,true);
  for(const r of tables.shops.types)assert.ok(api.validId('shop',r.id));
  assert.deepEqual(tables.economy.services.map(r=>r.pairCap),Object.values(api.SERVICE_PAIR_CAPS));
});
test('shared modules stay pure, frozen exports and no live imports',()=>{
  const root=new URL('../../',import.meta.url),entries=[];
  function scan(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
      if(entry.isDirectory())scan(new URL(entry.name+'/',dir));
      else if(entry.isFile()&&/\.(?:js|mjs)$/.test(entry.name)){
        const file=new URL(entry.name,dir);
        entries.push(fileURLToPath(file).slice(fileURLToPath(root).length).replace(/\\/g,'/'));
      }
    }
  }
  scan(new URL('../../js/shared/v2/',import.meta.url));
  const purity=checkPurity({entries,readSource:file=>fs.readFileSync(new URL(file,root),'utf8')});
  // RGCLEAN3b task 5 mandates the canonical JSON/UiText import. The source
  // checker rejects data outside js/ and conservatively follows the shared
  // registry's writers into uiWrap. Allow only these exact diagnostics, while
  // accepting their removal as the tree/checker advances. The RGCLEAN3b VM
  // regression also executes the real imports without ambients.
  const entryChain=['js/shared/v2/jobs/service/fish_catch.js','js/shared/v2/jobs/service/fishing.js'];
  const uiChain=[...entryChain,'js/shared/v2/jobs/service/fishing.js::binding SERVICE_CONTENT',
    'js/shared/v2/jobs/service/fishing.js::binding contentTable','js/shared/ui_text.js::export contentTable',
    'js/shared/ui_text.js::binding contentTable','js/shared/ui_text.js::binding freezeNode',
    'js/shared/ui_text.js::binding registered','js/shared/ui_text.js::binding contentText',
    'js/shared/ui_text.js::binding mint','js/shared/ui_text.js::binding uiWrap','js/shared/ui_text.js::binding s',
    'js/shared/ui_text.js::binding textOf','js/shared/ui_text.js::binding s','js/shared/ui_text.js::binding clusters',
    'js/shared/ui_text.js::binding segmenter'];
  const allowedViolations=[
    {file:'js/shared/v2/jobs/service/fishing.js',line:9,column:1,rule:'dependency-boundary',message:'Dependency leaves repository js/: ../../../../../content/v2/jobs_service.json',chain:entryChain},
    ...['Intl','Intl.Segmenter'].map(message=>({file:'js/shared/ui_text.js',line:193,column:21,rule:'ambient-reference',message,chain:uiChain})),
  ];
  const slash=value=>value.replace(/\\/g,'/');
  for(const diagnostic of purity.violations){
    const violation={...diagnostic,file:slash(diagnostic.file),message:slash(diagnostic.message),chain:diagnostic.chain.map(slash)};
    const allowed=allowedViolations.find(v=>v.file===violation.file&&v.rule===violation.rule&&v.message===violation.message);
    assert.deepEqual(violation,allowed,'unexpected shared-v2 purity violation');
  }
  assert.equal(purity.ok,purity.violations.length===0);
  for(const [key,v]of Object.entries(api))if(v&&(typeof v==='object'||typeof v==='function'))assert.ok(Object.isFrozen(v),key);
});
test('one holder, account limits, recorded debit refund exactly once, HQ protected',()=>{
  let s=state();s=claim(s,'lot.k1.a');assert.equal(api.claimLot(s,'lot.k1.a','b','buy',30000000,start).code,'lot_held');assert.equal(api.claimLot(s,'lot.k1.b','a','buy',30000000,start).code,'holding_limit');
  s=next(api.releaseLot(s,'lot.k1.a','a',start));const first=api.claimLot(s,'lot.k1.a','a','buy',30000000,start);assert.ok(first.ok);assert.equal(api.claimLot(first.state,'lot.k1.a','b','buy',30000000,start).ok,false);
  assert.equal(api.releaseLot(s,'lot.k1.a','a',start).ok,false);assert.equal(s.ledger.filter(e=>e.kind==='front_refund').length,1);assert.equal(s.accounts.a.wallet,100000000);
  assert.equal(api.claimLot(s,'lot.hq.guild','a','buy',0,start).code,'outside_model');
  s=claim(s,'lot.k1.s','a','rent');assert.equal(api.claimLot(s,'lot.k1.s2','a','rent',0,start).code,'holding_limit');
  s=claim(s,'lot.k1.c');s=claim(s,'lot.k1.c2');assert.equal(api.claimLot(s,'lot.k1.c3','a','buy',300000,start).code,'holding_limit');
});
test('front queue eligibility, two zones, per-device rule, offers and decline/back',()=>{
  let s=state();assert.equal(api.queueJoin(s,'a','k1',start).code,'ineligible');s=claim(s,'lot.k1.c');s=claim(s,'lot.k1.c2','b');s=claim(s,'lot.k1.c3','c');
  s=next(api.queueJoin(s,'a','k1',start));s=next(api.queueJoin(s,'b','k1',start));assert.equal(api.queueJoin(s,'c','k1',start).code,'device_queued');s=next(api.queueJoin(s,'a','k2',start));assert.equal(api.queueJoin(s,'a','k3',start).code,'zone_limit');
  assert.equal(api.queuePosition(s,'a','k1'),1);s=next(api.queueOffer(s,'lot.k1.a',start));assert.equal(s.offers['lot.k1.a'].expiresAt,start+3*86400000);
  assert.equal(api.claimLot(s,'lot.k1.a','b','buy',30000000,start).code,'offer_reserved');
  s=next(api.queueRespond(s,'a','lot.k1.a',{accept:false,now:start+1}));assert.equal(api.queuePosition(s,'a','k1'),2);
  s=next(api.queueOffer(s,'lot.k1.a',start+2));assert.equal(s.offers['lot.k1.a'].accountId,'b');
  s=next(api.queueRespond(s,'b','lot.k1.a',{accept:true,now:start+3,hold:'rent'}));assert.equal(s.lots['lot.k1.a'].holder,'b');assert.equal(api.queueJoin(s,'b','k2',start).code,'already_holds');
  s=next(api.queueOffer(s,'lot.k2.a',start));s=next(api.queueRespond(s,'a','lot.k2.a',{accept:true,now:start+3*86400000}));assert.equal(s.lots['lot.k2.a'].holder,null);assert.equal(Object.keys(s.offers).length,0);
  assert.equal(api.queueJoin(s,'a','hq',start).ok,false);assert.equal(api.queueOffer(s,'lot.hq.guild',start).ok,false);
});
test('N3 both settings, daily players with no sales, absence close, mail and idempotence',()=>{
  for(const n3 of [true,false]){
    let s=claim(state(n3),'lot.k1.a');s=claim(s,'lot.k1.c');
    for(let d=1;d<=14;d++){s=next(api.recordActivity(s,'a',day(d),{minutes:10}));s=next(api.inactivityStep(s,'a',day(d)));const again=api.inactivityStep(s,'a',day(d));assert.deepEqual(again.state,s);assert.deepEqual(again.effects,[]);}
    assert.equal(s.lots['lot.k1.a'].holder,n3?null:'a');assert.equal(s.lots['lot.k1.c'].holder,'a');assert.equal(s.ledger.filter(e=>e.kind==='front_refund').length,n3?1:0);if(n3)assert.deepEqual(s.mail.map(m=>m.marker),[7,12]);
  }
  let s=claim(state(),'lot.k1.a');s=next(api.inactivityStep(s,'a',day(3)));assert.equal(s.lots['lot.k1.a'].open,false);assert.equal(s.lots['lot.k1.a'].holder,'a');assert.equal(api.placeDailyCost(tables.shops,'front',{open:false}),0);
  s=next(api.inactivityStep(s,'a',day(14)));assert.equal(s.accounts.a.wallet,100000000);assert.equal(s.lots['lot.k1.a'].holder,null);assert.equal(s.ledger.at(-1).amount,30000000);
});
test('stall queue no rank requirement, rent reclaim zero, assets/till storage and solo exemption',()=>{
  let s=state();s=structuredClone(s);s.accounts.a.rank='hoc_viec';s=next(api.queueJoin(s,'a','cho_sat',start));s=next(api.queueOffer(s,'lot.k1.s',start));s=next(api.queueRespond(s,'a','lot.k1.s',{accept:true,now:start,hold:'rent'}));
  s=structuredClone(s);s.lots['lot.k1.s'].decor=['chair'];s.lots['lot.k1.s'].stock=['flour'];s.lots['lot.k1.s'].till=1234;
  s=next(api.inactivityStep(s,'a',day(3)));assert.equal(s.lots['lot.k1.s'].open,false);
  s=next(api.inactivityStep(s,'a',day(14)));assert.equal(s.accounts.a.wallet,100001234);assert.deepEqual(s.accounts.a.storage,['chair','flour']);assert.equal(s.ledger.some(e=>e.kind==='front_refund'),false);
  s=claim(state(true,true),'lot.k1.a');assert.equal(api.queueJoin(s,'a','k1',start).code,'solo_no_queue');assert.deepEqual(api.inactivityStep(s,'a',day(30)).state,s);
});
test('cart geometry: live spacing, designed door footprints, capacity and inactive carts',()=>{
  const p={x:0,z:0,sidewalk:true},h=[{x:0,z:0,radius:100}];
  assert.ok(api.cartPlacementOk([],p,[],h));assert.equal(api.cartPlacementOk([{x:14.99,z:0,live:true}],p,[],h),false);assert.ok(api.cartPlacementOk([{x:15,z:0,live:true}],p,[],h));
  assert.equal(api.cartPlacementOk([],p,[{minX:-1,maxX:1,minZ:-1,maxZ:1}],h),false);
  assert.equal(api.cartPlacementOk([20,40,60].map(x=>({x,z:0,live:true})),p,[],h),false);assert.ok(api.cartPlacementOk([{x:0,z:0,live:false}],p,[],h));
});
test('one passive cap respects place level, fleet, closed shops and total',()=>{
  for(const [place,expected]of [['cart',120000],['stall',200000],['front',300000]])assert.equal(api.passiveCap(tables,{shopLevel:4,shops:[{place,open:true}],fleet:[]},day(0)),expected);
  const a={shopLevel:4,shops:[{place:'front',open:true}],fleet:tables.fleet.rows.map(r=>({kind:r.id,npcDriver:true}))};assert.equal(api.passiveCap(tables,a,day(0)),350000);a.shops[0].open=false;assert.equal(api.passiveCap(tables,a,day(0)),110000);
  assert.equal(api.passiveCap(tables,a,'bad'),0);assert.equal(api.houseDailyCost(tables.houses,'room',{playedDays:2,minutes:10}),0);assert.equal(api.houseDailyCost(tables.houses,'room',{playedDays:3,minutes:10}),15000);
});
test('plugin replay deterministic; short/reaction/order/zero-jitter logs rejected',()=>{
  const r=runTask(tables,dummyPlugin,{seed:7,makeEvents:goodEvents});assert.deepEqual(replayLog(tables,dummyPlugin,r.task,r.events),r.score);assert.equal(r.score.valid,true);assert.equal(r.score.quality,1.25);
  for(const mutate of [e=>e.map(x=>({...x,atMs:x.atMs/2})),e=>e.map(x=>({...x,reactionMs:119})),e=>e.map((x,i)=>({...x,atMs:i*60000})),e=>e.reverse()])assert.equal(replayLog(tables,dummyPlugin,r.task,mutate(structuredClone(r.events))).valid,false);
  assert.equal(api.definePlugin({}).ok,false);assert.equal(api.scoreLog(tables.jobs,dummyPlugin,[{}],{}).ok,false);
});
test('memory solo transactions isolate values and rollback; fake host injects time and randomness',()=>{
  const s=createMemorySoloStore();assert.equal(api.assertSoloStore(s),true);assert.equal(api.assertSoloStore({}).ok,false);s.set('a',{n:1});s.get('a').n=2;assert.equal(s.get('a').n,1);assert.throws(()=>s.tx(tx=>{tx.set('a',3);throw Error('rollback');}));assert.deepEqual(s.get('a'),{n:1});
  const h=fakeHost(8,10),h2=fakeHost(8,10);assert.equal(h.random(),h2.random());h.advance(20);h.bus.emit('job',{n:1});assert.equal(h.events[0].at,30);
});
test('malformed structured inputs fail safely without exceptions or NaN',()=>{
  const cases=[()=>api.rankOf(1,null),()=>api.shiftPay(tables.economy,null),()=>api.jobXp(tables.economy,null),()=>api.u18Boost(tables.economy,null),()=>api.servicePay(tables.economy,'eat',null),()=>api.evaluateNeeds({}, {hunger:100,energy:100},{seconds:60}),()=>api.passiveCap({shops:{},fleet:{}},{shops:[],fleet:[]},day(0)),()=>api.queueJoin(null,'a','k1',start),()=>api.claimLot(null,'lot.k1.a','a','buy',30000000,start)];
  for(const call of cases){let value;assert.doesNotThrow(()=>{value=call();});assert.ok(value===0||value?.ok===false);}
});
