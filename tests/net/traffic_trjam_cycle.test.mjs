await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');

test('TRJAM committed cycle clears',()=>{
  const {net}=setup();
  return import('../../js/traffic.js?trjam-committed-cycle').then(({createTraffic})=>{
    let now=0;setTrafficClock(()=>now*1000);
    const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
    const player={x:-615,z:-353,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
    camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
    let maxStationary=0;
    for(let tick=0;tick<12000;tick++){
      now=tick*.05;t.update(.05,now,player,camera.position,camera);
      for(const a of t.agents)if(a.type!=='walk')maxStationary=Math.max(maxStationary,a.stationary||0);
    }
    assert.ok(maxStationary < 300, 'TRJAM cycle still stuck ' + maxStationary + ' s');
  });
});
