await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {readFileSync}=await import('node:fs');
const protocol=await import('../../js/shared/protocol.js');
const {createSoloShuttle,SHUTTLE_SOLO_KEY}=await import('../../js/shuttle/solo_store.js');

test('fix round: shuttle and M4 wire numbers coexist without collisions',()=>{
 assert.deepEqual([protocol.CAPS.SHUTTLE2,protocol.CAPS.M4],[64,128]);
 assert.deepEqual([protocol.ACTION.SHUTTLE_KICK,protocol.ACTION.SHUTTLE_QUICK,protocol.ACTION.M4_ENTER],[40,43,50]);
 assert.deepEqual([protocol.EVENT.SHUTTLE_FLIGHT,protocol.EVENT.SHUTTLE_QUICK,protocol.EVENT.M4_CAPS],[90,94,100]);
 assert.equal(protocol.C2S.MATCH_INPUT,0x15);assert.equal(protocol.S2C.MATCH_STATE,0x8b);
 for(const name of ['ACTION','EVENT','CAPS','C2S','S2C']){
  const values=Object.getOwnPropertyNames(protocol[name]).map(k=>protocol[name][k]);
  assert.equal(new Set(values).size,values.length,name+' numeric collision');
 }
 const life=readFileSync(new URL('../../js/life_solo.js',import.meta.url),'utf8');
 assert.equal((life.match(/export const soloLifeWalletRef=/g)||[]).length,1);
});

test('fix round: offline L9 then L10 clear, award six stars and pay each star once',async()=>{
 const {registerSimMode}=await import('../../js/shared/shuttle_sim.js');
 const {createNetRun}=await import('../../js/shared/shuttle_net.js');
 const unregister=registerSimMode('net',createNetRun);
 try{
  const data=new Map([[SHUTTLE_SOLO_KEY,JSON.stringify({version:2,levels:Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,{bits:7,best:{}}])),paidBits:{},free:{best:0,bestStreak:0},runs:{}})]]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},credits=[];
  const wallet=()=>({credit:(key,amount,kind)=>{credits.push({key,amount,kind});return {ok:true};}});
  let store=createSoloShuttle({storage,seed:()=>42,wallet});
  for(const level of [9,10]){
   assert.equal(store.getProgress().levels[level-1].open,true);
   const start=await store.command({action:'start',level,requestId:'offline-'+level});assert.equal(start.ok,true,JSON.stringify(start));
   const run=createNetRun(level,{seed:start.seed}),inputs=[];
   while(!run.result().ended&&inputs.length<600){const f=run.next(),row=[f.due,5,f.raised?0:1];inputs.push(row);run.press({t:row[0],aim:row[1],flags:row[2]});}
   assert.equal(run.result().passed,true);
   const body={action:'finish',runId:start.runId,inputs},receipt=await store.command(body);
   assert.equal(receipt.ok,true);assert.equal(receipt.passed,true);assert.equal(receipt.newStars,3);assert.equal(receipt.money,1500);
   assert.equal(receipt.bits,run.result().bits);assert.equal(receipt.starsAfter-receipt.starsBefore,3);
   assert.deepEqual(await store.command(body),receipt,'finish receipt is idempotent');
   store=createSoloShuttle({storage,seed:()=>42,wallet});
   assert.equal(store.getProgress().levels[level-1].cleared,true,'offline save survives reload');
   assert.equal(store.getProgress().levels[level-1].stars,3);
  }
  assert.equal(store.getProgress().totalStars,30);assert.equal(credits.length,6);
  assert.equal(new Set(credits.map(c=>c.key)).size,6);assert.ok(credits.every(c=>c.amount===500&&c.kind==='solo_life'));
 }finally{unregister();}
});

test('fix round: client receiveFlight uses authoritative Xa with exactly the replay windows',async()=>{
 const {duoFlightView,packShot,unpackEvent,acceptKick}=await import('../../js/shared/shuttle_duo.js');
 const source=readFileSync(new URL('../../js/shuttle/ext_b.js',import.meta.url),'utf8');
 const receive=source.slice(source.indexOf('s.receiveFlight='),source.indexOf('s.receivePoint='));
 const s={},ctx={net:{social:{myNetId:()=>17}}};
 new Function('s','ctx','duoFlightView',receive)(s,ctx,duoFlightView);
 const wire=unpackEvent('flight',[1,2,19,17,packShot({mode:1,kind:5,grade:3,aim:5,windowPct:.25,far:true}),1100,1220,42]);
 s.receiveFlight(wire);
 assert.equal(s.flight.far,true);assert.deepEqual(s.flight.windows,{ok:161,good:78,perfect:45});
 const replay={sentAt:1000,T:wire.T,Tdisplay:wire.Tdisplay,...s.flight.windows};
 for(const offset of [0,45,46,78,79,161,162]){
  const dtLocal=wire.Tdisplay+offset,verdict=acceptKick({...replay,arrival:1000+dtLocal,dtLocal,declaredGrade:3});
  const windows=s.flight.windows,grade=offset<=windows.perfect?3:offset<=windows.good?2:offset<=windows.ok?1:0;
  assert.equal(verdict.grade,grade);assert.equal(verdict.accepted,grade>0);
 }
 s.receiveFlight({...wire,far:false});assert.equal(s.flight.far,false);assert.ok(s.flight.windows.ok>161);
});
