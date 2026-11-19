await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {pathToFileURL}=await import('node:url');
const {createHash}=await import('node:crypto');
const {basis}=await import('../js/lm/thptnq_geometry.js');
const {buildTarget,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {auditStairEnclosures}=await import('../tools/qa/nqcampus/wall_audit.mjs');
const built=await buildTarget();
const {NQ_PLAN}=await import(pathToFileURL(built.root+'/js/lm/thptnq_plan.js'));
const audit=auditStairEnclosures(built,NQ_PLAN);
if(process.env.WALLFILM_AUDIT_OUT)fs.writeFileSync(process.env.WALLFILM_AUDIT_OUT,JSON.stringify(audit,null,2)+'\n');
for(const row of audit.results)test('WALLFILM '+row.id+' blocks yard, every tread, landing and veranda rays at all enclosing faces',()=>{
  assert.ok(row.eyes>=35);assert.ok(row.rays>4000);
  assert.equal(row.misses.length,0,JSON.stringify({counts:row.counts,first:row.misses.slice(0,3)}));
});
test('WALLFILM all stair soffits face the occupied space below, with finite normals',()=>{
  for(const id of ['S2','S8','S9']){
    const f=built.info.campus.features.find(f=>f.id===id+'_shell');
    const t=triangles(built,f).slice(0,2);
    for(const p of t){const a=p[1].map((v,i)=>v-p[0][i]),b=p[2].map((v,i)=>v-p[0][i]);assert.ok(a[2]*b[0]-a[0]*b[2]<0,id+' soffit faces down');}
  }
});
test('WALLFILM every riser faces downhill, including S2/S8 without an S9-only reversal',()=>{
  for(const f of built.info.campus.features.filter(f=>/^S[289]_(lower|upper)$/.test(f.id))){
    const frame=basis(f.footprint[0],f.footprint[1]);
    for(const r of f.ranges){const b=built.buffers.get(r.key);for(let j=r.start;j<r.start+r.count;j+=3){const n=b.n.slice(b.i[j]*3,b.i[j]*3+3);if(Math.abs(n[1])<.01)assert.ok(n[0]*frame.n[0]+n[2]*frame.n[1]<-.99,f.id+' riser');}}
  }
});
test('WALLFILM the full collision and walking data remain identical to pinned 9d135adb5 at every tier',()=>{
  const data={solids:built.pend.solids,terraces:built.pend.terraces,colliders:built.pend.colliders,stairs:built.info.campus.stairs,surfaces:built.info.campus.surfaces};
  assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),'338bf27efc46d3f7da9eb8a544f4917ebdef2800453f7397b79c3c66f506da12');
});
