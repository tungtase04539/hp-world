await import('./net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {Scene}=await import('three');
const {createVehicles,setVehicleEnv}=await import('../js/vehicles.js');
const {facadeColliders,clearPavedProxies}=await import('../js/drive2/landmark.js');
const {setup}=await import('./net/traffic_sim_fixture.mjs');

test('capsule drives through a 2.2 m parking gap and keeps nose and tail outside the parked bodies',()=>{
  setVehicleEnv({wet:0,probe:{at:()=>null}});
  const radii=new Set(),sx=.85+1.1;
  const resolve=(p,r)=>{
    radii.add(r);
    for(const x of [-sx,sx])for(const z of [-1.3,1.3]){
      const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
      if(d<r+.85){p.x=x+dx/d*(r+.85);p.z=z+dz/d*(r+.85);}
    }
  };
  const api=createVehicles(new Scene(),()=>2,()=>-2,[{type:'car',x:0,z:-8}],resolve);
  const v=api.vehicles[0];v.mounted=true;v.vel=8;
  for(let i=0;i<120;i++)api.update(v,1/60,1,0,i/60);
  assert.ok(v.pos.z>8);assert.ok(Math.abs(v.pos.x)<1e-9);
  assert.deepEqual([...radii],[.9]);assert.equal(v.halfLen,2.2);
  for(const [name,r,offset] of [['motorbike',.45,.5],['bike',.4,.4],['boat',1.2,2]]){
    const extra=api.spawn(name,0,0);assert.equal(extra.r,r);assert.equal(extra.contactOffset,offset);
  }
});
test('rotated facade chains cover the long and short axes and stay 30 cm inside the building',()=>{
  const yaw=.76,c=Math.cos(yaw),s=Math.sin(yaw),cols=[];
  facadeColliders((x,z,r)=>cols.push({x,z,r}),15,22,66,18,yaw);
  assert.ok(cols.length>3);
  for(const p of cols){
    const dx=p.x-15,dz=p.z-22,u=dx*c-dz*s,v=dx*s+dz*c;
    assert.ok(Math.abs(u)+p.r<=32.7+1e-8);
    assert.ok(Math.abs(v)+p.r<=8.7+1e-8);
    assert.ok(p.r<=6);
  }
  for(let u=-30;u<=30;u++)assert.ok(cols.some(p=>Math.hypot(15+u*c-p.x,22-u*s-p.z)<p.r));
});
test('parked car holds its lane for 30 s without a push from the approaching car',()=>{
  const {traffic,a}=setup('car');
  for(const other of traffic.agents)if(other!==a)other.kill=true;
  traffic.agents.splice(0,traffic.agents.length,a);
  const pos={x:-38,z:77,y:2},v={pos,heading:Math.PI/2,vel:0,r:.9,contactOffset:1.3,halfLen:2.2};
  let pushes=0,closest=Infinity;
  for(let i=0;i<600;i++){
    traffic.update(.05,i*.05,pos,pos,null,.05,v);closest=Math.min(closest,Math.hypot(a.x-pos.x,a.z-pos.z));
    for(const offset of [-1.3,0,1.3]){
      const p={x:pos.x+offset,y:2,z:pos.z};
      if(traffic.pushOut(p,.9,v)>1e-7)pushes++;
    }
  }
  assert.ok(closest<8,'actor actually approached the parked car: '+closest);assert.equal(pushes,0);
});

test('legacy proxies keep the off-road perimeter and water hulls while clearing the paved strip',()=>{
  const bridgeHull={x:0,z:30,r:18},park={x:50,z:0,r:12},post={x:4,z:0,r:1};
  const cols=[{x:0,z:0,r:12},bridgeHull,park,post], road=x=>x>=8&&x<=16?.11:0;
  assert.ok(clearPavedProxies(cols,road,(x,z)=>z>20?-2:2));
  for(const c of [bridgeHull,park,post])assert.ok(cols.includes(c));
  const fit=cols.filter(c=>![bridgeHull,park,post].includes(c));
  assert.ok(fit.length>0 && fit.every(c=>c.x+c.r<8 && Math.hypot(c.x,c.z)+c.r<12.001));
  for(const [x,z] of [[-11.9,0],[0,11.9],[0,-11.9],[6,0]])assert.ok(fit.some(c=>Math.hypot(x-c.x,z-c.z)<c.r));
});
