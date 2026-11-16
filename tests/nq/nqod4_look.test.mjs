await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {createHash} from 'node:crypto';

const root=new URL('../../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const optional=async p=>fs.existsSync(new URL(p,root))?import(new URL(p,root)):null;
const wire=await optional('js/shared/nq_look_wire.js');
const syncModule=await optional('js/nq/netlook/sync.js');
const {registerOutfitControl,outfitControl}=await import('../../js/nq/role/outfit.js');
const {createNqUniform}=await import('../../js/nq/role/uniform.js');
const {NQ_LOOKS,nqCostumeKey,NQ_LOOK_STORAGE}=await import('../../js/shared/nq_looks.js');
const THREE=await import('three');
const {withN1Gender}=await import('../../js/shared/n1.js');
const {MODE}=await import('../../js/shared/constants.js');
const {withRoleplay}=await import('../../js/shared/roleplay.js');

test('NQOD4 DOT1 roleplay, protocol and codec remain BASE literals',()=>{
  // Byte pins captured from the task's pinned base; no external Git input at test time.
  const literals={
  "js/shared/roleplay.js": "ecc2493eb9106b6a17987ffad89d64c6bbca669ac4403abd83826d56a643554f",
  "js/shared/protocol.js": "a987a37902f92f245d9190dee2d54165457ea6d1acc9712100b576e064dd1b63",
  "js/shared/codec.js": "e4f884180170b07bb3f9f38b5bd347b6d698f3d25eb5f2826a5d48cde28ae68b"
};
  for(const [p,sha] of Object.entries(literals)){
    let source=read(p);
    if(p==='js/shared/protocol.js')for(const addition of [
      '  SHUTTLE_KICK: { value: 40 }, SHUTTLE_INVITE: { value: 41 },\n  SHUTTLE_ANSWER: { value: 42 }, SHUTTLE_QUICK: { value: 43 },\n',
      '  SHUTTLE_FLIGHT: { value: 90 }, SHUTTLE_POINT: { value: 91 },\n  SHUTTLE_END: { value: 92 }, SHUTTLE_INVITE: { value: 93 }, SHUTTLE_QUICK: { value: 94 },\n',
      '  SHUTTLE2: { value: 64 },\n'
    ]){assert.equal(source.split(addition).length,2,'DACAU2B Task 5: exactly one approved non-enumerable wire addition');source=source.replace(addition,'');}
    assert.equal(createHash('sha256').update(source).digest('hex'),sha,p);
  }
});
test('NQOD4 wire vocabulary is exactly D1 and far colors cover every gender/look',()=>{
  assert.ok(wire,'wire implementation required');
  const colors={none:null,hs:0xf4f5f2,hs_bow:0xf4f5f2,hsw:0xf4f5f2,cn:0x1f2a55,le:0x1e2a3e};
  let count=0;
  for(const look of NQ_LOOKS)for(const gender of ['male','female']){
    assert.equal(wire.nqLookOk(look),true);
    assert.equal(wire.nqLookFar(look,gender),look==='le'&&gender==='female'?0xf5f3ee:colors[look]);count++;
  }
  assert.equal(count,NQ_LOOKS.length*2);
  for(const bad of [undefined,null,1,{},'student','nq_hs','__proto__'])assert.equal(wire.nqLookOk(bad),false);
});
test('NQOD4 wire resolves costume, saved mismatch, disabled and male bow',()=>{
  assert.ok(wire);
  for(const gender of ['male','female'])for(const look of NQ_LOOKS){
    const costume=nqCostumeKey(look,gender);
    const expected=look==='hs_bow'&&gender==='male'?'hs':look;
    assert.equal(wire.nqWireLook({costume,gender,saved:{on:true,look}}),expected);
  }
  assert.equal(wire.nqWireLook({costume:null,gender:'female',saved:{on:true,look:'le'}}),'none');
  assert.equal(wire.nqWireLook({costume:'unknown',saved:{on:true,look:'cn'}}),'none');
  assert.equal(wire.nqWireLook({costume:'nq_le',gender:'male',saved:{on:true,look:'hs'}}),'le');
  assert.equal(wire.nqWireLook({costume:'nq_hs',gender:'female',saved:{on:false,look:'hs_bow'}}),'hs_bow');
});

function methodFactory(fetchImpl=fetch,httpOrigin='http://fixture.invalid'){
  const match=/async nqLook\(method='GET', body\) \{([\s\S]*?)\n    \},/.exec(read('js/net/net.js'));
  assert.ok(match,'net.nqLook implementation required');
  assert.match(match[1],/AbortSignal\.timeout\(8000\)/);
  return (mode='online',conn='live',session={ensureAccess:async()=>({ok:true,token:'fixture-only'})})=>
    new Function('mode','conn','session','cfg','fetch','return async function(method="GET",body){'+match[1]+'}')(mode,conn,session,{http:httpOrigin},fetchImpl);
}
test('NQOD4 net.nqLook offline zero fetch, auth, JSON, status and no throw',async()=>{
  let calls=0;
  const make=methodFactory(async(url,options)=>{calls++;assert.equal(url,'http://fixture.invalid/v1/nq/look');assert.equal(options.headers.authorization,'Bearer fixture-only');assert.ok(options.signal instanceof AbortSignal);assert.deepEqual(JSON.parse(options.body),{look:'cn'});return {ok:true,status:200,json:async()=>({enabled:true,look:'cn'})};});
  assert.deepEqual(await make('solo')(),{ok:false,error:'offline'});
  assert.deepEqual(await make('online','connecting')(),{ok:false,error:'offline'});assert.equal(calls,0);
  assert.deepEqual(await make()('POST',{look:'cn'}),{ok:true,data:{enabled:true,look:'cn'}});
  assert.deepEqual(await make('online','live',{ensureAccess:async()=>{throw Error('auth');}})(),{ok:false,error:'network'});
  assert.deepEqual(await methodFactory(async()=>{throw Error('network');})()(),{ok:false,error:'network'});
  const old=await methodFactory(async()=>({ok:false,status:404,json:async()=>{throw Error('html');}}))()();
  assert.equal(old.status,404);
});
test('NQOD4 real node:http old host preserves a non-JSON 404',async()=>{
  const server=http.createServer((req,res)=>{res.writeHead(404,{'content-type':'text/html'});res.end('<p>old</p>');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{const r=await methodFactory(fetch,'http://127.0.0.1:'+server.address().port)()();assert.equal(r.ok,false);assert.equal(r.status,404);}
  finally{await new Promise(resolve=>server.close(resolve));}
});

const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function fixture({response,online=true,look='cn',source,unknown=0,player,storage}={}){
  assert.ok(syncModule,'sync implementation required');
  let clock=0,dead=false,current=look,unk=unknown,serial=0;
  const calls=[],rows=[],timers=new Map();
  const game={player:player??{gender:'male',costumeOverride:()=>nqCostumeKey(current,'male')},net:{online,conn:online?'live':'off',ra:()=>({nqUnknown:()=>unk,nqLooks:r=>{rows.push(r);unk=0;}})}};
  if(source!==undefined)game.nqLookSource=source;
  game.net.nqLook=async(method,body)=>{calls.push({method,body,at:clock});return response?response(method,body):{ok:true,data:method==='GET'?{enabled:true,self:current,looks:[]}:{enabled:true,look:body.look}};};
  storage??={getItem:key=>key===NQ_LOOK_STORAGE?JSON.stringify({on:true,look:current}):null};
  const sync=syncModule.createNqLookSync({game,installation:{state:()=>({disposed:dead})},storage,now:()=>clock,setTimer(fn,ms){const id={unref(){id.unrefed=true;}};timers.set(id,{fn,ms});return id;},clearTimer:id=>timers.delete(id)});
  return {game,sync,calls,rows,timers,setLook:v=>current=v,setUnknown:v=>unk=v,disposeHost:()=>dead=true,
    async at(t){clock=t;await sync.tick();await flush();},async ready(){await flush();},get clock(){return clock;}};
}
test('NQOD4 sync solo/offline has zero requests, one unref timer, disposal clears it',async()=>{
  const f=fixture({online:false});await f.ready();await f.at(90000);assert.equal(f.calls.length,0);
  assert.equal(f.timers.size,1);assert.ok([...f.timers.keys()][0].unrefed);
  f.disposeHost();await f.at(91000);assert.equal(f.timers.size,0);await f.at(999999);assert.equal(f.calls.length,0);
});
test('NQOD4 OLD host probes once per connection then resumes on next epoch',async()=>{
  for(const response of [{ok:false,status:404},{ok:true,data:null},{ok:false,status:500,error:'non_json'}]){
    const f=fixture({response:()=>response});await f.ready();await f.at(600000);assert.deepEqual(f.calls.map(c=>c.method),['GET']);
    f.game.net.conn='connecting';await f.at(601000);f.game.net.conn='live';await f.at(602000);
    assert.deepEqual(f.calls.map(c=>c.method),['GET','GET']);f.sync.dispose();
  }
});
test('NQOD4 disabled host waits ten minutes and makes no POST',async()=>{
  const f=fixture({response:()=>({ok:true,data:{enabled:false,looks:[]}})});await f.ready();
  await f.at(599999);assert.equal(f.calls.length,1);await f.at(600000);assert.equal(f.calls.length,2);assert.ok(f.calls.every(c=>c.method==='GET'));f.sync.dispose();
});
test('NQOD4 disabled host can become enabled at the ten-minute recheck',async()=>{
  let enabled=false;
  const f=fixture({response:(method,body)=>({ok:true,data:method==='GET'?{enabled,self:'none',looks:[]}:{enabled:true,look:body.look}})});
  await f.ready();enabled=true;await f.at(599999);assert.equal(f.calls.length,1);await f.at(600000);
  assert.deepEqual(f.calls.map(c=>c.method),['GET','GET','POST']);f.sync.dispose();
});
test('NQOD4 enabled sync debounces changes, spaces writes, heals self and reconnects',async()=>{
  let self='none';const f=fixture({response:(m,b)=>m==='GET'?{ok:true,data:{enabled:true,self,looks:[]}}:(self=b.look,{ok:true,data:{enabled:true,look:b.look}})});await f.ready();
  await f.at(999);assert.equal(f.calls.filter(c=>c.method==='POST').length,0);
  await f.at(1000);f.setLook('le');await f.at(1100);await f.at(2100);assert.equal(self,'cn');await f.at(3100);assert.equal(self,'le');
  const posts=f.calls.filter(c=>c.method==='POST');assert.ok(posts.every((p,i)=>!i||p.at-posts[i-1].at>=2100));
  self='none';await f.at(15000);await f.at(16000);assert.equal(self,'le');
  f.game.net.conn='off';await f.at(17000);f.game.net.conn='live';await f.at(18000);await f.at(19000);
  assert.ok(f.calls.filter(c=>c.method==='POST').length>=4);f.sync.dispose();
});
test('NQOD4 unknown enter triggers GET at least three seconds apart and rows are bounded',async()=>{
  const bad=[{netId:1.5,look:'cn'},{netId:4,look:'bad'},null,{netId:2,look:'le',name:'private'}];
  const f=fixture({look:'none',response:()=>({ok:true,data:{enabled:true,self:'none',looks:[{netId:2,look:'le'},...bad,...Array.from({length:150},(_,i)=>({netId:10+i,look:'hs'}))]}})});await f.ready();
  assert.equal(f.rows[0].length,128);assert.deepEqual(f.rows[0][0],{netId:2,look:'le'});
  f.setUnknown(1);await f.at(2999);assert.equal(f.calls.length,1);await f.at(3000);assert.equal(f.calls.length,2);f.sync.dispose();
});
test('NQOD4 GET cadence is 12 plus/minus two seconds',async()=>{
  const f=fixture({look:'none'});await f.ready();
  for(let t=1000;t<=60000;t+=1000)await f.at(t);
  const gets=f.calls.filter(c=>c.method==='GET');assert.ok(gets.length>=5);
  assert.ok(gets.every((g,i)=>!i||(g.at-gets[i-1].at>=10000&&g.at-gets[i-1].at<=14000)));f.sync.dispose();
});
test('NQOD4 429 waits 30s, network/5xx doubles 15s to five minutes, 503 disables',async()=>{
  for(const response of [{ok:false,status:429},{ok:false,status:500},{ok:false,error:'network'},{ok:false,status:503}]){
    const f=fixture({response:()=>response});await f.ready();
    const gap=response.status===429?30000:response.status===503?600000:15000;
    await f.at(gap-1);assert.equal(f.calls.length,1);await f.at(gap);assert.equal(f.calls.length,2);
    if(gap===15000){let t=gap;for(const delay of [30000,60000,120000,240000,300000,300000]){const n=f.calls.length;await f.at(t+delay-1);assert.equal(f.calls.length,n);t+=delay;await f.at(t);assert.equal(f.calls.length,n+1);}}
    f.sync.dispose();
  }
});
test('NQOD4 NQOE source wins, fallback is D1 saved look, never wraps rig methods',async()=>{
  const f=fixture({look:'hs_bow',source:()=> 'hsw'});const original=f.game.player.costumeOverride;await f.ready();await f.at(1000);
  assert.equal(f.calls.find(c=>c.method==='POST').body.look,'hsw');assert.equal(f.game.player.costumeOverride,original);f.sync.dispose();
  const g=fixture({look:'hs_bow'});await g.ready();await g.at(1000);assert.equal(g.calls.find(c=>c.method==='POST').body.look,'hs');g.sync.dispose();
  const fallback=fixture({look:'le',source:()=>null});await fallback.ready();await fallback.at(1000);assert.equal(fallback.calls.find(c=>c.method==='POST').body.look,'le');fallback.sync.dispose();
  const off=fixture({look:'le',source:()=> 'none'});await off.ready();await off.at(1000);assert.equal(off.calls.find(c=>c.method==='POST').body.look,'none');off.sync.dispose();
});
test('NQOD4 source priority is NQOE then valid D2 netLook, including none',async()=>{
  for(const [source,netLook,expected] of [[()=> 'hsw','cn','hsw'],[()=> 'none','cn','none'],[()=>null,'cn','cn'],[()=> 'invalid','cn','cn'],[undefined,'cn','cn'],[undefined,'none','none']]){
    const unregister=registerOutfitControl({state:()=>({netLook})});
    const f=fixture({look:'le',source});
    try{await f.ready();await f.at(1000);assert.equal(f.calls.find(c=>c.method==='POST')?.body.look,expected);}
    finally{f.sync.dispose();unregister();}
  }
});
function outfitFixture({gender='male',fallback=false,api=true,accept=true}={}){
  let costume=null;
  const storage={getItem:key=>{assert.equal(key,NQ_LOOK_STORAGE);return null;}};
  const rig={group:new THREE.Group(),gender,n1Fallback:fallback,n1SelectedReady:true,
    costumeOverride:()=>costume,setCostumeOverride:key=>{costume=key;return key===null||accept;}};
  if(!api)delete rig.setCostumeOverride;
  const control=createNqUniform({rig,getRole:()=> 'student',getPlayer:()=>rig,storage});
  control.wear();
  return {rig,control,storage};
}
test('NQOD4 D2 shader, n1Fallback and failed-key paths POST hs with no override',async()=>{
  for(const options of [{api:false},{fallback:true},{accept:false}]){
    const outfit=outfitFixture(options);
    const f=fixture({look:'none',player:outfit.rig,storage:outfit.storage});
    try{
      assert.equal(outfit.control.state().mode,'shader');assert.equal(outfit.control.state().netLook,'hs');
      assert.equal(outfit.rig.costumeOverride(),null);
      await f.ready();await f.at(1000);assert.equal(f.calls.find(c=>c.method==='POST')?.body.look,'hs');
    }finally{f.sync.dispose();outfit.control.dispose();}
  }
});
test('NQOD4 D2 female role-default hs_bow with no saved pick POSTs hs_bow and clears when removed',async()=>{
  const outfit=outfitFixture({gender:'female'});
  const f=fixture({look:'none',player:outfit.rig,storage:outfit.storage});
  try{
    assert.equal(wire.readSavedNqLook(outfit.storage).look,'none');
    assert.equal(outfit.control.state().netLook,'hs_bow');assert.equal(outfit.rig.costumeOverride(),'nq_hs');
    await f.ready();await f.at(1000);assert.equal(f.calls.find(c=>c.method==='POST')?.body.look,'hs_bow');
    outfit.control.setPreference(false);await f.at(1100);await f.at(3100);
    assert.deepEqual(f.calls.filter(c=>c.method==='POST').map(c=>c.body.look),['hs_bow','none']);
  }finally{f.sync.dispose();outfit.control.dispose();}
});
test('NQOD4 absent or invalid D2 state preserves the D1 costume and saved-look fallback',async()=>{
  assert.equal(outfitControl(),null);
  for(const control of [null,{}, {state:()=>undefined}, ...[null,'invalid',{},1].map(netLook=>({state:()=>({netLook})}))]){
    const unregister=control?registerOutfitControl(control):()=>{};
    const f=fixture({look:'hs_bow',player:{gender:'female',costumeOverride:()=> 'nq_hs'}});
    try{await f.ready();await f.at(1000);assert.equal(f.calls.find(c=>c.method==='POST')?.body.look,'hs_bow');}
    finally{f.sync.dispose();unregister();}
  }
});
test('NQOD4 disposal ignores pending GET, exceptions never escape or log',async()=>{
  let release;const f=fixture({response:()=>new Promise(resolve=>release=resolve)});await f.ready();f.sync.dispose();release({ok:true,data:{enabled:true,self:'none',looks:[{netId:2,look:'cn'}]}});await flush();assert.deepEqual(f.rows,[]);assert.equal(f.timers.size,0);
  const g=fixture({source:()=>{throw Error('blocked');},response:()=>{throw Error('down');}});await g.ready();await g.at(15000);g.sync.dispose();
  assert.doesNotMatch(read('js/nq/netlook/sync.js'),/console\./);
});
test('NQOD4 a connection epoch discards pending responses and offline never starts POST',async()=>{
  let release,first=true;
  const f=fixture({response:()=>first?(first=false,new Promise(r=>release=r)):{ok:true,data:{enabled:true,self:'cn',looks:[]}}});
  await f.ready();f.game.net.conn='off';await f.at(1000);f.game.net.conn='live';await f.at(2000);
  release({ok:false,status:404});await flush();await f.at(3000);
  assert.equal(f.calls.filter(c=>c.method==='GET').length,2);assert.equal(f.sync.state().mode,'enabled');f.sync.dispose();
  let finish;const g=fixture({response:()=>new Promise(r=>finish=r)});await g.ready();g.game.net.online=false;
  finish({ok:true,data:{enabled:true,self:'none',looks:[]}});await flush();assert.deepEqual(g.calls.map(c=>c.method),['GET']);g.sync.dispose();
});
test('NQOD4 bootstrap lazily starts look sync independently of board sync',()=>{
  const src=read('js/nq/index.js');assert.match(src,/netlook\/sync\.js/);assert.match(src,/loadLookSync/);assert.match(src,/createNqLookSync/);assert.match(src,/typeof game\.net\?\.nqLook === 'function' && typeof loadLookSync === 'function'/);
});
test('NQOD4 bootstrap respects missing API, null loader and disposed installation',async()=>{
  let factories=0,loads=0;
  const installation={state:()=>({disposed:false})};globalThis.__nqod4Installation=installation;
  const glue='data:text/javascript,'+encodeURIComponent('export async function createInstallation(){return globalThis.__nqod4Installation;}');
  const src=read('js/nq/index.js').replace("import('./glue/install.js')",'import('+JSON.stringify(glue)+')');
  const {installNq}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  const loadLookSync=async()=>{loads++;return {createNqLookSync(options){assert.equal(options.installation,installation);factories++;}};};
  await installNq({net:{}},{loadLookSync});assert.equal(loads,0);
  await installNq({net:{nqLook(){}}},{loadLookSync:null});assert.equal(loads,0);
  await installNq({net:{nqLook(){}}},{loadLookSync});assert.equal(factories,1);
  globalThis.__nqod4Installation={state:()=>({disposed:true})};
  await installNq({net:{nqLook(){}}},{loadLookSync});assert.equal(loads,2);assert.equal(factories,1);delete globalThis.__nqod4Installation;
});

const rigs=[];
globalThis.__nqod4MakeRig=({gender})=>{
  const group=new THREE.Group(),calls=[];let costume=null,currentGender=gender;
  const rig={group,blob:{visible:true},n1Ready:true,n1Fallback:false,calls,
    setGender:g=>currentGender=g,setOutfit:id=>{calls.push(['outfit',id]);},setCostumeOverride:key=>{calls.push(['costume',key,group.visible]);costume=key;},costumeOverride:()=>costume,
    setNqExtras:x=>calls.push(['extras',[...x]]),setClubUniform:b=>calls.push(['club',b]),sit:v=>calls.push(['sit',v]),ride(){},setPhone(){},animate(){},tickN1(){},playEmote(){},stopEmote(){},disposeN1(){},
    n1Status:()=>({gender:currentGender,clip:'Idle',override:{key:costume,active:!!costume},loaded:true})};rigs.push(rig);return rig;
};
let remoteSource=read('js/net/remote_avatars.js').replace(/import \{ makeN1Player \} from '[^']+';/,'const makeN1Player=globalThis.__nqod4MakeRig;');
remoteSource=remoteSource.replace(/from '(\.\.?\/[^']+)'/g,(_,s)=>"from '"+new URL(s,new URL('js/net/remote_avatars.js',root)).href+"'");
const {createRemoteAvatars}=await import('data:text/javascript;base64,'+Buffer.from(remoteSource).toString('base64'));
function remote(){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.3,500);camera.position.set(0,4,8);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const ra=createRemoteAvatars({scene,camera,tier:3,world:{surfaceY:()=>2,footSurfaceY:()=>2}});
  const abs=(state=MODE.WALK,x=0)=>({x,z:0,y:2,yaw:0,spd:0,state});
  let t=1000;return {ra,scene,abs,frame(){t+=120;ra.frame(1/60,t,camera.position);},enter(id=2,gender='male',state=MODE.WALK,bytes){ra.enter(id,abs(state),bytes??withN1Gender(null,gender),t);}};
}
test('NQOD4 pending before enter dresses before first visible frame; remote gender is authoritative',()=>{
  const f=remote();assert.equal(typeof f.ra.nqLooks,'function');f.ra.nqLooks([{netId:2,look:'le'}]);f.enter();assert.equal(f.ra.nqUnknown(),1);f.frame();
  const rig=rigs.at(-1);assert.equal(rig.costumeOverride(),'nq_le');assert.equal(rig.n1Status().gender,'male');assert.equal(rig.calls.find(c=>c[0]==='costume')[2],false);
  assert.equal(f.ra.nqOf(2).look,'le');assert.equal(f.ra.stats().nq,1);assert.equal(f.ra.stats().nqNear,1);
  f.ra.nqLooks([{netId:2,look:'le'}]);assert.equal(f.ra.nqUnknown(),0);f.frame();assert.equal(rig.calls.filter(c=>c[0]==='extras').length,1);f.ra.dispose();
});
test('NQOD4 club suspend/restore and extras occur once per look/gender change',()=>{
  const f=remote();assert.equal(typeof f.ra.nqLooks,'function');f.ra.clubLooks([{netId:2,badge:{part:'anchor'}}]);f.enter(2,'female');f.frame();const rig=rigs.at(-1);
  for(const [look,extras]of [['cn',['cap']],['hs_bow',['bow']],['hsw',[]],['none',[]]]){f.ra.nqLooks([{netId:2,look}]);f.frame();assert.deepEqual(rig.calls.filter(c=>c[0]==='extras').at(-1)[1],extras);const n=rig.calls.filter(c=>c[0]==='extras').length;f.ra.nqLooks([{netId:2,look}]);f.frame();assert.equal(rig.calls.filter(c=>c[0]==='extras').length,n);}
  assert.deepEqual(rig.calls.filter(c=>c[0]==='club').at(-1)[1],{part:'anchor'});
  f.ra.nqLooks([{netId:2,look:'hs_bow'}]);f.ra.look(2,withN1Gender(null,'male'));f.frame();assert.deepEqual(rig.calls.filter(c=>c[0]==='extras').at(-1)[1],[]);
  const n=rig.calls.filter(c=>c[0]==='club').length;f.ra.clubLooks([{netId:2,badge:{part:'new'}}]);assert.equal(rig.calls.filter(c=>c[0]==='club').length,n);f.ra.nqLooks([]);assert.deepEqual(rig.calls.filter(c=>c[0]==='club').at(-1)[1],{part:'new'});f.ra.dispose();
});
test('NQOD4 reuse, invalid rows, roleplay outfit, SIT and female hsw preserve override',()=>{
  const f=remote();assert.equal(typeof f.ra.nqLooks,'function');f.ra.nqLooks([{netId:2,look:'hsw'},{netId:3.5,look:'cn'},{netId:3,look:'wrong'}]);
  f.enter(2,'female',MODE.SIT,withRoleplay(withN1Gender(null,'female'),1,0));f.frame();const rig=rigs.at(-1);
  assert.equal(rig.costumeOverride(),'nq_hsw');assert.ok(rig.calls.some(c=>c[0]==='sit'&&c[1]===true));assert.equal(f.ra.positions().find(p=>p.netId===2).n1,true);
  f.frame();assert.equal(rig.costumeOverride(),'nq_hsw');f.ra.leave(2);f.enter(2);f.frame();assert.equal(f.ra.nqOf(2).look,'none');
  f.enter(3);f.frame();assert.equal(f.ra.nqOf(3).look,'none');f.ra.dispose();
});
test('NQOD4 far Meshy remains marker only; kit fallback recolors existing slots and resets',()=>{
  const f=remote();assert.equal(typeof f.ra.nqLooks,'function');f.enter();f.ra.nqLooks([{netId:2,look:'cn'}]);f.frame();rigs.at(-1).n1Fallback=true;
  const abi=()=>f.scene.children.filter(m=>m.isInstancedMesh).map(m=>Object.keys(m.geometry.attributes));
  const kitAbi=abi();
  function colorSlots(hex,paint=hex){const c=new THREE.Color(hex),p=new THREE.Color(paint);let found=false;f.scene.traverse(m=>{if(!m.isInstancedMesh||!m.count)return;for(const a of Object.values(m.geometry.attributes)){const ib=a.data;if(ib?.stride===28){const arr=ib.array;for(let k=16;k<=21;k++){const color=k<19?p:c;assert.ok(Math.abs(arr[k]-[color.r,color.g,color.b][(k-16)%3])<1e-6);}found=true;break;}}});assert.ok(found,'existing kit interleaved slots');}
  f.frame();colorSlots(0x1f2a55);
  f.ra.look(2,withN1Gender(null,'male'));f.frame();colorSlots(0x1f2a55);
  f.ra.update(2,f.abs(MODE.MOTO),1600);f.frame();f.frame();colorSlots(0x1f2a55);
  f.ra.update(2,f.abs(MODE.CYCLO),1750);f.frame();f.frame();colorSlots(0x1f2a55);
  f.ra.update(2,f.abs(MODE.WALK),1800);f.ra.emote(2,2);f.frame();f.frame();colorSlots(0x1f2a55);
  f.ra.look(2,withRoleplay(withN1Gender(null,'male'),0,1));f.frame();colorSlots(0x1f2a55);
  const calls=f.ra.stats().drawCalls;f.ra.nqLooks([]);f.frame();const {shirt,paint}=decodeAppearanceForTest(withN1Gender(null,'male'));colorSlots(shirt);
  assert.equal(f.ra.stats().drawCalls,calls);assert.deepEqual(abi(),kitAbi);
  f.ra.update(2,f.abs(MODE.MOTO),1950);f.frame();f.frame();colorSlots(shirt,paint);
  f.ra.leave(2);f.ra.enter(4,f.abs(MODE.WALK,70),withN1Gender(null,'male'),2000);f.ra.nqLooks([{netId:4,look:'hs'}]);f.frame();assert.equal(f.ra.positions().find(p=>p.netId===4).n1,false);assert.equal(f.ra.stats().peds,0);f.ra.dispose();
});
const {decodeAppearance:decodeAppearanceForTest}=await import('../../js/net/remote_avatars.js');
