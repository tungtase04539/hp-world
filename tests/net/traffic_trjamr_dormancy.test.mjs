await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {instrumentedTraffic,stateHash}=await import('./fixtures/trjamr/harness.mjs');

test('TRJAMR 900 s dormancy matches every BASE state hash and RNG call count',async()=>{
  const {net}=setup(),base=await instrumentedTraffic(true),final=await instrumentedTraffic(false);
  let now=0;setTrafficClock(()=>now*1000);
  const world={groundHeight:()=>2,footSurfaceY:()=>2,roadNet:{...net,trafficContext:null}};
  const a=base.createTraffic(new Scene(),world),b=final.createTraffic(new Scene(),world);
  const player={x:-892,z:1039,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
  let maximum=0;
  for(let tick=0;tick<18000;tick++){
    now=tick*.05;
    a.update(.05,now,player,camera.position,camera);b.update(.05,now,player,camera.position,camera);
    assert.deepEqual(final.trjamRng(),base.trjamRng(),'RNG at tick '+tick);
    assert.equal(stateHash(b),stateHash(a),'state hash at tick '+tick);
    for(const v of b.agents)if(v.type!=='walk')maximum=Math.max(maximum,v.stationary||0);
  }
  assert.ok(maximum<120,'fixture must stay below the activation threshold');
  assert.equal(b.junctionControl.state.gridlockLog?.length||0,0);
});
