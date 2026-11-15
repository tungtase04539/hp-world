await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const F=await import('../tools/qa/centralstrip/fixture.mjs');

if(!process.env.CENTRALSTRIPFFU_CHILD){
  for(const tier of [0,1,2,3])test('CENTRALSTRIPFFU actual production details T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),CENTRALSTRIPFFU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:90000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  });
}else{
  const f=await F.environment();
  const colored=(part,hex)=>{
    const {geometry:g}=part.mesh,c=g.attributes.color,I=g.index.array,target=new f.T.Color(hex),points=[];
    for(let i=part.span.start;i<part.span.start+part.span.count;i++){
      const j=I[i];if([target.r,target.g,target.b].every((v,k)=>Math.abs(c.array[j*3+k]-v)<1e-6))points.push(part.points[i-part.span.start]);
    }return points;
  };
  test('all twelve pump parts have a recessed display, separate nozzle/hose and a wider base',()=>{
    const pumps=F.parts(f,'fuel_pump');assert.equal(pumps.length,12);
    for(const p of pumps){
      const screen=colored(p,0xb9d9cf),hose=colored(p,0x161d22),base=colored(p,0x6b706f);
      assert.ok(screen.length>=6,'a real contrasting display surface is required in each pump');
      const sb=F.bounds(screen);assert.ok(sb.size[1]>=.12&&sb.size[2]>=.30);
      assert.ok(hose.length>=48,'nozzle and curved hose need real geometry');
      const bb=F.bounds(base);assert.ok(bb.size[0]>=.85&&bb.size[2]>=.90&&bb.size[1]>=.09,'base projects beyond the pump body');
    }
  });
  test('registered fuel sign has a 12:1 texture matching its actual 12:1 quad',()=>{
    const [p]=F.parts(f,'fuel_sign'),b=F.bounds(p.points),im=p.mesh.material.map.image;
    assert.equal(im.width/im.height,12,'avoid the old 8:1 canvas stretched onto a 12:1 quad');
    assert.ok(im.height>=128);assert.ok(Math.abs(b.size[2]/b.size[1]-12)<1e-5);
  });
  test('N018 side frontage and N014 varied verge edge exist without closing either driveway',()=>{
    assert.equal(F.parts(f,'fuel_frontage').length,1,'the north end needs a built frontage');
    assert.ok(F.parts(f,'fuel_verge_edge').length>=2,'separate kerb runs leave both entrances open');
    for(const z of [20.1,50.1])for(let x=207.5;x<=220;x+=.25)for(let iz=0;iz<=20;iz++)assert.ok(F.capsuleFree(f.colliders,x,z-2+iz*.2));
    for(let z=13.3;z<=16.9;z+=.2)assert.equal(F.capsuleFree(f.colliders,214.15,z),false,'shortened office wall must not have gaps between colliders');
    assert.ok(f.info.environment.triangles<=(+process.env.HP_TIER<=1?6000:14000));
    for(const m of f.scene.children)assert.deepEqual(F.badGeometry(f.T,m.geometry),{nan:0,badNormals:0,degenerate:0});
  });
  test('N155 forecourt replaces the terrain top at the same height with no extra layer or lost area',()=>{
    const scene=new f.T.Scene(),floor=new f.T.Mesh(new f.T.PlaneGeometry(6,6).rotateX(-Math.PI/2).translate(-272,2,180),new f.T.MeshLambertMaterial());floor.name='ground_lake';scene.add(floor);
    const report=f.mod.buildCentralStrip(scene,{world:{},groundHeightNoDeck:()=>2,addCollider(){}}),paving=scene.getObjectByName('centralstrip_forecourt');
    assert.ok(paving&&report.forecourt.triangles>0,'the actual landuse top is replaced');
    let area=0;
    for(const m of [floor,paving]){
      const g=m.geometry,P=g.attributes.position,I=g.index?.array||Array.from({length:P.count},(_,i)=>i);
      for(let i=0;i<P.count;i++)assert.ok(Math.abs(P.getY(i)-2)<1e-5,'same supported height');
      for(let i=0;i<I.length;i+=3){const [a,b,c]=[0,1,2].map(j=>new f.T.Vector3().fromBufferAttribute(P,I[i+j]));area+=new f.T.Vector3().subVectors(b,a).cross(new f.T.Vector3().subVectors(c,a)).length()/2;}
    }
    assert.ok(Math.abs(area-36)<1e-5,'partition retains exactly the source area');
  });
  test('installed exhibition cloth is raised with connected poles, once, without losing any faces',async()=>{
    const c=await F.landmarks(),q=c.trienlam,scene=new c.T.Scene();
    const meshes=q.pend.builders.flatMap(B=>B.flush(scene,'lmp_trienlam').meshes);
    const red=new c.T.Color(0xbc242a),points=()=>meshes.flatMap(m=>{
      const P=m.geometry.attributes.position,C=m.geometry.attributes.color;if(!C)return [];
      return Array.from({length:P.count},(_,i)=>i).filter(i=>[red.r,red.g,red.b].every((v,k)=>Math.abs(C.array[i*3+k]-v)<1e-6)).map(i=>P.getY(i));
    });
    const before=points(),count=meshes.reduce((n,m)=>n+m.geometry.index.count,0),world={lmProc:{planned:{trienlam:{frame:q.k.F}},done:Promise.resolve()}};
    const report=f.mod.buildCentralStrip(scene,{world,groundHeightNoDeck:()=>2,addCollider(){}});
    await world.lmProc.done;
    const after=points();assert.equal(after.length,before.length);assert.ok(Math.min(...after)>=Math.min(...before)+.9,'cloth is lifted clear of the former roofline');
    assert.equal(meshes.reduce((n,m)=>n+m.geometry.index.count,0),count,'all original triangles survive');
    assert.equal(report.flags.adjusted,10);
    const g=meshes.find(m=>m.userData.centralstripFlags);assert.ok(g,'actual mesh carries the placement receipt');
    const stable=Array.from(g.geometry.attributes.position.array);
    scene.remove(g);scene.add(g);assert.deepEqual(Array.from(g.geometry.attributes.position.array),stable,'republication must not raise a shared geometry twice');
  });
  test('the same flag layout reaches deferred worker publication before completion',async()=>{
    const c=await F.landmarks(),q=c.trienlam,scene=new c.T.Scene();let finish;
    const done=new Promise(resolve=>{finish=resolve;}),world={lmProc:{planned:{trienlam:{frame:q.k.F}},done}};
    const report=f.mod.buildCentralStrip(scene,{world,groundHeightNoDeck:()=>2,addCollider(){}});
    assert.equal(report.flags.adjusted,0,'no flag meshes have been published yet');
    const meshes=q.pend.builders.flatMap(B=>B.flush(scene,'lmp_trienlam').meshes);
    assert.equal(report.flags.adjusted,10,'late meshes receive all ten placements');
    const g=meshes.find(m=>m.userData.centralstripFlags);assert.ok(g);
    const stable=Array.from(g.geometry.attributes.position.array);
    scene.remove(g);scene.add(g);assert.deepEqual(Array.from(g.geometry.attributes.position.array),stable);
    assert.equal(report.flags.adjusted,10);finish();await done;
  });
}

test('flag raster diagnostic rejects offscreen cloth, occlusion and red pixels outside the triangles',async()=>{
  const {flagVisibility}=await import('../tools/qa/centralstrip/flag_visibility.mjs');
  const data=new Uint8Array(32*32*4);for(let i=0;i<data.length;i+=4)data.set([180,20,20,255],i);
  const flags=Array.from({length:10},(_,id)=>({id,triangles:[[[1,1],[10,1],[1,10]]]}));
  assert.equal(flagVisibility({width:32,height:32,data},flags).visible,10);
  const off=flags.map(f=>({...f,triangles:[[[40,40],[45,40],[40,45]]]}));
  assert.equal(flagVisibility({width:32,height:32,data},off).visible,0);
  data.fill(0);for(let y=15;y<32;y++)for(let x=15;x<32;x++)data.set([180,20,20,255],(y*32+x)*4);
  assert.equal(flagVisibility({width:32,height:32,data},flags).visible,0);
});
