await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {fullWorld}=await import('../tools/qa/centralstrip/world_fixture.mjs');
const {NQ_PLAN}=await import('../js/lm/thptnq_plan.js');
const {lotFootprintBlocked}=await import('../js/lot_clearance.js');
const log=console.log;let f;
try{console.log=()=>{};f=await fullWorld();}finally{console.log=log;}
test('NQFENCE1 every live city footprint clears the complete surveyed lot',()=>{
 const D=f.world.rbData,hits=[];
 for(let b=0;b<D.nB;b++)if(!D.dead[b]){
  const P=[];for(let i=D.vStart[b];i<D.vStart[b+1];i++)P.push([D.x[i],D.z[i]]);
  if(lotFootprintBlocked(P))hits.push({id:b,footprint:P});
 }
 assert.deepEqual(hits,[]);
});
test('NQFENCE1 the original N1 walk obstruction no longer pushes real movement into a neighbour',()=>{
 // Recorded by real input in packaged 32ef7417 + the first fence candidate.
 for(let x=-265;x<=-263.8;x+=.1){const p={x,y:NQ_PLAN.Y0+.08,z:332.5};f.world.resolveCollisions(p,.45);assert.ok(Math.hypot(p.x-x,p.z-332.5)<.001,JSON.stringify({x,end:p}));}
});
