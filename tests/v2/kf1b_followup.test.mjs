import test from 'node:test';
import assert from 'node:assert/strict';
import {init as install} from '../../js/hobby/kite_install.js';
import {createKiteSession} from '../../js/hobby/kite_session.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';

const spot=kiteSpotById('square'),tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({enabled=false,online=true,ports={}}={}){
  const calls=[],starts=[];
  let destroyed=false,visible=[],nearby=[{kite_id:'life2_kite_song',x:spot.x+12,z:spot.z,line:20}],session,observer;
  const setRemote=(kind,rows)=>{visible=rows;calls.push({kind,rows,destroyed});};
  const game={v2:{getV2Enabled:()=>enabled},kiteFeatPorts:ports,
    pState:{pos:{x:spot.x,y:0,z:spot.z},yaw:0},cam:{yaw:0,pitch:0,dist:8},
    player:{setHold(){},animate(){}},weather:{current:{state:'clear',wind:.1,precipitation:0}},dayNight:{hours:10},
    life2:{count:()=>1},net:{online,life2:async body=>({ok:true,data:body?{}:{nearbyKites:nearby}})}};
  const provider=install(game,{load:async()=>({createKiteWorld(_game,options){
    observer=options.featObserver;
    session=createKiteSession(game,{
      hand:out=>Object.assign(out,{x:spot.x+.37,y:1.55,z:spot.z+.42}),ground:()=>0,obstacle:()=>-Infinity,
      show(){},hide(){},showHud(){},removeHud(){},draw(){},updateHud(){},message(){},
      ended(){setRemote('io',[]);},setRemote:rows=>setRemote('io',rows),
    },options);
    return {active:session.active,canLaunch:session.canLaunch,
      start(s,id){starts.push([...visible]);return session.start(s,id);},endFlight:session.endFlight,
      setRemote:rows=>setRemote('world',rows),destroy(){destroyed=true;session.destroy();}};
  }})});
  return {provider,calls,starts,get observer(){return observer;},setNearby:rows=>nearby=rows};
}

test('KF1bF flag off: lease rows use base io',async()=>{
  const f=fixture();
  try{
    assert.equal(await f.provider.open({spotId:spot.id}),true);await tick();
    const polls=f.calls.filter(c=>c.rows.length);
    assert.deepEqual(polls.map(c=>c.kind),['io']);
  }finally{await f.provider.destroy();}
});

test('KF1bF flag off: destroy never calls world.setRemote',async()=>{
  const f=fixture();
  assert.equal(await f.provider.open({spotId:spot.id}),true);await tick();
  f.calls.length=0;await f.provider.destroy();
  assert.equal(f.calls.filter(c=>c.kind==='world').length,0,'no world.setRemote during or after destruction');
});

test('KF1bF ending a flight clears observer backing rows before reopening',async()=>{
  const f=fixture();
  try{
    assert.equal(await f.provider.open({spotId:spot.id}),true);await tick();
    // Exercise the composed backing list as well as the unlinked lease path.
    f.provider.setRemote([{kite_id:'life2_kite_phuong',x:spot.x+10,z:spot.z,line:25}]);
    f.provider.stop('teleport');await tick();f.setNearby([]);
    assert.equal(await f.provider.open({spotId:spot.id}),true);
    assert.deepEqual(f.starts,[[],[]],'no previous flight row before the next lease poll');
  }finally{await f.provider.destroy();}
});

test('KF1bF so.ready never resolves: legacy open still starts and stops',async()=>{
  let readinessReads=0;
  const so={get ready(){readinessReads++;return new Promise(()=>{});}};
  const f=fixture({enabled:true,online:false,ports:{identity:()=> 'waiting-so',policy:{version:1},catalog:{},so:()=>so}});
  let timeout;
  try{
    const opened=await Promise.race([
      f.provider.open({spotId:spot.id}),
      new Promise(resolve=>{timeout=setTimeout(()=>resolve('blocked by so.ready'),500);}),
    ]);
    assert.equal(opened,true);assert.equal(f.provider.active(),true);
    await tick();assert.ok(readinessReads>0,'exercise the real feature initialization wait');
    f.provider.stop('teleport');assert.equal(f.provider.active(),false);
  }finally{clearTimeout(timeout);void f.provider.destroy();}
});
