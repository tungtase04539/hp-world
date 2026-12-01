await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath,pathToFileURL}=await import('node:url');
const probe=await import('../tools/qa/nqcampus/probe.mjs');

if(process.env.NQCLOCK_TEST_CHILD!=='1'){
  for(const tier of [1,3])test('owner correction: clock directly opposite the main gate T'+tier,()=>{
    const env={...process.env,HP_TIER:String(tier),NQCLOCK_TEST_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
    const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{cwd:probe.ROOT,env,encoding:'utf8',timeout:120000,maxBuffer:4<<20});
    assert.equal(r.status,0,r.stdout+'\n'+r.stderr);console.log(r.stdout);
  });
}else{
  const built=await probe.buildTarget(),T=built.k.THREE;
  const {SITE,toWorld}=built.site,c=built.info.campus.clock;
  const p={x:c.point[0]+c.normal[0]*.012,z:c.point[1]+c.normal[1]*.012},expected=new T.Vector3(p.x,built.k.F.y0+c.y,p.z);
  const clock=probe.featureOf(built,'clock');assert.equal(clock.length,1,'exactly one emitted clock gable');
  // Locate the actual round dial, including on the BASE where no dedicated
  // clock-face feature exists. The emitted dial determines its own normal.
  const dial=probe.triangles(built,clock[0]).filter(t=>t.every(p=>new T.Vector3(...p).distanceTo(expected)<=c.r+.001));
  const face=dial.sort((a,b)=>probe.area(b)-probe.area(a))[0];assert.ok(face,'actual round dial triangles');
  const points=face.map(p=>new T.Vector3(...p));
  const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
  const centre=expected;
  test('emitted clock normal faces main gate within 15 degrees; centre lies within 6 m of gate axis',()=>{
    const towardGate=new T.Vector3(SITE.gate.x-centre.x,0,SITE.gate.z-centre.z).normalize();
    const angle=Math.acos(T.MathUtils.clamp(normal.dot(towardGate),-1,1))*180/Math.PI;
    assert.ok(angle<=3,'clock face normal misses main gate by '+angle.toFixed(3)+' degrees');
    const yaw=SITE.gate.yaw*Math.PI/180,dx=centre.x-SITE.gate.x,dz=centre.z-SITE.gate.z;
    const axisDistance=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
    assert.ok(axisDistance<=6,'clock centre off gate axis by '+axisDistance.toFixed(3)+' m');
    assert.equal(c.side,'W','west courtyard range is the owner-anchored clock block');
    console.log('NQCLOCK_AXIS '+JSON.stringify({tier:built.k.tier,angle,axisDistance,centre:centre.toArray(),normal:normal.toArray()}));
  });
  test('actual eye ray from inner main-gate walkway to round dial clears all campus and installed tree triangles',async()=>{
    const gates=SITE.gateWalkways,origin=new T.Vector3((gates[0].inner.x+gates[1].inner.x)/2,built.k.F.y0+1.65,(gates[0].inner.z+gates[1].inner.z)/2);
    const ray=new T.Ray(origin,centre.clone().sub(origin).normalize()),length=origin.distanceTo(centre),hits=[];
    for(const [key,b]of built.buffers)for(let j=0;j<b.i.length;j+=3){
      const triangle=b.i.slice(j,j+3).map(i=>new T.Vector3(...b.p.slice(i*3,i*3+3)));
      const hit=ray.intersectTriangle(...triangle,false,new T.Vector3());
      // The dial/hands at the destination are the visible target itself.
      if(hit&&origin.distanceTo(hit)>.01&&origin.distanceTo(hit)<length-.15)hits.push({key,triangle:j/3,distance:origin.distanceTo(hit)});
    }
    const trees=await import(pathToFileURL(built.root+'/js/trees.js'));
    const scene=new T.Scene();for(const p of built.pend.plants)trees.plant(...p);
    const system=trees.buildTrees(scene,{facade:false,groundHeight:()=>built.k.F.y0,R:500});
    scene.updateMatrixWorld(true);
    const rc=new T.Raycaster(origin,ray.direction,.01,length-.15);
    const treeHits=rc.intersectObject(scene,true);
    assert.deepEqual(hits,[],'campus triangle blocks the gate-to-clock sightline');
    assert.equal(treeHits.length,0,'installed vegetation blocks the gate-to-clock sightline');
    assert.equal(system.recs.length,15,'owner N139/N027: retain the fourteen v2b trees and the raised-planter corner tree');
    console.log('NQCLOCK_RAY '+JSON.stringify({tier:built.k.tier,eye:origin.toArray(),target:centre.toArray(),length,campusHits:hits.length,treeHits:treeHits.length}));
  });
  test('north arcade and west clock elevation have no coplanar self-overlap',()=>{
    const overlaps=(a,b)=>[a,b].every(p=>p.every((v,i)=>{
      const next=p[(i+1)%3],dx=next[0]-v[0],dy=next[1]-v[1],length=Math.hypot(dx,dy);
      if(length<1e-8)return true;
      const project=q=>(-dy*q[0]+dx*q[1])/length,aa=a.map(project),bb=b.map(project);
      return Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))>1e-6;
    }));
    for(const id of ['D7_arcade','D6']){
      const feature=built.info.campus.features.find(f=>f.id===id),planes=new Map();
      for(const triangle of probe.triangles(built,feature)){
        const points=triangle.map(p=>new T.Vector3(...p));
        const normal=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
        const components=normal.toArray(),axis=components.reduce((k,n,i)=>Math.abs(n)>Math.abs(components[k])?i:k,0);
        if(components[axis]<0)normal.negate();
        const key=normal.toArray().map(n=>Math.round(n*1e4)).join(',')+','+Math.round(normal.dot(points[0])*1000);
        const axes=[0,1,2].filter(i=>i!==axis),projected=triangle.map(p=>axes.map(i=>p[i])),previous=planes.get(key)||[];
        assert.ok(previous.every(p=>!overlaps(projected,p)),id+' emits overlapping coplanar triangles');
        previous.push(projected);planes.set(key,previous);
      }
    }
  });
  test('one round clock and one 17 m pole stand in front of west block, pole slightly left of gable',()=>{
    assert.equal(probe.featureOf(built,'round-clock').length,1);
    assert.equal(probe.featureOf(built,'pole').length,1);
    const poles=built.pend.colliders.filter(p=>Math.abs(p[2]-.4)<1e-9);assert.equal(poles.length,1);
    assert.ok(Math.hypot(poles[0][0]-SITE.flagpole.x,poles[0][1]-SITE.flagpole.z)<.002);
    const offset=new T.Vector3(poles[0][0]-centre.x,0,poles[0][1]-centre.z);
    const front=offset.dot(normal),left=offset.dot(new T.Vector3(-normal.z,0,normal.x));
    assert.ok(front>2&&front<12,'pole lies in front of clock wall');
    assert.ok(left>.5&&left<=6,'pole is slightly left when looking toward clock');
    /* FLAGGAME: owner 19/11, raised model top 17 m + existing 0.4 m offset. */ assert.equal(SITE.flagpole.h,17.4);assert.equal(SITE.flagpole.r,.4);
    assert.equal(probe.featureOf(built,'front-planter').length,2);
    assert.equal(SITE.mainWing.side,'W');
    assert.ok(Math.abs(SITE.d1.yaw-Math.atan2(normal.x,normal.z)*180/Math.PI)<.01,'D1 faces from clock block into yard');
  });
}
