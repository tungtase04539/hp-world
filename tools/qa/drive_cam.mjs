// Headless kinematic check, using the same lean model, chase and boom filter as the game.
await import('../../tests/net/register.mjs');
const { Vector3, PerspectiveCamera } = await import('three');
const { createChase } = await import('../../js/drive2/chase.js');
const { stepFeel, createFeel } = await import('../../js/vehfeel.js');
const { default: assert } = await import('node:assert/strict');
const rad = a => Math.atan2(Math.sin(a),Math.cos(a));
const deg = a => Math.abs(rad(a))*180/Math.PI;
const dt=1/60,cam={yaw:Math.PI,pitch:.44,dist:32,cur:32,snap:true,occlude:true,lastDrag:-1e9};
const v={pos:new Vector3(0,2,0),vel:6,heading:0}, eye=new PerspectiveCamera(), target=new Vector3();
let blocked=18, rays=0;
const fp={boom(){rays++;return blocked;}};
const chase=createChase(cam,eye,target,fp,()=>2,{on(){},emit(){}},{group:{}},null);
cam.yaw=0;chase.mount(v);
for(let i=0;i<18;i++)chase.update(v,dt,i*dt*1000);
const mountError=deg(v.heading+Math.PI-cam.yaw);
assert.ok(mountError<30);assert.equal(cam.pitch,.30);assert.equal(cam.dist,18);
const st=createFeel('moto');let time=.3, legacy=Math.PI,peak=0,legacyPeak=0,settle=0,legacySettle=0;
while(v.heading>-Math.PI/2){
  stepFeel(st,{vel:6,steer:1},dt);v.heading=Math.max(-Math.PI/2,v.heading-st.yawRate*dt);time+=dt;
  chase.update(v,dt,time*1000);legacy+=rad(v.heading+Math.PI-legacy)*(1-Math.exp(-2.2*dt));
  peak=Math.max(peak,deg(v.heading+Math.PI-cam.yaw));legacyPeak=Math.max(legacyPeak,deg(v.heading+Math.PI-legacy));
}
const end=time;
for(let i=0;i<120;i++){
  if(deg(v.heading+Math.PI-cam.yaw)>=5)settle=time-end+dt;
  if(deg(v.heading+Math.PI-legacy)>=5)legacySettle=time-end+dt;
  time+=dt;chase.update(v,dt,time*1000);legacy+=rad(v.heading+Math.PI-legacy)*(1-Math.exp(-2.2*dt));
}
assert.ok(peak<12 && settle<=.4);
blocked=6;chase.update(v,dt,4000);const oneFrame=cam.cur;
assert.ok(oneFrame<18 && oneFrame>6);chase.update(v,dt,4017);assert.equal(cam.cur,6);
blocked=18;chase.update(v,dt,4034);assert.ok(cam.cur>6&&cam.cur<7);
blocked=cam.cur-1;chase.update(v,dt,4051);assert.equal(cam.cur,blocked);
const priorYaw=cam.yaw;v.vel=-.8;v.heading+=.2;chase.update(v,dt,4100);assert.ok(Math.abs(cam.yaw-priorYaw-.2)<1e-9);
chase.mount(null);assert.equal(cam.yaw,0);assert.equal(cam.pitch,.44);assert.equal(cam.dist,32);
console.log(JSON.stringify({peakDeg:peak,legacyPeakDeg:legacyPeak,settleS:settle,legacySettleS:legacySettle,mountError,legacyMountError:180,oneFrame,rays}));
const {portraitDriveFov}=await import('../../js/drive2/chase.js');
const portrait=portraitDriveFov(60,430/740);
const horizontal=2*Math.atan(Math.tan(portrait*Math.PI/360)*430/740)*180/Math.PI;
assert.ok(horizontal>=60-1e-9&&portrait<=90);
assert.equal(portraitDriveFov(60,740/430),60);assert.equal(portraitDriveFov(60,.4),90);
console.log(JSON.stringify({portraitVertical:portrait,portraitHorizontal:horizontal}));
