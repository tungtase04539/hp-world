await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {resolve}=await import('node:path');
const {pathToFileURL}=await import('node:url');
const {prepare,followMovementRoute}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {cameraHost}=await import('../tools/qa/nqcampus/cam_audit.mjs');
const {frame,junctionRoutes}=await import('../tools/qa/nqlink/graph.mjs');
const {at,uv}=await import('../js/lm/thptnq_geometry.js');
const {entranceRoute}=await import('../tools/qa/d6core/walk.mjs');
const root=resolve(process.env.TEST_TARGET_ROOT||'.'),p=await prepare(root),b=p.ctx.b,f=frame(p.ctx.E.D6);
const {nearestCampusDoor}=await import(pathToFileURL(resolve(root,'js/nq/world/interactions.js')));
const entries=JSON.parse(readFileSync(resolve(root,'content/nq/entries.json'))).rooms;
const pose=(u,v,y=2.08)=>{const [x,z]=at(f,u,v);return {x,y,z};};

test('owner 20/11: D6 yard windows overlook a corridor without classroom plates or actions',()=>{
  const openings=b.info.campus.openings.filter(o=>o.host==='D6'&&o.facade==='yard');
  assert.equal(openings.length,15);
  for(const o of openings){assert.equal(o.door,false);assert.equal(o.room,0);assert.equal(o.roomView,null);assert.equal(o.corridor,true);}
  for(const e of entries.filter(e=>['P6','P7','P8','P9'].includes(e.id))){
    const [u,v]=uv(f,[e.door.x,e.door.z]);assert.ok(Math.abs(v+2.2)<.002,e.id+' is on the inner partition');
    const old=pose(u,.8);assert.notEqual(nearestCampusDoor(old,e.door.yaw*Math.PI/180+Math.PI)?.id,e.id,'no yard-side room prompt');
  }
});

test('ground corridor is walkable end to end in both directions with all four inner doors reachable',()=>{
  const points=[pose(2,-1.1),pose(f.L-2,-1.1)];
  for(const route of [points,points.slice().reverse()]){
    const r=followMovementRoute(p.host,route,{secondsPerLeg:40,tolerance:.08});assert.ok(r.pass,JSON.stringify(r));
  }
  for(const e of entries.filter(e=>['P6','P7','P8','P9'].includes(e.id))){
    const [u]=uv(f,[e.door.x,e.door.z]),q=pose(u,-1.1);
    assert.equal(p.volume.hits(q,.45).length,0,e.id+' supported approach');
    assert.equal(nearestCampusDoor(q,e.door.yaw*Math.PI/180+Math.PI)?.id,e.id);
    const o=b.info.campus.openings.find(o=>o.door&&o.room===Number(e.number)&&o.row===0&&o.host==='D6');
    assert.ok(o,e.id+' modeled door');assert.equal(o.type,'rect-door');assert.equal(o.roomView.entryId,e.id);
    const shell=b.info.campus.features.find(o=>o.kind==='classroom-shell'&&o.room===Number(e.number));
    assert.ok(shell?.footprint.length>=4,e.id+' actual room volume');
    assert.ok(shell.footprint.every(q=>uv(f,q)[1]<-2.4),e.id+' room lies behind partition');
    assert.ok(b.info.campus.openings.some(o=>o.host==='D6'&&o.facade==='ground-corridor'&&!o.door&&o.roomView?.entryId===e.id),e.id+' corridor-side window');
    const w=b.info.campus.openings.find(w=>w.host==='D6'&&w.facade==='ground-corridor'&&!w.door&&w.roomView?.entryId===e.id);
    assert.ok(w.u1<o.u0-.1||w.u0>o.u1+.1,e.id+' door and corridor window have separate openings');
  }
});

test('ground corridor has emitted floor and ceiling across its full length',()=>{
  const T=b.T,faces=[...b.buffers.values()].flatMap(buf=>{
    const out=[];for(let i=0;i<buf.i.length;i+=3)out.push(buf.i.slice(i,i+3).map(j=>new T.Vector3(...buf.p.slice(j*3,j*3+3))));return out;
  });
  for(let u=1;u<f.L-1;u+=1.7)for(const dir of [-1,1]){
    const q=pose(u,-1.1,3.7),ray=new T.Ray(new T.Vector3(q.x,q.y,q.z),new T.Vector3(0,dir,0)),hit=new T.Vector3();
    assert.ok(faces.some(t=>ray.intersectTriangle(...t,false,hit)&&hit.distanceTo(ray.origin)<3.2),'closed vertical view '+u+'/'+dir);
  }
});

test('owner 20/11: J1 and J2 close the ground loop through the real D6 corridor',()=>{
  let rescues=0;const lc=p.ctx.world.landmarkCollision,old=lc.rescue;
  lc.rescue=(...args)=>{const r=old(...args);if(r)rescues++;return r;};
  try{for(const route of junctionRoutes(p.ctx,0)){
    // The historical NQLINK1 fixture bypasses the former closed block in the yard.
    const points=[...route.points.slice(0,3),pose(route.wing==='D7'?f.L-.95:.95,-1.1)];
    for(const path of [points,points.slice().reverse()]){
      const r=followMovementRoute(p.host,path,{secondsPerLeg:40,tolerance:.06});
      assert.ok(r.pass,JSON.stringify({junction:route.junction,...r}));
    }
  }}finally{lc.rescue=old;}
  assert.equal(rescues,0);
});

test('the centre entrance connects the retained podium to the corridor with five natural threshold steps',()=>{
  const stair=b.pend.terraces.find(t=>t.id==='D6_entrance_steps');assert.equal(stair?.rows.length,5);
  const route=entranceRoute(p.ctx);
  for(const points of [route,route.slice().reverse()]){
    const r=followMovementRoute(p.host,points,{secondsPerLeg:30,tolerance:.07});assert.ok(r.pass,JSON.stringify(r));
  }
});

test('both new corridors provide supported recovery points outside the classroom and stair volumes',()=>{
  const safe=b.pend.terraces.flatMap(t=>t.playerSafePoints||[]);
  for(const y of [2.08,7.08])for(let u=2;u<f.L-1;u+=3){
    const q=pose(u,-1.4,y);assert.ok(safe.some(s=>Math.hypot(s.x-q.x,s.y-q.y,s.z-q.z)<.001),'new recovery point '+u+'/'+y);
    assert.equal(p.volume.hits(q,.45).length,0);assert.ok(Math.abs(p.ctx.surfaceY(q.x,q.z,y)-y)<.001);
  }
});

test('enclosed corridor camera retains the avatar on both floors and every orbit direction',()=>{
  for(const y of [2.08,7.08])for(let u=2;u<f.L-2;u+=4)for(let yaw=0;yaw<8;yaw++){
    const q=pose(u,-1.1,y),H=cameraHost(p.ctx);H.pState.pos.set(q.x,y,q.z);Object.assign(H.cam,{yaw:yaw*Math.PI/4,pitch:.45,dist:8,cur:8,snap:true});H.update(1/60);H.update(1/60);
    assert.equal(!!H.cam.hid,false,JSON.stringify({y,u,yaw}));assert.ok(H.cam.cur>=1.1-1e-7);
    const c=H.camera.position;
    assert.ok(p.ctx.tri.seg(c.x,c.y,c.z,q.x,y+1.2,q.z,.05,.15,true,true)<0||p.ctx.tri.seg(c.x,c.y,c.z,q.x,y+1.7,q.z,.05,.15,true,true)<0,'visible through the actual corridor geometry');
  }
});
