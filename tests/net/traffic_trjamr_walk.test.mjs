await import('./register.mjs');
process.env.HP_TIER='3';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {sweptOverlap}=await import('./fixtures/trjamr/harness.mjs');
const {createTraffic}=await import('../../js/traffic.js?trjamr-walk');

test('TRJAMR walker mutual wait clears',()=>{
  const {net}=setup();net.trafficContext=null;
  let now=0;setTrafficClock(()=>now*1000);
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
  const player={x:385.04817584591046,z:-1533.9973419040257,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
  camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
  let pair=null,maxStationary=0,overlaps=0,before;
  for(let tick=0;tick<14800;tick++){
    now=tick*.05;t.update(.05,now,player,camera.position,camera);
    if(tick===8760){
      pair=[t.agents.find(a=>a.audioId===1110),t.agents.find(a=>a.audioId===776)];
      assert.ok(pair.every(Boolean),'T3 b11 car/walker pair exists before M1');
    }
    if(!pair)continue;
    const [a,w]=pair;
    if(!a.kill)maxStationary=Math.max(maxStationary,a.stationary||0);
    if(before&&!a.kill&&!w.kill&&sweptOverlap(before[0],a,before[1],w))overlaps++;
    before=pair.map(a=>({...a}));
  }
  assert.ok(maxStationary < 200, 'TRJAMR walker wait ' + maxStationary + ' s');
  assert.equal(overlaps,0,'50 ms walker/vehicle swept body oracle');
});
