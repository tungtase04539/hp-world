await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const life=await import('../js/shared/life2.js');
const source=readFileSync(new URL('../js/life2.js',import.meta.url),'utf8');
const savedKey='hp3d.life2.solo.v1';
function walletFixture(balance=100000){const receipts=new Map(),moves=[];return {moves,receipts,balance:()=>balance,
 credit(key,amount,kind){if(receipts.has(key))return {ok:true};if(amount>1500000)return {ok:false};receipts.set(key,true);moves.push({key,amount,kind});balance+=amount;return {ok:true};},
 debit(key,amount,kind){if(receipts.has(key))return {ok:true};if(amount>balance)return {ok:false};receipts.set(key,true);moves.push({key,amount:-amount,kind});balance-=amount;return {ok:true};}};}
function setup(state,{existing=true,wallet=null,fallback=walletFixture(40000)}={}){
 const disk=new Map();if(existing)disk.set(savedKey,JSON.stringify(state));const storage={getItem:key=>disk.get(key)??null,setItem:(key,value)=>disk.set(key,value)};
 const start=source.indexOf(' // Capture legacy status'),end=source.indexOf(' const balance=',start);
 const ports={...life,SAVE:savedKey,state,game:{net:null},write:value=>storage.setItem(savedKey,JSON.stringify(value)),soloLifeWalletRef:()=>wallet,createSoloFundsWallet:()=>fallback,readSoloFunds:()=>({}),localStorage:storage,PUBLIC_SOLO_SITE:false};
 const result=new Function(...Object.keys(ports),source.slice(start,end)+';return {state,mergeCoins,shopOptions};')(...Object.values(ports));
 return {...result,disk,attach(value){wallet=value;}};
}
const empty=()=>({coins:40000,items:{},stamps:[],daily:{day:'',earned:0}});
test('ACTGEAR1 legacy empty bait stacks still count as previously bought for hints',()=>{
 const start=source.indexOf(' function rememberOwnedBaits()'),end=source.indexOf(' if(!current()){rememberOwnedBaits();',start);
 for(const online of [false,true]){
  const state={items:online?{}:{life2_bait:0,life2_bait_tom:3}},serverState={items:online?[{item_id:'life2_bait_tom',quantity:3}]:[],boughtBaits:online?['life2_bait','life2_bait_tom']:[]};let writes=0;
  const remember=new Function('BAITS','state','serverState','current','count','saveLocal',source.slice(start,end)+';return rememberOwnedBaits;')(life.BAITS,state,serverState,()=>online,id=>id==='life2_bait_tom'?3:0,()=>writes++);
  remember();remember();assert.deepEqual(state.gearBought,{life2_bait:true,life2_bait_tom:true});assert.equal(writes,1);
 }
});
test('ACTGEAR1 fresh saves use the shared starter without a second grant on a late V2 attachment',()=>{
 for(const attachLate of [false,true]){const fallback=walletFixture(40000),wallet=walletFixture(attachLate?40000:100000),f=setup(empty(),{existing:false,wallet:attachLate?null:wallet,fallback});assert.equal(f.state.coins,0);assert.equal(f.state.coinsMerged,true);assert.equal(f.mergeCoins().balance(),attachLate?40000:100000);f.attach(wallet);f.mergeCoins();assert.equal(wallet.moves.length,0);assert.equal(wallet.balance(),attachLate?40000:100000);}
});
test('ACTGEAR1 legacy coins merge once in bounded chunks and survive a late wallet or failed credit',()=>{
 const state={...empty(),coins:3100000,items:{life2_rod:1}},wallet=walletFixture(),fallback={credit:()=>({ok:false})},f=setup(state,{fallback});
 assert.equal(state.gearV,2);assert.equal(state.items.life2_rod_son,1);assert.equal(state.coins,3100000);f.mergeCoins();assert.equal(state.coinsMerged,undefined);
 const reloaded=setup(JSON.parse(f.disk.get(savedKey)));assert.equal(reloaded.state.coins,3100000);reloaded.attach({credit:()=>({ok:false})});reloaded.mergeCoins();assert.equal(reloaded.state.coins,3100000);
 reloaded.attach(wallet);reloaded.mergeCoins();reloaded.mergeCoins();assert.equal(reloaded.state.coins,0);assert.equal(reloaded.state.coinsMerged,true);
 assert.deepEqual(wallet.moves.map(row=>[row.key,row.amount,row.kind]),[
  ['life2:coins-merge:v1:0',1500000,'life2_merge'],['life2:coins-merge:v1:1',1500000,'life2_merge'],['life2:coins-merge:v1:2',100000,'life2_merge']]);
 const again=setup(JSON.parse(reloaded.disk.get(savedKey)),{wallet});again.mergeCoins();assert.equal(wallet.moves.length,3);assert.equal(again.state.items.life2_rod_son,1);
 const fresh=setup(empty(),{wallet});fresh.mergeCoins();assert.equal(fresh.state.items.life2_rod_son,undefined);
});
function commandFixture({wallet=null,stallsLive=false,items={},equip,online=false}={}){
 const state={coins:100000,coinsMerged:true,items:{...items},gearV:2,equip:equip||{rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay'},stamps:[],daily:{day:'',earned:0}},pos={...life.MARKET},messages=[],requests=[];
 const count=id=>Number(state.items[id]||0),owns=id=>life.ownsGear(id,count(id));let clock=Date.now();
 const ports={...life,state,count,owns,game:{resident:null,net:{economyAccountId:()=> 'account',life2:async body=>{requests.push(body);return {ok:true,data:{}};}}},current:()=>online,mergeCoins:()=>wallet,
  equipment:()=>state.equip,saveEquip:value=>state.equip=value,validateEquip:()=>{const e={...state.equip};for(const slot of ['rod','bait','kite'])if(life.gearKind(e[slot])!==slot||!owns(e[slot]))e[slot]={rod:'life2_rod',bait:'life2_bait_cam',kite:'life2_kite_giay'}[slot];return state.equip=e;},
  shopOptions:()=>({stallsLive}),p:()=>pos,nearest:(rows,r)=>rows.find(row=>life.near(pos,row,r)),activeSpot:spot=>spot.zone==='core',day:()=>9,now:()=>clock,
  name:row=>row.vi,tr:vi=>vi,vnDay:()=> '2026-11-16',issue:text=>messages.push(text),hobbySound:{play(){}},audioEvent(){},saveLocal(){},render(){},refresh:async()=>{},remember(){},document:{dispatchEvent(){}},CustomEvent:class{}};
 const start=source.indexOf(' async function command('),end=source.indexOf(' const kiteGroup=',start);
 const command=new Function(...Object.keys(ports),'let cast=null,pending=null,rttEstimate=0,commandError=null;'+source.slice(start,end)+';return command;')(...Object.values(ports));
 return {state,pos,messages,requests,command,clock:value=>{clock=value;}};
}
test('ACTGEAR1 the real solo command casts unlimited defaults and rejects buying them',async t=>{
 let now=Date.now();t.mock.method(Date,'now',()=>now);const f=commandFixture();
 for(const id of life.DEFAULT_IDS)assert.equal(await f.command('buy',id),null);
 Object.assign(f.pos,life.FISHING_SPOTS[0]);
 for(let i=0;i<4;i++){const cast=await f.command('cast',f.pos.id);assert.ok(cast);now=Date.parse(cast.biteAt)+1;f.clock(now);assert.equal((await f.command('reel',f.pos.id)).caught,true);}
 assert.equal(f.state.items.life2_bait_cam,undefined);assert.equal(f.state.items.life2_rod,undefined);
});
test('ACTGEAR1 premium bait consumes only on accepted casts and falls back with the required toast',async t=>{
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 const f=commandFixture({items:{life2_bait_tom:1},equip:{rod:'life2_rod',bait:'life2_bait_tom',kite:'life2_kite_giay'}});
 assert.equal(await f.command('cast',life.FISHING_SPOTS[0].id),null);assert.equal(f.state.items.life2_bait_tom,1);
 Object.assign(f.pos,life.FISHING_SPOTS[0]);const cast=await f.command('cast',f.pos.id);assert.equal(f.state.items.life2_bait_tom,0);
 now=Date.parse(cast.biteAt)+1;f.clock(now);await f.command('reel',f.pos.id);assert.ok(await f.command('cast',f.pos.id));
 assert.equal(f.state.equip.bait,'life2_bait_cam');assert.ok(f.messages.includes('Hết Mồi tôm · dùng Mồi cám'));assert.equal(f.state.items.life2_bait_cam,undefined);
});
test('ACTGEAR1 solo shops, wallet keys, replay and sales share the attached balance',async t=>{
 const {GEAR_STALLS}=await import('../js/shared/gear_shops.js');const wallet=walletFixture(),f=commandFixture({wallet});
 const buy={requestId:'gear-buy-once'};assert.deepEqual(await f.command('buy','life2_rod_son',buy),{action:'buy',item:'life2_rod_son'});
 await f.command('buy','life2_rod_son',buy);assert.equal(f.state.items.life2_rod_son,1);assert.equal(wallet.moves.length,1);assert.equal(wallet.balance(),85000);
 assert.equal(wallet.moves[0].key,'life2:buy:gear-buy-once');assert.equal(wallet.moves[0].kind,'life2_buy');
 Object.assign(f.pos,GEAR_STALLS[0]);assert.equal(await f.command('buy','life2_bait'),null);
 const preview=commandFixture({stallsLive:true});Object.assign(preview.pos,GEAR_STALLS[0]);assert.ok(await preview.command('buy','life2_bait'));assert.equal(preview.state.items.life2_bait,5);
 Object.assign(f.pos,life.MARKET);f.state.items.fish_ca_doi=1;await f.command('sell','fish_ca_doi',{requestId:'gear-sell-once'});await f.command('sell','fish_ca_doi',{requestId:'gear-sell-once'});
 assert.equal(wallet.balance(),86800);assert.equal(f.state.items.fish_ca_doi,0);assert.equal(wallet.moves[1].key,'life2:sell:gear-sell-once');assert.equal(wallet.moves[1].kind,'life2_sell');
});
test('ACTGEAR1 online cast sends validated account equipment and falls back before the request',async()=>{
 const f=commandFixture({online:true,items:{life2_rod_son:1,life2_bait:2},equip:{rod:'life2_rod_son',bait:'life2_bait',kite:'life2_kite_giay'}});
 await f.command('cast','spot');assert.equal(f.requests[0].rod,'life2_rod_son');assert.equal(f.requests[0].bait,'life2_bait');assert.equal('price' in f.requests[0],false);
 f.state.items.life2_rod_son=0;f.state.items.life2_bait=0;await f.command('cast','spot');assert.equal(f.requests[1].rod,'life2_rod');assert.equal(f.requests[1].bait,'life2_bait_cam');
});
