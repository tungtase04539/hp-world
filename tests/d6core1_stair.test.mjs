await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {prepare,followMovementRoute}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {cameraHost,pointIn}=await import('../tools/qa/nqcampus/cam_audit.mjs');
const {centralRoute,terracePoint}=await import('../tools/qa/d6core/walk.mjs');
const {frame}=await import('../tools/qa/nqlink/graph.mjs');
const {at}=await import('../js/lm/thptnq_geometry.js');
const p=await prepare(process.env.TEST_TARGET_ROOT),ctx=p.ctx,b=ctx.b,ts=b.pend.terraces;
const flights=()=>['lower','upper'].map(part=>ts.find(t=>t.id==='D6_stair_'+part));
test('owner 20/11: central return stair has two supported flights, a landing, closed shell and solid balustrades',()=>{
  for(const t of flights()){assert.ok(t,'missing central flight');assert.equal(t.rows.length,16);assert.ok(t.u1-t.u0>2.4);
    for(const r of t.rows){const q=terracePoint(t,(t.u0+t.u1)/2,(r.d0+r.d1)/2,r.y);assert.ok(Math.abs(ctx.surfaceY(q.x,q.z,q.y)-q.y)<1e-6,'slab does not bridge the stair void');assert.equal(p.volume.hits(q,.45).length,0,'tread not blocked');}
  }
  for(const id of ['D6_stair_landing','D6_stair_shell','D6_stair_balustrades'])assert.ok(b.info.campus.features.some(f=>f.id===id&&f.ranges.length),id);
  const hall=ts.flatMap(t=>t.stairCameras||[]).find(h=>h.id==='D6_stair');assert.ok(hall?.faces.length,'same emitted-geometry camera volume as S2/S8/S9');
});
test('natural movement climbs and descends the central stair on three lanes without rescue or a skipped tread',()=>{
  let rescues=0;const lc=ctx.world.landmarkCollision,old=lc.rescue;
  lc.rescue=(...args)=>{const r=old(...args);if(r)rescues++;return r;};
  try{for(const lane of [.3,.5,.7])for(const reverse of [false,true]){
    const route=centralRoute(ctx,lane);assert.equal(route.length,8,'new stair exists');
    const ys=[],update=p.host.update;p.host.update=(...args)=>{const r=update(...args);ys.push(p.host.pState.pos.y);return r;};
    let result;try{result=followMovementRoute(p.host,reverse?route.slice().reverse():route,{tolerance:.06});}finally{p.host.update=update;}
    assert.ok(result.pass,JSON.stringify({lane,reverse,...result}));
    for(const t of flights())for(const r of t.rows)assert.ok(ys.some(y=>Math.abs(y-r.y)<.001),'every tread '+r.y);
    assert.ok(Math.max(...ys.slice(1).map((y,i)=>Math.abs(y-ys[i])))<.2,'natural riser height');
  }}finally{lc.rescue=old;}
  assert.equal(rescues,0);
});
test('both stair entrances remain visually open through every emitted material, including flat recess caps',()=>{
  assert.ok(flights().every(Boolean),'new central stair exists');
  const T=b.T,f=frame(ctx.E.D6),faces=[...b.buffers.values()].flatMap(a=>{
    const out=[];for(let i=0;i<a.i.length;i+=3)out.push(a.i.slice(i,i+3).map(j=>new T.Vector3(...a.p.slice(j*3,j*3+3))));return out;
  });
  for(const floor of [0,1])for(const lane of [-1.4,1.4]){
    const [x,z]=at(f,f.L/2+lane,-1.1),origin=new T.Vector3(x,3.68+floor*5,z),ray=new T.Ray(origin,new T.Vector3(-f.n[0],0,-f.n[1])),hit=new T.Vector3();
    assert.ok(!faces.some(t=>ray.intersectTriangle(...t,false,hit)&&origin.distanceTo(hit)<1.8),'clear sightline into hall '+floor+'/'+lane);
  }
});
test('central hall camera keeps the avatar visible and all near-plane corners clear at every tread and orbit',()=>{
  const hall=ts.flatMap(t=>t.stairCameras||[]).find(h=>h.id==='D6_stair');assert.ok(hall,'new camera hall');
  const points=flights().flatMap(t=>t.rows.flatMap(r=>[.3,.5,.7].map(lane=>terracePoint(t,t.u0+(t.u1-t.u0)*lane,(r.d0+r.d1)/2,r.y))));
  points.push(...centralRoute(ctx).slice(2,6));let tested=0;const failures=[];
  for(const pos of points)for(const pitch of [.1,.45,.9])for(let yaw=0;yaw<8;yaw++){
    const H=cameraHost(ctx);H.camera.aspect=b.k.tier===1?390/844:4/3;H.camera.updateProjectionMatrix();H.pState.pos.set(pos.x,pos.y,pos.z);Object.assign(H.cam,{yaw:yaw*Math.PI/4,pitch,dist:13,cur:13,snap:true});H.update(1/60);H.update(1/60);
    const c=H.camera.position,feet=H.pState.pos,hidden=!!H.cam.hid,short=H.cam.cur<1.1-1e-7;
    const blocked=ctx.tri.seg(c.x,c.y,c.z,feet.x,feet.y+1.2,feet.z,.05,.15,true,true)>=0&&ctx.tri.seg(c.x,c.y,c.z,feet.x,feet.y+1.7,feet.z,.05,.15,true,true)>=0;
    H.camera.updateMatrixWorld();const m=H.camera.matrixWorld.elements,near=H.camera.near,half=near*Math.tan(H.camera.fov*Math.PI/360);let clip=false;
    for(const x of [-half*H.camera.aspect,half*H.camera.aspect])for(const y of [-half,half])if(ctx.tri.seg(c.x,c.y,c.z,c.x+m[0]*x+m[4]*y-m[8]*near,c.y+m[1]*x+m[5]*y-m[9]*near,c.z+m[2]*x+m[6]*y-m[10]*near,.001,0,true,true)>=0)clip=true;
    const outside=!pointIn(hall.allowed,c.x,c.z);tested++;
    if((hidden||short||blocked||clip||outside)&&failures.length<12)failures.push({pos,pitch,yaw,hidden,short,blocked,clip,outside,eye:c.toArray(),hall:H.cam.stair?.id});
  }
  console.log('D6CORE1_CAMERA '+JSON.stringify({tested,failures}));assert.deepEqual(failures,[]);
});
