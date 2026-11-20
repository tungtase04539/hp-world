await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget,summary,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {canonical,digest}=await import('../tools/qa/integ2/census.mjs');
if(!process.env.NQROOMS2_CHILD){
  for(const tier of [0,1,2,3])test('NQROOMS2 furnished openings within the campus allowance T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQROOMS2_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:90000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+r.stderr);
  });
}else{
  const b=await buildTarget(),s=summary(b),O=b.info.campus.openings,F=b.info.campus.features,base=[12718,12772,29133,32621][s.tier];
  test('every classroom/office glazed aperture has furnished layers in the original eight calls',()=>{
    assert.equal(O.length,334);assert.equal(s.calls,8);
    assert.ok(s.triangles-base-[578,578,812,812][s.tier]<=(s.tier<2?2500:9000),JSON.stringify({...s,base}));
    const glazed=O.filter(o=>o.type!=='shutter'&&!o.corridor);assert.equal(glazed.length,179);
    for(const o of glazed){
      assert.ok(o.roomView,o.id+' has a mapped room');
      const f=F.find(f=>f.id===o.id+'_room');assert.ok(f?.merged,o.id+' shares the opening batch');
      assert.ok(f.ranges.every(r=>r.key==='nq_opening_frames|core'));
      assert.ok(triangles(b,f).length>=10);assert.ok(f.far<f.near-.1);
      assert.equal(o.revealMode,'cut');
      assert.deepEqual(F.find(f=>f.id===o.id+'_backing').ranges,f.ranges,'backing points to the actual recessed ink');
    }
    console.log('NQROOMS2_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
  });
  test('room identities and desk columns agree with enterable classrooms',async()=>{
    const {readFileSync}=await import('node:fs');
    const entries=JSON.parse(readFileSync(new URL('../content/nq/entries.json',import.meta.url))).rooms;
    const {roomVariation}=await import('../js/nq/rooms/variation.js');
    for(const o of O.filter(o=>o.room)){
      const entry=entries.find(e=>e.id==='P'+o.room);if(!entry)continue;
      assert.equal(o.roomView?.entryId,entry.id,o.id);assert.equal(o.roomView.number,entry.number);
      assert.equal(o.roomView.boardSide,'right');
      assert.equal(o.roomView.columns,entry.id==='P11'||entry.type==='namesake classroom'?2:roomVariation(entry.id).columns);
    }
    for(const type of ['library','office','hall','gym','health'])assert.ok(O.some(o=>o.roomView?.type===type),type);
  });
  test('depth layers give measurable relative parallax with no unsealed back rays',()=>{
    const T=b.T;
    for(const o of O.filter(o=>o.type!=='shutter'&&!o.corridor)){
      const f=F.find(f=>f.id===o.id+'_room');assert.ok(f,o.id);
      const world=(x,y,z)=>new T.Vector3(o.frame.a[0]+o.frame.u[0]*x+o.frame.n[0]*z,y+b.k.F.y0,o.frame.a[1]+o.frame.u[1]*x+o.frame.n[1]*z);
      const faces=triangles(b,f).map(t=>t.map(p=>new T.Vector3(...p))),mid=(o.u0+o.u1)/2,y=(o.v0+o.v1)/2;
      for(const offset of [-.65,0,.65]){
        const eye=world(mid+offset,y,f.near+1.5),target=world(mid,y,f.near),ray=new T.Ray(eye,target.clone().sub(eye).normalize());
        assert.ok(faces.some(t=>ray.intersectTriangle(...t,false,new T.Vector3())),o.id+' opaque recessed backing');
        const shift=offset*(f.near-f.far)/1.5;
        if(offset)assert.ok(Math.abs(shift)>.04,'camera translation changes the sampled room position');
      }
    }
  });
  test('owner-directed D6 collision changes match the canonical census',()=>{
    const data={solids:b.pend.solids,colliders:b.pend.colliders,terraces:b.pend.terraces.map(({stairCameras,...t})=>t)};
    assert.equal(digest(canonical(data)),'b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c','D6CORE1 canonical collision including camera bands'); // NQPASS1 (WC Nam passage): D6CORE1-only digest 5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4 ⇒ b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c; verified by undoing NQPASS1 on a temp copy (digest returned to the old value).
    assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
  });
}
