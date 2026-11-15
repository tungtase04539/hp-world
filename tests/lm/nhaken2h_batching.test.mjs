await import('../net/register.mjs');
const {default:test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const F=await import('../../tools/qa/nhaken2/fixture.mjs');

if (!process.env.NHAKEN2H_CHILD) {
  for(const tier of [1,3])test(`NHAKEN2H production batching, soffits and night surfaces T${tier}`,()=>{
    const env={...process.env,HP_TIER:String(tier),NHAKEN2H_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:90000,maxBuffer:8<<20});
    assert.equal(r.status,0,r.stdout+r.stderr);
    process.stdout.write(r.stdout);
  });
} else {
  test('lenses fold into the local atlas without admitting or changing remote garden globes',async()=>{
    const c=await F.buildFixture(),T=c.THREE;
    for(const B of c.pend.builders)B.flush(c.scene,'lmp_nhaken');
    const meshes=c.scene.children.slice(),floor=meshes.find(m=>m.name==='lmp_nhaken_nhaken_floor'),lens=meshes.find(m=>m.name==='lmp_nhaken_nhaken_glow');
    const shared=new T.MeshLambertMaterial({emissive:0xffdd77});
    const remote=new T.Mesh(new T.SphereGeometry(.12,6,4),shared);
    remote.name='cb_garden_night_bulbs';remote.position.set(620,5,-340);c.scene.add(remote);
    remote.geometry.computeBoundingSphere();
    const original=remote.geometry.clone(),sphere=remote.geometry.boundingSphere.clone();
    floor.position.set(.5,.2,-.3);lens.position.set(-.25,.1,.4);c.scene.updateMatrixWorld(true);
    const a=floor.geometry.toNonIndexed(),b=lens.geometry.toNonIndexed(),positions=b.attributes.position;
    const expected=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(lens.matrixWorld));
    c.pavilion.default.bindNhakenSharedMaterials(meshes,{sharedMats:{lampGlow:shared}},c.scene);
    assert.ok(!meshes.includes(lens),'no private lens submission');
    assert.equal(c.scene.getObjectByName('lmp_nhaken_nhaken_glow'),undefined,'no duplicate lens left in the fallback scene');
    assert.equal(floor.geometry.attributes.position.count,a.attributes.position.count+b.attributes.position.count,'all floor/roof/lens triangles retained');
    const start=a.attributes.position.count;
    for(let i=0;i<positions.count;i++) {
      const actual=new T.Vector3().fromBufferAttribute(floor.geometry.attributes.position,start+i).applyMatrix4(floor.matrixWorld);
      assert.ok(actual.distanceTo(expected[i])<.0001,'world transform of each folded lens vertex');
    }
    for(const key of Object.keys(original.attributes))assert.deepEqual(remote.geometry.attributes[key].array,original.attributes[key].array,key+' of remote globe unchanged');
    assert.deepEqual(remote.geometry.index.array,original.index.array);
    assert.deepEqual(remote.geometry.boundingSphere,sphere,'remote culling bound unchanged');
    assert.equal(remote.material,shared);
    const {NHAKEN_SWATCH}=await F.production('js/lm/nhaken_materials.js');
    for(let i=start;i<floor.geometry.attributes.uv.count;i++) {
      assert.ok(Math.abs(floor.geometry.attributes.uv.getX(i)-NHAKEN_SWATCH.lens[0])<1e-7);
      assert.ok(Math.abs(floor.geometry.attributes.uv.getY(i)-NHAKEN_SWATCH.lens[1])<1e-7);
    }
    const localShader={fragmentShader:T.ShaderLib.lambert.fragmentShader};
    floor.material.onBeforeCompile(localShader);
    const hydrated=floor.material.clone();
    assert.equal(hydrated.userData.nhakenSoffit,true,'serialized marker survives without its callback');
    floor.material=hydrated;
    c.pavilion.default.bindNhakenSharedMaterials(meshes,{},c.scene);
    const workerShader={fragmentShader:T.ShaderLib.lambert.fragmentShader};
    hydrated.onBeforeCompile(workerShader);
    assert.equal(workerShader.fragmentShader,localShader.fragmentShader,'worker material gets the same sheltered ceiling contribution');
    assert.notEqual(workerShader.fragmentShader,T.ShaderLib.lambert.fragmentShader);
    let lights=0;c.scene.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0,'no Light objects added');
  });

  test('horizontal soffits, sixteen solid brackets, complete low-tier vent bays and readable atlas surfaces',async()=>{
    const c=await F.buildFixture(),D=c.pavilion.DIMENSIONS;
    const atlas=F.buffers(c).find(b=>b.mk==='nhaken_floor'),flat=F.buffers(c).find(b=>b.mk==='flat');
    const v=F.localBuffer(c,flat),a=F.localBuffer(c,atlas),all=v.concat(a);
    for(const eave of [D.lowerEave,D.upperEave]) {
      const soffit=all.filter(p=>F.close(p.p[1],eave-.13)&&p.n[1]<-.999);
      assert.ok(soffit.length>=24,'flat underside at each of the eight eaves');
      for(let i=0;i<8;i++) {
        const angle=Math.PI/8+i*Math.PI/4,radius=eave===D.lowerEave?D.columnRadius:D.drumRadius;
        assert.ok(v.some(p=>Math.hypot(p.p[0]-radius*Math.cos(angle),p.p[2]-radius*Math.sin(angle))<.13&&F.close(p.p[1],eave-.13-.46)),'stepped bracket at every roof hip');
      }
    }
    const vents=v.filter(p=>p.p[1]>=6.62-1e-5&&p.p[1]<=7.09+1e-5&&Math.max(...F.srgb(p.c))<65);
    assert.equal(vents.length,24*6,'all three recessed vents on every drum face at T1 and T3');
    assert.ok(D.upperPeak===10.5&&D.finialTop===10.86,'upper tile band refit with the horizontal soffit');
    const {NHAKEN_SWATCH}=await F.production('js/lm/nhaken_materials.js');
    for(const role of ['shaft','trim']) {
      const [u,w]=NHAKEN_SWATCH[role],rows=a.filter(p=>F.close(p.uv[0],u)&&F.close(p.uv[1],w));
      assert.ok(rows.length>=72,role+' has real geometry in the existing atlas submission');
      assert.ok(c.world.facadeMats.includes(c.pend.builders[0].custom.get('nhaken_floor').m));
    }
    const tris=F.buffers(c).reduce((n,b)=>n+b.i.length/3,0);
    assert.ok(tris<=(c.k.hi?6000:2200),'unchanged owner per-module ceiling');
    const {auditFaces}=await import('../../tools/qa/mac/lm_face_census.mjs');
    for(const b of F.buffers(c)) {
      const audit=auditFaces(b);assert.deepEqual(audit.validation.errors,[]);
      for(const [key,n]of Object.entries(audit.counts))if(key!=='aligned')assert.equal(n,0,key);
    }
    console.log('NHAKEN2H_GEOMETRY '+JSON.stringify({tier:c.k.tier,tris,vents:24,brackets:16}));
  });

  test('the real discovery host omits exactly the three prebuilt meshes and retains OFF, other signs, labels and ground tracking',async()=>{
    const c=await F.buildFixture(),T=c.THREE,source=F.read('js/landmarks.js');
    const start=source.indexOf('export function buildLandmarkSigns('),end=source.indexOf('// Run with the minimap',start);
    assert.ok(start>=0&&end>start);
    for(const mode of ['initial','late','off']) {
      const enabled=mode!=='off';
      const entries=['nhaken','opera','doson'].map((id,i)=>({id,x:i*10,z:0,name:{vi:id,en:id}})),callbacks=[];
      const host=Function('THREE','LANDMARKS','tx','onLangChange',source.slice(start,end).replace('export function','return function'))
        (T,entries,t=>t.vi,callback=>callbacks.push(callback));
      const scene=new T.Scene(),ground=new T.Mesh(new T.PlaneGeometry(100,100));
      ground.name='ground';ground.rotation.x=-Math.PI/2;ground.position.y=2;scene.add(ground);scene.updateMatrixWorld(true);
      const world={groundHeight:()=>2,farHideList:[],updaters:[],makeTextSprite:()=>new T.Sprite(new T.SpriteMaterial({map:new T.Texture()})),
        lmProc:{built:mode==='initial'?{nhaken:c.info}:{},planned:mode==='late'?{nhaken:{info:c.info}}:{},signMove:enabled?c.info.signMove:{}}};
      const signs=host(scene,world);
      const solids=scene.children.filter(o=>o.isMesh&&o!==ground);
      assert.equal(solids.length,enabled?6:9,'only nhaken prebuilt frame is omitted');
      assert.equal(world.farHideList.length,solids.length,'all remaining late frames retain distance hiding');
      assert.equal(signs.length,3);assert.ok(signs.every(s=>s.sprite.parent===scene&&s.lm===entries.find(l=>l.id===s.lm.id)),'discovery identity and labels preserved');
      if(enabled)assert.deepEqual([entries[0].x,entries[0].z],c.info.signMove.nhaken);
      ground.visible=false;for(const update of world.updaters)update();
      for(const change of callbacks)change();
      assert.equal(scene.children.filter(o=>o.isSprite).length,3,'language refresh retains one label per sign');
    }
  });
}
