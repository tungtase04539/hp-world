import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startKiteFeats} from '../../js/v2/kite_feats.js';
import {createKiteSession} from '../../js/hobby/kite_session.js';
import {init as install} from '../../js/hobby/kite_install.js';
import {loadSoCatalog} from '../../server/src/game/so.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {kiteEnvironment,decodeKiteTrace,replayKiteFlight} from '../../js/shared/v2/collectibles/kite_feats.js';
const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url))),catalog=loadSoCatalog(),spot=kiteSpotById('square');
const env=kiteEnvironment(10,{state:'clear',wind:.1,precipitation:0,windVector:{x:1,z:.3}});
function portFixture(){
  let t=0,ending,beginBody,owner='a',active=true,requests=[];
  const game={v2:{getV2Enabled:()=>active},net:{online:true,cfg:{v2:true},economyAccountId:()=>owner}};
  const ports={policy,catalog,identity:()=>owner,now:()=>t,current:()=>true,
    request:async(path,options)=>{
      requests.push([path,options]);
      if(path.endsWith('/begin')){beginBody=options.body;return {ok:true,data:{...options.body,flightId:crypto.randomUUID(),modelId:'so.dieu.dk01',t0:t,anchor:{x:spot.x,y:0,z:spot.z},environment:env,policyVersion:1}};}
      ending=options.body;return {ok:true,data:{ids:[]}};
    }};
  return {game,ports,now:()=>t,advance:ms=>t+=ms,get ending(){return ending;},get requests(){return requests;},setOwner:v=>owner=v,setFlag:v=>active=v};
}
test('KF1b recorder caps once at12000 without wrapping or changing legacy flight; stall cannot manufacture samples',async()=>{
  const f=portFixture(),s=startKiteFeats(f.game,f.ports);await s.begin('square','life2_kite_song');
  for(let i=0;i<13000;i++){f.advance(50);s.update(.05,0,i<300?1:0);}
  await s.whenIdle();assert.equal(s.sampleCount,12000);assert.equal(f.ending.sampleCount,12000);assert.equal(f.ending.reason,'cap');assert.equal(f.ending.packed.length,32000);
  const decoded=decodeKiteTrace(f.ending.packed,12000);assert.equal(decoded[1],100);assert.equal(decoded[599],100);assert.equal(decoded[601],0);
  assert.equal(f.requests.filter(([p])=>p.endsWith('/end')).length,1);await s.dispose();
  const g=portFixture(),stall=startKiteFeats(g.game,g.ports);await stall.begin('square','life2_kite_song');g.advance(10000);stall.update(10,0,1);await stall.whenIdle();
  assert.equal(g.ending.reason,'abort');assert.equal(g.ending.sampleCount,0);await stall.dispose();
});

test('KF1b resampling integrates actual controls then quantizes once and has no double subframe advance',async()=>{
  const f=portFixture(),s=startKiteFeats(f.game,f.ports);await s.begin('square','life2_kite_song');
  f.advance(20);s.update(.02,1,-1);assert.equal(s.sampleCount,0);
  f.advance(30);s.update(.03,-1,1);assert.equal(s.sampleCount,1);
  f.advance(49);s.update(.049,.12345,.98765);assert.equal(s.sampleCount,1);
  await s.end('key');assert.deepEqual([...decodeKiteTrace(f.ending.packed,1)],[-20,20]);await s.dispose();
});

test('KF1b terminal vocabulary maps only actual player gestures to stop; failed launch/pending begin closes late accepted flight',async()=>{
  for(const reason of ['button','key','escape','stop','landed','tangled','teleport','lease','destroy','phone','cap']){
    const f=portFixture(),s=startKiteFeats(f.game,f.ports);await s.begin('square','life2_kite_song');await s.end(reason);
    assert.equal(f.ending.reason,['button','key','escape','stop'].includes(reason)?'stop':['landed','tangled','cap'].includes(reason)?reason:'abort');await s.dispose();
  }
  const f=portFixture();let accept,end;
  const service=startKiteFeats(f.game,{...f.ports,request:async(path,o)=>{
    if(path.endsWith('/begin'))return new Promise(resolve=>accept=()=>resolve({ok:true,data:{flightId:crypto.randomUUID(),...o.body}}));
    end=o.body;return {ok:false,error:'flight_aborted'};
  }});
  const pending=service.begin('square','life2_kite_song');await Promise.resolve();await Promise.resolve();await service.end('abort');accept();
  assert.equal((await pending).ok,false);assert.equal(end.reason,'abort');assert.equal(end.sampleCount,0);await service.dispose();
});

test('KF1b install reserves one existing remote slot at every TIER and restores all actual rows on partner removal',async()=>{
  for(const tier of [0,1,2,3]){
    const f=portFixture();let observer,rows,active=false;
    const world={active:()=>active,canLaunch:()=>!active,setRemote:r=>rows=r,start(){active=true;observer.begin('square','life2_kite_song');return true;},endFlight:r=>{active=false;observer.end(r);},destroy(){observer.cleanup();}};
    const game={...f.game,tier,pState:{pos:{x:spot.x,y:0,z:spot.z}},weather:{current:{state:'clear',precipitation:0}},
      life2:{count:()=>1,useKite(){}},kiteFeatPorts:f.ports};
    const provider=install(game,{load:async()=>({createKiteWorld(_game,options){observer=options.featObserver;return world;}})});
    const real=Array.from({length:12},(_,i)=>({kite_id:'life2_kite_song',x:spot.x+i/10,z:spot.z,line:20}));provider.setRemote(real);
    assert.equal(await provider.open({spotId:'square',kiteId:'life2_kite_song'}),true);await new Promise(r=>setImmediate(r));
    assert.equal(rows.length,[2,4,6,8][tier]);assert.equal(rows.at(-1).kite_id,'life2_kite_phuong');assert.ok(rows.slice(0,-1).every(r=>real.includes(r)));
    observer.end('button');await new Promise(r=>setImmediate(r));assert.deepEqual(rows,real);await provider.destroy();
  }
});

test('KF1b solo practice row refreshes within the existing12s remote expiry without allocating replacement rows',async()=>{
  const f=portFixture(),rows=[];
  const service=startKiteFeats(f.game,{...f.ports,partner:row=>rows.push({at:f.now(),row})});
  await service.begin('square','life2_kite_song');
  for(let i=0;i<600;i++){f.advance(50);service.update(.05,0,i<200?1:0);}
  assert.ok(rows.length>=9);assert.ok(rows.every(r=>r.row===rows[0].row));
  for(let i=1;i<rows.length;i++)assert.ok(rows[i].at-rows[i-1].at<=3500);
  assert.ok(f.now()-rows.at(-1).at<12000);
  await service.end('button');assert.equal(rows.at(-1).row,null);await service.dispose();
});

test('KF1b scalar observers leave real session physics/pose/hold/experience/lease outputs unchanged and cap is feature-only',t=>{
  t.mock.method(Date,'now',()=>0);
  const make=observer=>{
    const calls=[],game={pState:{pos:{x:spot.x,y:0,z:spot.z},yaw:0},cam:{yaw:0,pitch:0,dist:8},player:{setHold:h=>calls.push(['hold',!!h]),animate(){}},
      weather:{current:env.weather},dayNight:{hours:10},net:{online:false},releaseKeys(){},life2:{recordProgress:()=>calls.push(['progress'])},resident:{signal:()=>calls.push(['resident'])}};
    const io={hand:o=>Object.assign(o,{x:spot.x+.37,y:1.55,z:spot.z+.42}),ground:()=>0,obstacle:()=>-Infinity,show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},
      experience:()=>calls.push(['experience'])};
    return {calls,session:createKiteSession(game,io,{featObserver:observer})};
  };
  const events=[],a=make(null),b=make({begin:(...v)=>events.push(['begin',...v]),update:(...v)=>events.push(['update',...v]),end:r=>events.push(['end',r]),cleanup:()=>events.push(['cleanup'])});
  assert.equal(a.session.start(spot,'life2_kite_song'),true);assert.equal(b.session.start(spot,'life2_kite_song'),true);
  for(let i=0;i<600;i++){a.session.update(.05,i*.05,0,i<300?1:0);b.session.update(.05,i*.05,0,i<300?1:0);}
  assert.deepEqual(b.session.state,a.session.state);assert.deepEqual(b.session.hold,a.session.hold);assert.deepEqual(b.calls,a.calls);
  a.session.endFlight('button');b.session.endFlight('button');assert.deepEqual(b.calls,a.calls);b.session.destroy();a.session.destroy();
  assert.deepEqual(events[0],['begin','square','life2_kite_song']);assert.equal(events.filter(e=>e[0]==='update').length,600);assert.deepEqual(events.at(-1),['cleanup']);
});
