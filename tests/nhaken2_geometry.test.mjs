await import('./net/register.mjs');
const { default:test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
const F = await import('../tools/qa/nhaken2/fixture.mjs');

if (!process.env.NHAKEN2_TIER_CHILD) {
  for(const tier of [0,1,2,3])test('Nha Ken emitted geometry and canvas, T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NHAKEN2_TIER_CHILD:'1'}; delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:45000,maxBuffer:2**22});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
} else {
  test('K2: actual legacy cream shafts are rejected, actual replacement shafts differ from cream',async()=>{
    const source=F.read('js/world.js'), start=source.indexOf('  // Nhà Kèn —'), end=source.indexOf('  // Cung Văn hóa Thanh Niên',start);
    if(start>=0) {
      const THREE=await F.production('lib/three.module.js'),{LM}=await F.production('js/mapdata.js');
      const scene=new THREE.Scene(),colliders=[];
      Function('THREE','LM','LAND_H','mat','scene','addCollider',source.slice(start,end))
        (THREE,LM,2,color=>new THREE.MeshLambertMaterial({color}),scene,(x,z,r)=>colliders.push({x,z,r}));
      const shafts=[];scene.traverse(o=>{if(o.geometry?.parameters?.height===3.4)shafts.push(o);});
      assert.equal(shafts.length,8,'inspect all eight actual base shafts');
      const rgb=F.srgb(shafts[0].material.color.toArray()),cream=[240,226,189],d=F.deltaE(rgb,cream);
      console.log('BASE_LEGACY creamShafts='+shafts.length+' deltaE='+d+' blocker='+colliders[0]?.r);
      assert.ok(d>=15,'legacy shafts are cream: must be ochre, deltaE76 >= 15');
    }
    const c=await F.buildFixture(), b=F.buffers(c).find(b=>b.mk==='flat'),v=F.localBuffer(c,b);
    const shaft=v.filter(v=>v.p[1]>1.25&&v.p[1]<4.21&&v.n[1]<.1&&v.n[1]>=0&&Math.abs(Math.hypot(v.p[0],v.p[2])-4.8)<.27);
    assert.ok(shaft.length>=64);
    const cream=new c.THREE.Color(c.pavilion.PALETTE.cream).toArray();
    assert.ok(shaft.every(v=>F.deltaE(F.srgb(v.c),F.srgb(cream))>=15),'no cream shafts');
    const centres=Array.from({length:8},(_,i)=>[4.8*Math.cos(Math.PI/8+i*Math.PI/4),4.8*Math.sin(Math.PI/8+i*Math.PI/4)]);
    const hits=new Set();
    for(const v of shaft){const j=centres.findIndex(p=>Math.hypot(v.p[0]-p[0],v.p[2]-p[1])<.27);assert.ok(j>=0);hits.add(j);}
    assert.equal(hits.size,8,'exactly eight separated shafts at 45 degree bays');
    for(const [x,z] of centres)assert.ok(v.some(v=>F.close(v.p[1],4.44)&&Math.hypot(v.p[0]-x,v.p[2]-z)<.52&&F.deltaE(F.srgb(v.c),F.srgb(cream))<1),'cream abacus per shaft');
    const capitals=v.filter(v=>F.close(v.p[1],4.44)&&F.deltaE(F.srgb(v.c),F.srgb(cream))<1);
    assert.ok(capitals.every(v=>centres.some(([x,z])=>Math.hypot(v.p[0]-x,v.p[2]-z)<.52)),'no ninth cream capital elsewhere');
  });

  test('K1/K7: eight-sided raised deck, three risers at both openings and installed support',async()=>{
    const c=await F.buildFixture(), floor=F.buffers(c).find(b=>b.mk==='nhaken_floor'),v=F.localBuffer(c,floor).filter(v=>F.close(v.p[1],.54));
    assert.equal(v.length,8);assert.equal(floor.i.length/3,30,'six floor plus 24 complete roof triangles share atlas');
    const lengths=v.map((p,i)=>Math.hypot(p.p[0]-v[(i+1)%8].p[0],p.p[2]-v[(i+1)%8].p[2]));
    assert.ok(Math.max(...lengths)/Math.min(...lengths)<=1.02);
    assert.ok(v.every(v=>F.close(v.p[1],.54)&&F.close(Math.hypot(v.p[0],v.p[2]),5.2)));
    assert.equal(c.world.decks.terraces.length,3,'actually installed, without duplicate surfaces');
    const a=5.2*Math.cos(Math.PI/8), actual=F.buffers(c).find(b=>b.mk==='flat'),verts=F.localBuffer(c,actual);
    for(const side of [-1,1])for(let s=0;s<3;s++) {
      const z=side*(a+(s+.5)*.35),[xw,zw]=c.k.toWorld(0,z),want=(3-s)*.18;
      assert.ok(F.close(c.world.decks.topAt(xw,zw,0)-c.k.F.y0,want));
      assert.ok(verts.some(v=>F.close(v.p[1],want)&&v.n[1]>.9&&F.close(Math.abs(v.p[0]),1.6)),'real step top face');
    }
    const samples=[];
    for(let z=-6.75;z<=6.75;z+=.25){
      const p=c.k.toWorld(0,z),height=c.world.decks.topAt(...p,0),support=Number.isFinite(height)?height:c.k.F.y0+.15;
      const clearance=Math.min(...c.pend.solids.map(s=>F.distance(p,s.ring)));
      assert.ok(clearance>=.45,`capsule clearance at ${z}: ${clearance}`);
      samples.push(support);assert.ok(!samples.length||support>=c.k.F.y0);
    }
    assert.ok(samples.slice(1).every((y,i)=>Math.abs(y-samples[i])<=.181),'continuous support, no missing step');
    assert.equal(c.pend.colliders.length,2,'two narrow lamp posts');
    assert.ok(c.pend.colliders.every(([, ,r])=>r===.12),'no legacy blocker disc');
    assert.equal(c.pend.solids.length,14,'eight column and six rail obstacles');
    assert.ok(c.pend.solids.every(s=>s.h>=1.19));
  });

  test('K3/K4: exactly two octagonal roof levels, a truncated lower skirt and recessed drum grilles',async()=>{
    const c=await F.buildFixture(),b=F.buffers(c).find(b=>b.mk==='nhaken_floor'),v=F.localBuffer(c,b).filter(v=>v.p[1]>4);
    const lo=v.filter(v=>v.p[1]<7),hi=v.filter(v=>v.p[1]>7);
    assert.equal(lo.length,32,'eight trapezoids');assert.equal(hi.length,24,'eight upper triangles');
    const normals=rows=>new Set(rows.map(v=>v.n.map(x=>x.toFixed(4)).join(','))).size;
    assert.equal(normals(lo),8);assert.equal(normals(hi),8);
    assert.ok(lo.every(v=>F.close(v.p[1],4.85)||F.close(v.p[1],6.45)));
    assert.ok(lo.filter(v=>F.close(v.p[1],6.45)).every(v=>F.close(Math.hypot(v.p[0],v.p[2]),3.35)),'skirt stops at drum, no hidden cone');
    const span=rows=>2*Math.max(...rows.map(v=>Math.hypot(v.p[0],v.p[2])));
    assert.ok(F.close(span(hi)/span(lo),.70));
    assert.ok(F.close((4.35-.54)/span(lo),.30238095238));
    assert.ok(F.close((7.30-6.45)/span(lo),.06746031746));
    const stucco=F.localBuffer(c,F.buffers(c).find(b=>b.mk==='flat'));
    const vents=stucco.filter(v=>v.p[1]>=6.62-1e-5&&v.p[1]<=7.09+1e-5&&Math.max(...F.srgb(v.c))<65);
    assert.equal(vents.length,(c.k.hi?24:8)*6,'real recessed cap triangles, eight sides');
    const ct=Math.cos(c.k.F.th),st=Math.sin(c.k.F.th);
    assert.ok(vents.every(v=>v.p[0]*(v.n[0]*ct-v.n[2]*st)+v.p[2]*(v.n[0]*st+v.n[2]*ct)<=3.35*Math.cos(Math.PI/8)-.03));
    assert.equal(new Set(vents.map(v=>v.n.map(x=>x.toFixed(4)).join(','))).size,8);
    assert.ok(F.close(Math.max(...stucco.map(v=>v.p[1])),9.92),'single central finial');
  });

  test('K5: sixteen curved outer sectors, one closed ring/medallion, deterministic seeded grain and one UV field',async()=>{
    F.requireMigration();
    const {drawNhakenFloor,FLOOR_PALETTE}=await F.production('js/lm/nhaken_floor.js');
    const c1=F.canvasRecorder(256),c2=F.canvasRecorder(256),c3=F.canvasRecorder(256);
    drawNhakenFloor(c1,256,1411);drawNhakenFloor(c2,256,1411);drawNhakenFloor(c3,256,1412);
    assert.deepEqual(c1.output,c2.output);assert.notDeepEqual(c1.output,c3.output);
    const tips=c1.paths.filter(p=>p.color===FLOOR_PALETTE.red&&p.points.length===68);
    assert.equal(tips.length,16,'sixteen outer red tip cells');
    assert.ok(tips.every(p=>p.points.length>=32),'curved boundary per sector');
    const radius=p=>Math.hypot(p[0]-128,p[1]-128);
    assert.ok(tips.every(p=>F.close(radius(p.points[0]),256*3.2/10.4*.942)&&radius(p.points[17])<radius(p.points[0])&&radius(p.points[34])<radius(p.points[17])),'sixteen pointed outer diamonds');
    assert.equal(c1.arcs.filter(p=>p.color===FLOOR_PALETTE.black&&F.close(p.b-p.a,2*Math.PI)).length,1);
    assert.equal(c1.arcs.filter(p=>p.color===FLOOR_PALETTE.red).length,1,'central medallion');
    const counts=new Set(c1.paths.map(p=>p.color));assert.ok(counts.has(FLOOR_PALETTE.grey)&&c1.arcs.some(p=>p.color===FLOOR_PALETTE.cream));
    assert.ok(new Set(c1.output.filter((_,i)=>i%4===0)).size>20,'nonzero seeded grain variance');
    const c=await F.buildFixture(),floor=F.buffers(c).find(b=>b.mk==='nhaken_floor'),v=F.localBuffer(c,floor).filter(v=>F.close(v.p[1],.54));
    assert.ok(v.every(v=>F.close(v.uv[0],(v.p[0]/10.4+.5)/2)&&F.close(v.uv[1],v.p[2]/10.4+.5)),'unbroken world-scale UVs in left atlas panel');
    const material=c.pend.builders[0].custom.get('nhaken_floor').m;
    assert.equal(material.map.image.width,c.k.hi?2048:1024);assert.equal(material.map.image.height,material.map.image.width/2);
    assert.equal(material.map.colorSpace,c.THREE.SRGBColorSpace);
    const cAgain=await F.buildFixture();assert.equal(cAgain.pend.builders[0].custom.get('nhaken_floor').m,material,'material/canvas cache');
  });

  test('K6/budgets: reuse setting, count every actual buffer/mesh and reject invalid or degenerate faces',async()=>{
    const c=await F.buildFixture(),{auditFaces}=await import('../tools/qa/mac/lm_face_census.mjs');
    let tris=0,calls=0;
    for(const b of F.buffers(c)) {
      const audit=auditFaces(b);tris+=audit.rawTris;calls++;
      assert.deepEqual(audit.validation.errors,[]);
      for(const [key,n] of Object.entries(audit.counts))if(key!=='aligned')assert.equal(n,0,key+' faces');
      assert.ok(b.u.every(Number.isFinite)&&b.c.every(Number.isFinite));
    }
    assert.ok(tris<=(c.k.hi?6000:2200));assert.ok(calls<=6);
    // Current all-module headroom is tighter than this module's own ceiling.
    assert.ok(tris<=(c.k.hi?3229:1284),'unchanged all-module ceiling');
    const stucco=F.localBuffer(c,F.buffers(c).find(b=>b.mk==='flat'));
    for(const x of [-6.7,6.7])assert.ok(stucco.filter(v=>F.close(v.p[1],3.45)&&Math.hypot(v.p[0]-x,v.p[2]-6.8)<.07).length>=4,'actual lamp stem geometry at each site edge');
    let actualTris=0,actualMeshes=0;
    for(const B of c.pend.builders)B.flush(c.scene,'lmp_nhaken');
    c.scene.traverse(o=>{if(o.isMesh){actualMeshes++;actualTris+=o.geometry.index.count/3;}});
    assert.equal(actualTris,tris);assert.equal(actualMeshes,calls,'including near/flat meshes');
    assert.equal(c.pend.plants.length,4);
    assert.equal(new Set(c.pend.plants.map(([,x,z])=>x+','+z)).size,4);
    assert.ok(c.pend.plants.every(([kind,x,z,o])=>kind==='cau'&&o.exact===1&&Math.hypot(x-475,z+153)<12));
    const trees=await F.production('js/trees.js'),treeScene=new c.THREE.Scene();
    for(const args of c.pend.plants)trees.plant(...args);
    const installed=trees.buildTrees(treeScene,{facade:false,groundHeight:()=>2,R:700});
    assert.equal(installed.recs.length,4,'actual installed palms, not just the plan');
    assert.ok(installed.recs.every(r=>r.sp===trees.SP.CAU));
    assert.equal(installed.stats().fix.dup,0);
    const vegetationTris=installed.recs.reduce((n,r)=>n+installed.kits[r.kit].tris,0);
    assert.ok(vegetationTris<=(c.k.hi?5000:2500),'installed vegetation ceiling');
    assert.ok(F.read('js/world.js').includes("fc(LM.nhaken[0], LM.nhaken[1], 12, 'nhaken')"));
    assert.ok(F.read('js/world.js').includes('const isKen = Math.hypot(cx0 - LM.nhaken[0]'));
    console.log('NHAKEN2_GEOMETRY '+JSON.stringify({tier:c.k.tier,tris,calls,extraInstalledVegetation:vegetationTris}));
  });
}
