// Numerical evidence from the actual joystick, vehicle update and traffic simulation.
await import('../../tests/net/register.mjs');
const old = process.argv.includes('--legacy');
if (old) location.search = '?drive2=0';
const {Scene} = await import('three');
const {createVehicles,setVehicleEnv,requestDismount} = await import('../../js/vehicles.js');
const {createFeel,stepFeel} = await import('../../js/vehfeel.js');
const {driveStick,joyVector} = await import('../../js/ui/touchmath.js');
const {setup} = await import('../../tests/net/traffic_sim_fixture.mjs');
setVehicleEnv({wet:0,probe:{at:()=>null}});
const flat=()=>2, water=()=>-2, rad=d=>d*Math.PI/180;
function solve(rows) {
  return (p,r)=>{
    for(const [x,z,radius] of rows) {
      const dx=p.x-x, dz=p.z-z, d=Math.hypot(dx,dz);
      if(d<r+radius){p.x=x+(d?dx/d:1)*(r+radius);p.z=z+(d?dz/d:0)*(r+radius);}
    }
  };
}
function rig(type,x,z,heading,resolve,ground=flat,bed=water) {
  const fleet=createVehicles(new Scene(),ground,bed,[{type,x,z,heading}],resolve);
  const v=fleet.vehicles[0];v.mounted=true;
  let bumps=0;v.v2onBump=()=>bumps++;
  return {v,bumps:()=>bumps,run(n,hz=60,fwd=1,turn=0,brake=false) {
    for(let k=0;k<n;k++)fleet.update(v,1/hz,fwd,turn,k/hz,brake);
  }};
}
const wall=[],cars=[],turns=[],gaps={},stick=[];
const wallRows=Array.from({length:150},(_,i)=>[0,i*.2-5,2]);
for(const hz of [30,60])for(const angle of [5,15,30]){
  const a=rad(angle),r=rig('motorbike',0,0,-a,solve(wallRows));
  r.v.pos.x=2+r.v.r+Math.sin(a)*(r.v.contactOffset||0);r.v.vel=11.11;
  r.run(hz,hz);
  wall.push({hz,angle,retained:r.v.vel/11.11,distance:r.v.pos.z,bumps:r.bumps()});
}
for(const type of ['motorbike','bike','car','boat']){
  for(let cm=50;cm<=340;cm+=5){
    const half=cm/200+.85,rows=[];
    for(const x of [-half,half])for(const z of [-1.3,1.3])rows.push([x,z,.85]);
    const r=rig(type,0,-8,0,solve(rows));r.v.vel=r.v.speed;
    r.run(210);
    if(r.v.pos.z>8&&Math.abs(r.v.pos.x)<.001&&r.bumps()===0){gaps[type]=cm/100;break;}
  }
}
for(const vel of [1,3,5,6,8,11.11,13.89])for(const kind of ['moto','car']){
  const hz=30,st=createFeel(kind),rates=[];
  for(let i=0;i<hz*2;i++){stepFeel(st,{vel,steer:1},1/hz);rates.push(st.yawRate);}
  const yaw=st.yawRate,t90=(1+rates.findIndex(y=>y>=.9*yaw))/hz;
  let overshoot=0;
  for(let i=0;i<hz*2;i++){stepFeel(st,{vel,steer:0},1/hz);overshoot+=st.yawRate/hz*180/Math.PI;}
  (kind==='moto'?turns:cars).push({vel,yaw,minYaw:Math.min(...rates),radius:vel/yaw,t90,overshoot});
}
for(const [x,y] of [[0,0],[5/60,1],[0,.2],[1,1],[Math.cos(rad(10)),Math.sin(rad(10))],[1,0],[Math.cos(rad(5)),-Math.sin(rad(5))],[1,-.35],[1,-.36],[0,-1]]){
  const axes=old?joyVector(0,0,60*x,-60*y):driveStick(0,0,60*x,-60*y,{});
  stick.push({x,y,steer:old?axes.x:axes.steer,throttle:old?axes.y:axes.throttle});
}
const deck=rig('motorbike',1.6,0,-rad(10),null,x=>x>=0?12:2);deck.v.vel=11;deck.run(60);
const pole=rig('motorbike',0,0,0,solve([[0,3,.25]]));pole.v.vel=11.11;pole.run(60);
const rows=[[0,0,1]];for(const [n,d,r] of [[6,1.3,.9],[8,2.6,.5]])for(let i=0;i<n;i++)rows.push([d*Math.cos(i*2*Math.PI/n),d*Math.sin(i*2*Math.PI/n),r]);
const coll=solve(rows),banyan=rig('motorbike',1.1,-5,0,coll);banyan.v.vel=11.11;banyan.run(180);
const q={...banyan.v.pos};coll(q,banyan.v.r);
const backing=rig('motorbike',0,0,0,null);let reverse=0;
while(backing.v.vel>=0&&reverse<60){backing.run(1,60,-1,0,true);reverse++;}
const boat=rig('boat',0,0,0,null,flat,(x,z)=>z>6?0:-2);boat.v.vel=4;boat.run(120);const bow=boat.v.pos.z+3;
const pivots={};for(const type of ['boat','motorbike']){const r=rig(type,0,0,0,null);r.run(60,60,0,1);pivots[type]=Math.abs(r.v.heading);}
const leave=rig('motorbike',0,0,0,null);leave.v.vel=11;
let dismounted=false,brakeFrames=0;
requestDismount(leave.v,()=>{dismounted=true;return true;});
while(!dismounted && brakeFrames<300){
  leave.run(1);brakeFrames++;
  if(leave.v.stopToLeave && leave.v.vel===0)dismounted=true;
}
if(!dismounted)throw Error('Dismount never completed');
const {traffic,a}=setup('car');
for(const other of traffic.agents)if(other!==a)other.kill=true;
traffic.agents.splice(0,traffic.agents.length,a);
const parked=rig('car',-38,77,Math.PI/2,(p,r,v)=>traffic.pushOut(p,r,v));let pushes=0,closest=Infinity;
for(let i=0;i<600;i++){
  const p=parked.v.pos,x=p.x,z=p.z;traffic.update(.05,i*.05,p,p,null,.05,old?null:parked.v);
  closest=Math.min(closest,Math.hypot(a.x-x,a.z-z));parked.run(1,20,0);
  if(Math.hypot(p.x-x,p.z-z)>1e-7)pushes++;
}
console.log(JSON.stringify({old,wall,gaps,turns,cars,stick,deckSpeed:deck.v.vel,deckDistance:deck.v.pos.z,
  polePenetration:Math.max(0,pole.v.pos.z+(pole.v.contactOffset||0)+pole.v.r-2.75),poleSpeed:pole.v.vel,
  banyanResidual:Math.hypot(q.x-banyan.v.pos.x,q.z-banyan.v.pos.z),banyanBumps:banyan.bumps(),reverseS:reverse/60,
  bowOver:Math.max(0,bow-6),pivots,parkedPushFrames:pushes,closest,brakeSeconds:brakeFrames/60,
  brakeDistance:leave.v.pos.z,dismountSpeed:leave.v.vel},null,0));
