await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';

const {loadTables}=await import('./harness.mjs');
const {makeStorage}=await import('../net/dom_stub.mjs');
const {createLocalSoloStore}=await import('../../js/v2/solo/store.js');
const {createSoloWallet}=await import('../../js/v2/solo/wallet.js');
const {createSoloShop4,SHOP4_STORE_KEY}=await import('../../js/v2/solo/shop4.js');
const {createV2Registry}=await import('../../js/v2/registry.js');
const {legacyQuanToShop,basePrice,ingredientCost,shopPlaceView}=await import('../../js/shared/v2/shop_sim.js');
const {withTestDOM}=await import('../../tools/qa/i1d_test_support.mjs');
const {mount,SHOP4_TEXT}=await import('../../js/phone/shop4.js');

const now=()=>Date.UTC(2026,10,6,5);
const tables=loadTables();
const request=(kind,fields={})=>({kind,requestId:crypto.randomUUID(),...fields});
const legacy={mode:'cart',x:12,z:34,dish_id:'banh_da_cua',ingredients:3,stock:2};

function connect(storage,clock=now,shopTables=tables){
 const store=createLocalSoloStore({storage}),wallet=createSoloWallet({store,tables,now:clock});
 const shop=createSoloShop4({store,wallet,tables:shopTables,now:clock,position:()=>({x:12,z:34,at:clock(),sidewalk:true})});
 return {store,wallet,shop};
}
function cartFixture(row=legacy){
 const storage=makeStorage(),f=connect(storage);
 assert.equal(f.wallet.credit('fixture_fund',300000).ok,true);
 const bought=f.shop.command(request('buy_cart'));
 assert.equal(bought.ok,true,bought.code);
 const lotId=bought.lotId,mapped=legacyQuanToShop(row);
 assert.equal(mapped.dishId,row.dish_id);
 // Seed only the holder inventory bytes for G21KHO1. All reads and actions use G8.
 const state=f.store.get(SHOP4_STORE_KEY);
 Object.assign(state.lots[lotId],{dishId:mapped.dishId,ingredients:mapped.ingredients,
  stock:mapped.stock?[{id:mapped.dishId,quantity:mapped.stock}]:[]});
 f.store.set(SHOP4_STORE_KEY,state);
 return {...f,storage,lotId};
}
const menu=(f,shopType)=>f.shop.command(request('menu',{lotId:f.lotId,shopType,price:basePrice(tables,shopType)}));
function balances(view,lotId){
 const lot=view.places.find(p=>p.id===lotId);
 return {raw:lot.ingredients,stock:lot.stock,wallet:view.wallet};
}

test('G8 legacy cart: cook 1 from 3 raw and 2 prepared, replay and reload',t=>{
 const f=cartFixture(),{lotId}=f;
 const before={raw:3,stock:[{id:legacy.dish_id,quantity:2}],wallet:150000};
 assert.deepEqual(balances(f.shop.state(),lotId),before);
 assert.equal(menu(f,'banh_da_cua').ok,true);
 const cook=request('cook',{lotId,quantity:1}),result=f.shop.command(cook);
 assert.equal(result.ok,true,result.code);
 const after={raw:2,stock:[{id:legacy.dish_id,quantity:3}],wallet:150000};
 assert.deepEqual(balances(result.state,lotId),after);
 const reload=connect(f.storage);
 assert.deepEqual(balances(reload.shop.state(),lotId),after);
 assert.deepEqual(reload.shop.command(cook),result);
 assert.deepEqual(balances(reload.shop.state(),lotId),after);
 const missing=connect(f.storage,now,{...tables,recipes:{rows:[],remainingRows:[]}});
 assert.equal(missing.shop.state().places[0].cooking.reason,'recipe_unmapped');
 assert.deepEqual(missing.shop.command(cook),result,'replay returns the committed inventory snapshot');
 t.diagnostic(JSON.stringify({before,after:balances(reload.shop.state(),lotId)}));
});

test('Legacy source bounds, zero, old holders and old receipt snapshots',()=>{
 for(const [ingredients,stock] of [[0,0],[80,40],['3','2']]){
  const m=legacyQuanToShop({...legacy,ingredients,stock});
  assert.deepEqual([m.ingredients,m.stock],[Number(ingredients),Number(stock)]);
 }
 for(const invalid of [{ingredients:81},{ingredients:-1},{ingredients:1.5},{ingredients:null},{stock:41},{stock:false}]){
  assert.equal(legacyQuanToShop({...legacy,...invalid}).code,'invalid_legacy_quan');
 }
 const f=cartFixture({...legacy,ingredients:0,stock:0}),{lotId}=f;
 assert.equal(menu(f,legacy.dish_id).ok,true);
 const old=f.store.get(SHOP4_STORE_KEY);delete old.lots[lotId].ingredients;f.store.set(SHOP4_STORE_KEY,old);
 const reopened=connect(f.storage);
 assert.deepEqual(balances(reopened.shop.state(),lotId),{raw:0,stock:[],wallet:150000});
 assert.equal(reopened.shop.command(request('cook',{lotId,quantity:1})).code,'no_ingredients');
 const storage=makeStorage(),fresh=connect(storage);
 fresh.wallet.credit('new_cart_funds',300000);
 const buy=request('buy_cart'),result=fresh.shop.command(buy);
 assert.equal(result.state.places[0].ingredients,0);
 const key='shop4.receipt.'+buy.requestId,receipt=fresh.store.get(key);
 delete receipt.result.state.places[0].ingredients;delete receipt.result.state.places[0].cooking;
 fresh.store.set(key,receipt);
 assert.equal(connect(storage).shop.command(buy).state.places[0].ingredients,0);
 assert.deepEqual(fresh.store.get(key),receipt);
});

test('Cooking uses only a matching recipe, a batch of 1–5 and room for the whole batch',()=>{
 const f=cartFixture({...legacy,ingredients:80,stock:35}),{lotId}=f;
 const cook=quantity=>f.shop.command(request('cook',{lotId,quantity}));
 const before=balances(f.shop.state(),lotId);
 assert.equal(cook(1).code,'recipe_unmapped');
 menu(f,'sua_xe');assert.equal(cook(1).code,'recipe_unmapped');
 assert.deepEqual(balances(f.shop.state(),lotId),before);
 menu(f,legacy.dish_id);
 for(const quantity of [0,6,-1,1.5,'1'])assert.equal(cook(quantity).code,'bad_request');
 assert.deepEqual(balances(f.shop.state(),lotId),before);
 assert.equal(cook(5).ok,true);
 assert.equal(cook(1).code,'stock_full');
 const full=balances(f.shop.state(),lotId);
 assert.deepEqual(full,{raw:75,stock:[{id:legacy.dish_id,quantity:40}],wallet:before.wallet});
 const paid=request('restock',{lotId,quantity:100}),restocked=f.shop.command(paid);
 const cost=ingredientCost(tables,basePrice(tables,legacy.dish_id));
 assert.equal(restocked.code,'insufficient_funds');
 const ten={...paid,quantity:10},once=f.shop.command(ten);
 assert.equal(once.ok,true);
 assert.deepEqual(f.shop.command(ten),once);
 const after=balances(f.shop.state(),lotId);
 assert.deepEqual(after,{raw:75,stock:[...full.stock,{id:legacy.dish_id,quantity:10}],wallet:full.wallet-cost*10});
 assert.equal(f.wallet.history().filter(r=>r.kind==='shop4_ingredient').length,1);

 const mixed=cartFixture({...legacy,stock:39,ingredients:3});
 menu(mixed,'tra_da');
 assert.equal(mixed.shop.command(request('restock',{lotId:mixed.lotId,quantity:1})).ok,true);
 const mixedMenu=menu(mixed,legacy.dish_id);
 assert.equal(mixedMenu.state.places[0].cooking.prepared,40);
 assert.equal(mixed.shop.command(request('cook',{lotId:mixed.lotId,quantity:1})).code,'stock_full');
 assert.deepEqual(balances(mixed.shop.state(),mixed.lotId),balances(mixedMenu.state,mixed.lotId));
});

test('Absent dish, unknown dish, missing recipe and unsupported menu preserve both stocks',()=>{
 for(const [dishId,shopType,recipes] of [[undefined,'banh_da_cua'],['che','ca_phe'],['banh_mi_cay','banh_mi'],
   ['banh_da_cua','banh_da_cua',{rows:[],remainingRows:[]}]]){
  const f=cartFixture(),{lotId}=f,old=f.store.get(SHOP4_STORE_KEY);
  if(dishId===undefined)delete old.lots[lotId].dishId;
  else {old.lots[lotId].dishId=dishId;old.lots[lotId].stock=[{id:dishId,quantity:2}];}
  f.store.set(SHOP4_STORE_KEY,old);
  const session=connect(f.storage,now,recipes?{...tables,recipes}:tables);
  const result=session.shop.command(request('menu',{lotId,shopType,price:basePrice(tables,shopType)}));
  assert.equal(result.state.places[0].cooking.reason,'recipe_unmapped');
  assert.equal(result.state.places[0].cooking.prepared,2);
  const before=balances(result.state,lotId);
  const attempt=request('cook',{lotId,quantity:1});
  assert.equal(session.shop.command(attempt).code,'recipe_unmapped');
  assert.deepEqual(balances(session.shop.state(),lotId),before);
  assert.equal(f.store.get('shop4.receipt.'+attempt.requestId),undefined);
 }
});

test('Standalone shop menus match the food catalog for every recipe and shop type',()=>{
 const {recipes,jobs_food}=loadTables(undefined,['recipes','jobs_food']);
 for(const recipe of [...recipes.rows,...recipes.remainingRows])for(const {id:shopType} of tables.shops.types){
  const lot={kind:'cart',dishId:recipe.foodId,shopType,ingredients:1,stock:[]};
  const expected=jobs_food.shopJobs[shopType]?.includes(recipe.jobId)?null:'recipe_unmapped';
  assert.equal(shopPlaceView({recipes},lot).cooking.reason,expected,shopType+' / '+recipe.foodId);
  assert.equal(shopPlaceView({recipes,jobs_food:{shopJobs:{}}},lot).cooking.reason,'recipe_unmapped');
 }
});

test('A mapped dish with a different shop ID is sold once through normal cart accrual',()=>{
 for(const dish_id of ['nem_cua_be','bun_ca_cay']){
  const f=cartFixture({...legacy,dish_id}),{lotId}=f;let at=now();
  const {shop}=connect(f.storage,()=>at);
  const send=(kind,fields)=>shop.command(request(kind,{lotId,...fields}));
  assert.equal(send('menu',{shopType:'nem_hai_san',price:basePrice(tables,'nem_hai_san')}).ok,true);
  const once=send('cook',{quantity:1});assert.equal(once.ok,true);
  assert.deepEqual(balances(once.state,lotId),{raw:2,stock:[{id:dish_id,quantity:3}],wallet:150000});
  assert.equal(send('open',{}).ok,true);
  at+=1200000;
  const sold=shop.state();
  assert.deepEqual(sold.places[0].stock,[]);assert.equal(sold.places[0].ingredients,2);
  assert.equal(sold.places[0].reputation,3);assert.ok(sold.places[0].till>0);
  assert.equal(sold.wallet,150000-tables.shops.places.find(p=>p.id==='cart').boughtFeePerOpenDay);
 }
});

test('Owner phone in VI/EN displays stock, saves a menu, cancels and cooks against SoloStore',async()=>{
 for(const lang of ['vi','en'])await withTestDOM(async({host})=>{
  const f=cartFixture(),calls=[],copy=SHOP4_TEXT[lang];
  const registry=createV2Registry(),game={v2:{...registry,search:'?v2=1',whenV2Ready:()=>({enabled:true,content:{tables}})}};
  registry.init(game);
  assert.equal(registry.registerSolo('shop4',{...f.shop,command(body){calls.push(body);return f.shop.command(body);}}),true);
  const off=mount(host,{game,lang});
  try{
   await off.ready;
   const findButton=label=>host.querySelectorAll('button').find(b=>b.textContent===label);
   const card=()=>host.querySelector('[data-lot-id="'+f.lotId+'"]');
   const line=(r,c)=>copy.raw+': '+r+' · '+copy.prepared+': '+c;
   assert.ok(card().textContent.includes(line(3,2)));
   assert.ok(card().textContent.includes(copy.recipe_unmapped));
   assert.equal(findButton(copy.confirmCook),undefined);
   assert.ok(card().textContent.includes(lang==='vi'?'Bánh đa cua':'Crab rice-noodle soup'));
   findButton(copy.save).closest('details').open=true;
   await findButton(copy.save).onclick();
   assert.equal(calls[0].kind,'menu');
   const action=findButton(copy.confirmCook),form=action.closest('details');
   assert.equal(findButton(copy.save).closest('details').open,true,'saving keeps the menu open');
   assert.ok(!form.open,'cooking opens only when the owner chooses it');
   form.open=true;form.querySelector('select').value=2;
   await findButton(copy.cancelCook).onclick();
   assert.equal(form.open,false);assert.deepEqual(calls.map(b=>b.kind),['menu']);
   assert.deepEqual(balances(f.shop.state(),f.lotId),{raw:3,stock:[{id:legacy.dish_id,quantity:2}],wallet:150000});
   form.open=true;await action.onclick();
   assert.equal(calls[1].kind,'cook');assert.equal(calls[1].quantity,1);
   assert.ok(card().textContent.includes(line(2,3)));
   assert.deepEqual(balances(connect(f.storage).shop.state(),f.lotId),{raw:2,stock:[{id:legacy.dish_id,quantity:3}],wallet:150000});
   const paid=card().querySelectorAll('button').find(b=>b.textContent.startsWith(copy.restock));
   assert.match(paid.textContent,/52[.,]500/);
   await paid.onclick();
   assert.equal(calls[2].kind,'restock');assert.ok(card().textContent.includes(line(2,13)));
   assert.equal(f.wallet.balance(),97500);
  }finally{off();}
 });
});
