await import('./net/register.mjs');
// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCAMPUS_TEST_CHILD!=='1'){
  for(const tier of [1,3])test('NQCAMPUS A1 emitted geometry T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS_TEST_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:180000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await probe.buildTarget();
  test('Provides campusPlan export is asserted before importing the new module',async()=>{
    const source=probe.readTarget('js/lm/thptnq_campus.js');assert.match(source,/export function campusPlan\b/,'missing campusPlan: yard/clock/drum replacement');
    const mod=await import(new URL('../js/lm/thptnq_campus.js',new URL('file://'+built.root+'/tests/')));assert.equal(typeof mod.campusPlan,'function');
    assert.deepEqual(built.info.campus.yard,mod.campusPlan().yard,'production build uses the provided plan');
  });
  test('C1-C10 emitted buffers, actual calls, yard, single pole, clock, stairs, drum and planters',()=>console.log('NQCAMPUS_GEOMETRY '+JSON.stringify(probe.geometryGate(built))));
  test('NQCAMPUS3 rejection regression: emitted two-storey clock wall, red pitched hip roof and gable at or below its ridge',()=>{
    const wall=built.info.campus.features.find(f=>f.id==='D6');assert.equal(wall.storeys,2);assert.equal(wall.bays,9);
    assert.ok(Math.abs(probe.bounds(built,wall).max[1]-10.4)<.05,'surveyed two-storey eave');
    const roof=probe.featureOf(built,'clock-roof');assert.equal(roof.length,1);const rb=probe.bounds(built,roof[0]),gable=probe.bounds(built,probe.featureOf(built,'clock')[0]);
    assert.ok(rb.max[1]-rb.min[1]>2);assert.ok(gable.max[1]>=rb.max[1]-.6&&gable.max[1]<=rb.max[1]);
    const slopes=[];for(const r of roof[0].ranges)if(r.key.startsWith('tileFR|')){const b=built.buffers.get(r.key);for(let j=r.start;j<r.start+r.count;j+=3){const ids=b.i.slice(j,j+3),n=b.n.slice(ids[0]*3,ids[0]*3+3),c=b.c.slice(ids[0]*3,ids[0]*3+3);assert.ok(n[1]>.5&&n[1]<.999);assert.ok(c[0]>c[1]&&c[1]>c[2]);slopes.push(n);}}
    assert.ok(slopes.length>=6);assert.equal(new Set(slopes.map(n=>n.map(v=>v.toFixed(3)).join(','))).size,4,'two slopes and both hips');
    for(const f of probe.featureOf(built,'landing'))assert.ok(probe.bounds(built,f).max[1]<=4.2,'open stair landings');
  });

  test('C2 C3 C8 installed vegetation is measured after the real tree installer',async()=>{
    assert.ok(built.info.campus,'missing campus installed plants');console.log('NQCAMPUS_PLANTS '+JSON.stringify(await probe.installedInventory(built)));
  });
  test('Fix F: installed whole-school cap includes restored T1 furniture and all fifteen trees',async()=>{
    assert.ok(built.info.campus,'missing walkable school');
    assert.equal(probe.featureOf(built,'classroom').length,1,'furniture must be restored at both tiers');
    assert.equal(built.info.campus.classroom.deferred,undefined);
    const room=probe.featureOf(built,'classroom')[0];
    // NQROOMS3 owner 20/11: L1 uses P11's shared room-space fan layers.
    const shared=built.info.campus.features.find(f=>f.id==='room_space_P11');
    assert.deepEqual(room.ranges,shared.ranges);assert.equal(room.fans,6);
    const ink=built.pend.builders[0].custom.get('nq_opening_frames').m.map.image.nqPaintOps;
    assert.ok(ink.some(o=>o.method==='fillRect'&&o.fillStyle==='#cbd0bc'&&o.args[2]===31&&o.args[3]===2),'authored fan blades survive in the shared atlas');
    const installed=await probe.installedInventory(built);
    assert.equal(installed.rows.length,15);
    // INTEG2 final (with NQWIN2): caps = measured totals + 150 (T0/T1) and + 500 (T2/T3); see tests/nqcampus4c_detail.
    assert.ok(installed.schoolTriangles<=[15870,15870,36145,36145][built.k.tier],JSON.stringify(installed));
  });
  test('Fix F: eave braces, raised bed lips and closed shed survive v2b',()=>{
    const braces=probe.featureOf(built,'eave-braces');assert.equal(braces.length,1);assert.ok(probe.bounds(built,braces[0]).max[1]<=10.4);
    for(const f of probe.featureOf(built,'bed')){const b=probe.bounds(built,f);assert.ok(Math.abs(b.max[1]-.4)<.001);const lip=probe.triangles(built,f).filter(t=>t.every(p=>Math.abs(p[1]-2-.4)<.001));assert.ok(lip.length>=8);for(const t of lip){const a=t[1].map((v,i)=>v-t[0][i]),d=t[2].map((v,i)=>v-t[0][i]);assert.ok(a[2]*d[0]-a[0]*d[2]>0);}}
    const roof=built.info.campus.features.find(f=>f.id==='N1_roof'),ns=probe.triangles(built,roof).map(t=>{const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);return a[2]*b[0]-a[0]*b[2];});assert.ok(ns.some(n=>n>.01)&&ns.some(n=>n<-.01),'shed roof is closed above and below');assert.equal(built.info.campus.clock.y,10.5);
  });

  test('C1 authored interlocking paving and metric court contain no photographic pixels',()=>{
    const source=probe.readTarget('js/lm/thptnq_campus_materials.js');assert.ok(built.paintOps.some(o=>o.method==='arc'&&o.args[2]===.11));assert.deepEqual(built.atlasSize,built.k.tier<=1?[512,1536]:[1024,3072]);assert.doesNotMatch(source.replace('m.e.drawImage(m.g.canvas,','m.e.copyAuthoredCanvas(').replace('m.e.drawImage(g.canvas,','m.e.copyAuthoredCanvas('),/drawImage|fetch\(|\.jpe?g|Image\(/); // NQROOMS3: allow the second exact copy from the locally authored room canvas, never external photos.
    const B=built.pend.builders[0],paving=B.custom.get('nq_paving').m;assert.equal(paving.map.wrapS,built.k.THREE.RepeatWrapping);assert.equal(paving.map.wrapT,built.k.THREE.RepeatWrapping);
    const court=built.info.campus.yard.court;assert.equal(court.width,14.68);assert.equal(court.length,27.06);assert.equal(court.lineWidth,.05);assert.ok(built.info.campus.features.some(f=>f.id==='K1'&&f.lineWidth===.05));
  });

  test('courtyard night fill and outward shutter culling survive the worker material codec',()=>{
    assert.ok(built.info.campus,'missing courtyard atlas on the pinned base');
    const B=built.pend.builders.find(B=>B.custom.has('sign_thptnq'));
    const atlas=B.custom.get('sign_thptnq').m,shutter=B.custom.get('nq_louvres').m;
    assert.ok(built.k.world.facadeMats.includes(atlas),'night material registered in each build world');
    assert.equal(atlas.emissiveIntensity,0,'the daylight atlas starts unlit');
    assert.ok(atlas.emissive.r>0&&atlas.emissive.r<=.3);
    assert.equal(atlas.emissiveMap.image.width,atlas.map.image.width);
    assert.equal(atlas.emissiveMap.image.height,atlas.map.image.height);
    const paints=atlas.emissiveMap.image.nqPaintOps;
    assert.ok(paints.some(o=>o.method==='fillRect'&&o.args[0]===0&&o.args[1]===0&&o.args[2]===atlas.map.image.width&&o.args[3]===atlas.map.image.width),'old street page is masked');
    for(const source of [atlas,shutter]){
      const copy=source.clone();copy.map=null;copy.emissiveMap=null;
      const hydrated=new built.k.THREE.MaterialLoader().parse(copy.toJSON());
      assert.equal(hydrated.side,source.side);
      assert.equal(hydrated.emissiveIntensity,source.emissiveIntensity);
      assert.equal(hydrated.emissive.getHex(),source.emissive.getHex());
      copy.dispose();hydrated.dispose();
    }
    // NQFINAL Stage 1(a): a closed card must also stop inward views (N057).
    assert.equal(shutter.side,built.k.THREE.DoubleSide,'closed shutter backs remain visible after hydration');
  });
  test('A1 duplicate emitted pole and removed planter mutations are rejected',()=>{
    assert.ok(built.info.campus,'missing clock/drum/campus mutations target');
    const pole=probe.featureOf(built,'pole')[0],r=pole.ranges[0],b=built.buffers.get(r.key),n=b.i.length;
    const owner=built.pend.builders.find(B=>B.bufs.get(r.key)===b);
    const rejected=(kind,pattern)=>error=>{assert.match(error.message,pattern);console.log('NQCAMPUS_MUTATION '+JSON.stringify({tier:built.k.tier,kind,error:error.message}));return true;};
    b.i.push(...b.i.slice(r.start,r.start+r.count));owner.tris+=r.count/3;assert.throws(()=>probe.geometryGate(built),rejected('duplicate-pole',/duplicate|triangles/));b.i.length=n;owner.tris-=r.count/3;
    const planter=probe.featureOf(built,'front-planter')[0],changes=[];
    for(const r of planter.ranges){const b=built.buffers.get(r.key),old=b.i.slice(r.start,r.start+r.count);changes.push([b,r,old]);for(let i=r.start;i<r.start+r.count;i++)b.i[i]=old[0];}
    assert.throws(()=>probe.geometryGate(built),rejected('removed-planter',/planter|nondegenerate/));
    for(const [b,r,old]of changes)b.i.splice(r.start,r.count,...old);
    probe.geometryGate(built);
  });
}

// NQFENCE1 item 5: retain the 53-triangle T1 headroom; boundary delta is exactly +549.
// Shared campus/global exact totals are deliberately left for the integrator.

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
