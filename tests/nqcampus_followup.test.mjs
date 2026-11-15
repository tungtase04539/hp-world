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
  test('N083 corrugated shed presents its long edge across the unchanged rear view',()=>{
    const shed=probe.bounds(built,probe.featureOf(built,'shed')[0]);
    const width=shed.max[0]-shed.min[0],depth=shed.max[2]-shed.min[2];
    assert.ok(width>=7&&width>2.5*depth,JSON.stringify({width,depth}));
    const arcade=probe.bounds(built,probe.featureOf(built,'inward').find(f=>f.id==='west'));
    assert.ok(arcade.min[0]-shed.max[0]>=2,'keep the same two-metre rear arcade clearance');
  });
  test('N081 drum sits in the mid-landing alcove; stair undersides and back wall are rendered',()=>{
    const drum=probe.featureOf(built,'drum')[0],box=probe.bounds(built,drum),shell=probe.featureOf(built,'stair-shell')[0];
    assert.ok(box.min[2]>=11.9&&box.max[2]<=13.5,'drum stands under the landing, behind the flight');
    assert.ok(hit(shell,[drum.u,1.6,drum.v],[0,1,0]),'closed landing underside above the drum');
    assert.ok(hit(shell,[56.8,1,15.5],[0,1,0]),'first flight has a real soffit');
    assert.ok(hit(shell,[58.9,1,16.5],[0,1,0]),'return flight has a real soffit');
    const a=built.site.toWorld(58.2,11.9),b=built.site.toWorld(58.2,12.6);
    assert.ok(hit(shell,[58.2,1.2,12.6],[a.x-b.x,0,a.z-b.z]),'rendered alcove rear wall');
    assert.equal(probe.featureOf(built,'drum').length,1);
    probe.accessGate(built);
  });
  test('upper bays have shaded cream soffits; the compact clock render has no fine stucco grain',()=>{
    assert.ok(materials.CAMPUS_COLOURS.soffit,'upper bays need a shaded cream swatch');
    const uv=materials.campusColourUV('soffit');
    for(const f of probe.featureOf(built,'inward').filter(f=>f.id!=='north')){
      const hasSoffit=f.ranges.some(r=>{
        const b=built.buffers.get(r.key);
        return r.key==='sign_thptnq|core'&&b.i.slice(r.start,r.start+r.count).some(i=>Math.abs(b.u[i*2]-uv[0])<1e-8&&Math.abs(b.u[i*2+1]-uv[1])<1e-8&&b.n[i*3+1]<-.9);
      });assert.ok(hasSoffit,f.id+' upper shaded cream underside');
    }
    const clock=probe.featureOf(built,'clock')[0],box=probe.bounds(built,clock);
    assert.ok(box.max[0]-box.min[0]<=5.2,'small clock gable in the frozen close view');
    assert.ok(!clock.ranges.some(r=>r.key.startsWith('stucco|')),'campus render uses constant atlas texels; shared street stucco stays independent');
  });
  test('street artwork stays byte-for-byte authored; campus paint cannot touch its texels',()=>{
    const source=probe.readTarget('js/lm/thptnq.js'),a=source.indexOf('  const W = lite ? 512'),b=source.indexOf('  paintCampusAtlas(g, W);',a);
    assert.ok(a>=0&&b>a);
    const prefix=source.slice(a,b);
    assert.match(prefix,/getContext\('2d', \{ willReadFrequently: true \}\)/);
    // Only backing-store selection differs from the original drawing prefix.
    const originalPrefix=prefix.replace("  // Match the worker's canvas backing in the main-thread fallback as well.\n",'').replace("getContext('2d', { willReadFrequently: true })","getContext('2d')");
    assert.equal(createHash('sha256').update(originalPrefix).digest('hex'),'88bef887a6f75781653e6cef6b7383657932066aab99106ff5736962941c2ba2');
    const stack=[];let clipped=false,clipRect;
    const ctx=new Proxy({save(){stack.push(clipped);},restore(){clipped=stack.pop();},rect(...args){clipRect=args;},clip(){assert.deepEqual(clipRect,[0,513,512,1023]);clipped=true;}},{get(t,k){if(k in t)return t[k];return (...args)=>{if(['fill','stroke','fillRect','strokeRect','clearRect'].includes(k))assert.ok(clipped,'unclipped '+k+' may overwrite original street texels');};},set(t,k,v){t[k]=v;return true;}});
    materials.paintCampusAtlas(ctx,512);assert.equal(stack.length,0);assert.equal(clipped,false);
    const B=built.pend.builders.find(B=>B.custom.has('sign_thptnq'));
    assert.equal(B.custom.get('nq_louvres').m.side,T.FrontSide);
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
