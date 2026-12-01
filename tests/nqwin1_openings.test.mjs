await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; exact undo and census sum in tools/qa/d6core.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {buildTarget,summary}=await import('../tools/qa/nqcampus/probe.mjs');
const {openingAudit}=await import('../tools/qa/nqwin/audit.mjs');
const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
const {geometryAudit}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const {overlapAudit}=await import('../tools/qa/nqcampus/copla_probe.mjs');
if(!process.env.NQWIN1_CHILD){
  for(const tier of [1,3])test('NQWIN1 photographed veranda openings T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQWIN1_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});assert.equal(r.status,0,r.stdout+r.stderr);console.log(r.stdout);
  });
}else{
  const b=await buildTarget(),openings=b.info.campus.openings||[],F=b.info.campus.features;
  test('N124 / N039: every non-stair bay on both floors is a wide arched glazed screen',()=>{
    const expected={D7:{bays:13,stairs:[2,12],doors:[[0,1,4,6,7,9,10,11],[0,1,4,6,7,9,10]]},D8:{bays:13,stairs:[0],doors:[[1,4,7,10,11],[1,4,7,10,11]]}};
    for(const [host,q]of Object.entries(expected))for(const row of [0,1]){
      const actual=openings.filter(o=>o.host===host&&o.facade==='veranda'&&o.row===row);assert.equal(actual.length,q.bays-q.stairs.length,host+' complete survey row');
      for(let bay=0;bay<q.bays;bay++){
        const o=actual.find(o=>o.bay===bay);if(q.stairs.includes(bay)){assert.equal(o,undefined,'stair portal remains open');continue;}
        assert.ok(o);assert.equal(o.type,q.doors[row].includes(bay)?'arch-door':'wide-arch');
        const width=o.u1-o.u0;assert.ok(width/(o.frame.L/q.bays)>=.70&&width/(o.frame.L/q.bays)<=.78);assert.ok(o.rise/width>=.1&&o.rise/width<=.17);assert.ok(o.depth>=.20);
        for(const suffix of ['frame','glass','backing','surround'])assert.ok(F.find(f=>f.id===o.id+'_'+suffix)?.ranges.some(r=>r.count>0),o.id+' '+suffix+' is emitted');
      }
    }
  });
  test('N047 and room map: P11 stays at its existing bay with a clear 1.4 m doorway',()=>{
    const o=openings.find(o=>o.host==='D7'&&o.facade==='veranda'&&o.row===0&&o.bay===1);assert.ok(o,'P11 door must exist');assert.equal(o.room,11);assert.equal(o.type,'arch-door');
    const x=(o.u0+o.u1)/2,p=[o.frame.a[0]+o.frame.u[0]*x,o.frame.a[1]+o.frame.u[1]*x];assert.ok(Math.hypot(p[0]+264.963,p[1]-259.225)<.002);
    for(const d of openings.filter(o=>o.door&&o.facade==='veranda')){
      assert.equal(d.clearWidth,1.4);const leaves=d.leaves.filter(l=>l.turn);assert.equal(leaves.length,1);assert.ok(leaves.every(l=>l.turn===180&&l.x1-l.x0<=d.clearWidth/2+1e-9&&l.pivot<=(d.u0+d.u1-d.clearWidth)/2+1e-9),'doors hinge fully clear of the doorway (INTEG2: folded flat at 180 degrees beside the clear width, not standing 90 degrees into the veranda)');
      assert.equal(d.clearWidth,1.4,'NQWIN2 one visual leaf never changes the surveyed clear width');
    }
    assert.equal(collisionHash(b),'b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c','owner 20/11: D6 corridor section and central stair; 1e-5 canonical census, source undo authenticated'); // NQPASS1 (WC Nam passage): D6CORE1-only digest 5ee27290dd933068a3b85a83117d28047575446373b036eed6cf6e4d64f72bf4 ⇒ b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c; verified by undoing NQPASS1 on a temp copy (digest returned to the old value).
  });
  test('N047 door leaf has four stacked panes and two timber panels; N124 window has a two-by-four grid',async()=>{
    const {pathToFileURL}=await import('node:url'),m=await import(pathToFileURL(b.root+'/js/lm/thptnq_campus_materials.js'));
    assert.deepEqual(m.OPENING_LEAF_LAYOUT,{window:[2,4],door:[1,4],doorPanels:2,fanlightBars:7});
  });
  test('NQWIN2 opaque room atlas and sky reflections survive worker material hydration',()=>{
    const B=b.pend.builders[0],frame=B.custom.get('nq_opening_frames')?.m;
    assert.ok(frame);assert.equal(frame.transparent,false);assert.equal(frame.depthWrite,true);assert.equal(frame.side,b.T.DoubleSide);
    assert.ok(frame.alphaTest>.4);assert.ok(frame.isMeshStandardMaterial);assert.ok(frame.roughnessMap);assert.equal(frame.metalness,0);assert.ok(b.k.world.facadeMats.includes(frame));assert.equal(frame.emissiveIntensity,0);
    const c=frame.clone();c.map=c.emissiveMap=c.roughnessMap=c.metalnessMap=null;const h=new b.T.MaterialLoader().parse(c.toJSON());
    for(const k of ['side','transparent','opacity','depthWrite','alphaTest','envMapIntensity'])assert.equal(h[k],c[k]);assert.deepEqual(h.userData.nqwin2,c.userData.nqwin2);c.dispose();h.dispose();
    // NQROOMS3 owner 20/11: night occupancy is selected once per room, not per window.
    const rooms=b.info.campus.rooms,lit=rooms.filter(r=>r.lit).length;assert.ok(lit/rooms.length>=.4&&lit/rooms.length<=.6);
    for(const o of openings.filter(o=>o.roomView))assert.equal(o.lit,rooms.find(r=>r.id===o.roomView.roomId).lit);
    const windows=openings.filter(o=>!o.door),ajar=windows.filter(o=>o.leaves.length);assert.ok(ajar.length/windows.length>=.25&&ajar.length/windows.length<=.40);
    assert.ok(openings.every(o=>o.leaves.length<=1),'at most one rotated quad per opening');
    for(const o of openings)for(const l of o.leaves){const a=l.turn*l.side*Math.PI/180;for(const x of [l.x0,l.x1]){
      // NQROOMS2 D owner rule: narrow 90-degree doors swing behind the jamb to clear the production camera and walking line.
      if(o.door&&l.turn===90)assert.ok(l.planeZ-(x-l.pivot)*Math.sin(a)<=-.03+.00001,'narrow leaf stays inside the jamb');
      else assert.ok(o.planeZ-(x-l.pivot)*Math.sin(a)>=o.planeZ-.00001,'NQWIN2 leaf remains visible in front of the opaque room term');
    }}
  });
  test('eight exterior and four interior actual-geometry rays per screen, with removal controls',()=>{
    assert.ok(openings.length>=46,'not a vacuous audit on the opaque-card base');const a=openingAudit(b);assert.equal(a.rays,openings.length*12);assert.deepEqual(a.failures,[]);
    assert.equal(openingAudit(b,{omitBacking:true}).failures.filter(f=>f.side==='outside').length,openings.length*8);
    assert.equal(openingAudit(b,{omitGlass:true}).failures.filter(f=>f.side==='inside').length,openings.length*4);
    console.log('NQWIN1_RAYS '+JSON.stringify({tier:b.k.tier,rays:a.rays,failures:a.failures.length}));
  });
  test('emitted geometry remains finite, nondegenerate and inside the lot',()=>{
    const s=summary(b),a=geometryAudit(b);assert.equal(s.invalid,0);assert.equal(s.badNormals,0);assert.equal(a.degenerate,0);assert.equal(a.duplicates,0);assert.equal(a.outside,0);assert.deepEqual(overlapAudit(b),[]);assert.equal(s.calls,8); // INTEG2: +1 NQFENCE1 inward boundary material;console.log('NQWIN1_BUDGET '+JSON.stringify(s));
  });
}
