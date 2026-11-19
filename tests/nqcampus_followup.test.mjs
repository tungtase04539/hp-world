await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const {createHash}=await import('node:crypto');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCAMPUS_FU_CHILD!=='1'){
  for(const tier of [1,3])test('NQCAMPUS3FU emitted follow-up T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS_FU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:120000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await probe.buildTarget(),T=built.k.THREE;
  const materials=await import(new URL('../js/lm/thptnq_campus_materials.js',new URL('file://'+built.root+'/tests/')));
  const hit=(feature,origin,direction)=>{
    const p=built.site.toWorld(origin[0],origin[2]);
    const ray=new T.Ray(new T.Vector3(p.x,built.k.F.y0+origin[1],p.z),new T.Vector3(...direction).normalize());
    return probe.triangles(built,feature).some(t=>ray.intersectTriangle(...t.map(p=>new T.Vector3(...p)),false,new T.Vector3()));
  };
  test('N083 fixed 38 m shed retains the required D8 rear strip',async()=>{
    const P=built.info.layout.footprints.N1,edges=P.map((p,i)=>Math.hypot(p[0]-P[(i+1)%4][0],p[1]-P[(i+1)%4][1]));assert.ok(Math.max(...edges)>38&&Math.min(...edges)>=2.9);
    const {distance}=await import('../tools/qa/nqcampus/layout_probe.mjs');const D=built.info.layout.footprints.D8;const clearance=Math.min(...[D[2],D[3]].map(p=>distance(p,P[2],P[3])));assert.ok(clearance>=4,'D8 back to fixed N1 front '+clearance);
  });

  test('N081 drum remains free beside three enclosed, walkable stair flights',()=>{
    const drum=probe.featureOf(built,'drum')[0];assert.equal(probe.featureOf(built,'drum').length,1);assert.ok(probe.triangles(built,drum).length>10);
    for(const id of ['S2','S8','S9']){const shell=built.info.campus.features.find(f=>f.id===id+'_shell');assert.ok(shell&&probe.triangles(built,shell).length>=12);for(const flight of built.info.campus.stairs.filter(s=>s.id.startsWith(id+'_'))){const p=flight.poly.reduce((a,p)=>a.map((v,i)=>v+p[i]/4),[0,0]),origin=new T.Vector3(p[0],2+(flight.y0+flight.y1)/2-.4,p[1]),ray=new T.Ray(origin,new T.Vector3(0,1,0));assert.ok(probe.triangles(built,shell).some(t=>ray.intersectTriangle(...t.map(p=>new T.Vector3(...p)),false,new T.Vector3())),'real stair soffit '+flight.id);}}
    probe.accessGate(built);
  });

  test('upper bays have shaded cream soffits; the compact clock render has no fine stucco grain',()=>{
    assert.ok(materials.CAMPUS_COLOURS.soffit,'upper bays need a shaded cream swatch');
    const uv=materials.campusColourUV('soffit');
    for(const f of probe.featureOf(built,'inward').filter(f=>f.id!=='D6')){
      const hasSoffit=f.ranges.some(r=>{
        const b=built.buffers.get(r.key);
        return r.key==='sign_thptnq|core'&&b.i.slice(r.start,r.start+r.count).some(i=>Math.abs(b.u[i*2]-uv[0])<1e-8&&Math.abs(b.u[i*2+1]-uv[1])<1e-8&&b.n[i*3+1]<-.9);
      });assert.ok(hasSoffit,f.id+' upper shaded cream underside');
    }
    const clock=probe.featureOf(built,'clock')[0],box=probe.bounds(built,clock);
    assert.ok(box.max[0]-box.min[0]<=8.9,'owner 16/11: wider 8.55 m clock verge with real depth');
    assert.ok(!clock.ranges.some(r=>r.key.startsWith('stucco|')),'campus render uses constant atlas texels; shared street stucco stays independent');
  });
  test('approved gate name and street artwork stay pinned; campus paint cannot touch their texels',()=>{
    const source=probe.readTarget('js/lm/thptnq.js'),a=source.indexOf('  const W = lite ? 512'),b=source.indexOf('  paintCampusAtlas(g, W);',a);
    assert.ok(a>=0&&b>a);
    const prefix=source.slice(a,b);
    assert.match(prefix,/getContext\('2d', \{ willReadFrequently: true \}\)/);
    // Normalize backing-store selection; include the approved gate-name call.
    const originalPrefix=prefix.replace("  // Match the worker's canvas backing in the main-thread fallback as well.\n",'').replace("getContext('2d', { willReadFrequently: true })","getContext('2d')");
    assert.equal(createHash('sha256').update(originalPrefix).digest('hex'),'46db8aa8c9720865685bbe80c5082604d1777d1ad22a3a227aa67a237905d25b'); // NQGATE1 owner decision 3: main name now uses the approved three-line UiText painter.
    const stack=[];let clipped=false,clipRect;
    const ctx=new Proxy({save(){stack.push(clipped);},restore(){clipped=stack.pop();},rect(...args){clipRect=args;},clip(){assert.deepEqual(clipRect,[0,513,512,1023]);clipped=true;}},{get(t,k){if(k in t)return t[k];return (...args)=>{if(['fill','stroke','fillRect','strokeRect','clearRect'].includes(k))assert.ok(clipped,'unclipped '+k+' may overwrite original street texels');};},set(t,k,v){t[k]=v;return true;}});
    materials.paintCampusAtlas(ctx,512);assert.equal(stack.length,0);assert.equal(clipped,false);
    const B=built.pend.builders.find(B=>B.custom.has('sign_thptnq'));
    // NQFINAL Stage 1(a): close the inward view through closed window cards.
    assert.equal(B.custom.get('nq_louvres').m.side,T.DoubleSide);
    const atlas=B.custom.get('sign_thptnq').m;assert.equal(atlas.map.image.height,3*atlas.map.image.width);
    assert.equal(atlas.shadowSide,T.BackSide,'local self-shadow acne fix');
    const copy=atlas.clone();copy.map=null;copy.emissiveMap=null;
    const hydrated=new T.MaterialLoader().parse(copy.toJSON());
    assert.equal(hydrated.shadowSide,atlas.shadowSide);copy.dispose();hydrated.dispose();
    const night=atlas.emissiveMap.image.nqPaintOps;
    assert.ok(night.some(o=>o.method==='fillRect'&&o.fillStyle==='#ffe1a4'&&o.args[1]>2*atlas.map.image.width),'large warm window island is separate from green diffuse slats');
    assert.ok(night.some(o=>o.method==='fillRect'&&o.fillStyle==='#000000'&&o.args[0]===0&&o.args[1]===0&&o.args[2]===atlas.map.image.width&&o.args[3]===atlas.map.image.width),'street receives zero added emission');
  });
}
