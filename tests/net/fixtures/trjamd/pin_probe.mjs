process.env.HP_TIER=process.argv[2]||'1';
await import('../../register.mjs');
const {default:assert}=await import('node:assert/strict');
const {replay,bodyOverlap,sweptOverlap}=await import('./harness.mjs');
const {t,step,rng}=await replay(1271,-489,'b14-pins');
const approach=t.graph.edges.findIndex(e=>e.osmId===934192012&&Math.abs(e.L-120.27609252929688)<.1);
const exit=t.graph.edges.findIndex(e=>e.osmId===1502543833&&Math.abs(e.L-20.954496383666992)<.1);
assert.ok(approach>=0&&exit>=0,'production e411/e660 are mapped by source and geometry');
const pose=a=>({x:a.x,z:a.z,h:a.h,type:a.type,kind:a.kind,len:a.len,hw:a.hw});
let pins,body=0,swept=0,first=null,before=new Map(),initial=0;
const reached=new Map();
for(let tick=0;tick<18000;tick++){
 step(tick);
 if(tick===0){pins=t.agents.filter(a=>a.type==='bike'&&a.e===approach);assert.ok(pins.length>0,'non-vacuous t0 e411 pins');}
 const live=new Set(t.agents.filter(a=>!a.kill)),tested=new Set();
 for(const a of pins){
  if(!live.has(a))continue;
  if(a.e===exit&&!reached.has(a.audioId))reached.set(a.audioId,{tick,e:a.e,alive:!a.kill});
  for(const b of live){
   if(a===b)continue;
   const ap=before.get(a.audioId),bp=before.get(b.audioId);
   if(Math.hypot(a.x-b.x,a.z-b.z)>16&&(!ap||!bp||Math.hypot(ap.x-bp.x,ap.z-bp.z)>16))continue;
   const key=[a.audioId,b.audioId].sort((a,b)=>a-b).join(',');if(tested.has(key))continue;tested.add(key);
   const hit=bodyOverlap(a,b),sweep=ap&&bp&&sweptOverlap(ap,a,bp,b);
   if(hit){body++;if(tick===0)initial++;}
   if(sweep)swept++;
   if((hit||sweep)&&!first)first={tick,t:tick*.05,a:{id:a.audioId,e:a.e,s:a.s,...pose(a)},b:{id:b.audioId,e:b.e,s:b.s,...pose(b)},body:hit,swept:!!sweep};
  }
 }
 before=new Map([...live].map(a=>[a.audioId,pose(a)]));
}
const result={tier:Number(process.env.HP_TIER),approach,exit,pins:pins.map(a=>a.audioId),reached:[...reached],initialOverlaps:initial,bodyOverlaps:body,sweptOverlaps:swept,first,finalPins:pins.map(a=>({id:a.audioId,e:a.e,s:a.s,hold:a.holdReason,stationary:a.stationary,kill:!!a.kill,blockers:['leader','rollbackBlocker','kinematicBlocker','pathBlocker','slotBlocker','conflictBlocker','mergeBlocker'].flatMap(k=>a[k]?[{reason:k,id:a[k].audioId,e:a[k].e,s:a[k].s}]:[])})),rng:rng()};
console.log('TRJAMD_PIN '+JSON.stringify(result));
assert.equal(initial,0,'invalid t0 body configuration blocks admission');
assert.equal(body,0,'independent body oracle against every nearby vehicle and walker');
assert.equal(swept,0,'unchanged 50 ms swept oracle against every nearby vehicle and walker');
assert.equal(reached.size,pins.length,'every t0 bike progresses ALIVE onto mapped e660');
