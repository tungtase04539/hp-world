await import('./net/register.mjs');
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
  test('NQCAMPUS3 rejection regression: emitted two-storey clock wall, red pitched hip roof and gable above its ridge',()=>{
    assert.ok(built.info.campus,'missing courtyard yard/clock/drum replacement on the pinned base');
    const north=probe.featureOf(built,'inward').find(f=>f.id==='west');
    assert.ok(north,'missing emitted clock elevation');
    assert.equal(north.floors,2);
    const wall=probe.bounds(built,north);
    assert.ok(Math.abs(wall.max[1]-9.4)<.05,'the actual inward wall stops at the two-storey eave');
    const roof=probe.featureOf(built,'clock-roof');assert.equal(roof.length,1,'one replacement hip roof');
    const roofBounds=probe.bounds(built,roof[0]),gable=probe.bounds(built,probe.featureOf(built,'clock')[0]);
    assert.ok(roofBounds.max[1]-roofBounds.min[1]>2,'the emitted roof has real rise, not a flat cap');
    assert.ok(gable.max[1]>roofBounds.max[1]+.3,'clock gable rises above the real ridge');
    const slopes=[];
    for(const r of roof[0].ranges){
      if(!r.key.startsWith('tileFR|'))continue;
      const b=built.buffers.get(r.key);
      for(let j=r.start;j<r.start+r.count;j+=3){
        const ids=b.i.slice(j,j+3),ps=ids.map(i=>b.p.slice(i*3,i*3+3));
        assert.ok(ps.some(p=>Math.abs(p[1]-ps[0][1])>.1),'every tile face is sloped');
        const n=b.n.slice(ids[0]*3,ids[0]*3+3),c=b.c.slice(ids[0]*3,ids[0]*3+3);
        assert.ok(n[1]>.5&&n[1]<.999,'upward pitched tile normal');
        assert.ok(c[0]>c[1]&&c[1]>c[2],'actual red tile vertex colour');
        slopes.push(n);
      }
    }
    assert.equal(slopes.length,6,'two long slopes and two hip ends');
    assert.ok(slopes.some(a=>slopes.some(b=>a[0]*b[0]+a[2]*b[2]<-.01)),'opposing roof slopes');
    const landing=probe.featureOf(built,'landing')[0];
    assert.ok(probe.bounds(built,landing).max[1]<=5.44,'landing has a metre-high open railing, not a tall solid iron sheet');
  });
  test('C2 C3 C8 installed vegetation is measured after the real tree installer',async()=>{
    assert.ok(built.info.campus,'missing campus installed plants');console.log('NQCAMPUS_PLANTS '+JSON.stringify(await probe.installedInventory(built)));
  });
  test('Fix F: installed whole-school cap includes restored T1 furniture and all eight trees',async()=>{
    assert.ok(built.info.campus,'missing walkable school');
    assert.equal(probe.featureOf(built,'classroom').length,1,'furniture must be restored at both tiers');
    assert.equal(built.info.campus.classroom.deferred,undefined);
    const room=probe.featureOf(built,'classroom')[0];
    const undersides=probe.triangles(built,room).filter(t=>t.every(p=>p[1]-built.k.F.y0>3&&p[1]-built.k.F.y0<3.5)).filter(t=>{
      const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);return a[2]*b[0]-a[0]*b[2]<-.01;
    });
    assert.ok(undersides.length>=6,'three ceiling fan blades remain visible from below');
    const installed=await probe.installedInventory(built);
    assert.equal(installed.rows.length,8);
    assert.ok(installed.installedTotal<=(built.k.tier<=1?9000:25000),JSON.stringify(installed));
  });
  test('Fix F: gable braces stay below the eave and both raised beds face N065',()=>{
    const braces=probe.featureOf(built,'eave-braces');assert.equal(braces.length,1);
    assert.ok(probe.bounds(built,braces[0]).max[1]<=built.info.campus.clock.eave,'no projecting fork above eave');
    for(const f of probe.featureOf(built,'bed')){
      const b=probe.bounds(built,f);assert.ok(b.min[0]>19.5,'bed lies in front of frozen N065 eye');
      assert.ok(b.max[0]-b.min[0]>=4);assert.ok(Math.abs(b.max[1]-.4)<.001);
      const lip=probe.triangles(built,f).filter(t=>t.every(p=>Math.abs(p[1]-built.k.F.y0-.4)<.001));
      assert.ok(lip.length>=8,'ochre top ring has emitted area');
      for(const t of lip){const a=t[1].map((v,i)=>v-t[0][i]),d=t[2].map((v,i)=>v-t[0][i]);assert.ok(a[2]*d[0]-a[0]*d[2]>0,'curb top lip faces the camera above it');}
    }
    const shedFeature=probe.featureOf(built,'shed')[0],shed=probe.bounds(built,shedFeature);
    const roofNormals=probe.triangles(built,shedFeature).filter(t=>t.every(p=>p[1]-built.k.F.y0>2.5)).map(t=>{
      const a=t[1].map((v,i)=>v-t[0][i]),b=t[2].map((v,i)=>v-t[0][i]);return a[2]*b[0]-a[0]*b[2];
    });
    assert.ok(roofNormals.some(n=>n>.01)&&roofNormals.some(n=>n<-.01),'roof is closed above and below');
    const arcade=probe.bounds(built,probe.featureOf(built,'inward').find(f=>f.id==='west'));
    assert.ok(arcade.min[0]-shed.max[0]>=2,'shed and footings clear the emitted rear arcade by two metres');
    assert.ok(built.info.campus.clock.y<11.5,'two-storey west clock stays at its measured gable height');
  });
  test('C1 canvas has two authored tile motifs and a .05 m court without photographic pixels',()=>{
    const source=probe.readTarget('js/lm/thptnq_campus_materials.js');assert.match(source,/paintCampusAtlas\b/,'missing patterned yard');
    assert.ok(built.paintOps.some(o=>o.method==='strokeRect'&&Math.abs(o.args[2]-.3)<1e-6&&Math.abs(o.args[3]-.3)<1e-6),'production square tile motif');
    assert.ok(built.paintOps.some(o=>o.method==='arc'&&o.args[2]===.11),'production circular ribbon tile motif');
    assert.ok(built.paintOps.some(o=>o.method==='strokeRect'&&o.args[2]===28&&o.args[3]===15&&o.width===.05),'production metric court painting');
    assert.deepEqual(built.atlasSize,built.k.tier<=1?[512,1536]:[1024,3072]);
    assert.doesNotMatch(source,/drawImage|fetch\(|\.jpe?g|Image\(/);
    const court=built.info.campus.yard.court,yard=built.info.campus.yard;
    assert.ok(built.paintOps.some(o=>o.method==='strokeRect'&&o.args[2]===28&&o.args[3]===15&&Math.abs(o.args[0]-(court.u0-yard.u0))<1e-6&&Math.abs(o.args[1]-(court.v0-yard.v0))<1e-6),'painted court uses the measured unobstructed footprint');
    for(const bed of probe.featureOf(built,'bed'))assert.ok(probe.bounds(built,bed).min[2]>=court.v0+court.width+1.2,'raised beds stay clear of the court');
    const pole=built.site.toSide(built.site.SITE.flagpole.x,built.site.SITE.flagpole.z);
    assert.ok(pole.u-.85>court.u0+court.length,'west pole stays clear of the court');
    assert.ok(court.u0>=yard.u0&&court.u0+court.length<=yard.u1&&court.v0>=yard.v0&&court.v0+court.width<=yard.v1);
    assert.ok(built.info.campus.yard.court.lineWidth>=.03&&built.info.campus.yard.court.lineWidth<=.08);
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
    assert.equal(shutter.side,built.k.THREE.FrontSide,'inward shutter backs remain culled after hydration');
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
