await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {Vector3}=await import('three');
const {filmGripVertex}=await import('../tools/promo/school/grip.mjs');

test('school fingers stay joined across the former hard thumb boundary',()=>{
  const a=new Vector3(-.018531135516828653,.17530371438779124,-.004564171645042361);
  const b=new Vector3(-.02161264895393306,.17294937345145453,-.005991882998411182);
  for(const side of ['L','R']){
    const sign=side==='L'?-1:1,p=a.clone(),q=b.clone();p.x*=sign;q.x*=sign;
    assert.ok(filmGripVertex(p,side).distanceTo(filmGripVertex(q,side))<.008,'neighboring finger vertices must not separate by the old 9.3 cm');
  }
});

test('film grip remains bounded and leaves the wrist stationary',()=>{
  for(const side of ['L','R'])for(let y=0;y<=.2;y+=.005)for(let x=-.05;x<=.04;x+=.01){
    const p=new Vector3(x,y,.01),v=filmGripVertex(p,side);assert.ok(v.length()<=.119001);
    if(y<.035)assert.ok(p.distanceTo(v)<1e-9,'wrist attachment remains unchanged');
  }
});
