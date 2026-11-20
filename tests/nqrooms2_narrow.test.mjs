await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {setup,cameraHost}=await import('../tools/qa/nqcampus/cam_audit.mjs');
const {triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const ctx=await setup(),b=ctx.b,T=ctx.THREE;
const doors=b.info.campus.openings.filter(o=>o.leaves.some(l=>l.door&&l.turn===90));
test('every narrow leaf stays behind its jamb and out of the walking half-space',()=>{
  assert.ok(doors.length>=20);
  for(const o of doors){
    const points=triangles(b,b.info.campus.features.find(f=>f.id===o.id+'_leaf')).flat();
    for(const [x,,z]of points)assert.ok((x-o.frame.a[0])*o.frame.n[0]+(z-o.frame.a[1])*o.frame.n[1]<=-.025,o.id+' projects into the walking line');
  }
});
test('production near-plane corner rays clear every narrow leaf along both walking directions',()=>{
  let samples=0,clipped=0;const examples=[];
  for(const o of doors){
    const faces=triangles(b,b.info.campus.features.find(f=>f.id===o.id+'_leaf')).map(t=>t.map(p=>new T.Vector3(...p))),f=o.frame,mid=(o.u0+o.u1)/2;
    for(const direction of [-1,1]){
      const H=cameraHost(ctx);H.camera.aspect=b.k.tier<2?390/844:1280/960;H.camera.updateProjectionMatrix();Object.assign(H.cam,{pitch:.15,dist:2.3,cur:2.3,snap:true});
      for(let step=0;step<=24;step++){
        const u=mid+direction*(step/12-1.0),v=.65,x=f.a[0]+f.u[0]*u+f.n[0]*v,z=f.a[1]+f.u[1]*u+f.n[1]*v,y=ctx.surfaceY(x,z,2.08+(o.floor||0));
        H.pState.pos.set(x,y,z);H.cam.yaw=Math.atan2(-f.u[0]*direction,-f.u[1]*direction);H.update(1/60);H.camera.updateMatrixWorld();
        const eye=H.camera.position,near=H.camera.near,half=near*Math.tan(H.camera.fov*Math.PI/360),wide=half*H.camera.aspect;
        for(const dx of [-wide,wide])for(const dy of [-half,half]){
          const end=new T.Vector3(dx,dy,-near).applyMatrix4(H.camera.matrixWorld),ray=new T.Ray(eye,end.clone().sub(eye).normalize()),hit=new T.Vector3();
          if(faces.some(t=>ray.intersectTriangle(...t,false,hit)&&eye.distanceTo(hit)<eye.distanceTo(end))){clipped++;if(examples.length<4)examples.push(o.id);}
        }samples++;
      }
    }
  }
  console.log('NQROOMS2_NARROW '+JSON.stringify({tier:b.k.tier,doors:doors.length,samples,clipped,examples}));assert.equal(clipped,0);
});
