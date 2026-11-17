await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const life=await import('../js/shared/life2.js');
const ref=process.env.WALLETFIX1_SOURCE_REF;
const read=path=>ref?execFileSync('git',['show',`${ref}:${path}`],{encoding:'utf8',timeout:10000}):readFileSync(new URL('../'+path,import.meta.url),'utf8');
const source=read('js/life2.js');
const shopSource=read('js/interior/solo-shop.js').replace(/from '(\.\.\/shared\/[^']+)'/g,(_,relative)=>`from '${new URL(relative,new URL('../js/interior/solo-shop.js',import.meta.url)).href}'`);
const SAVE='hp3d.life2.solo.v1',FUNDS='hp3d.quan.solo.v1';
// Each key has a release-1 writer at 6f01789e7; keep this independent of runtime detection.
const returningKeys=[FUNDS,'hp3d.interior.solo.v1','hp3d.economy.solo.v1','hp3d.home.solo.v1',
 'hp3d.life.solo.v1','hp3d.progress.v1','hp3d.quest3.v1','hp3d.interior.phone.solo.v1','hp3d.lastPos','hp3d.phone.met.v1'];
const originalStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
test.afterEach(()=>{if(originalStorage)Object.defineProperty(globalThis,'localStorage',originalStorage);else delete globalThis.localStorage;});
const legacy=(coins=40000)=>JSON.stringify({coins,items:{life2_rod:1},stamps:[],daily:{day:'',earned:0}});
function disk(entries={}){
 const data=new Map(Object.entries(entries));
 return {data,failFunds:false,getItem:key=>data.get(key)??null,setItem(key,value){
  if(key===FUNDS&&this.failFunds)throw Error('funds-full');
  data.set(key,String(value));
 }};
}
let moduleId=0;
async function loadShop(storage){
 globalThis.localStorage=storage;
 // A new module evaluation represents the early import of each browser boot.
 return import('data:text/javascript;base64,'+Buffer.from(shopSource+'\n// boot '+(++moduleId)).toString('base64'));
}
function boot(storage,shop){
 const state=new Function('localStorage','SAVE',source.slice(source.indexOf('const local='),source.indexOf('const write='))+';return local();')(storage,SAVE);
 const pos={...life.MARKET},count=id=>Number(state.items[id]||0),write=value=>{try{storage.setItem(SAVE,JSON.stringify(value));}catch{}};
 const ports={...life,...shop,SAVE,state,localStorage:storage,write,soloLifeWalletRef:()=>null,PUBLIC_SOLO_SITE:false,
  game:{net:null,resident:null},current:()=>false,p:()=>pos,count,owns:id=>life.ownsGear(id,count(id)),nearest:(rows,r)=>rows.find(row=>life.near(pos,row,r)),
  vnDay:()=> '2026-11-17',tr:vi=>vi,issue(){},saveLocal:()=>write(state),render(){},hobbySound:{play(){}},audioEvent(){},document:{dispatchEvent(){}},CustomEvent:class{}};
 const init=source.slice(source.indexOf(' // Capture legacy status'),source.indexOf(' let lineReadout='));
 const command=source.slice(source.indexOf(' async function command('),source.indexOf(' const kiteGroup='));
 const result=new Function(...Object.keys(ports),init+';let commandError=null;'+command+';return {state,mergeCoins,balance,command};')(...Object.values(ports));
 result.mergeCoins();return result;
}
async function balanceAtEveryReader(f,shop,expected){
 assert.equal(f.balance(),expected,'hobby wallet');
 assert.equal(shop.readSoloFunds().balance,expected,'HUD / phone home');
 assert.equal((await shop.createSoloShop().economy('GET')).data.balance,expected,'phone wallet GET');
}
for(const [name,entries,expected]of [
 ['A: legacy LIFE2, QUAN never written',{[SAVE]:legacy()},190000],
 ['B: legacy LIFE2, QUAN persisted',{[SAVE]:legacy(),[FUNDS]:'{"balance":150000}'},190000],
 ['C: release-1 play without LIFE2 or QUAN',{'hp3d.economy.solo.v1':'{"items":[],"equipped":0}'},150000],
 ['D: QUAN persisted without LIFE2',{[FUNDS]:'{"balance":150000}'},150000],
 ['fresh player',{},40000],
])test('WALLETFIX1 '+name+' agrees across readers and three boots',async()=>{
 const storage=disk(entries);
 for(let n=0;n<3;n++){
  const shop=await loadShop(storage);
  assert.equal(shop.readSoloFunds().balance,n===0&&entries[SAVE]?150000:expected,'HUD before LIFE2 boot');
  if(n===0)assert.deepEqual(Object.fromEntries(storage.data),entries,'HUD read remains read-only');
  const f=boot(storage,shop);await balanceAtEveryReader(f,shop,expected);
  assert.equal(f.state.coins,0);assert.equal(f.state.coinsMerged,true);
  const funds=storage.getItem(FUNDS);f.mergeCoins();f.mergeCoins();assert.equal(storage.getItem(FUNDS),funds,'no repeated grant');
 }
});
test('WALLETFIX1 each verified release-1 key preserves the visible 150000 without a LIFE2 save',async()=>{
 for(const key of returningKeys){
  const storage=disk({[key]:'{}'}),shop=await loadShop(storage);
  assert.equal(shop.readSoloFunds().balance,150000,key+' before boot');
  await balanceAtEveryReader(boot(storage,shop),shop,150000);
 }
});
test('WALLETFIX1 release-2 boot writes cannot turn a fresh player into a returning player',async()=>{
 const storage=disk(),shop=await loadShop(storage);
 for(const key of returningKeys)storage.setItem(key,'{}');
 await balanceAtEveryReader(boot(storage,shop),shop,40000);
 const saved=JSON.parse(storage.getItem(FUNDS));
 assert.equal(saved.soloSeed.returning,false);assert.equal(saved.soloSeed.balance,40000);
 for(let n=0;n<2;n++){const next=await loadShop(storage);await balanceAtEveryReader(boot(storage,next),next,40000);}
});
test('WALLETFIX1 interior fallback and persisted zero retain metadata and add only legacy coins',async()=>{
 for(const [entries,expected]of [
  [{'hp3d.interior.solo.v1':'{"balance":9000}'},49000],
  [{'hp3d.interior.solo.v1':'{"balance":0}'},40000],
  [{[FUNDS]:'{"balance":0,"food":{"kept":1},"earned":12}'},40000],
 ]){
  const storage=disk({...entries,[SAVE]:legacy()}),shop=await loadShop(storage);
  await balanceAtEveryReader(boot(storage,shop),shop,expected);
  if(entries[FUNDS]){assert.deepEqual(shop.readSoloFunds().food,{kept:1});assert.equal(shop.readSoloFunds().earned,12);}
  const next=await loadShop(storage);await balanceAtEveryReader(boot(storage,next),next,expected);
 }
});
test('WALLETFIX1 a failed seed write keeps legacy coins pending until a successful retry',async()=>{
 const storage=disk({[SAVE]:legacy()}),shop=await loadShop(storage);storage.failFunds=true;
 const f=boot(storage,shop);assert.equal(f.state.coins,40000);assert.notEqual(f.state.coinsMerged,true);assert.equal(storage.getItem(FUNDS),null);
 storage.failFunds=false;f.mergeCoins();await balanceAtEveryReader(f,shop,190000);
 for(let n=0;n<2;n++){const next=await loadShop(storage);await balanceAtEveryReader(boot(storage,next),next,190000);}
});
test('WALLETFIX1 blocked storage keeps the HUD reader safe and refuses to consume a seed',async()=>{
 const blocked={getItem(){throw Error('storage-blocked');},setItem(){throw Error('storage-blocked');}};
 const shop=await loadShop(blocked);assert.equal(shop.readSoloFunds().balance,40000);
 assert.throws(()=>shop.createSoloFundsWallet(),/storage-blocked/);
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('storage-blocked');}});
 assert.equal(shop.readSoloFunds().balance,40000);assert.throws(()=>shop.createSoloFundsWallet(),/storage-blocked/);
});
test('WALLETFIX1 migrated money can buy hobby gear and phone furniture with replay and reload',async()=>{
 const storage=disk({[SAVE]:JSON.stringify({...JSON.parse(legacy()),items:{}})}),shop=await loadShop(storage),f=boot(storage,shop);
 await balanceAtEveryReader(f,shop,190000);
 const request={requestId:'walletfix1-rod'};
 assert.deepEqual(await f.command('buy','life2_rod_son',request),{action:'buy',item:'life2_rod_son'});
 await f.command('buy','life2_rod_son',request);await balanceAtEveryReader(f,shop,175000);assert.equal(f.state.items.life2_rod_son,1);
 for(let n=0;n<2;n++)assert.equal((await shop.createSoloShop().economy('POST',{action:'buy',item:'home_chair'})).ok,true);
 await balanceAtEveryReader(f,shop,157000);assert.deepEqual(JSON.parse(storage.getItem('hp3d.home.solo.v1')).items,['home_chair']);
 for(let n=0;n<2;n++){
  const next=await loadShop(storage),reloaded=boot(storage,next);await reloaded.command('buy','life2_rod_son',request);
  await balanceAtEveryReader(reloaded,next,157000);
 }
});
test('WALLETFIX1 attached V2 bridge keeps its funds path and makes no QUAN seed write',async()=>{
 const storage=disk(),shop=await loadShop(storage),funds={balance:98765,bridge:true};
 shop.attachSoloFunds({readFunds:()=>funds});assert.equal(shop.readSoloFunds(),funds);assert.equal(storage.data.size,0);shop.attachSoloFunds(null);
 assert.match(read('js/v2/flag.js'),/V2_DEFAULT = false/);
});
