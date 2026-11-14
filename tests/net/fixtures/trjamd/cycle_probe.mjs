process.env.HP_TIER=process.argv[2]||'1';
await import('../../register.mjs');
const {default:assert}=await import('node:assert/strict');
const {replay,bodyOverlap,sweptOverlap}=await import('./harness.mjs');
const tier=Number(process.argv[2]),bubble=Number(process.argv[3]);
const centers={10:[1002,-636],25:[-615,-353],26:[-179,-344]},[x,z]=centers[bubble];
const {t,step}=await replay(x,z,'cycle-'+tier+'-'+bubble);
const target=new Set(t.graph.edges.flatMap((e,i)=>
 (bubble===10?e.osmId===1414688791&&Math.abs(e.L-25.12110710144043)<.1:
  bubble===25?e.osmId===1426525615&&Math.abs(e.L-116.57473754882812)<.1:
  e.osmId===174631090&&e.L<50)?[i]:[]));
assert.ok(target.size>0,'target geometry exists without historical edge-number assumptions');
const pose=a=>({x:a.x,z:a.z,h:a.h,type:a.type,kind:a.kind,len:a.len,hw:a.hw,e:a.e,dir:a.dir,s:a.s});
let before=new Map();const violations=new Map(),visits=[],active=new Map();
function bad(a,b,tick,body,swept){
 for(const v of [a,b]){let row=violations.get(v.audioId);if(!row)violations.set(v.audioId,row={body:0,swept:0,first:{tick,t:tick*.05,a:{id:a.audioId,e:a.e,...pose(a)},b:{id:b.audioId,e:b.e,...pose(b)}}});if(body)row.body++;if(swept)row.swept++;}
}
for(let tick=0;tick<36000;tick++){
 step(tick);const live=t.agents.filter(a=>!a.kill),grid=new Map();
 for(const a of live){const key=Math.floor(a.x/16)+','+Math.floor(a.z/16);let list=grid.get(key);if(!list)grid.set(key,list=[]);list.push(a);}
 for(const a of live)if(a.type!=='walk')for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const b of grid.get((Math.floor(a.x/16)+dx)+','+(Math.floor(a.z/16)+dz))||[]){
  if(a===b||b.type!=='walk'&&a.audioId>b.audioId)continue;
  const ap=before.get(a.audioId),bp=before.get(b.audioId);
  if(Math.hypot(a.x-b.x,a.z-b.z)>16&&(!ap||!bp||Math.hypot(ap.x-bp.x,ap.z-bp.z)>16))continue;
  const body=bodyOverlap(a,b),swept=ap&&bp&&sweptOverlap(ap,a,bp,b);if(body||swept)bad(a,b,tick,body,!!swept);
 }
 for(const a of live)if(a.type!=='walk'){
  let visit=active.get(a.audioId);
  if(!visit&&tick*.05<=800&&(target.has(a.e)&&!target.has(before.get(a.audioId)?.e)||!target.has(a.e)&&a.next&&!a.next.blocked&&target.has(a.next.e))){
   visit={a,id:a.audioId,selected:tick*.05,entered:false,cleared:null,from:[a.e,a.dir,a.s]};visits.push(visit);active.set(a.audioId,visit);
  }
  if(!visit)continue;
  if(target.has(a.e))visit.entered=true;
  const half=a.type==='car'?(a.kind==='van'||a.kind==='truck'?2.9:2.25):1.05;
  const alternate=!visit.entered&&!target.has(a.e)&&!target.has(a.next?.e)&&(a.e!==visit.from[0]||a.dir!==visit.from[1]);
  if(alternate||visit.entered&&!target.has(a.e)&&(!a.prev||!target.has(a.prev.e)||a.s>(a.prevRb||6)+half+1.5)){
   visit.cleared=tick*.05;visit.alternate=alternate;active.delete(a.audioId);
  }
 }
 before=new Map(live.map(a=>[a.audioId,pose(a)]));
}
const failed=visits.filter(v=>v.cleared==null||v.cleared-v.selected>=900),ids=new Set(visits.map(v=>v.id));
const safety=[...ids].flatMap(id=>violations.has(id)?[{id,...violations.get(id)}]:[]);
const result={tier,bubble,targets:[...target],visits:visits.length,entered:visits.filter(v=>v.entered).length,cleared:visits.filter(v=>v.cleared!=null).length,
 failed:failed.map(v=>({id:v.id,selected:v.selected,entered:v.entered,cleared:v.cleared,e:v.a.e,s:v.a.s,hold:v.a.holdReason,kill:!!v.a.kill})),
 bodyOverlaps:safety.reduce((s,v)=>s+v.body,0),sweptOverlaps:safety.reduce((s,v)=>s+v.swept,0),first:safety.sort((a,b)=>a.first.tick-b.first.tick)[0]||null};
console.log('TRJAMD_CYCLE '+JSON.stringify(result));
assert.ok(visits.length>=2&&result.entered>0,'non-vacuous admission and real target use');
assert.equal(failed.length,0,'every selected real visit clears ALIVE in less than 900 s');
assert.equal(result.bodyOverlaps,0,'independent absolute body oracle from t0, including every nearby walker');
assert.equal(result.sweptOverlaps,0,'unchanged absolute 50 ms swept oracle from t0 through clearance');
