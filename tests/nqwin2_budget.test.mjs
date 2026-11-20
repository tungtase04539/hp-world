await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget,summary,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
const {geometryAudit}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../tools/qa/nqcampus/copla_probe.mjs');
const {openingPaintForTier}=await import('../js/lm/thptnq_campus_materials.js'); // NQROOMS2 C: compare the emitted tier-specific ink.
if(!process.env.NQWIN2_CHILD){
  for(const tier of [0,1,2,3])test('NQWIN2 affordable sealed openings T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQWIN2_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:4<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),O=b.info.campus.openings,F=b.info.campus.features,s=summary(b),base=[9511,9565,21223,24711][b.k.tier]; // INTEG2: the integration parent without windows (mac/INTEG2 a688606f4); NQWIN2's own base d5c6fe756 was 8940/8994/20508/23996. The +3000/+12000 allowance is unchanged (measured +2994/+7527).
  // NQEND1 A+B: +213/+383 measured independently; the original windows allowance stays fixed.
  test('hard triangle and draw-call delta versus the no-windows integration parent',()=>{
    assert.ok(s.triangles-base-[213,213,383,383][s.tier]-[2370,2370,2212,2212][s.tier]-[578,578,812,812][s.tier]<=(s.tier<2?3000:12000),JSON.stringify({...s,base}));assert.ok(s.calls<=8);console.log('NQWIN2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
  });
  test('334 surveyed openings use one opaque room quad and at most one hinged group',()=>{
    assert.equal(O.length,334);
    for(const o of O){assert.equal(o.interior,'opaque-atlas');assert.equal(triangles(b,F.find(f=>f.id===o.id+'_glass')).length,2);assert.ok(o.leaves.length<=1);assert.ok(F.find(f=>f.id===o.id+'_backing').closed);}
    assert.ok(O.filter(o=>o.arch).every(o=>o.revealMode==='cut'&&o.depth===.225));
    assert.equal(collisionHash(b),'b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c'); // NQPASS1 (WC Nam passage): D6CORE1-only digest 5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4 ⇒ b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c; verified by undoing NQPASS1 on a temp copy (digest returned to the old value).
  });
  test('phone street shutters stay in cutouts, inside the lot and in front of the room',()=>{
    const faces=[...b.buffers].filter(([key])=>!key.startsWith('nq_opening_frames|')).flatMap(([,buf])=>{
      const out=[];for(let i=0;i<buf.i.length;i+=3)out.push(buf.i.slice(i,i+3).map(j=>new b.T.Vector3(...buf.p.slice(j*3,j*3+3))));return out;
    });
    for(const o of O.filter(o=>o.flushSurround&&o.host==='D1')){
      assert.ok(o.planeZ<0);assert.equal(o.leaves.length,0);assert.equal(o.revealMode,'cut');
      for(const fraction of [.25,.75]){
        const x=o.u0+(o.u1-o.u0)*fraction,y=(o.v0+o.v1)/2+b.k.F.y0;
        const eye=new b.T.Vector3(o.frame.a[0]+o.frame.u[0]*x+o.frame.n[0]*.04,y,o.frame.a[1]+o.frame.u[1]*x+o.frame.n[1]*.04);
        const ray=new b.T.Ray(eye,new b.T.Vector3(-o.frame.n[0],0,-o.frame.n[1])),hit=new b.T.Vector3();
        assert.ok(!faces.some(t=>ray.intersectTriangle(...t,false,hit)&&hit.distanceTo(eye)<.04-o.planeZ-1e-5),o.id+' street wall must not hide its shutter');
      }
    }
    assert.equal(O.filter(o=>o.flushSurround&&o.host==='D1').length,36);
  });
  test('N039/N083 D4 north and west windows use green louvres on both tiers',()=>{
    const shutters=O.filter(o=>o.host==='D4'&&(o.facade==='edge0'||o.facade==='edge3'));
    assert.equal(shutters.length,12);assert.ok(shutters.every(o=>o.type==='shutter'));
    assert.ok(shutters.some(o=>o.leaves.some(l=>l.shutter)));
  });
  test('hinged leaves stop below the fixed transom and remain visible in front of the room plane',()=>{
    for(const o of O)for(const l of o.leaves){
      const transom=o.v1-o.rise-Math.max((o.v1-o.v0)*9/124,(o.v1-o.v0-o.rise)*.17);
      assert.ok(l.y1<transom&&transom-l.y1<.03,o.id+' leaf does not overlap the fanlight');
      assert.equal(l.side,l.door&&l.turn===90?1:-1);assert.ok(l.door&&o.facade==='veranda'?l.turn===180:l.turn>0&&l.turn<=90); // NQROOMS2 D: only narrow door leaves swing inward; window and folded-leaf rules stay fixed.
    }
  });
  test('4008 actual-plane probes reject missing/transparent backing',()=>{
    const a=openingAudit(b);assert.equal(a.rays,4008);assert.deepEqual(a.failures,[]);
    assert.equal(openingAudit(b,{omitBacking:true}).failures.length,2672);assert.equal(openingAudit(b,{omitGlass:true}).failures.length,1336);
    const m=b.pend.builders[0].custom.get('nq_opening_frames').m;m.transparent=true;try{assert.equal(openingAudit(b).failures.length,4008);}finally{m.transparent=false;}
  });
  test('green paint, turquoise beading, louvres and reflection maps are present in the emitted atlas',()=>{
    const m=b.pend.builders[0].custom.get('nq_opening_frames').m;assert.equal(m.userData.nqwin2.reflection,'scene-environment');assert.ok(m.envMapIntensity>0);assert.ok(m.roughnessMap);assert.equal(m.metalness,0);
    const ops=m.map.image.nqPaintOps,paint=openingPaintForTier(b.k.tier);for(const color of [paint.frame,paint.shade,paint.edge])assert.ok(ops.some(o=>o.fillStyle===color),color);
    assert.ok(ops.some(o=>o.strokeStyle===paint.bead));assert.ok(ops.some(o=>o.method==='createLinearGradient'));
  });
  test('finite non-overlapping geometry stays inside the lot',()=>{
    const a=geometryAudit(b);for(const key of ['invalid','badNormals','degenerate','duplicates','outside'])assert.equal(a[key],0,key);assert.deepEqual(overlapAudit(b),[]);
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
