await import('./net/register.mjs');
const {test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {PORTRAIT_DETENTS,LANDSCAPE_DETENTS,stepDetent,settleDetent,traySize,trayCameraOffset,phoneInputBlocked,normalizeDetent}=await import('../js/phone/tray-state.js');

test('portrait has exactly two open heights, measured in visual viewport pixels',()=>{
  assert.deepEqual(PORTRAIT_DETENTS,['closed','half','full']);
  for(const [width,height,top] of [[390,844,47],[360,780,0],[390,468,47]]){
    assert.equal(traySize('portrait','half',width,height,{top}),height/2);
    assert.equal(traySize('portrait','full',width,height,{top}),height-top);
    assert.deepEqual(trayCameraOffset('portrait','half',height/2),{x:0,y:height/4});
  }
  assert.equal(normalizeDetent('peek','portrait'),'half');
  assert.equal(stepDetent('half',1,'portrait'),'full');
  assert.equal(stepDetent('full',-1,'portrait'),'half');
  assert.equal(stepDetent('half',-1,'portrait'),'closed');
  assert.deepEqual(PORTRAIT_DETENTS.map(d=>phoneInputBlocked('portrait',d)),[false,false,true]);
});

test('portrait release uses distance, direction and projected velocity, with a tap dead zone',()=>{
  const release=(detent,delta,velocity=0)=>settleDetent({layout:'portrait',detent,delta,velocity,width:390,height:844,safe:{top:47}});
  assert.equal(release('half',8,1),'half');assert.equal(release('half',35),'half');
  assert.equal(release('half',36),'full');assert.equal(release('half',9,.45),'full');
  assert.equal(release('full',-40),'half');assert.equal(release('half',-36),'closed');
  assert.equal(release('full',-760),'closed');
});

test('landscape has one open width and always leaves the city interactive',()=>{
  assert.deepEqual(LANDSCAPE_DETENTS,['closed','half']);
  for(const [width,panel] of [[780,360],[844,360],[1000,400],[1320,480]]){
    assert.equal(traySize('landscape','half',width,390),panel);
    assert.deepEqual(trayCameraOffset('landscape','half',panel),{x:panel/2,y:0});
  }
  assert.equal(normalizeDetent('full','landscape'),'half');assert.equal(phoneInputBlocked('landscape','half'),false);
  const release=(delta,velocity)=>settleDetent({layout:'landscape',detent:'half',width:844,height:390,delta,velocity});
  assert.equal(release(-8,-1),'half');assert.equal(release(-80,-.45),'half');
  assert.equal(release(-81,-.2),'closed');assert.equal(release(-12,-.46),'closed');assert.equal(release(120,.8),'half');
});
