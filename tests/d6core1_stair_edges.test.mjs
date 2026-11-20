await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {prepare}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {terracePoint}=await import('../tools/qa/d6core/walk.mjs');
const p=await prepare(process.env.TEST_TARGET_ROOT),ctx=p.ctx;
test('owner 20/11: every new D6 tread has supported, untrapped body-clear samples at 0.1 m spacing',()=>{
  const flights=['D6_stair_lower','D6_stair_upper','D6_entrance_steps'].map(id=>ctx.b.pend.terraces.find(t=>t.id===id));
  assert.ok(flights.every(Boolean),'three new flights exist');
  let rescues=0,points=0;const lc=ctx.world.landmarkCollision,old=lc.rescue,failures=[];
  lc.rescue=(...args)=>{const r=old(...args);if(r)rescues++;return r;};
  try{for(const t of flights)for(const row of t.rows){
    // Radius clearance is derived from the emitted solid balustrade/side walls,
    // never from the collision query being tested. Tread edges stay in scope.
    for(let u=t.u0+.46;u<=t.u1-.46;u+=.1)for(let d=row.d0+.001;d<row.d1;d+=.1){
      const q=terracePoint(t,u,d,row.y);points++;
      assert.ok(Math.abs(ctx.surfaceY(q.x,q.z,q.y)-q.y)<.001,t.id+' support');
      assert.equal(p.volume.hits(q,.45).length,0,t.id+' open tread');
      let free=false;
      for(let direction=0;direction<8;direction++){
        p.host.place(q);const before=rescues,angle=direction*Math.PI/4,end=p.host.walk(Math.cos(angle),Math.sin(angle),.5);
        if(rescues!==before&&failures.length<8)failures.push({id:t.id,q,direction,rescues:rescues-before});
        free ||= rescues===before&&Math.hypot(end.x-q.x,end.z-q.z)>.025;
      }
      assert.ok(free,t.id+' movable from '+JSON.stringify(q));
    }
  }}finally{lc.rescue=old;}
  assert.ok(points>2500);assert.deepEqual(failures,[]);assert.equal(rescues,0);
  console.log('D6CORE1_TREAD_LATTICE '+JSON.stringify({points,directions:8,framesPerDirection:30,rescues}));
});
