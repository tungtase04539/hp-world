await import('./net/register.mjs');
if(process.env.HVTTURN2_BASE==='1'){const {register}=await import('node:module');register('../tools/qa/hvtturn/base_loader.mjs',import.meta.url);}
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {prepare,sweep,medianSweep}=await import('../tools/qa/hvtturn/audit.mjs');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const hvt=await production('js/lm/cau_hoang_van_thu_turnaround.js');

test('HVTTURN2: full-speed car wheel sampling cannot transfer the rider to the underpass',async()=>{
 const f=await prepare(),p=f.start('car',-46,-1550,Math.PI/2,13.89),deck=p.y;
 for(let i=0;i<120;i++){f.step('car',1/60,13.89);assert.ok(p.y>deck-.3,`frame ${i}: body y=${p.y}, deck=${deck}`);}
 assert.ok(p.x<=f.plan.section(p.z).right-2.3,'entire car body remains inside concrete');
 // A collision must still permit reversing back into the lane.
 const x=p.x;f.pool.car.vel=-3;for(let i=0;i<60;i++)f.step('car',1/60,-3);assert.ok(p.x<x-1,'not stuck against the rail');
});
test('HVTTURN2: dense positions × 16 headings × forward/reverse speeds × 60/20 fps use production movement',async()=>{
 const result=await sweep({dense:true});if(process.env.HVTTURN2_AUDIT_OUT){const fs=await import('node:fs'),{sketch}=await import('../tools/qa/hvtturn/audit.mjs');fs.writeFileSync(process.env.HVTTURN2_AUDIT_OUT+'.json',JSON.stringify(result,null,2));fs.writeFileSync(process.env.HVTTURN2_AUDIT_OUT+'.svg',sketch(result));}console.log('HVTTURN2_DENSE '+JSON.stringify(result.summary));
 assert.ok(result.summary.trajectories>350000);assert.equal(result.summary.exits,0,JSON.stringify(result.failures[0]));assert.equal(result.summary.below,0,JSON.stringify(result.failures[0]));assert.equal(result.summary.median,0,JSON.stringify(result.failures[0]));assert.ok(result.summary.retreats>10000);assert.equal(result.summary.stuck,0,JSON.stringify(result.failures[0]));
});
test('HVTTURN2: last valid deck state rescues a fallen body with its vehicle, never a ground-road user',async()=>{
 const f=await prepare(),{T,plan}=f;
 for(const kind of ['foot','motorbike','car'])for(const fall of [2,-3])for(const z of [-1550,-1300,-1000]){
  const p=f.start(kind,f.plan.section(z).east,z,Math.PI,0),v=kind==='foot'?null:f.pool[kind];
  const ctx={pState:{pos:new T.Vector3().copy(p),mounted:v,yaw:Math.PI,vy:-8},player:{group:new T.Group()},cam:{yaw:0}};
  if(!v)ctx.pState.pos=p;
  hvt.hvtRescueFrame?.(plan,ctx);p.y=fall;
  const rescued=hvt.hvtRescueFrame?.(plan,ctx)??false;
  assert.equal(rescued,true,kind+' fall from last valid deck');assert.ok(p.z>plan.turn&&p.z<plan.south);assert.ok(Math.abs(p.y-f.world.decks.yAt(p.x,p.z,p.y))<.08);assert.equal(ctx.pState.yaw,0);assert.equal(ctx.pState.mounted,v);
  if(v){assert.equal(v.vel,0);assert.equal(v.heading,0);assert.deepEqual(ctx.pState.pos.toArray(),v.pos.toArray());}
 }
 const ground={x:-47,z:-1550,y:2},ctx={pState:{pos:ground}};assert.equal(hvt.hvtRescueFrame?.(plan,ctx)??false,false);assert.equal(ground.y,2);
});
test('HVTTURN2: swept corners and median endpoints stop jumping players and a long tunnelling step',async()=>{
 const f=await prepare(),{plan,world}=f;
 for(const z of [plan.barrier+2,plan.turn,plan.south+2,-1400,-1236,-1000]){
 const s=plan.section(z);for(const side of [-1,1])for(const jump of [0,.8,1.4]){
  const x=side<0?s.left+2:s.right-2;
  assert.equal(world.decks.crossesParapet(x,z,x+side*12,z,s.y+jump),true,`outer rail ${z}/${side}/${jump}`);
 }
 }
 const tip=plan.section(plan.south);for(const x of [tip.gapLeft,tip.gapRight])assert.equal(world.landmarkCollision.canStep({x,y:tip.y,z:plan.south-2},x,plan.south+2,tip.y),false,'closed median tip');
});

test('HVTTURN2: every existing median segment is swept, including both bridge ends',async()=>{
 const f=await prepare(),walls=f.plan.walls?.filter(w=>w.kind==='median')??[];assert.ok(walls.length>400);let checks=0;
 for(const w of walls){const dx=w.b.x-w.a.x,dz=w.b.z-w.a.z,l=Math.hypot(dx,dz),x=(w.a.x+w.b.x)/2,z=(w.a.z+w.b.z)/2,y=(w.a.y+w.b.y)/2;
 for(const sign of [-1,1]){assert.equal(f.world.decks.crossesParapet(x+sign*dz/l,z-sign*dx/l,x-sign*dz/l,z+sign*dx/l,y),true);checks++;}}
 console.log('HVTTURN2_MEDIAN_SEGMENTS '+JSON.stringify({segments:walls.length,checks}));
});

test('HVTTURN2: curved median seam keeps the front wheel and body on rendered asphalt',async()=>{
 const f=await prepare();
 for(const fps of [60,20]){
  const p=f.start('motorbike',-58.970000396765,-936.275059266728,.79208702685112,11.11);p.y=15.075000991;
  for(let i=0;i<fps*2;i++){const ref=p.y;f.step('motorbike',1/fps,11.11);assert.ok(p.y>14,`seam at ${fps} fps/frame ${i}: y=${p.y}`);assert.ok(p.y>=f.world.decks.yAt(p.x,p.z,ref)-.4);}
 }
 assert.equal(f.world.decks.yAt(-54.800331,-931.8224,2),-Infinity,'bridge fallback must not lift an underpass road user');
});

test('HVTTURN2: production movement sweeps the whole median, including every curved fork segment',async()=>{
 const result=await medianSweep();console.log('HVTTURN2_WHOLE_MEDIAN '+JSON.stringify(result.summary));
 if(process.env.HVTTURN2_AUDIT_OUT){const fs=await import('node:fs');fs.writeFileSync(process.env.HVTTURN2_AUDIT_OUT+'-whole-median.json',JSON.stringify(result,null,2));}
 assert.ok(result.summary.trajectories>25000);assert.equal(result.summary.invalidStarts,0);for(const key of ['below','exits','stuck'])assert.equal(result.summary[key],0,JSON.stringify(result.failures[0]));
});
