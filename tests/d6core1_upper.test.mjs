await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {resolve}=await import('node:path');
const {prepare,followMovementRoute}=await import('../tools/qa/nqcampus/collision_audit.mjs');
const {frame}=await import('../tools/qa/nqlink/graph.mjs');
const {at,uv}=await import('../js/lm/thptnq_geometry.js');
const root=resolve(process.env.TEST_TARGET_ROOT||'.'),p=await prepare(root),b=p.ctx.b,f=frame(p.ctx.E.D6);
const entries=JSON.parse(readFileSync(resolve(root,'content/nq/entries.json'))).rooms;
test('owner 20/11: upper D6 doors have matching double-leaf screens and actual classrooms behind',()=>{
  for(const [upper,lower] of [[27,6],[26,7],[25,8],[24,9]]){
    const door=room=>b.info.campus.openings.find(o=>o.host==='D6'&&o.door&&o.room===room),o=door(upper),base=door(lower);
    assert.ok(o&&base);assert.equal(o.type,'rect-door');assert.equal(o.type,base.type);assert.equal(o.arch,undefined);
    assert.equal(o.roomView.entryId,'P'+upper);assert.equal(o.clearWidth,base.clearWidth);
    const shell=b.info.campus.features.find(o=>o.kind==='classroom-shell'&&o.room===upper);
    assert.ok(shell?.footprint.length>=4);assert.ok(shell.footprint.every(q=>uv(f,q)[1]<-2.4));
    assert.ok(b.info.campus.openings.some(o=>o.host==='D6'&&!o.door&&o.facade==='upper-corridor'&&o.roomView?.entryId==='P'+upper));
    const w=b.info.campus.openings.find(w=>w.host==='D6'&&!w.door&&w.facade==='upper-corridor'&&w.roomView?.entryId==='P'+upper);
    assert.ok(w.u1<o.u0-.1||w.u0>o.u1+.1,'door and window do not overlap: P'+upper);
    const e=entries.find(e=>e.id==='P'+upper),[u,v]=uv(f,[e.door.x,e.door.z]);assert.ok(Math.abs(v+2.2)<.002);
    const [x,z]=at(f,u,-1.1);assert.equal(p.volume.hits({x,z,y:7.08},.45).length,0);
  }
});
test('upper corridor remains continuous between both junctions',()=>{
  const points=[1.3,f.L-1.3].map(u=>{const [x,z]=at(f,u,-1.1);return {x,z,y:7.08};});
  for(const route of [points,points.slice().reverse()])assert.ok(followMovementRoute(p.host,route,{secondsPerLeg:40,tolerance:.08}).pass);
});
