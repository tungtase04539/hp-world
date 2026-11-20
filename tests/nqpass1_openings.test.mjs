await import('./net/register.mjs');
await import('../tools/qa/nqpass/base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {prepare}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {openingInventory,walkOpening}=await import('../tools/qa/nqpass/audit.mjs');
const {tris}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {inside}=await import('../js/lm/thptnq_geometry.js');
const p=await prepare(process.cwd()),rows=openingInventory(p.ctx);

test('NQPASS1 every audited public opening passes both ways; every closed opening has a rendered obstacle',()=>{
  const failures=rows.map(r=>walkOpening(p,r)).filter(r=>r.state!==r.expected);
  assert.deepEqual(failures.map(r=>({id:r.id,state:r.state,runs:r.runs})),[]);
});

test('NQPASS1 inventory covers every arcade bay and both levels, all stair mouths, gates, lanes and shed bays',()=>{
  const ids=new Set(rows.map(r=>r.id));assert.equal(ids.size,rows.length);
  for(const f of p.ctx.b.info.campus.features.filter(f=>f.kind==='inward'))for(let bay=0;bay<f.bays;bay++){
    assert.ok(ids.has(f.id+'_ground_'+bay));assert.ok(ids.has(f.id+'_upper_'+bay));
  }
  for(const id of ['Y5_WC_S2','S2_up','S8_up','S9_up','S1','S6','S7','G1','G2','Y5_platform_steps','D7_D3_lane','D1_D7_Y5_lane','D1_D2_Y5_return','D8_D4_lane','D8_N1_lane','west_boundary_J1','west_boundary_J2','N1_aisle','N1_end_east','N1_end_west'])assert.ok(ids.has(id),id);
  for(let bay=0;bay<8;bay++)assert.ok(ids.has('N1_bay_'+bay));
  for(const o of p.ctx.b.info.campus.openings.filter(o=>o.door))assert.ok(ids.has(o.id),o.id);
  for(const r of rows.filter(r=>r.kind==='lane between blocks')){
    assert.ok(r.points.every(q=>inside([q.x,q.z],p.ctx.POLY)),r.id+' must not bypass outside the boundary');
    const a=r.points[0],b=r.points.at(-1),length=r.points.slice(1).reduce((s,q,i)=>s+Math.hypot(q.x-r.points[i].x,q.z-r.points[i].z),0);
    assert.ok(length<=2*Math.hypot(a.x-b.x,a.z-b.z)+5,r.id+' must cross the named local gap');
  }
});

test('NQPASS1 no player collider occupies the capsule path of any public opening',()=>{
  const failures=[];
  for(const row of rows.filter(r=>r.expected==='passable')){
    let y=row.points[0].y;
    for(let i=1;i<row.points.length;i++){
      const a=row.points[i-1],b=row.points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.08);
      for(let j=0;j<=n;j++){
        const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;y=p.ctx.surfaceY(x,z,y);
        const hits=p.volume.hits({x,z,y},.45);
        if(hits.length){failures.push({id:row.id,x,y,z,blockers:hits.map(s=>s.id)});break;}
      }
    }
  }
  assert.deepEqual(failures,[]);
});

test('NQPASS1 private D8 arch and both D4 upper ends have a visible barrier across their full width',()=>{
  for(const id of ['NQPASS1_D8_service_gate','NQPASS1_D4_end_0','NQPASS1_D4_end_2']){
    const f=p.ctx.b.info.campus.features.find(f=>f.id===id);assert.ok(f,id);
    assert.equal(f.closed,true);const faces=tris(p.ctx.b,f);assert.ok(faces.length>=2);
    const [a,b]=f.footprint,dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=[-dz/L,dx/L];
    for(const t of [.1,.3,.5,.7,.9])for(const height of [.3,.7]){
      const x=a[0]+dx*t,z=a[1]+dz*t,y=2+f.floor+height;
      assert.ok(p.ctx.tri.seg(x-n[0]*.5,y,z-n[1]*.5,x+n[0]*.5,y,z+n[1]*.5,.01,.01,true,true)>=0,id+' visible barrier at '+t);
    }
  }
});
