import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Texture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, NoColorSpace } from 'three';
import { createLutDriver, identityGrade, blendGrades, applyWeatherGrade, blackbody, gradeColor, bakeLut, selectKeys } from '../js/gfx/lut.js';

const disposedError={name:'Error',message:'LUT driver is disposed'};
const inert={layers:0,voxels:0,elapsedMs:0,done:true};
const input={hours:12,sunEl:60,eMax:69,weather:'clear'};
const data={
  keys:[
    {id:'K05',clock:'12:00',branch:'am',anchor:{el:'eMax'},grade:{...identityGrade(),temp:6,contrast:1.08,sat:.94}},
    {id:'K06',clock:'16:00',branch:'pm',anchor:{el:40},grade:{...identityGrade(),temp:-4,lift:.012,evBias:.15}},
    {id:'K07',clock:'17:00',branch:'pm',anchor:{el:10},grade:{...identityGrade(),tint:3,sat:.83}},
  ],
  weather:{clear:{grade:{}},showers:{grade:{temp:-7,contrast:.94,sat:.88}},fog:{grade:{lift:.025,contrast:.86,sat:.76}}},
};
const singleK05={...data,keys:[data.keys[0]]};
const pickK05=()=>({a:'K05',b:'K05',t:0});

// Observe real engine textures at their upload setter and their actual dispose
// events. The setter still runs; no texture, buffer or disposal is substituted.
function traceTextures(t) {
  const descriptor=Object.getOwnPropertyDescriptor(Texture.prototype,'needsUpdate');
  const textures=[],uploads=[],disposals=[],seen=new Set();
  Object.defineProperty(Texture.prototype,'needsUpdate',{...descriptor,set(value){
    if(value&&this.isData3DTexture){
      if(!seen.has(this)){
        seen.add(this);textures.push(this);
        this.addEventListener('dispose',event=>disposals.push(event.target));
      }
      uploads.push({texture:this,bytes:this.image.data});
    }
    descriptor.set.call(this,value);
  }});
  t.after(()=>Object.defineProperty(Texture.prototype,'needsUpdate',descriptor));
  return {textures,uploads,disposals,assertDisposedOnce(){
    assert.equal(disposals.length,textures.length,'every allocation emits exactly one disposal');
    for(const texture of textures)assert.equal(disposals.filter(item=>item===texture).length,1,`texture ${texture.id}`);
  }};
}

function queuedTimers(t) {
  const pending=[];let scheduled=0;
  t.mock.method(globalThis,'setTimeout',(callback,delay,...args)=>{
    assert.equal(delay,0);pending.push(()=>callback(...args));return ++scheduled;
  });
  return {pending,get scheduled(){return scheduled;},async next(){
    assert.ok(pending.length,'a previously scheduled yield is available');
    pending.shift()();await Promise.resolve();await Promise.resolve();
  }};
}

async function drain(promise,timers) {
  let settled=false;promise.then(()=>{settled=true;});
  for(let i=0;i<32&&!settled;i++){
    if(timers.pending.length)await timers.next();
    else {await Promise.resolve();await Promise.resolve();}
  }
  assert.equal(settled,true,'flush settles under the controlled queue');
  assert.equal(await promise,undefined);
}

function terminalSnapshot(driver,trace) {
  return {description:structuredClone(driver.describe()),textures:driver.textures,
    allocations:trace.textures.length,uploads:trace.uploads.length,disposals:trace.disposals.length,
    resources:trace.textures.map(texture=>({texture,bytes:texture.image.data,copy:texture.image.data.slice(),version:texture.version}))};
}

function assertTerminalUnchanged(driver,trace,snapshot) {
  assert.deepEqual(driver.describe(),snapshot.description);
  assert.deepEqual(driver.textures,snapshot.textures);
  assert.equal(trace.textures.length,snapshot.allocations);
  assert.equal(trace.uploads.length,snapshot.uploads);
  assert.equal(trace.disposals.length,snapshot.disposals);
  for(const {texture,bytes,copy,version} of snapshot.resources){
    assert.equal(texture.image.data,bytes);assert.deepEqual(bytes,copy);assert.equal(texture.version,version);
  }
}

test('NX288 stale single-K05 three-tap update throws before allocating a replacement',t=>{
  const trace=traceTextures(t),driver=createLutDriver({data:singleK05,taps:3,now:()=>0,pickKeys:pickK05});
  t.after(()=>driver.dispose());
  const retained=driver.textures.a,staleUpdate=driver.update;
  assert.equal(trace.textures.length,2);driver.dispose();trace.assertDisposedOnce();
  const before=new Texture().id;let thrown;
  try{staleUpdate(input);}catch(error){thrown=error;}
  const after=new Texture().id;
  t.diagnostic(JSON.stringify({threw:!!thrown,allocations:trace.textures.length,retainedA:driver.textures.a===retained,textureIdDelta:after-before}));
  assert.ok(thrown instanceof Error,'disposed update must throw synchronously');
  assert.equal(thrown.message,disposedError.message);
  assert.equal(after,before+1,'no engine texture is allocated by the stale update');
  assert.equal(trace.textures.length,2);assert.equal(driver.textures.a,retained);
  trace.assertDisposedOnce();
});

for(const taps of [1,3])for(const identity of [false,true]){
  test(`NX288 dispose before first update is terminal for taps=${taps}, identity=${identity}`,async t=>{
    const trace=traceTextures(t),timers=queuedTimers(t);let clocks=0,picks=0;
    const driver=createLutDriver({data,taps,identity,now:()=>{clocks++;return 0;},pickKeys:()=>{picks++;return pickK05();}});
    t.after(()=>driver.dispose());
    const {update,slice,flush,dispose}=driver;
    assert.equal(update.constructor.name,'Function');
    assert.equal(dispose(),undefined);const snapshot=terminalSnapshot(driver,trace),reads=clocks;
    const unreadable=new Proxy({}, {get(){assert.fail('disposed update read its input');}});
    assert.throws(()=>update(input),disposedError);
    assert.throws(()=>update(unreadable),disposedError);
    assert.throws(()=>update(),disposedError);
    assert.deepEqual(slice(),inert);assert.deepEqual(slice(),inert);
    const result=flush();assert.ok(result instanceof Promise);assert.equal(await result,undefined);
    assert.equal(dispose(),undefined);assert.equal(dispose(),undefined);
    assert.equal(clocks,reads);assert.equal(picks,0);assert.equal(timers.scheduled,0);
    assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
  });
}

test('NX288 disposal after a partial slice cancels publication and stale changed key pairs',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);let limited=false,reads=0,picks=0,choice=pickK05();
  const driver=createLutDriver({data,taps:1,now:()=>limited?(reads++<2?0:2):0,pickKeys:()=>{picks++;return choice;}});
  t.after(()=>driver.dispose());
  const front=driver.textures.a;assert.equal(driver.update(input),undefined);
  limited=true;assert.deepEqual(driver.slice(),{layers:1,voxels:8,elapsedMs:2,done:false});limited=false;
  assert.equal(driver.textures.a,front);assert.equal(driver.pending,true);
  driver.dispose();assert.equal(driver.pending,false);
  const snapshot=terminalSnapshot(driver,trace),oldPicks=picks;
  choice={a:'K06',b:'K07',t:.75};
  assert.throws(()=>driver.update({...input,hours:17,weather:'fog',weatherIntensity:1,gameDtHours:1}),disposedError);
  assert.deepEqual(driver.slice(),inert);await driver.flush();driver.dispose();
  assert.equal(picks,oldPicks);assert.equal(timers.scheduled,0);
  assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
});

test('NX288 an awaited flush yield can resolve after disposal without another timer or commit',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);
  const driver=createLutDriver({data:singleK05,taps:1,now:()=>0,pickKeys:pickK05});
  t.after(()=>driver.dispose());
  const front=driver.textures.a;driver.update(input);
  const running=driver.flush();assert.ok(running instanceof Promise);
  assert.equal(timers.scheduled,1);assert.equal(timers.pending.length,1);
  assert.equal(driver.describe().lastSlice.voxels,4*32*32);assert.equal(driver.pending,true);
  driver.dispose();const snapshot=terminalSnapshot(driver,trace);
  assert.throws(()=>driver.update({...input,weather:'showers'}),disposedError);
  await driver.flush();assert.equal(timers.scheduled,1);
  await timers.next();await drain(running,timers);
  assert.equal(timers.scheduled,1);assert.equal(timers.pending.length,0);
  assert.equal(driver.textures.a,front);assert.deepEqual(driver.slice(),inert);driver.dispose();
  assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
});

test('NX288 overlapping flushes settle when their existing yields resume after disposal',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);
  const driver=createLutDriver({data:singleK05,taps:1,now:()=>0,pickKeys:pickK05});
  t.after(()=>driver.dispose());driver.update(input);
  const first=driver.flush(),second=driver.flush();assert.equal(timers.scheduled,2);
  driver.dispose();const snapshot=terminalSnapshot(driver,trace);
  await timers.next();await timers.next();await Promise.all([first,second,driver.flush()]);
  assert.equal(timers.scheduled,2);assert.equal(timers.pending.length,0);
  assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
});

// A caller clock is synchronous code: disposal can happen inside the first
// clock read or the final elapsed-time read of a slice that finishes the bake.
for(const cancelAt of [1,1+4*32*32/8+1]){
  test(`NX288 disposal in slice clock read ${cancelAt} prevents final commit and flush scheduling`,async t=>{
    const trace=traceTextures(t),timers=queuedTimers(t);let armed=false,reads=0,driver;
    driver=createLutDriver({data:singleK05,taps:1,pickKeys:pickK05,now:()=>{
      if(armed&&++reads===cancelAt)driver.dispose();return 0;
    }});
    t.after(()=>driver.dispose());driver.update(input);
    for(let i=0;i<7;i++)assert.equal(driver.slice().done,false);
    const front=driver.textures.a;armed=true;const flushing=driver.flush();
    assert.equal(timers.scheduled,0,'disposal inside the slice prevents a new yield');
    await flushing;
    assert.ok(reads>=cancelAt);assert.equal(driver.pending,false);assert.equal(driver.textures.a,front);
    assert.equal(trace.uploads.length,2,'the completed baker cannot upload to the disposed back texture');
    assert.equal(timers.scheduled,0);assert.deepEqual(driver.slice(),inert);
    assert.throws(()=>driver.update(input),disposedError);trace.assertDisposedOnce();
  });
}

test('NX288 live one-tap bytes, four-layer slices, two-second cadence and front/back swaps survive terminal disposal',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);let at=0;
  const driver=createLutDriver({data:singleK05,taps:1,now:()=>at,pickKeys:pickK05});
  t.after(()=>driver.dispose());const first=driver.textures.a;
  driver.update(input);await drain(driver.flush(),timers);
  const second=driver.textures.a;assert.notEqual(second,first);assert.equal(trace.textures.length,2);
  assert.equal(driver.describe().totalSlices,8);assert.equal(timers.scheduled,8);
  assert.deepEqual(second.image.data,bakeLut(data.keys[0].grade));
  const beforeCadence=driver.describe().totalSlices;
  driver.update({...input,weather:'showers',gameDtHours:1/3600});assert.equal(driver.pending,false);
  at=1000;driver.update({...input,weather:'showers',gameDtHours:1/3600});assert.equal(driver.pending,true);
  assert.equal(driver.weatherWeight,.5);assert.equal(driver.textures.a,second);
  await drain(driver.flush(),timers);assert.equal(driver.textures.a,first);
  assert.equal(driver.describe().totalSlices,beforeCadence+8);assert.equal(timers.scheduled,16);
  assert.deepEqual(first.image.data,bakeLut(applyWeatherGrade(data.keys[0].grade,blendGrades(identityGrade(),data.weather.showers.grade,.5))));
  driver.dispose();const snapshot=terminalSnapshot(driver,trace);
  assert.throws(()=>driver.update({...input,weather:'fog',gameDtHours:1}),disposedError);
  await driver.flush();driver.dispose();assert.equal(timers.scheduled,16);
  assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
});

test('NX288 three-tap live key replacements and wet crossfade keep bytes and dispose all resource identities once',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);let at=0,choice={a:'K05',b:'K06',t:.25};
  const driver=createLutDriver({data,taps:3,now:()=>at,pickKeys:()=>choice});
  t.after(()=>driver.dispose());driver.update({...input,weather:'showers'});
  assert.equal(trace.textures.length,5);assert.equal(trace.disposals.length,0);
  const pair=driver.textures,base=blendGrades(data.keys[0].grade,data.keys[1].grade,.25);
  assert.deepEqual(pair.a.image.data,bakeLut(data.keys[0].grade));
  assert.deepEqual(pair.b.image.data,bakeLut(data.keys[1].grade));
  const wet=bakeLut(applyWeatherGrade(base,data.weather.showers.grade));
  assert.deepEqual(pair.weather.image.data,wet);
  at=2000;driver.update({...input,weather:'showers'});assert.equal(driver.weatherWeight,1);
  driver.update({...input,weather:'fog'});const fog=driver.textures.weather;
  assert.notEqual(fog,pair.weather);assert.deepEqual(fog.image.data,wet);
  assert.equal(trace.textures.length,6);assert.deepEqual(trace.disposals,[pair.weather]);
  const end=bakeLut(applyWeatherGrade(base,data.weather.fog.grade));
  at=3000;driver.update({...input,weather:'fog'});
  assert.deepEqual(fog.image.data,Uint8Array.from(wet,(v,i)=>Math.round(v+(end[i]-v)*.5)));
  // A changed time mix does not replace either immutable time-key texture.
  choice={...choice,t:.75};driver.update({...input,weather:'fog'});
  assert.equal(driver.mix,.75);assert.equal(driver.textures.a,pair.a);assert.equal(driver.textures.b,pair.b);
  assert.equal(trace.textures.length,6);
  driver.dispose();const snapshot=terminalSnapshot(driver,trace);
  choice={a:'K06',b:'K07',t:.5};
  assert.throws(()=>driver.update({...input,hours:17,weather:'clear'}),disposedError);
  assert.deepEqual(driver.slice(),inert);await driver.flush();driver.dispose();
  assert.equal(timers.scheduled,0);assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
});

test('NX288 terminal state is established before disposal events can call dispose or stale update',t=>{
  const trace=traceTextures(t),driver=createLutDriver({data:singleK05,taps:3,now:()=>0,pickKeys:pickK05});
  t.after(()=>driver.dispose());let entered=false,thrown;
  driver.textures.a.addEventListener('dispose',()=>{
    if(entered)return;entered=true;driver.dispose();
    try{driver.update(input);}catch(error){thrown=error;}
  });
  driver.dispose();assert.equal(entered,true);
  assert.ok(thrown instanceof Error);assert.equal(thrown.message,disposedError.message);
  assert.equal(trace.textures.length,2);driver.dispose();trace.assertDisposedOnce();
});

for(const cancelFrom of ['picker','clock']){
  test(`NX288 disposal in the update ${cancelFrom} callback prevents replacements and retained state`,async t=>{
    const trace=traceTextures(t),timers=queuedTimers(t);let armed=false,driver;
    const cancel=()=>{if(armed){armed=false;driver.dispose();}};
    driver=createLutDriver({data:singleK05,taps:3,
      now:()=>{if(cancelFrom==='clock')cancel();return 0;},
      pickKeys:()=>{if(cancelFrom==='picker')cancel();return pickK05();},
    });
    t.after(()=>driver.dispose());const textures=driver.textures;armed=true;
    assert.throws(()=>driver.update({...input,weather:'fog'}),disposedError);
    assert.equal(driver.describe().selection,null);assert.equal(driver.describe().weather,'clear');
    assert.deepEqual(driver.textures,textures);assert.equal(trace.textures.length,2);
    const snapshot=terminalSnapshot(driver,trace);
    assert.deepEqual(driver.slice(),inert);await driver.flush();driver.dispose();
    assert.equal(timers.scheduled,0);assertTerminalUnchanged(driver,trace,snapshot);trace.assertDisposedOnce();
  });
}

test('NX288 disposal in a live replacement event releases each texture once and stops later replacements',async t=>{
  const trace=traceTextures(t),timers=queuedTimers(t);let choice={a:'K05',b:'K06',t:.25};
  const driver=createLutDriver({data,taps:3,now:()=>0,pickKeys:()=>choice});
  t.after(()=>driver.dispose());driver.update(input);assert.equal(trace.textures.length,5);
  let entered=false;
  driver.textures.a.addEventListener('dispose',()=>{if(!entered){entered=true;driver.dispose();}});
  choice={a:'K06',b:'K07',t:.75};
  assert.throws(()=>driver.update(input),disposedError);
  assert.equal(entered,true);assert.equal(trace.textures.length,6,'only the replacement created before the disposal event exists');
  assert.equal(driver.describe().selection,null);trace.assertDisposedOnce();
  const snapshot=terminalSnapshot(driver,trace);
  assert.throws(()=>driver.update(input),disposedError);assert.deepEqual(driver.slice(),inert);
  await driver.flush();driver.dispose();assert.equal(timers.scheduled,0);
  assertTerminalUnchanged(driver,trace,snapshot);
});

test('NX288 all provided exports retain their anchors, numerical behaviour and texture format',t=>{
  const source=readFileSync(new URL('../js/gfx/lut.js',import.meta.url),'utf8');
  for(const name of ['createLutDriver','identityGrade','blendGrades','applyWeatherGrade','blackbody','gradeColor','bakeLut','selectKeys']){
    assert.match(source,new RegExp('export (?:async )?function '+name+'\\(','m'));
  }
  const neutral=identityGrade();assert.equal(neutral.temp,0);assert.equal(neutral.contrast,1);
  assert.deepEqual(blendGrades(neutral,{...neutral,temp:10},.25),{...neutral,temp:2.5});
  assert.deepEqual(applyWeatherGrade(neutral,{temp:-4,contrast:.9}),{...neutral,temp:-4,contrast:.9});
  const expected=[1.2186802502912368,.9799349194974822,.554835517499773];
  blackbody(3500).forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<1e-12));
  gradeColor([.2,.4,.8],neutral).forEach((value,i)=>assert.ok(Math.abs(value-[.2,.4,.8][i])<1e-12));
  const bytes=bakeLut(neutral,2);assert.deepEqual(bytes,Uint8Array.from([
    0,0,0,255,255,0,0,255,0,255,0,255,255,255,0,255,
    0,0,255,255,255,0,255,255,0,255,255,255,255,255,255,255,
  ]));
  const selected=selectKeys(data,{hours:16,sunEl:25,eMax:69});
  assert.equal(selected.a,data.keys[1]);assert.equal(selected.b,data.keys[2]);assert.equal(selected.t,.5);
  const driver=createLutDriver({identity:true,now:()=>0});t.after(()=>driver.dispose());
  assert.equal(driver.update(input),undefined);assert.deepEqual(driver.slice(),inert);
  for(const texture of Object.values(driver.textures)){
    assert.ok(texture instanceof Texture);assert.equal(texture.isData3DTexture,true);
    assert.deepEqual([texture.image.width,texture.image.height,texture.image.depth],[32,32,32]);
    assert.equal(texture.format,RGBAFormat);assert.equal(texture.type,UnsignedByteType);
    assert.equal(texture.minFilter,LinearFilter);assert.equal(texture.magFilter,LinearFilter);
    assert.equal(texture.wrapS,ClampToEdgeWrapping);assert.equal(texture.wrapT,ClampToEdgeWrapping);assert.equal(texture.wrapR,ClampToEdgeWrapping);
    assert.equal(texture.colorSpace,NoColorSpace);assert.equal(texture.unpackAlignment,1);assert.equal(texture.generateMipmaps,false);
    assert.equal(createHash('sha256').update(texture.image.data).digest('hex'),createHash('sha256').update(bakeLut(neutral)).digest('hex'));
  }
});
