await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCAMPUS_FUFU_CHILD!=='1'){
  for(const tier of [1,3])test('NQCAMPUS3FUFU arcade and closed stair T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCAMPUS_FUFU_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:120000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await probe.buildTarget(),T=built.k.THREE;
  const materials=await import(pathToFileURL(built.root+'/js/lm/thptnq_campus_materials.js'));
  const faces=feature=>feature.ranges.flatMap(r=>{
    const b=built.buffers.get(r.key),out=[];
    for(let j=r.start;j<r.start+r.count;j+=3){
      const ids=b.i.slice(j,j+3);
      out.push({key:r.key,uv:ids.map(i=>b.u.slice(i*2,i*2+2)),normal:b.n.slice(ids[0]*3,ids[0]*3+3),points:ids.map(i=>b.p.slice(i*3,i*3+3))});
    }return out;
  });
  const isColour=(f,name)=>f.key==='sign_thptnq|core'&&f.uv.every(uv=>uv.every((v,i)=>Math.abs(v-materials.campusColourUV(name)[i])<1e-8));
  const rayHit=(feature,from,to)=>{
    const world=([u,y,v])=>{const p=built.site.toWorld(u,v);return new T.Vector3(p.x,built.k.F.y0+y,p.z);};
    const origin=world(from),target=world(to),ray=new T.Ray(origin,target.clone().sub(origin).normalize());
    return probe.triangles(built,feature).some(t=>{
      const hit=ray.intersectTriangle(...t.map(p=>new T.Vector3(...p)),false,new T.Vector3());
      return hit&&origin.distanceTo(hit)<=origin.distanceTo(target)+.001;
    });
  };
  test('N124 upper rear walls keep sampled ochre; cream arch returns leave the bays open',()=>{
    assert.equal(materials.CAMPUS_COLOURS.shadedOchre,'#d1b989','N124 original upper-wall patch median');
    for(const f of probe.featureOf(built,'inward').filter(f=>f.id!=='north')){
      const fs=faces(f),walls=fs.filter(t=>isColour(t,'shadedOchre'));
      assert.ok(walls.length>=2,f.id+' emitted ochre rear wall');
      assert.ok(walls.every(t=>Math.abs(t.normal[1])<.01),f.id+' ochre belongs on a vertical wall');
      assert.ok(fs.some(t=>isColour(t,'soffit')&&t.normal[1]<-.9),f.id+' cream ceiling');
      const ceiling=fs.filter(t=>isColour(t,'soffit')&&t.normal[1]<-.999);
      assert.ok(ceiling.some(t=>t.points.every(p=>Math.abs(p[1]-built.k.F.y0-(f.top-.22))<.001)),f.id+' cream ceiling is below the retained roof underside');
      assert.ok(!fs.some(t=>isColour(t,'soffit')&&Math.abs(t.normal[1])<.01),f.id+' no grey cream back wall');
      if(built.k.tier>1)assert.ok(fs.filter(t=>isColour(t,'soffit')&&t.normal[1]<-.5&&t.normal[1]>-.999).length>=f.bays*8,f.id+' real cream arch returns on both floors');
      assert.equal(f.floors,2);assert.ok(Math.abs(f.verandaWidth-1.93)<.001);
    }
    probe.accessGate(built);
  });
  test('N081/N086/N087 stair framing has a ceiling, tall far wall and closed slab perimeter',()=>{
    const shell=probe.featureOf(built,'stair-shell')[0];
    for(const [name,from,to]of [
      ['far wall',[58.9,5.8,16],[59.8,5.8,16]],
      ['rear enclosure',[58.2,5.8,12.6],[58.2,5.8,11.8]],
      ['landing side return',[56.5,5.8,12.6],[55.9,5.8,12.6]],
      ['far landing return',[59.2,5.8,12.6],[59.8,5.8,12.6]],
      ['ceiling',[57,6.5,16],[57,7.6,16]],
      ['outer balcony rim',[62.2,4.41,17],[61.9,4.41,17]],
      ['inner balcony rim',[60.2,4.41,17],[60.5,4.41,17]],
      ['balcony end',[61,4.41,13.1],[61,4.41,13.4]],
      ['bridge underside',[57.8,3.8,14.4],[57.8,4.4,14.4]],
      ['bridge rim',[57.8,4.41,15],[57.8,4.41,14.7]],
      ['top landing underside',[61,3.9,20],[61,4.4,20]],
    ])assert.ok(rayHit(shell,from,to),name+' must intercept the actual emitted triangles');
    assert.equal(probe.featureOf(built,'stair').length,1);assert.equal(probe.featureOf(built,'drum').length,1);
  });
  test('closure retains supported routes, all eight installed trees, six calls and the whole-school cap',async()=>{
    probe.geometryGate(built);probe.accessGate(built);await probe.supportGate(built);
    const installed=await probe.installedInventory(built);
    assert.equal(installed.rows.length,8);assert.equal(probe.summary(built).calls,6);
    console.log('NQCAMPUS3FUFU_INSTALLED '+JSON.stringify(installed));
  });
}
