await import('./register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {replay}=await import('./fixtures/trjams2/replay.mjs');
const tier=Number(process.env.HP_TIER??3);

test(`TRJAMS2 T${tier} real b14 source is removed by stationary age 31`,async()=>{
  const r=await replay([1271,-489],14),t=r.traffic;
  let source=null,sourceAt=null,peak=0;
  for(let tick=0;tick<=2400;tick++){
    r.step(tick);
    if(!source){
      source=t.agents.filter(a=>a.type!=='walk'&&!a.kill&&(a.stationary??0)>=29.5&&
        (a.next?.blocked||['noExit','exitFull'].includes(a.holdReason)))
        .sort((a,b)=>a.audioId-b.audioId)[0]??null;
      if(source)sourceAt=r.clock.now;
    }
    if(source){
      peak=Math.max(peak,source.stationary??0);
      if(!t.agents.includes(source)||peak>31+1e-6)break;
    }
  }
  assert.ok(source,'real P replay must expose a naturally aged blocked source');
  console.log('TRJAMS2_SOURCE '+JSON.stringify({tier,cell:14,sourceId:source.audioId,sourceAt,
    peak,present:t.agents.includes(source),edge:source.e,dir:source.dir,
    hold:source.holdReason,progressAt:source.progressAt,time:r.clock.now,
    graph:[t.graph.nodes.length,t.graph.edges.length]}));
  assert.ok(!t.agents.includes(source),`TRJAMS2 source ${source.audioId} remains after ${peak} s stationary`);
  assert.ok(peak<=31+1e-6,`TRJAMS2 deadline exceeded: ${peak}`);
});
