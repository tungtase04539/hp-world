await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { Scene } = await import('three');
const { createVehicles, setVehicleEnv } = await import('../js/vehicles.js');
setVehicleEnv({ wet: 0, probe: { at: () => null } });

function circles(rows) {
  return (p, r) => {
    for (const [x,z,rad] of rows) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d < r + rad) {
        p.x = x + (d ? dx / d : 1) * (r + rad);
        p.z = z + (d ? dz / d : 0) * (r + rad);
      }
    }
  };
}
function rig({x=0,z=0,angle=0,resolve,ground=()=>2,bed=()=>-2,type='motorbike',speed=11.11}) {
  const hits=[],sounds=[];
  const fleet = createVehicles(new Scene(), ground, bed, [{ type,x,z,heading:angle*Math.PI/180 }],
    resolve, { onImpact: (_,speed) => sounds.push(speed) });
  const v=fleet.vehicles[0];
  v.vel=speed; v.mounted=true; v.v2onBump=s=>hits.push(s);
  return { v, hits, sounds, run(seconds,dt=1/60,fwd=1,steer=0){
    for(let i=0;i<Math.round(seconds/dt);i++) fleet.update(v,dt,fwd,steer,i*dt);
  }};
}
for(const hz of [30,60]) for(const angle of [5,15,30]) test('wall at '+angle+' degrees, '+hz+' Hz',()=>{
  const wall=circles(Array.from({length:100},(_,i)=>[-2.8,i*.2-3,2]));
  const r=rig({angle:-angle,resolve:wall});r.run(1,1/hz);
  assert.ok(r.v.vel >= 11.11*(angle===30?.5:.7),String(r.v.vel));
  assert.ok(r.v.pos.z>6,'still moving down the wall');
  assert.ok(r.hits.length<=1);assert.deepEqual(r.hits,r.sounds);
  assert.ok(r.hits.every(v=>v>1.5));
});
test('head-on pole absorbs forward motion and penetration',()=>{
  const r=rig({resolve:circles([[0,3,.25]])});r.run(1);
  assert.ok(r.v.pos.z<=3-.25);assert.ok(r.v.vel<.3);
  assert.equal(r.hits.length,1);
});
test('banyan trunk and roots leave no residual overlap after contact',()=>{
  const rows=[[0,0,1]];
  for(const [n,d,rad] of [[6,1.3,.9],[8,2.6,.5]]) for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n;rows.push([d*Math.cos(a),d*Math.sin(a),rad]);
  }
  const wall=circles(rows),r=rig({x:1.1,z:-5,resolve:wall});r.run(3);
  const p={...r.v.pos};wall(p,r.v.r);
  assert.ok(Math.hypot(p.x-r.v.pos.x,p.z-r.v.pos.z)<.001);assert.ok(r.hits.length<=1);
});
test('10 degree deck approach keeps speed and the vehicle on the upper level',()=>{
  const r=rig({x:1.6,angle:-10,ground:x=>x<0?2:12,speed:11});r.run(1);
  assert.ok(r.v.vel>=7);assert.ok(r.v.pos.z>7);assert.ok(r.v.pos.x>=.58);
});
test('a car and boat can back out of an existing overhang, and a fresh approach keeps the inset',()=>{
  const car=rig({type:'car',z:4,ground:(_,z)=>z<=6?12:2,speed:-2});
  car.run(1,1/60,-1);
  assert.ok(car.v.pos.z<2);
  car.run(3,1/60,1);
  assert.ok(car.v.pos.z+car.v.halfLen+.6<=6.01);
  const boat=rig({type:'boat',z:4,bed:(_,z)=>z<=6?-2:0,speed:-2});
  boat.run(1,1/60,-1);
  assert.ok(boat.v.pos.z+3<6);
});
test('a boat checks its bow, stays afloat, and both boat and moto can pivot at rest',()=>{
  const r=rig({type:'boat',speed:4,bed:(x,z)=>z>6?0:-2});r.run(2);
  assert.ok(r.v.pos.z<=3.01);
  for(const type of ['motorbike','boat']){
    const parked=rig({type,speed:0});parked.run(1,1/60,0,1);
    assert.ok(Math.abs(parked.v.heading)>=.249);assert.equal(parked.v.pos.z,0);
  }
});
test('touch brake comes to a full stop and waits 0.4 s before reversing',()=>{
  const {vehicles:[v],update}=createVehicles(new Scene(),()=>2,()=>-2,[{type:'motorbike',x:0,z:0}],null);
  const dt=.05;v.vel=.15;update(v,dt,-1,0,0,true);assert.equal(v.vel,0);
  for(let i=0;i<8;i++){update(v,dt,-1,0,0,true);assert.equal(v.vel,0);}
  update(v,dt,-1,0,0,true);assert.ok(v.vel<0);
  v.vel=0;update(v,dt,0,0,0,false);update(v,dt,-1,0,0,true);assert.equal(v.vel,0);
});

test('interact at 11 m/s brakes before dismounting and cannot cross into reverse',async()=>{
  const {requestDismount}=await import('../js/vehicles.js');
  const {readFileSync}=await import('node:fs');
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const handler=main.slice(main.indexOf('function handleInteract('),main.indexOf('// MP-2: nối mạng'));
  let leaves=0;
  const quit=()=>{leaves++;return true;};
  const api=createVehicles(new Scene(),()=>2,()=>-2,[{type:'motorbike',x:0,z:0}],null);
  const v=api.vehicles[0];v.vel=11;v.mounted=true;
  const use=new Function('pState','requestDismount','dismount','gameCtx','ui','isMinigameOpen','nearestInteraction',
    handler+';return handleInteract;')({mounted:v},requestDismount,quit,{}, {isDialogueOpen:()=>false,isInfoOpen:()=>false,isHelpOpen:()=>false},()=>false,()=>({kind:'dismount'}));
  use();assert.equal(leaves,0);assert.equal(v.vel,11);assert.equal(v.pos.z,0);
  for(let i=0;i<100;i++){api.update(v,1/60,1,0,0);assert.ok(v.vel>=0);}
  assert.equal(v.vel,0);assert.ok(v.pos.z>6&&v.pos.z<9);
  assert.match(main,/v\.stopToLeave && v\.vel === 0\) \{ v\.stopToLeave = false; if \(dismount\(\)\) return;/);
});
