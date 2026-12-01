await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {buildTarget}=await import('../tools/qa/nqcampus/probe.mjs');
const {frame}=await import('../tools/qa/nqlink/graph.mjs');
const {uv}=await import('../js/lm/thptnq_geometry.js');
const b=await buildTarget(),C=b.info.campus;
test('owner 20/11: D7 and D8 classroom volumes lie behind their existing inner veranda doors',()=>{
  for(const host of ['D7','D8']){
    const f=frame(C.elements[host]),doors=C.openings.filter(o=>o.host===host&&o.door&&o.room);
    for(const o of doors){
      const shell=C.features.find(q=>q.host===host&&q.kind==='classroom-shell'&&q.room===o.room);
      assert.ok(shell?.footprint.length>=4,host+' P'+o.room+' has a room shell');
      assert.ok(shell.ranges.length,'emitted divisions');assert.equal(shell.row,o.row);
      assert.ok(shell.footprint.every(p=>uv(f,p)[1]<-2.4));
      assert.equal(o.facade,'veranda');assert.ok(Math.abs(uv(f,o.frame.a)[1]+2.2)<.001);
      assert.equal(o.roomView.entryId,'P'+o.room);
    }
    assert.equal(new Set(doors.map(o=>o.room)).size,host==='D7'?14:10);
  }
});
