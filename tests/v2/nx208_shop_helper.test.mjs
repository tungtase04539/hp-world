import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadTables,seededRandom} from './harness.mjs';
import {createOwnershipState} from '../../js/shared/v2/own.js';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {triKyEligible} from '../../js/shared/v2/npc80/tri_ky.js';
import {applyShopIntent,validateShopIntent,openDayCost,recordShopSale,tillStep,shopFingerprint,
 shopAccount,shopIncomeStep,shopIntervalEnd,shopTrafficFactors,customerTickets,basePrice} from '../../js/shared/v2/shop_sim.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloShop4,SHOP4_STORE_KEY} from '../../js/v2/solo/shop4.js';
import {createTestDocument} from '../../tools/qa/i1d_test_support.mjs';
import {init} from '../../js/v2/registry.js';
import {mount,SHOP4_TEXT} from '../../js/phone/shop4.js';
import {checkSource} from '../../tools/check_i18n.mjs';

const LOT='lot.k3.nx208_front',NOW=Date.UTC(2026,10,6,5);
const IDS=['npc.n02_chi_thao','npc.n04_chi_mai','npc.n21_chi_yen'];
const MIN=REL_LEVELS.find(row=>row.id==='tri_ky').min;
const facts={now:NOW,triKyNpcIds:Object.freeze([...IDS])};
const request=(kind,args={})=>({kind,requestId:crypto.randomUUID(),...args});
const withoutNames=value=>JSON.parse(JSON.stringify(value,(key,row)=>key==='helperNpcIds'?undefined:row));
function ruleFixture(){
 const tables=loadTables();
 let state=createOwnershipState(tables,{lots:[{id:LOT,kind:'front',zone:'k3'}],
  accounts:{solo:{wallet:100000000,shopLevel:4,rank:'chu',deviceId:'solo',storage:[]}}});
 for(const [kind,args]of [['claim',{lotId:LOT,hold:'rent'}],['helpers',{lotId:LOT,count:2}],
  ['menu',{lotId:LOT,shopType:'tra_da',price:basePrice(tables,'tra_da')}],['restock',{lotId:LOT,quantity:100}],['open',{lotId:LOT}]]){
  const result=applyShopIntent(tables,state,'solo',request(kind,args),facts);
  assert.equal(result.ok,true,result.code);state=result.state;
 }
 return {tables,state};
}
const name=(tables,state,npcIds,extra=facts)=>applyShopIntent(tables,state,'solo',request('helper_npcs',{lotId:LOT,npcIds}),extra);

test('NX208 named Tri kỷ fill paid slots: identical costs, sales, seeded traffic, till, caps and reputation',t=>{
 const {tables,state}=ruleFixture(),assigned=name(tables,state,[IDS[2],IDS[0]]);
 assert.equal(assigned.ok,true,assigned.code);assert.deepEqual(assigned.moves,[]);
 assert.deepEqual(assigned.state.lots[LOT].helperNpcIds,[IDS[0],IDS[2]]);
 assert.equal(assigned.state.lots[LOT].helpers,2);
 assert.equal(shopFingerprint(withoutNames(assigned.state)),shopFingerprint(withoutNames(state)));
 const cost=s=>openDayCost(tables,{...s.lots[LOT],placeKind:'front',level:4});
 assert.equal(JSON.stringify(cost(state)),JSON.stringify(cost(assigned.state)));assert.ok(cost(state)>0);
 const anonymous=recordShopSale(tables,state,'solo',LOT,NOW),named=recordShopSale(tables,assigned.state,'solo',LOT,NOW);
 assert.equal(anonymous.ok,true);assert.ok(anonymous.moves.length>0);
 assert.equal(JSON.stringify(anonymous.moves),JSON.stringify(named.moves));
 assert.equal(shopFingerprint(withoutNames(anonymous)),shopFingerprint(withoutNames(named)));
 const till=s=>tillStep(tables,{account:shopAccount(s,'solo'),vnDay:'2026-11-06',placeKind:'front',
  till:s.lots[LOT].till,minutes:10,customers:5,priceFactor:1});
 assert.equal(JSON.stringify(till(state)),JSON.stringify(till(assigned.state)));
 for(const seed of [1,208,2026]){
  const args={placeKind:'front',shopType:'tra_da',gameHour:12,minutes:10};
  assert.equal(customerTickets(tables,{...args,...shopTrafficFactors(state.lots[LOT]),random:seededRandom(seed)}),
   customerTickets(tables,{...args,...shopTrafficFactors(assigned.state.lots[LOT]),random:seededRandom(seed)}));
 }
 let aState=state,bState=assigned.state,earned=0,sold=0;
 for(let from=NOW;from<NOW+600000;){
  const until=shopIntervalEnd(from,NOW+600000),flow={from,until,weather:'clear',aggregateTill:aState.lots[LOT].till,earnedPassive:earned,shopEarned:earned};
  const a=shopIncomeStep(tables,aState,'solo',LOT,flow),b=shopIncomeStep(tables,bState,'solo',LOT,flow);
  assert.equal(a.ok,true,a.code);assert.equal(b.ok,true,b.code);
  assert.equal(shopFingerprint(withoutNames(a)),shopFingerprint(withoutNames(b)));
  aState=a.state;bState=b.state;earned+=a.amount;sold+=a.sold;from=until;
 }
 assert.ok(sold>0);assert.ok(earned>0);
 t.diagnostic('NX208_SAME_COST '+JSON.stringify({cost:cost(state),moves:anonymous.moves,till:till(state)}));
});

test('NX208 helper command validates exact shape, unique NPC ids, slot count and holder eligibility',()=>{
 const {tables,state}=ruleFixture();
 for(const points of [REL_LEVELS.find(row=>row.id==='than').min,MIN-1]){
  assert.equal(triKyEligible(points),false);
  assert.equal(name(tables,state,[IDS[0]],{now:NOW,triKyNpcIds:Object.freeze([])}).code,'helper_not_tri_ky');
 }
 assert.equal(name(tables,state,IDS).code,'helper_limit');
 for(const npcIds of [[IDS[0],IDS[0]],['invalid'],[null],[42],{},null,'npc.n02_chi_thao',Array(1),['npc.valid\n']])
  assert.equal(name(tables,state,npcIds).code,'bad_request',JSON.stringify(npcIds));
 assert.equal(validateShopIntent({...request('helper_npcs',{lotId:LOT,npcIds:[]}),points:MIN}).code,'bad_request');
 assert.equal(name(tables,state,[IDS[0]],{now:NOW}).code,'helper_not_tri_ky');
 const empty=name(tables,state,[],{now:NOW});assert.equal(empty.ok,true);assert.deepEqual(empty.state.lots[LOT].helperNpcIds,[]);
 const other=structuredClone(state);other.lots[LOT].holder='someone_else';assert.equal(name(tables,other,[IDS[0]]).code,'not_owned');
 assert.equal(shopFingerprint(state),shopFingerprint(ruleFixture().state),'rejections leave the input untouched');
});

test('NX208 lowering paid slots trims sorted names; legacy unnamed lots and new ownership retain their policies',()=>{
 const {tables,state}=ruleFixture(),assigned=name(tables,state,[IDS[2],IDS[0]]);assert.equal(assigned.ok,true,assigned.code);
 const reduced=applyShopIntent(tables,assigned.state,'solo',request('helpers',{lotId:LOT,count:1}),facts);
 assert.equal(reduced.ok,true);assert.equal(reduced.state.lots[LOT].helpers,1);assert.deepEqual(reduced.state.lots[LOT].helperNpcIds,[IDS[0]]);
 const zero=applyShopIntent(tables,reduced.state,'solo',request('helpers',{lotId:LOT,count:0}),facts);assert.deepEqual(zero.state.lots[LOT].helperNpcIds,[]);
 const legacy=structuredClone(state);delete legacy.lots[LOT].helperNpcIds;
 const old=applyShopIntent(tables,legacy,'solo',request('helpers',{lotId:LOT,count:1}),facts);assert.equal(Object.hasOwn(old.state.lots[LOT],'helperNpcIds'),false);
 const released=applyShopIntent(tables,assigned.state,'solo',request('release',{lotId:LOT}),facts);
 const claimed=applyShopIntent(tables,released.state,'solo',request('claim',{lotId:LOT,hold:'rent'}),facts);
 assert.equal(claimed.ok,true);assert.equal(claimed.state.lots[LOT].helpers,0);assert.deepEqual(claimed.state.lots[LOT].helperNpcIds,[]);
 const cart=applyShopIntent(tables,state,'solo',request('buy_cart'),facts);assert.equal(cart.ok,true);assert.deepEqual(cart.state.lots[cart.lotId].helperNpcIds,[]);
 const offered=structuredClone(released.state);offered.offers[LOT]={lotId:LOT,accountId:'solo',zone:'k3',offeredAt:NOW,expiresAt:NOW+86400000};
 const accepted=applyShopIntent(tables,offered,'solo',request('offer_accept',{lotId:LOT,hold:'rent'}),facts);
 assert.equal(accepted.ok,true,accepted.code);assert.equal(accepted.state.lots[LOT].helpers,0);assert.deepEqual(accepted.state.lots[LOT].helperNpcIds,[]);
});

function soloFixture(){
 const tables=loadTables();tables.shops.lots=[{id:LOT,kind:'front',zone:'k3'}];
 const data=new Map(),raw=createLocalSoloStore({storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}});
 let depth=0,at=NOW;
 const store={get(key){if(key==='npc80:solo')assert.ok(depth>0,'relationship read shares the shop transaction');return raw.get(key);},
  set:(key,value)=>raw.set(key,value),tx:fn=>raw.tx(()=>{depth++;try{return fn(store);}finally{depth--;}})};
 const wallet=createSoloWallet({store,tables,now:()=>at});
 for(let i=0;i<30;i++)assert.equal(wallet.credit('nx208_fund_'+i,1500000).ok,true);
 const shop=createSoloShop4({store,wallet,tables,now:()=>at});
 const cmd=(kind,args={})=>{const result=shop.command(request(kind,args));assert.equal(result.ok,true,result.code);return result;};
 cmd('upgrade');cmd('upgrade');cmd('upgrade');cmd('claim',{lotId:LOT,hold:'rent'});cmd('helpers',{lotId:LOT,count:2});
 const setPoints=points=>raw.tx(()=>raw.set('npc80:solo',{state:{npcs:{[IDS[2]]:{points},[IDS[0]]:{points:MIN},[IDS[1]]:{points:MIN-1}},completions:{}},receipts:{},completionReceipts:{}}));
 setPoints(MIN);
 return {tables,shop,store,wallet,cmd,setPoints,raw,data,advance:ms=>at+=ms};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function phone(f,lang='vi',service){
 globalThis.document=createTestDocument();globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
 const root=document.createElement('div');document.body.append(root);init({v2:{search:'?v2=1'}});
 const records=[{id:IDS[0],name:{vi:'Chị Thảo',en:'Thảo'}},{id:IDS[1],name:{vi:'Chị Mai',en:'Mai'}},{id:IDS[2],name:{vi:'Chị Yến',en:'Yến'}}];
 const calls=[],game={v2:{},npc80:service??{snapshot:()=>({records})}};
 const off=mount(root,{game,lang},{api:{tables:f.tables,account:'solo',state:()=>f.shop.state(),command:body=>{calls.push(body);return f.shop.command(body);}}});
 await tick();await tick();return {root,calls,off,records};
}

test('NX208 solo store and phone: assign names, list candidates, hide a downgraded name without changing state or cost',async()=>{
 const f=soloFixture();assert.deepEqual(f.shop.state().helperCandidates,[IDS[0],IDS[2]]);
 const assigned=f.cmd('helper_npcs',{lotId:LOT,npcIds:[IDS[2],IDS[0]]});
 assert.deepEqual(assigned.state.helperCandidates,[IDS[0],IDS[2]]);
 const before=f.shop.state();assert.deepEqual(before.helperCandidates,[IDS[0],IDS[2]]);
 const cost=view=>openDayCost(f.tables,{...view.places[0],placeKind:'front',level:view.level});
 for(const lang of ['vi','en']){
  const p=await phone(f,lang);try{
   const pickers=[...p.root.querySelectorAll('[data-helper-slot]')];assert.equal(pickers.length,2);
   for(const picker of pickers)assert.deepEqual([...picker.querySelectorAll('option')].map(option=>option.value),['',IDS[0],IDS[2]]);
   const line=p.root.querySelector('[data-helper-names]');assert.ok(line);assert.match(line.textContent,/Thảo/);assert.match(line.textContent,/Yến/);assert.doesNotMatch(line.textContent,/Mai/);
   const counter=[...p.root.querySelectorAll('button')].find(button=>button.textContent===SHOP4_TEXT[lang].counter);
   assert.ok(line.parentNode===counter.parentNode,'helper names share the counter controls panel');
  }finally{p.off();}
 }
 const persisted=f.raw.get(SHOP4_STORE_KEY),wallet=f.wallet.balance();f.setPoints(MIN-1);
 const after=f.shop.state();assert.deepEqual(after.helperCandidates,[IDS[0]]);assert.deepEqual(after.places,before.places);
 assert.equal(cost(after),cost(before));assert.deepEqual(f.raw.get(SHOP4_STORE_KEY),persisted);assert.equal(f.wallet.balance(),wallet);
 const p=await phone(f);try{
  assert.match(p.root.querySelector('[data-helper-names]').textContent,/Thảo/);
  assert.doesNotMatch(p.root.querySelector('[data-helper-names]').textContent,/Yến/);
  for(const picker of p.root.querySelectorAll('[data-helper-slot]'))assert.equal([...picker.querySelectorAll('option')].some(option=>option.value===IDS[2]),false);
 }finally{p.off();}
 const released=f.cmd('release',{lotId:LOT});assert.equal(released.state.places.length,0);
 const claimed=f.cmd('claim',{lotId:LOT,hold:'rent'});assert.deepEqual(claimed.state.places[0].helperNpcIds,[]);assert.equal(claimed.state.places[0].helpers,0);
});

test('NX208 solo refusals roll back store and receipts; phone pickers persist unique choices and can clear a slot',async()=>{
 const f=soloFixture(),before=[...f.data];
 const denied=f.shop.command(request('helper_npcs',{lotId:LOT,npcIds:[IDS[1]]}));assert.equal(denied.code,'helper_not_tri_ky');assert.deepEqual([...f.data],before);
 f.cmd('menu',{lotId:LOT,shopType:'tra_da',price:basePrice(f.tables,'tra_da')});f.cmd('restock',{lotId:LOT,quantity:100});f.cmd('open',{lotId:LOT});
 const stocked=[...f.data];f.advance(600000);
 assert.equal(f.shop.command(request('helper_npcs',{lotId:LOT,npcIds:[IDS[1]]})).code,'helper_not_tri_ky');
 assert.deepEqual([...f.data],stocked,'rejected naming also rolls back pending stock, fee, till and reputation accrual');
 const p=await phone(f);try{
  let pickers=[...p.root.querySelectorAll('[data-helper-slot]')];assert.equal(pickers.length,2);
  pickers[0].value=IDS[2];await pickers[0].onchange();await tick();
  assert.equal(p.calls.at(-1).kind,'helper_npcs');assert.deepEqual(p.calls.at(-1).npcIds,[IDS[2]]);
  pickers=[...p.root.querySelectorAll('[data-helper-slot]')];pickers[1].value=IDS[0];await pickers[1].onchange();await tick();
  assert.deepEqual(f.shop.state().places[0].helperNpcIds,[IDS[0],IDS[2]]);
  pickers=[...p.root.querySelectorAll('[data-helper-slot]')];pickers[0].value=IDS[2];await pickers[0].onchange();await tick();
  assert.equal(new Set(p.calls.at(-1).npcIds).size,p.calls.at(-1).npcIds.length);
  pickers=[...p.root.querySelectorAll('[data-helper-slot]')];pickers[0].value='';await pickers[0].onchange();await tick();
  assert.deepEqual(f.shop.state().places[0].helperNpcIds,[]);
 }finally{p.off();}
});

test('NX208 helper copy has complete VI/EN keys accepted by the real source checker',()=>{
 const source=fs.readFileSync(new URL('../../js/phone/shop4.js',import.meta.url),'utf8');
 assert.deepEqual(checkSource(source,{file:'js/phone/shop4.js'}),[]);
 for(const key of ['namedHelper','anonymousHelper','helperNames','helper_not_tri_ky']){
  assert.equal(typeof SHOP4_TEXT.vi[key],'string',key);assert.ok(SHOP4_TEXT.vi[key].trim());assert.ok(SHOP4_TEXT.en[key].trim());
 }
});

test('NX208 solo receipt views refresh candidates, including legacy receipts, without rewriting any saved result',()=>{
 const f=soloFixture(),body=request('helper_npcs',{lotId:LOT,npcIds:[IDS[2]]});
 const first=f.shop.command(body);assert.equal(first.ok,true,first.code);
 const key='shop4.receipt.'+body.requestId,receipt=f.raw.get(key);delete receipt.result.state.helperCandidates;
 f.raw.tx(()=>f.raw.set(key,receipt));f.setPoints(MIN-1);const before=[...f.data];
 const replay=f.shop.command(body);assert.deepEqual(replay.state.helperCandidates,[IDS[0]]);
 assert.deepEqual(replay.state.places,first.state.places,'only current display eligibility changes');
 assert.deepEqual([...f.data],before,'receipt, assignment, wallet and shop remain byte-identical');
});
