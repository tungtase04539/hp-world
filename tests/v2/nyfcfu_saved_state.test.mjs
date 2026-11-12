import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {gitHas} from '../helpers/env_gate.mjs';
import {createI1Content} from '../../js/v2/integration/ports.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloShop4,SHOP4_STORE_KEY} from '../../js/v2/solo/shop4.js';

const NOW=Date.UTC(2026,10,12,3),SAVE_KEY='nyfcfu.saved-state';
const core=row=>row.kind==='front'&&/^lot\.k[1-8]\.f\d{2}$/.test(row.id);
const fetchFile=async url=>new Response(fs.readFileSync(new URL(url)));
let prepared;
function catalogs(){return prepared??=(async()=>{
  // The same required historical loader used by the NX154 integration regression.
  const spec='8db5bb98801a6ac7d067bc9efbf7c885d53b531c:js/v2/integration/ports.js';
  assert.equal(gitHas(spec),true,'the pinned pre-overlay loader is a required fixture');
  const pinned=execFileSync('git',['show',spec],{timeout:10000});
  assert.equal(createHash('sha256').update(pinned).digest('hex'),'3f38cb72539caf468c83b9e8423742299d9677c3d224bb495f16dc4f553c69cc');
  const historicalURL=new URL('../../js/v2/integration/ports.js?nyfcfu_old_loader',import.meta.url).href;
  const hook=registerHooks({load(url,context,next){
    return url===historicalURL?{format:'module',source:pinned,shortCircuit:true}:next(url,context);
  }});
  let oldContent;
  try{({createI1Content:oldContent}=await import(historicalURL));}finally{hook.deregister();}
  const old=(await oldContent({fetch:fetchFile}).preflight()).tables;
  const current=(await createI1Content({fetch:fetchFile}).preflight()).tables;
  assert.equal(old.shops.lots.length,150);assert.equal(old.shops.lots.some(core),false);
  assert.equal(current.shops.lots.filter(core).length,120);
  return {old,current};
})();}
function storage(){
  const data=new Map();let writes=0;
  return {getItem:key=>data.get(key)??null,setItem(key,value){writes++;data.set(key,value);},
    raw:()=>data.get(SAVE_KEY),writes:()=>writes};
}
function open(saved,tables){
  const store=createLocalSoloStore({storage:saved,key:SAVE_KEY});
  const wallet=createSoloWallet({store,tables,now:()=>NOW});
  const shop=createSoloShop4({store,wallet,tables,now:()=>NOW});
  return {store,wallet,shop,saved,tables};
}
async function fixture(){
  const {old,current}=await catalogs(),saved=storage(),f=open(saved,old),commands=[];
  const command=(kind,args={})=>{
    const intent={kind,requestId:'nyfcfu_'+String(commands.length+1).padStart(8,'0'),...args};
    const result=f.shop.command(intent);assert.equal(result.ok,true,result.code);commands.push({intent,result});return result;
  };
  assert.equal(f.wallet.credit('nyfcfu_old_save_funds',500000).ok,true);
  const cart=command('buy_cart').lotId,stall=old.shops.lots[0].id;
  command('claim',{lotId:stall,hold:'rent'});
  command('menu',{lotId:stall,shopType:'tra_da',price:3000});
  command('restock',{lotId:stall,quantity:10});command('open',{lotId:stall});
  const state=f.store.get(SHOP4_STORE_KEY);
  state.lots[stall].future={label:'saved stall',flags:[true,null,7]};
  state.lots[cart].position={x:19,z:27};state.lots[cart].future={runtime:true};
  state.accounts.solo.storage=[{id:'saved-item',quantity:3}];
  state.future={version:9,nested:['preserve',null,{value:123}]};
  f.store.set(SHOP4_STORE_KEY,state);
  f.store.set('shop4.shifts',{saved_shift:{lotId:stall,claimSerial:state.lots[stall].claimSerial,finished:false,startedAt:NOW,events:[]}});
  f.store.set('shop4.shiftSerial',17);f.store.set('nyfcfu.unrelated',{keep:['all','fields']});
  return {...open(saved,current),old,commands,stall,cart};
}
const snapshot=f=>JSON.parse(f.saved.raw()).data;
function assertPreserved(f,before,added){
  const after=snapshot(f),state=structuredClone(after[SHOP4_STORE_KEY]);
  for(const id of added)delete state.lots[id];
  assert.equal(JSON.stringify(state),JSON.stringify(before[SHOP4_STORE_KEY]),'every pre-existing state field keeps its serialized bytes');
  delete after[SHOP4_STORE_KEY];
  const other=structuredClone(before);delete other[SHOP4_STORE_KEY];
  assert.equal(JSON.stringify(after),JSON.stringify(other),'wallet, receipts, shifts and unrelated store rows keep their serialized bytes');
}
function assertAvailable(view,expected){
  assert.equal(view.available.filter(core).length,120);
  assert.deepEqual(view.available.filter(core),expected.shops.lots.filter(core));
}

test('NYFcFU old-loader save admits 120 core fronts and preserves owned/runtime rows, wallet, receipts and unknown fields',
  {timeout:15000},async()=>{
  const f=await fixture(),before=snapshot(f),view=f.shop.state(),fronts=f.tables.shops.lots.filter(core);
  assert.equal(view.ok,true);assertAvailable(view,f.tables);
  assertPreserved(f,before,fronts.map(row=>row.id));
  for(const row of fronts){
    const added=f.store.get(SHOP4_STORE_KEY).lots[row.id];
    assert.deepEqual(added,{...row,holder:null,hold:null,purchasePrice:0,open:false,till:0,decor:[],stock:[]});
  }
  assert.deepEqual(view.places,[before[SHOP4_STORE_KEY].lots[f.stall],before[SHOP4_STORE_KEY].lots[f.cart]]);
  const stable=f.saved.raw();
  for(const {intent,result}of f.commands)assert.deepEqual(f.shop.command(intent),result);
  assert.equal(f.saved.raw(),stable,'historical receipt replay cannot change the reconciled document');
});

test('NYFcFU reconciliation is byte-idempotent on a second read and a persisted reload',
  {timeout:15000},async()=>{
  const f=await fixture(),first=f.shop.state();assertAvailable(first,f.tables);
  const bytes=f.saved.raw(),writes=f.saved.writes();
  assert.deepEqual(f.shop.state(),first);assert.equal(f.saved.raw(),bytes);assert.equal(f.saved.writes(),writes);
  const reloaded=open(f.saved,f.tables);assert.deepEqual(reloaded.shop.state(),first);
  assert.equal(f.saved.raw(),bytes);assert.equal(f.saved.writes(),writes,'no redundant persistent write');
});

test('NYFcFU catalog-removed lots are retained and reported in owned and available rows',
  {timeout:15000},async()=>{
  const f=await fixture(),vacant=f.old.shops.lots[1].id,tables=structuredClone(f.tables);
  tables.shops.lots=tables.shops.lots.filter(row=>row.id!==f.stall&&row.id!==vacant);
  const before=snapshot(f),current=open(f.saved,tables),view=current.shop.state();assertAvailable(view,tables);
  assertPreserved(current,before,tables.shops.lots.filter(core).map(row=>row.id));
  assert.deepEqual(view.places.find(row=>row.id===f.stall),before[SHOP4_STORE_KEY].lots[f.stall]);
  assert.deepEqual(view.available.find(row=>row.id===vacant),f.old.shops.lots[1]);
  assert.equal(view.catalog.lots.some(row=>row.id===f.stall||row.id===vacant),false);
  assert.equal(current.store.get(SHOP4_STORE_KEY).lots[f.cart].holder,'solo');
});

test('NYFcFU saved rows win over changed catalog definitions and every missing catalog lot is initialized',
  {timeout:15000},async()=>{
  const f=await fixture(),state=f.store.get(SHOP4_STORE_KEY),vacant=f.old.shops.lots[2];
  delete state.lots[vacant.id];
  const occupied=f.old.shops.lots[1].id;state.lots[occupied].holder='other';state.lots[occupied].future={keep:true};
  state.accounts.other={wallet:19,storage:[],future:'saved account'};f.store.set(SHOP4_STORE_KEY,state);
  const tables=structuredClone(f.tables);tables.shops.lots.find(row=>row.id===f.stall).zone='k8';
  const extra={id:'lot.k2.nyfcfu_new',kind:'front',zone:'k2'};tables.shops.lots.push(extra);
  const before=snapshot(f),current=open(f.saved,tables),view=current.shop.state();assertAvailable(view,tables);
  const added=[...tables.shops.lots.filter(core).map(row=>row.id),vacant.id,extra.id];assertPreserved(current,before,added);
  for(const row of [vacant,extra])assert.ok(view.available.some(value=>JSON.stringify(value)===JSON.stringify(row)));
  assert.equal(view.available.some(row=>row.id===occupied),false,'another holder is never reassigned');
  assert.equal(current.store.get(SHOP4_STORE_KEY).lots[f.stall].zone,state.lots[f.stall].zone);
});

test('NYFcFU command before polling can claim an admitted front and replay without another write',
  {timeout:15000},async()=>{
  const f=await fixture(),before=snapshot(f),lotId=f.tables.shops.lots.find(core).id;
  const intent={kind:'claim',requestId:'nyfcfu_new_front',lotId,hold:'rent'},result=f.shop.command(intent);
  assert.equal(result.ok,true,result.code);assert.equal(result.state.available.filter(core).length,119);
  assert.equal(result.state.places.find(row=>row.id===lotId).holder,'solo');
  for(const [id,row]of Object.entries(before[SHOP4_STORE_KEY].lots))assert.equal(JSON.stringify(f.store.get(SHOP4_STORE_KEY).lots[id]),JSON.stringify(row));
  assert.equal(JSON.stringify(f.store.get('v2.wallet')),JSON.stringify(before['v2.wallet']));
  for(const {intent:old}of f.commands)assert.deepEqual(f.store.get('shop4.receipt.'+old.requestId),before['shop4.receipt.'+old.requestId]);
  const bytes=f.saved.raw(),writes=f.saved.writes();assert.deepEqual(f.shop.command(intent),result);
  assert.equal(f.saved.raw(),bytes);assert.equal(f.saved.writes(),writes);
});

test('NYFcFU a rejected command keeps the old document intact until a successful state read',
  {timeout:15000},async()=>{
  const f=await fixture(),bytes=f.saved.raw();
  assert.equal(f.shop.command({kind:'claim',requestId:'nyfcfu_rejected',lotId:f.stall,hold:'rent'}).ok,false);
  assert.equal(f.saved.raw(),bytes,'reconciliation must not escape the existing transaction rollback');
  assertAvailable(f.shop.state(),f.tables);
});
