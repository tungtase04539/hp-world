await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Scene,PerspectiveCamera}=await import('three');
const {setup}=await import('./traffic_cd10_graph_fixture.mjs');
const {setTrafficClock}=await import('../../js/traffic_rules.js');
const {sweptOverlap}=await import('./fixtures/trjamr/harness.mjs');

test('TRJAMR committed cycle clears',()=>{
  const {net}=setup(); net.trafficContext=null;
  return import('../../js/traffic.js?trjamr-committed-cycle').then(({createTraffic})=>{
    let now=0;setTrafficClock(()=>now*1000);
    const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
    const player={x:-615,z:-353,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
    camera.position.set(player.x,170,player.z+20);camera.lookAt(player.x,2,player.z);
    let maxStationary=0,committedCycle=null,before=null,overlaps=0;
    const fades=new Map(),retired=[];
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
      if(committedCycle){
        for(let i=0;i<committedCycle.length;i++)for(let j=i+1;j<committedCycle.length;j++){
          const a=committedCycle[i],b=committedCycle[j];
          if(before&&!a.kill&&!b.kill&&sweptOverlap(before[i],a,before[j],b))overlaps++;
        }
        for(const a of committedCycle){
          const r=a.gridlockRetire;if(!r)continue;
          const previous=fades.get(a);
          if(previous)assert.ok(r.progress>=previous.progress,'retire fade must be monotonic');
          if(a.kill&&!previous?.killed){
            assert.equal(r.progress,1,'kill only after the complete fade');
            assert.ok(now-r.at>=1.5-1e-7,'fade lasts the full 1.5 s');
            retired.push({id:a.audioId,t:now,stationary:a.stationary});
          }
          fades.set(a,{progress:r.progress,killed:!!a.kill});
        }
        before=committedCycle.map(a=>({...a}));
      }
    }
    assert.ok(maxStationary < 300, 'TRJAMR cycle still stuck ' + maxStationary + ' s');
    assert.equal(overlaps,0,'50 ms committed-cycle swept body oracle');
    assert.equal(retired.length,1,'one retire clears the pinned pair');
    console.log('TRJAMR_PINNED_PAIR '+JSON.stringify({ids:committedCycle.map(a=>a.audioId),
      maxStationary,retired,log:t.junctionControl.state.gridlockLog.filter(e=>
        e.ids.some(id=>committedCycle.some(a=>a.audioId===id)))}));
  });
});
