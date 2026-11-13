await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');

test('TRJAMR committed cycle clears',()=>{
  const {net}=setup(); net.trafficContext=null;
  return import('../../js/traffic.js?trjamr-committed-cycle').then(({createTraffic})=>{
    let now=0;setTrafficClock(()=>now*1000);
    const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
    const player={x:-615,z:-353,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
    camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
    let maxStationary=0,committedCycle=null;
    for(let tick=0;tick<12000;tick++){
      now=tick*.05;t.update(.05,now,player,camera.position,camera);
      if(tick===4000){
        // Pin the committed wait cycle before any member reaches T_G. Other
        // independent jams in the bubble belong to the full harness gate.
        committedCycle=t.junctionControl.findWaitCycles(t.agents).find(c=>
          c.some(a=>a.controlPassed)&&c.every(a=>a.type!=='walk'&&(a.stationary||0)>90));
        assert.ok(committedCycle,'the real graph must contain the committed cycle');
      }
      for(const a of committedCycle||[])if(!a.kill)maxStationary=Math.max(maxStationary,a.stationary||0);
    }
    assert.ok(maxStationary < 300, 'TRJAMR cycle still stuck ' + maxStationary + ' s');
  });
});
