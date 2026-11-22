await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {PORT_FLEET,hullParts,hullRing}=await import('../js/lm/port_fleet_layout.js');
const {makeCut,poseAt,fps,fadeStart,pictureSeconds}=await import('../tools/promo/hen/edition_a.mjs');

const timeline={picture_end:120.5,vo:[['l07b',45.6],['SHOUT',72]],beats:[
  ['1',0],['2',5.6],['3',10.2],['4',16.2],['5',25],['6',33.8],['7',42.6],['7c',48.2],['8',55.2],
  ['9',64],['10',69.4],['11',71.8],['12',74.4],['13',86],['13b',98.2],['14',105.8],['15',114.2],['16',120.5],
].map(([key,t])=>({desc:key+' cảnh',t}))};
const shots=makeCut(timeline),byKey=k=>shots.find(s=>s.key===k);

test('tập A lấy mốc từ timeline, giữ đủ nhịp phụ và chỉ giao phần hình',()=>{
  assert.deepEqual(shots.map(s=>s.start),[0,168,306,486,750,1014,1278,1368,1446,1656,1920,2082,2154,2232,2580,2946,3174,3300,3426,3495]);
  assert.equal(shots.at(-1).end,3615);
  for(const [i,s] of shots.entries()){
    assert.equal(s.end,shots[i+1]?.start??pictureSeconds*fps);
    assert.ok(s.sampleFrame>=s.start && s.sampleFrame<s.end);
  }
  const changed=structuredClone(timeline);changed.vo[0][1]+=.1;
  assert.equal(makeCut(changed).find(s=>s.key==='7b').start,1371);
});
test('tín hiệu còi và hai khoảng lặng của bản A',()=>{
  for(const [key,time] of [['1',0],['4',21.7],['12',74.4]]){
    const shot=byKey(key);assert.notEqual(poseAt(shot,Math.round(time*fps)).roll,0);
    assert.equal(poseAt(shot,Math.round((time+.6)*fps)).roll,0);
  }
  for(const key of ['7c','14b','15b']){
    const shot=byKey(key);assert.deepEqual(poseAt(shot,shot.start),poseAt(shot,shot.end-1));
  }
  assert.equal(fadeStart-byKey('15b').start/fps,3);
  assert.equal(pictureSeconds-fadeStart,1);
  assert.deepEqual(byKey('8').cast,['kidA','kidB','kidC']);
  for(const key of ['7','7b','13b','14','15','15b'])assert.ok(byKey(key).cast.includes('mother'));
});
test('toàn bộ biên 35 vỏ tàu nằm trong khung dọc ở cả 348 hình của cú nâng',()=>{
  const shot=byKey('12'),c=new T.PerspectiveCamera(shot.fov,9/16,.1,6000),v=new T.Vector3();
  assert.equal(PORT_FLEET.length,35);
  const hulls=PORT_FLEET.flatMap(s=>hullParts(s).flatMap(p=>hullRing(s,p).map(([x,z])=>new T.Vector3(x,p.freeboard,z))));
  for(let frame=shot.start;frame<shot.end;frame++){
    const p=poseAt(shot,frame);c.position.fromArray(p.eye);c.lookAt(...p.look);c.rotateZ(p.roll);c.updateMatrixWorld(true);
    for(const pt of hulls){
      v.copy(pt).project(c);assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1,'frame '+frame);
    }
  }
});

test('các góc cuối giữ đội tàu trải ngang sông và chỉ C16 ở nhịp còi xa',()=>{
  for(const key of ['14','14b','15b']){
    const shot=byKey(key),camera=new T.PerspectiveCamera(shot.fov,9/16,.1,6000);
    for(let frame=shot.start;frame<shot.end;frame++){
      const p=poseAt(shot,frame);camera.position.fromArray(p.eye);camera.lookAt(...p.look);camera.updateMatrixWorld(true);
      const visible=PORT_FLEET.map(s=>({id:s.id,v:new T.Vector3(s.x,s.freeboard,s.z).project(camera)}))
        .filter(({v})=>Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1);
      if(key==='14b')assert.deepEqual(visible.map(s=>s.id),['C16']);
      else{
        assert.ok(visible.length>=12);
        for(const min of [-1,-.5,0,.5])assert.ok(visible.some(({v})=>v.x>=min&&v.x<=min+.5));
      }
    }
  }
});
