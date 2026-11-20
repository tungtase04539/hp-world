await import('../../tests/net/register.mjs');
if(process.env.SPAWN1_BASE==='1'){const {register}=await import('node:module');register('../../tools/qa/spawn1/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const S=await import('../../js/shared/spawns.js');
const rule=await import('../src/game/spawn.js');
const {World}=await import('../src/game/world.js');
const {inYard}=await import('../../js/nq/site.js');
const {testConfig,bootTestServer}=await import('./helpers/client.mjs');
const {guest,joinTicket,connectPlayer,Client,post}=await import('./core_util.mjs');
const {S2C}=await import('../../js/shared/protocol.js');
const NOW=Date.parse('2026-11-20T10:00:00+07:00');
function world(now=NOW,enabled=true){const w=new World();rule.configureSchoolSpawn(w,{...S.NQYARD_EVENT,enabled},()=>now);return w;}
test('SPAWN1 event boundaries, disabled policy, invalid saved coordinates and returning players',()=>{
  assert.equal(typeof rule.configureSchoolSpawn,'function');
  for(const at of [S.NQYARD_EVENT.startMs,NOW,S.NQYARD_EVENT.endMs-1]){
    const w=world(at);
    for(const c of [null,{x:NaN,z:10},{x:0,z:9000},{x:0,z:null}])assert.equal(rule.chooseQuest3Spawn(w,c,{x:15,z:80,public:true,reachable:true},true,()=>.5,null).id,'nqyard');
    const c={x:-10.7,z:75.6,yaw:1.2};assert.deepEqual(rule.chooseSpawn(w,c),{...c,id:'saved'});
    assert.equal(rule.chooseSpawn(w,c,()=>.5,{free:()=>false},60).id,'nqyard','a saved spot built over is invalid');
  }
  for(const w of [world(S.NQYARD_EVENT.startMs-1),world(S.NQYARD_EVENT.endMs),world(NOW,false)]){
    const legacy=rule.chooseSpawn(w,null);assert.ok(S.CITY_SPAWNS.some(p=>p.id===legacy.id));
    assert.equal(rule.chooseQuest3Spawn(w,null,{x:15,z:80,public:true,reachable:true},true).id,'tutorial_station');
  }
  assert.equal(testConfig().schoolSpawn.enabled,true);
  assert.equal(testConfig({NQYARD_SPAWN_ENABLED:'false'}).schoolSpawn.enabled,false);
});
test('SPAWN1 60 concurrent reservations never overlap; overflow and lease expiry restore capacity',()=>{
  let now=NOW;const w=new World();rule.configureSchoolSpawn(w,S.NQYARD_EVENT,()=>now);
  const points=[];
  for(let i=0;i<60;i++){
    const p=rule.chooseSchoolSpawn(w,()=>0,'fresh-'+i);assert.ok(p&&inYard(p.x,p.z));
    for(const q of points)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=1.5);
    points.push(p);
  }
  assert.deepEqual(rule.chooseSchoolSpawn(w,()=>0,'fresh-0'),points[0]);
  assert.equal(rule.chooseSchoolSpawn(w,()=>0,'overflow'),null);
  const overflow=rule.chooseSpawn(w,null);assert.ok(S.CITY_SPAWNS.some(p=>p.id===overflow.id));
  now+=60001;assert.equal(rule.chooseSchoolSpawn(w,()=>0,'later').id,'nqyard');
  for(let i=0;i<60;i++){const e=w.createEntity('present-'+i);e.setPose(-250,280,2,0,0,0,0);e.channel=i%3+1;w.add(e);}
  assert.equal(rule.chooseSchoolSpawn(w,()=>0,'full-school'),null,'school cells count all channels');
});
test('SPAWN1 the first three arrivals stay close enough for the existing phone avatar range',()=>{
  const w=world(),points=[.99,.01,.5].map((r,i)=>rule.chooseSchoolSpawn(w,()=>r,'group-'+i));
  for(const p of points)for(const q of points)assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<5,'jitter must not scatter the first small group');
});
test('SPAWN1 a slow or overlapping position write holds the pad through the next ticket lifetime',()=>{
  let now=NOW;const w=new World();rule.configureSchoolSpawn(w,S.NQYARD_EVENT,()=>now);
  const first=rule.chooseSchoolSpawn(w,()=>0,'slow');
  const doneA=rule.holdSchoolSpawn(w,'slow'),doneB=rule.holdSchoolSpawn(w,'slow');
  now+=120000;
  const next=rule.chooseSchoolSpawn(w,()=>0,'other');assert.ok(Math.hypot(first.x-next.x,first.z-next.z)>=1.5);
  doneA();now+=120000;
  assert.notDeepEqual(rule.chooseSchoolSpawn(w,()=>0,'third'),first,'the second writer still owns the pad');
  doneB();now+=60000;
  assert.notDeepEqual(rule.chooseSchoolSpawn(w,()=>0,'ticket-valid'),first,'the issued ticket still owns its pad');
  now+=1001;assert.deepEqual(rule.chooseSchoolSpawn(w,()=>0,'expired'),first,'finished writes eventually release unused pads');
});
test('SPAWN1 local HTTP/HELLO: fresh accounts converge, saved account stays, links win',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false',TRANSPORT:'ws',QUEST3_ENABLED:'true'}),clients=[];
  try{
    s.app.nowMs=()=>NOW;
    const policy=await (await fetch(s.game+'/v1/spawn-policy')).json();assert.deepEqual(policy,S.NQYARD_EVENT);
    const fresh=await Promise.all(['Lan Anh','Minh An','Hai An'].map(n=>guest(s,n)));
    const hints=await Promise.all(fresh.map(a=>joinTicket(s,a.accessToken)));
    for(let i=0;i<fresh.length;i++){
      const h=hints[i].body;assert.equal(h.spawnHint.id,'nqyard');assert.ok(inYard(h.spawnHint.x,h.spawnHint.z));
      const c=await Client.open(s.ws+'/play');clients.push(c);c.hello(h.ticket);const welcome=await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();
      assert.ok(Math.hypot(welcome.spawn.x-h.spawnHint.x,welcome.spawn.z-h.spawnHint.z)<.16,'HELLO keeps reserved hint');
    }
    for(const c of clients){
      const seen=new Set();
      const collect=m=>{for(const e of m.enters??[])seen.add(e.netId);return seen.size>=2;};
      for(const m of c.all)collect(m);
      if(seen.size<2)await c.wait(m=>m.op===S2C.SNAPSHOT&&collect(m),5000);
      assert.ok(seen.size>=2,'each connection receives the other players');
    }
    const rows=[...s.app.get('sessions').world.byNetId.values()].filter(e=>e.inWorld);
    assert.equal(rows.length,3);assert.equal(new Set(rows.map(e=>e.channel)).size,1);
    for(let i=0;i<rows.length;i++)for(const q of rows.slice(i+1))assert.ok(Math.hypot(rows[i].x-q.x,rows[i].z-q.z)>=1.5);
    const old=await guest(s,'Nguoi Cu');await s.app.db.query('UPDATE characters SET pos_x=-10.7,pos_z=75.6,yaw=1 WHERE account_id=$1',[old.account.id]);
    const back=await connectPlayer(s,'Nguoi Cu',{auth:old});clients.push(back.c);assert.equal(back.join.spawnHint.id,'saved');assert.ok(Math.hypot(back.welcome.spawn.x+10.7,back.welcome.spawn.z-75.6)<.15);
    const visitor=await guest(s,'Khach Moi');const area=await joinTicket(s,visitor.accessToken,{place:'nqyard'});assert.equal(area.body.spawnHint.id,'khu');assert.ok(inYard(area.body.spawnHint.x,area.body.spawnHint.z));
    const city=await guest(s,'Khach Pho');const elsewhere=await joinTicket(s,city.accessToken,{place:'ga'});assert.equal(elsewhere.body.spawnHint.id,'khu');assert.ok(Math.hypot(elsewhere.body.spawnHint.x-577.6,elsewhere.body.spawnHint.z-148.9)<2.6);
    const creator=await guest(s,'Nguoi Hen',{ageBand:'14-15'});
    const meet=await post(s,'/v1/meet',{kind:'area',place:'nqyard'},{authorization:'Bearer '+creator.accessToken});assert.equal(meet.status,200);
    const follower=await guest(s,'Ban Hen');const at=await joinTicket(s,follower.accessToken,{meet:meet.body.code,place:'ga'});assert.equal(at.body.spawnHint.id,'meet');assert.ok(inYard(at.body.spawnHint.x,at.body.spawnHint.z));
  }finally{await Promise.all(clients.map(c=>c.close()));await s.app.stop();}
});
test('SPAWN1 HTTP honors the off switch and expiry while explicit school links still work',async()=>{
  for(const [enabled,at] of [[false,NOW],[true,S.NQYARD_EVENT.endMs]]){
    const s=await bootTestServer({INVITE_REQUIRED:'false',TRANSPORT:'ws',QUEST3_ENABLED:'false',NQYARD_SPAWN_ENABLED:String(enabled)});
    try{
      rule.configureSchoolSpawn(s.app.get('sessions').world,s.app.config.schoolSpawn,()=>at);
      const policy=await (await fetch(s.game+'/v1/spawn-policy')).json();assert.equal(policy.enabled,enabled);
      const fresh=await guest(s,'Khach Pho');
      const normal=await joinTicket(s,fresh.accessToken);assert.ok(S.CITY_SPAWNS.some(p=>p.id===normal.body.spawnHint.id));
      const linked=await joinTicket(s,fresh.accessToken,{place:'nqyard'});assert.equal(linked.body.spawnHint.id,'khu');assert.ok(inYard(linked.body.spawnHint.x,linked.body.spawnHint.z));
    }finally{await s.app.stop();}
  }
});
