await import('./net/register.mjs');
await import('../tools/qa/nqpass/base.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {prepare}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {ownerPassage,walkOpening}=await import('../tools/qa/nqpass/audit.mjs');
const {frame}=await import('../tools/qa/nqlink/graph.mjs');
const {uv,at}=await import('../js/lm/thptnq_geometry.js');
const {followMovementRoute}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {cameraHost}=await import('../tools/qa/nqcampus/cam_audit.mjs');
const p=await prepare(process.cwd());

test('NQPASS1 WC Nam / Y5 passage walks both directions without rescue or a floor jump',()=>{
  const row=walkOpening(p,ownerPassage(p.ctx));
  for(const r of row.runs){
    assert.equal(r.pass,true,JSON.stringify(r));assert.equal(r.rescues,0);assert.ok(r.maxFrameDistance<=.06);
    assert.ok(r.maxFrameHeight<=.151,'only the two existing 0.15 m platform steps');
    assert.ok(r.maxFloorError<=.301,'natural step settling stays within the 0.30 m platform rise');
    assert.ok(Math.abs(r.end.y-r.floor)<.001,'feet reach the correct floor on both sides');
  }
});

test('NQPASS1 the clear doorway has capsule clearance while its jambs and upper shell stay solid',()=>{
  const f=frame(p.ctx.E.D7),S=p.ctx.E.S2.poly.map(q=>uv(f,q)),a=Math.min(...S.map(q=>q[0])),b=Math.max(...S.map(q=>q[0]));
  const left=(a+b)/2-.08,right=b-.12;
  for(const u of [left+.6,(left+right)/2,right-.6])for(let v=-10.7;v<=-8.1;v+=.1){
    const [x,z]=at(f,u,v);assert.deepEqual(p.volume.hits({x,z,y:2.08},.45).map(s=>s.id),[],JSON.stringify({u,v,x,z}));
  }
  for(const u of [left-.05,right+.05]){const [x,z]=at(f,u,-9.3);assert.ok(p.volume.hits({x,z,y:2.08},.45).some(s=>s.id==='D7_shell_ground'));}
  const [x,z]=at(f,(left+right)/2,-9.3);
  assert.ok(p.volume.hits({x,z,y:6.13},.45).some(s=>s.id==='D7_shell_upper'),'no upper-room cut');
});

test('NQPASS1 production camera keeps the avatar visible under the Y5 cover and through S2',()=>{
  for(const reverse of [false,true]){
    const H=cameraHost(p.ctx),route=ownerPassage(p.ctx),points=reverse?route.points.slice().reverse():route.points;
    const original=p.host.update;let frames=0;
    p.host.update=(dt,t)=>{
      original(dt,t);H.pState.pos.copy(p.host.pState.pos);Object.assign(H.cam,{yaw:p.host.cam.yaw,dist:4,pitch:.25});H.update(dt);frames++;
      assert.equal(!!H.cam.hid,false,JSON.stringify({reverse,frame:frames,p:H.pState.pos.toArray()}));
      assert.ok(H.cam.cur>=1.1,'minimum visible-avatar boom');
      const c=H.camera.position,q=H.pState.pos;
      const blocked=[1.2,1.7].every(h=>p.ctx.tri.seg(c.x,c.y,c.z,q.x,q.y+h,q.z,.05,.15,true,true)>=0);
      assert.equal(blocked,false,'emitted geometry must not obscure torso and head');
    };
    try{assert.equal(followMovementRoute(p.host,points).pass,true);}finally{p.host.update=original;}
    assert.ok(frames>250);
  }
});
