await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const life=await import('../js/shared/life2.js');
// Run the identical regression bytes against immutable production sources on BASE.
const ref=process.env.GEARFIX1_SOURCE_REF;
const read=path=>ref?execFileSync('git',['show',`${ref}:${path}`],{encoding:'utf8',timeout:10000}):readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('js/life2.js'),css=read('css/ui3/act-hobby.css');
const shopSource=read('js/interior/solo-shop.js').replace(/from '(\.\.\/shared\/[^']+)'/g,(_,relative)=>`from '${new URL(relative,new URL('../js/interior/solo-shop.js',import.meta.url)).href}'`);
const shop=await import('data:text/javascript;base64,'+Buffer.from(shopSource).toString('base64'));
const SAVE='hp3d.life2.solo.v1',FUNDS='hp3d.quan.solo.v1';
const originalStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
test.afterEach(()=>{shop.attachSoloFunds(null);if(originalStorage)Object.defineProperty(globalThis,'localStorage',originalStorage);else delete globalThis.localStorage;});
function disk(entries={}){
 const data=new Map(Object.entries(entries));
 return {data,failLife:false,failFundsAt:0,fundsWrites:0,getItem:key=>data.get(key)??null,setItem(key,value){
  if(key===SAVE&&this.failLife)throw Error('life-save-full');
  if(key===FUNDS&&++this.fundsWrites===this.failFundsAt)throw Error('funds-full');
  data.set(key,String(value));
 }};
}
function setup(storage=disk(),attached=null){
 globalThis.localStorage=storage;
 const state=new Function('localStorage','SAVE',source.slice(source.indexOf('const local='),source.indexOf('const write='))+';return local();')(storage,SAVE);
 let wallet=attached;
 const count=id=>Number(state.items[id]||0),owns=id=>life.ownsGear(id,count(id)),pos={...life.MARKET},messages=[];
 const write=value=>{try{storage.setItem(SAVE,JSON.stringify(value));}catch{}};
 const ports={...life,...shop,SAVE,state,localStorage:storage,write,soloLifeWalletRef:()=>wallet,PUBLIC_SOLO_SITE:false,
  game:{net:null,resident:null},current:()=>false,p:()=>pos,count,owns,nearest:(rows,r)=>rows.find(row=>life.near(pos,row,r)),
  vnDay:()=> '2026-11-17',tr:vi=>vi,issue:message=>messages.push(message),saveLocal:()=>write(state),render(){},hobbySound:{play(){}},audioEvent(){},
  document:{dispatchEvent(){}},CustomEvent:class{}};
 const init=source.slice(source.indexOf(' // Capture legacy status'),source.indexOf(' let lineReadout='));
 const command=source.slice(source.indexOf(' async function command('),source.indexOf(' const kiteGroup='));
 const result=new Function(...Object.keys(ports),init+';let commandError=null;'+command+';return {state,mergeCoins,balance,command};')(...Object.values(ports));
 result.mergeCoins();
 return {...result,storage,pos,messages,attach(value){wallet=value;}};
}
async function sameWallet(f,expected){
 assert.equal(f.balance(),expected,'hobby Ví');
 assert.equal(shop.readSoloFunds().balance,expected,'phone funds reader');
 assert.equal((await shop.createSoloShop().economy('GET')).data.balance,expected,'phone Ví adapter');
}
const legacy=(coins=40000,extra={})=>JSON.stringify({coins,items:{life2_rod:1},stamps:[],daily:{day:'',earned:0},...extra});
test('GEARFIX1 V2-off fresh hobby and phone share 40000, rod purchase, replay and reload',async()=>{
 assert.equal(read('js/v2/flag.js').includes('V2_DEFAULT = false'),true);
 const f=setup();await sameWallet(f,40000);
 const request={requestId:'gearfix1-rod'};
 assert.deepEqual(await f.command('buy','life2_rod_son',request),{action:'buy',item:'life2_rod_son'});
 await sameWallet(f,25000);await f.command('buy','life2_rod_son',request);await sameWallet(f,25000);
 assert.equal(f.state.items.life2_rod_son,1);
 const reloaded=setup(f.storage);await sameWallet(reloaded,25000);
 await reloaded.command('buy','life2_rod_son',request);await sameWallet(reloaded,25000);
 assert.equal(reloaded.state.items.life2_rod_son,1);
});
test('GEARFIX1 a fish sale credits the phone wallet once and persists after reload',async()=>{
 const storage=disk({[SAVE]:legacy(40000,{items:{fish_ca_doi:2}})}),f=setup(storage);
 await sameWallet(f,190000);
 const request={requestId:'gearfix1-sale'};
 await f.command('sell','fish_ca_doi',request);await f.command('sell','fish_ca_doi',request);
 await sameWallet(f,191800);assert.equal(f.state.items.fish_ca_doi,1);assert.equal(f.state.daily.earned,1800);
 const reloaded=setup(storage);await sameWallet(reloaded,191800);
 await reloaded.command('sell','fish_ca_doi',request);await sameWallet(reloaded,191800);assert.equal(reloaded.state.items.fish_ca_doi,1);
});
test('GEARFIX1 legacy coins migrate once with existing QUAN/interior metadata and zero balances',async()=>{
 for(const [entries,coins,expected]of [
  [{},17000,167000],
  [{[FUNDS]:JSON.stringify({balance:90000,food:{kept:1},earned:12})},17000,107000],
  [{'hp3d.interior.solo.v1':JSON.stringify({balance:9000})},17000,26000],
  [{[FUNDS]:JSON.stringify({balance:0,food:{kept:1}})},0,0],
  [{[FUNDS]:JSON.stringify({balance:5000})},0,5000],
 ]){
  const storage=disk({...entries,[SAVE]:legacy(coins)}),f=setup(storage);await sameWallet(f,expected);
  assert.equal(f.state.coins,0);assert.equal(f.state.coinsMerged,true);assert.equal(f.state.items.life2_rod_son,1);
  await sameWallet(setup(storage),expected);assert.equal(JSON.parse(storage.getItem(SAVE)).coinsMergePending,undefined);
  if(entries[FUNDS]&&JSON.parse(entries[FUNDS]).food)assert.deepEqual(shop.readSoloFunds().food,{kept:1});
 }
});
test('GEARFIX1 gearV2 pending saves migrate, while already merged saves receive no extra grant',async()=>{
 for(const [extra,coins,expected]of [
  [{gearV:2},12000,18000],
  [{gearV:2,coinsMergePending:true},12000,18000],
  [{gearV:2,coinsMerged:true},12000,18000],
  [{gearV:2,coinsMerged:true},0,6000],
 ]){
  const storage=disk({[FUNDS]:JSON.stringify({balance:6000}),[SAVE]:legacy(coins,extra)});
  await sameWallet(setup(storage),expected);await sameWallet(setup(storage),expected);
 }
 const brokenFresh=setup(disk({[SAVE]:legacy(0,{gearV:2,coinsMerged:true,items:{}})}));
 await sameWallet(brokenFresh,40000);await sameWallet(setup(brokenFresh.storage),40000);
});
test('GEARFIX1 durable transfer receipts survive a failed LIFE2 save without minting coins twice',async()=>{
 const storage=disk({[FUNDS]:JSON.stringify({balance:1000}),[SAVE]:legacy(3100000)});
 storage.failLife=true;const f=setup(storage);await sameWallet(f,3101000);
 assert.equal(JSON.parse(storage.getItem(SAVE)).coins,3100000);
 storage.failLife=false;const reloaded=setup(storage);await sameWallet(reloaded,3101000);
 assert.equal(reloaded.state.coins,0);await sameWallet(setup(storage),3101000);
});
test('GEARFIX1 failed transfer credit preserves pending coins and retries the remaining chunks',async()=>{
 const storage=disk({[FUNDS]:JSON.stringify({balance:1000}),[SAVE]:legacy(3100000)});
 storage.failFundsAt=2;const f=setup(storage);
 // Existing funds need no initialization write; first chunk commits, second fails.
 assert.equal(f.state.coins,3100000);assert.notEqual(f.state.coinsMerged,true);
 assert.equal(shop.readSoloFunds().balance,1501000);
 f.mergeCoins();await sameWallet(f,3101000);await sameWallet(setup(storage),3101000);
});
test('GEARFIX1 unavailable initial storage preserves legacy coins and retries without breaking initialization',async()=>{
 const storage=disk({[SAVE]:legacy(17000)});storage.failFundsAt=1;
 const f=setup(storage);assert.equal(f.state.coins,17000);assert.notEqual(f.state.coinsMerged,true);
 assert.equal(storage.getItem(FUNDS),null);f.mergeCoins();await sameWallet(f,167000);
});
test('GEARFIX1 insufficient funds leaves inventory and both balances unchanged',async()=>{
 const f=setup(disk({[FUNDS]:JSON.stringify({balance:14000})}));
 assert.equal(await f.command('buy','life2_rod_son',{requestId:'too-poor'}),null);
 await sameWallet(f,14000);assert.equal(f.state.items.life2_rod_son,undefined);
 assert.ok(f.messages.includes('Chưa đủ tiền trong túi.'));
});
test('GEARFIX1 attached V2 keeps its starter and a late wallet never re-credits a completed fallback transfer',()=>{
 function attached(balance){return {moves:[],balance:()=>balance,credit(key,amount,kind){this.moves.push({key,amount,kind});balance+=amount;return {ok:true};}};}
 const v2=attached(100000),fresh=setup(disk(),v2);
 assert.equal(fresh.balance(),100000);assert.equal(v2.moves.length,0);
 const storage=disk({[FUNDS]:JSON.stringify({balance:1000}),[SAVE]:legacy(3100000)});
 storage.failLife=true;setup(storage);storage.failLife=false;
 // A V2 import adopts QUAN, including the transfer already persisted there.
 const late=attached(shop.readSoloFunds().balance),reloaded=setup(storage,late);
 assert.equal(reloaded.balance(),3101000);assert.equal(late.moves.length,0);assert.equal(reloaded.state.coins,0);
});
test('GEARFIX1 tab fade stays before the J11 guard, with identical opaque alpha on both masks',()=>{
 const boundary=css.indexOf('/* J11 — a single scroll owner'),rules=[...css.matchAll(/([^{}]+)\{([^{}]*mask-image:[^{}]*)\}/g)];
 const fades=rules.filter(row=>row[1].includes("[data-leisure=bag]")&&row[1].includes(">.hobby-tabs")),fade=fades[fades.length-1];
 assert.equal(fades.length,1,"exactly one tab fade rule");
 assert.ok(fade,'tab fade remains present');assert.ok(fade.index<boundary,'general tab fade precedes J11-owned suffix');
 for(const property of ['-webkit-mask-image','mask-image'])assert.ok(fade[2].includes(property+':linear-gradient(90deg,var(--ink) calc(100% - 24px),transparent)'),property+' keeps the same alpha gradient');
 assert.doesNotMatch(fade[2],/#[0-9a-f]{3,8}/i);
});
