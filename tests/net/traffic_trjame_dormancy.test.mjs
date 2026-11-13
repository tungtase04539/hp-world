await import('./register.mjs');
process.env.HP_TIER='1';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {instrumentedTraffic,stateHash,replayWorld}=await import('./fixtures/trjame/harness.mjs');
test('TRJAME 900 s dormancy preserves every BASE state hash and RNG count',async()=>{
  const base=await instrumentedTraffic(true),final=await instrumentedTraffic(false);
  let now=0;setTrafficClock(()=>now*1000);
  const a=base.createTraffic(new Scene(),await replayWorld()),b=final.createTraffic(new Scene(),await replayWorld());
  const player={x:-892,z:1039,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
  for(let tick=0;tick<18000;tick++){
    now=tick*.05;a.update(.05,now,player,camera.position,camera);b.update(.05,now,player,camera.position,camera);
    assert.deepEqual(final.trjamRng(),base.trjamRng(),'RNG tick '+tick);
    assert.equal(stateHash(b),stateHash(a),'state hash tick '+tick);
  }
  assert.equal(b.junctionControl.exitRoom.stats?.hits??0,0,'zero F1 activations');
});
