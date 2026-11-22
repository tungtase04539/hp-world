await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createFeel, stepFeel } = await import('../js/vehfeel.js');
const { Scene } = await import('three');
const { createVehicles, setVehicleEnv } = await import('../js/vehicles.js');
for(const hz of [20,30,60,120]) test('motorbike full-lock response, radius and release at '+hz+' Hz',()=>{
  const dt=1/hz;let previous=0;
  for(const vel of [.25,1,2,3,4,5,6,7,8,11.11]){
    const st=createFeel('moto'),rates=[];
    for(let i=0;i<hz;i++){stepFeel(st,{vel,steer:1},dt);rates.push(st.yawRate);}
    const steady=rates.at(-1),t90=(1+rates.findIndex(r=>r>=.9*steady))*dt;
    for(let i=0;i<rates.length;i++)assert.ok(rates[i]>=0 && rates[i]>=(rates[i-1]||0)-1e-9);
    if(vel<=8)assert.ok(steady>=previous-1e-9);
    if(vel<=4)assert.ok(vel/steady>=3);
    assert.ok(t90<.2);previous=steady;
    let extra=0;
    for(let i=0;i<hz;i++){stepFeel(st,{vel,steer:0},dt);extra+=st.yawRate*dt;}
    assert.ok(extra*180/Math.PI<3);
  }
});
test('car wheel slew and circle measured at rear axle and body centre',()=>{
  const st=createFeel('car'),dt=1/60;
  for(const steer of [1,1,1,-1,-1,-1]){
    const old=st.wheelAngle||0;stepFeel(st,{vel:13.89,steer},dt);
    assert.ok(Math.abs(st.wheelAngle-old)<=2.5*dt+1e-12);
  }
  setVehicleEnv({wet:0,probe:{at:()=>null}});
  const api=createVehicles(new Scene(),()=>2,()=>-2,[{type:'car',x:0,z:0}],null);
  const v=api.vehicles[0];v.vel=v.speed;
  for(let i=0;i<60;i++)api.update(v,dt,1,1,0);
  const h=v.heading,rx=v.pos.x-v.wb/2*Math.sin(h),rz=v.pos.z-v.wb/2*Math.cos(h);
  const radius=v.vel/v.feel.yawRate,cx=rx-radius*Math.cos(h),cz=rz+radius*Math.sin(h);
  assert.ok(Math.hypot(v.pos.x-cx,v.pos.z-cz)<=20);
  for(let i=0;i<300;i++)api.update(v,dt,1,1,0);
  assert.ok(Math.abs(Math.hypot(v.pos.x-v.wb/2*Math.sin(v.heading)-cx,v.pos.z-v.wb/2*Math.cos(v.heading)-cz)-radius)<1e-7);
});

test('mounted keyboard reaches full lock in ten 60 Hz steps; joystick steering stays direct',async t=>{
  const {initInput,mountedSteer,input,setJoystick}=await import('../js/input.js');
  const win=new EventTarget();
  const doc=globalThis.document;globalThis.document={...doc,querySelector:()=>null};
  t.after(()=>{globalThis.document=doc;});
  const original=globalThis.window;globalThis.window=win;
  const off=initInput();t.after(()=>{off();globalThis.window=original;});
  const key=kind=>{const event=new Event(kind);Object.defineProperty(event,'code',{value:'KeyD'});win.dispatchEvent(event);};
  const v={};key('keydown');assert.equal(input.right,1);
  for(let i=1;i<=10;i++)assert.ok(Math.abs(mountedSteer(v,1/60)-i/10)<1e-9);
  key('keyup');for(let i=0;i<11;i++)mountedSteer(v,1/60);
  setJoystick(.76,0);assert.equal(mountedSteer(v,1/60),.76);setJoystick(0,0);
});
