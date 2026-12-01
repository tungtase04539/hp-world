await import('./net/register.mjs');
if(process.env.NQROOMS3_BASE)await import('../tools/qa/nqrooms3/base_register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildTarget,summary,triangles}=await import('../tools/qa/nqcampus/probe.mjs');
const {uv}=await import('../js/lm/thptnq_geometry.js');
const {ringDist}=await import('../tools/qa/nqcampus/layout_probe.mjs');
const b=await buildTarget(),C=b.info.campus,O=C.openings,F=C.features;

test('owner room map: 32 classrooms have shared room volumes and surveyed bay membership',()=>{
  assert.ok(C.rooms,'room-space catalogue is required; per-window pockets are the regression');
  const classes=C.rooms.filter(r=>r.type==='classroom');assert.equal(classes.length,32);
  assert.deepEqual(classes.map(r=>Number(r.number)).sort((a,b)=>a-b),Array.from({length:32},(_,i)=>i+1));
  const expected={D7:[[10,11,0,12,12,13,13,14,15,15,16,0,0],[23,22,0,21,21,20,20,19,18,18,17,0,0]],D8:[[0,1,1,2,2,2,3,3,3,4,4,5,5],[0,32,32,31,31,31,30,30,30,29,29,28,28]]};
  for(const [host,rows]of Object.entries(expected))for(const [row,bays]of rows.entries())for(const [bay,n]of bays.entries()){
    const o=O.find(o=>o.host===host&&o.facade==='veranda'&&o.row===row&&o.bay===bay);
    if(n){assert.equal(o?.roomSample.id,'P'+n);assert.equal(o.roomView.roomId,'P'+n);}
    else if(o)assert.notEqual(o.roomSample.type,'classroom',o.id+' is service/stair space');
  }
  for(const r of classes){
    assert.ok(r.depth>4);assert.ok(r.openingIds.length>=1);
    const shell=F.find(f=>f.kind==='classroom-shell'&&f.room===Number(r.number));
    assert.deepEqual(r.footprint,shell.footprint);
    const x=shell.footprint.map(p=>uv(r.frame,p)[0]);assert.deepEqual(r.partitions,[Math.min(...x),Math.max(...x)]);
    assert.deepEqual(r.doors,O.filter(o=>r.openingIds.includes(o.id)&&o.door).map(o=>o.id));
  }
  assert.equal(O.find(o=>o.id==='D7_opening_1_11').roomSample.type,'service');
  for(const r of C.rooms.filter(r=>r.host==='D7'&&r.type!=='classroom')){
    const o=O.find(o=>r.openingIds.includes(o.id)),width=o.frame.L/13;
    assert.ok(r.u0>=11*width-1e-6&&r.u1<=12*width+1e-6,'service artwork must not fill the adjacent S8 stair void');
  }
});

test('one emitted board and platform per classroom, one common range for neighbouring windows',()=>{
  assert.ok(C.rooms);
  for(const r of C.rooms){
    const main=F.find(f=>f.id==='room_space_'+r.id),boards=F.filter(f=>f.kind==='room-blackboard'&&f.roomId===r.id);
    assert.equal(boards.length,r.type==='classroom'?1:0);
    assert.ok(triangles(b,main).length>=(r.type==='classroom'?14:4));
    for(const id of r.openingIds){
      const o=O.find(o=>o.id===id),view=F.find(f=>f.id===id+'_room'),back=F.find(f=>f.id===id+'_backing');
      assert.equal(o.roomView.roomId,r.id);assert.equal(o.lit,r.lit);
      assert.deepEqual(view.ranges,main.ranges);assert.deepEqual(back.ranges,main.ranges);
      assert.equal(view.depth,r.depth);assert.equal(view.near,r.near);assert.equal(view.far,r.far);
      // D2's existing upper facade projects 1.6 m beyond the ground footprint.
      const recess=o.host==='D2'&&o.facade==='north'?1.8:.2;
      for(const u of [o.u0+.08,(o.u0+o.u1)/2,o.u1-.08]){
        const p=o.frame.a.map((x,i)=>x+o.frame.u[i]*u+o.frame.n[i]*(o.planeZ-recess));
        assert.ok(ringDist(p,r.footprint)<.08,id+' is not bisected by a room partition');
      }
      assert.ok(o.v1<=r.ceiling+.15&&o.v0>=r.floor-.15,id+' fits its room height');
    }
    if(r.type==='classroom'){
      assert.equal(triangles(b,boards[0]).length,2);
      const platform=F.find(f=>f.id==='room_platform_'+r.id);assert.ok(platform);
      for(const p of triangles(b,platform).flat())assert.ok(Math.abs(p[1]-b.k.F.y0-r.floor-.15)<1e-5);
      const walls=triangles(b,main).filter(t=>Math.max(...t.map(p=>p[1]))-Math.min(...t.map(p=>p[1]))>2);
      for(const [i,a]of r.footprint.entries()){
        const c=r.footprint[(i+1)%r.footprint.length],dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz);
        if(Math.abs((dx*r.frame.n[0]+dz*r.frame.n[1])/length)<.8)continue;
        assert.ok(walls.some(t=>t.every(([x,,z])=>Math.abs((x-a[0])*dz-(z-a[1])*dx)/length<.06)),r.id+' emits a vertical partition on each existing side boundary');
      }
    }
  }
  const d1=O.filter(o=>o.host==='D1'&&o.facade==='edge2'&&o.bay===0&&o.row<2&&o.roomView);
  assert.equal(new Set(d1.map(o=>o.roomView.roomId)).size,1,'double-height lower windows share the same library');
});

test('neighbouring windows see different positions of the same room with actual depth parallax',()=>{
  assert.ok(C.rooms);
  for(const id of ['P12','P15','P2','P3','P6','P27']){
    const r=C.rooms.find(r=>r.id===id),windows=O.filter(o=>r.openingIds.includes(o.id));assert.ok(windows.length>=2);
    const centres=windows.map(o=>uv(r.frame,[o.frame.a[0]+o.frame.u[0]*(o.u0+o.u1)/2,o.frame.a[1]+o.frame.u[1]*(o.u0+o.u1)/2])[0]);
    assert.ok(Math.max(...centres)-Math.min(...centres)>1);
    const faces=triangles(b,F.find(f=>f.id==='room_space_'+id)),positions=faces.flat().map(([x,y,z])=>[...uv(r.frame,[x,z]),y-b.k.F.y0]);
    assert.ok(Math.min(...positions.map(p=>p[1]))<r.near-4,'metre-scale shared depth, not a window pocket');
    const world=(u,v,y)=>new b.T.Vector3(r.frame.a[0]+r.frame.u[0]*u+r.frame.n[0]*v,y+b.k.F.y0,r.frame.a[1]+r.frame.u[1]*u+r.frame.n[1]*v);
    const back=world((r.u0+r.u1)/2,r.far,r.floor+1.5),front=world((r.u0+r.u1)/2,r.near,r.floor+1.5);
    const project=(p,u)=>{const eye=world(u,r.near+2,r.floor+1.5),camera=new b.T.PerspectiveCamera(65,1,.1,100);camera.position.copy(eye);camera.lookAt(world(u,r.near-2,r.floor+1.5));camera.updateMatrixWorld();return p.clone().project(camera).x;};
    const a=centres[0],c=centres.at(-1);
    assert.ok(Math.abs((project(front,a)-project(back,a))-(project(front,c)-project(back,c)))>.1);
  }
});

test('D6 yard windows retain the real corridor and stair views instead of a classroom card',()=>{
  const yard=O.filter(o=>o.host==='D6'&&o.facade==='yard');assert.equal(yard.length,15);
  for(const o of yard){assert.equal(o.roomSample?.type,'corridor');assert.equal(o.roomSample.id,'D6-corridor-'+o.row);assert.equal(o.roomView,null);}
  for(const o of O.filter(o=>o.host==='D6'&&o.facade.startsWith('stair')))assert.equal(o.roomSample?.type,'stair');
  for(const o of O.filter(o=>o.type==='shutter'))assert.equal(o.lit,false,'closed shutters never invent independent room lights');
  assert.ok(C.rooms?.some(r=>r.type==='hall'));assert.ok(C.rooms.some(r=>r.type==='library'));assert.ok(C.rooms.some(r=>r.type==='office'));assert.ok(C.rooms.some(r=>r.type==='gym'));
  assert.equal(O.find(o=>o.id==='D3_south_2').roomSample.type,'hall','owner facts: the south door enters the meeting room');
  assert.ok(C.rooms.filter(r=>r.host==='D3').every(r=>['hall','gym'].includes(r.type)),'D3 is not an office or classroom block');
});

test('room mapping reduces the NQROOMS2 budget, preserves eight calls and collision',async()=>{
  const s=summary(b),base=[15666,15720,32157,35645][s.tier],rooms2=[15088,15142,31345,34833][s.tier];
  assert.ok(s.triangles<base);assert.ok(s.triangles<=rooms2,JSON.stringify(s));assert.equal(s.calls,8);assert.equal(s.invalid,0);assert.equal(s.badNormals,0);
  const {collisionHash}=await import('../tools/qa/d6core/oracles.mjs');
  // Pinned 3ccafb0 on this Mac (also replayed through base_register.mjs).
  assert.equal(collisionHash(b),'b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c');
  console.log('NQROOMS3_BUDGET '+JSON.stringify({...s,base,delta:s.triangles-base}));
});
