await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {installLightGrid}=await import('../js/gfx/light/index.js');
const {createLightGrid}=await import('../js/gfx/light/lightgrid.js');
const {lampActivity}=await import('../js/gfx/light/lamps.js');
const {FileAudio}=await import('../js/audio_files.js');
const {installWeatherSfx,gustSchedule}=await import('../js/audio/weather_sfx.js');
const {createClouds}=await import('../js/gfx/sky/clouds.js');
const {transitionAt,weatherLight}=await import('../js/gfx/sky/tod.js');

test('GFX2FIXbRFU an immediate rendered weather endpoint supersedes a stale canonical window',()=>{
 const weather={state:'clear',from:'cloudy',cloud:.4,transitionStart:1000,transitionEnd:61000,now:2000};
 assert.equal(transitionAt(weather),1,'QA force(clear, true) already rendered the complete clear endpoint');
 assert.deepEqual(weatherLight(weather),weatherLight({state:'clear'}),'Lighting must describe the rendered weather');
 assert.equal(transitionAt({...weather,cloud:.525,now:31000}),.5,'A real intermediate window still follows its native phase');
 assert.equal(transitionAt({...weather,transitionT:.25}),.25,'Explicit normalized progress keeps priority');
});

for(const profile of ['T3','T1'])test(`GFX2FIXbRFU ${profile} pauses authored cloud windows and resumes without native-time catch-up`,()=>{
 const clouds=createClouds({profile});
 const weather={state:'showers',from:'clear',transitionStart:1000,transitionEnd:61000};
 const visual=()=>{const {t,cloud,light,wind}=clouds.state();return structuredClone({t,cloud,light,wind,offset:clouds.info().offsetM});};
 try{
  clouds.update({weather:{...weather,now:16000}});
  const before=visual();
  assert.equal(before.t,.15625,'The first sample joins the authored window at its real phase');
  for(const [dt,now] of [[1,17000],[10,27000],[3600,3627000]]){
   clouds.update({dt,gameDt:dt,timefreeze:true,weather:{...weather,now}});
   assert.deepEqual(visual(),before,'Cloud shape, lighting and blend cannot progress during freeze');
  }
  clouds.update({dt:15,weather:{...weather,now:3642000}});
  assert.ok(Math.abs(clouds.state().t-.5)<1e-12,'Resume adds only fifteen active seconds to the quarter-window phase');
  clouds.update({dt:30,weather:{...weather,now:3672000}});
  assert.equal(clouds.state().t,1,'The resumed transition must finish');
  clouds.update({timefreeze:true,weather:{state:'cloudy',from:'clear',transitionStart:4000000,transitionEnd:4060000,now:4030000}});
  assert.equal(clouds.state().t,.5,'A new explicit weather snapshot can be applied while frozen');
 }finally{clouds.dispose();}
});

for(const profile of ['T3','T1'])test(`GFX2FIXbRFU ${profile} freezes lamp stagger and HPS warm-up, with no catch-up`,()=>{
 const lamp={id:'frozen-hps',type:'L_HPS_COBRA',x:0,y:9.4,z:0,seed:0x40000000};
 const installed=installLightGrid({scene:new T.Scene(),world:{gfxLightExtra:[lamp]},profile});
 const frame={sunEl:0,rising:false,hours:17.7,night:.5,weather:{cloud:.4,precipitation:0},playerPos:{x:0,y:0,z:0}};
 try{
  installed.update({...frame,realDt:0});
  installed.update({...frame,realDt:40});
  const sample=installed.grid.sample(0,0,0),renders=installed.grid.stats().staticRenders;
  assert.ok(sample.some(v=>v>0),'The HPS lamp must be in its warm-up before freezing');
  for(const realDt of [1,10,90,3600]){
   installed.update({...frame,realDt,timefreeze:true});
   assert.deepEqual(installed.grid.sample(0,0,0),sample,'No warm-up or stagger progresses while frozen');
   assert.equal(installed.grid.stats().staticRenders,renders,'Frozen lamps must not dirty the static texture');
  }
  installed.update({...frame,realDt:1,timefreeze:false});
  const resumed=installed.grid.sample(0,0,0),expected=lampActivity({...frame,realSeconds:41,lamp}),control=createLightGrid({profile});
  try{control.setSources({lamps:[{...lamp,...expected}]});control.update({...frame,realDt:0});assert.deepEqual(resumed,control.sample(0,0,0),'Resume advances one second, not the frozen hour');}finally{control.dispose();}
  assert.notDeepEqual(resumed,sample,'The clock must resume');
 }finally{installed.dispose();}
});

test('GFX2FIXbRFU frozen grid applies explicit edits and resumes its one-second refresh from paused time',()=>{
 const lamp={id:'edit',type:'L_LED_COBRA',x:0,y:9.4,z:0,seed:0,on:true,intensity:.2};
 const grid=createLightGrid({profile:'T3'}),frame={playerPos:{x:0,y:0,z:0},night:1};
 try{
  grid.setSources({lamps:[lamp]});grid.update({...frame,realDt:0});
  lamp.intensity=.3;grid.update({...frame,realDt:1000,timefreeze:true});
  const edited=grid.sample(0,0,0);assert.ok(edited.some(v=>v>0));assert.equal(grid.stats().staticRenders,2,'A manual edit must be visible even though the clock is paused');
  lamp.intensity=.4;grid.update({...frame,realDt:.25});
  assert.equal(grid.stats().staticRenders,2,'Frozen seconds cannot satisfy the refresh interval on resume');
  grid.update({...frame,realDt:.75});assert.equal(grid.stats().staticRenders,3);assert.notDeepEqual(grid.sample(0,0,0),edited);
 }finally{grid.dispose();}
});

test('GFX2FIXbRFU grid refresh does not bank frozen seconds for a later source change',()=>{
 const lamp={id:'refresh',type:'L_LED_COBRA',x:0,y:9.4,z:0,on:true,intensity:.2},grid=createLightGrid({profile:'T3'});
 try{
  grid.setSources({lamps:[lamp]});grid.update({realDt:0});
  grid.update({realDt:3600,timefreeze:true});
  lamp.intensity=.3;grid.update({realDt:.25,timefreeze:false});
  assert.equal(grid.stats().staticRenders,1,'The frozen hour is not a refresh credit');
  grid.update({realDt:.75});assert.equal(grid.stats().staticRenders,2);
 }finally{grid.dispose();}
});

test('GFX2FIXbRFU local frozen audio does not advance automatic call deadlines; public and injected clocks remain live',async()=>{
 const saved=globalThis.location;
 const context={currentTime:0,listener:{},createGain:()=>({gain:{value:0,setTargetAtTime(){}},connect(){},disconnect(){}})};
 const recipes={districts:{street:{events:[{key:'call',type:'call',ids:['voice-test'],meanGap:.005,minGap:.005}]}}};
 const options={opusSupported:true,recipes,random:()=>.5,fetch:async()=>{throw Error('Unexpected request');}};
 const create=(hostname,search,extra={})=>{globalThis.location={hostname,search};return new FileAudio(context,{},1,{...options,...extra});};
 const files=[];
 try{
  const frozen=create('localhost','?qa=1&timefreeze=1');files.push(frozen);
  frozen.layers.available=()=>true;
  const requests=[];frozen.layers.play=request=>{requests.push(request);return null;};
  const env={hour:7,region:'street',precipitation:0};
  const before=frozen.clock();frozen.update(env);
  await new Promise(resolve=>setTimeout(resolve,30));
  for(let i=0;i<40;i++){frozen.update(env);context.currentTime+=5;}
  await Promise.resolve();await Promise.resolve();
  assert.deepEqual(requests,[],'A frozen scene cannot choose a new ambient request');
  assert.equal(frozen.clock(),before,'Native waiting must not enter the frozen schedule');
  let clock=0;const injected=create('127.0.0.1','?qa=1&timefreeze=1',{clock:()=>clock});files.push(injected);
  injected.layers.available=()=>true;injected.layers.play=request=>{requests.push(request);return null;};
  injected.update(env);clock=3;injected.update(env);assert.ok(injected.layers.pending,'Explicit fixture clocks can advance the real scheduler');
  for(const [host,query] of [['example.com','?qa=1&timefreeze=1'],['localhost','?qa=1'],['localhost','?timefreeze=1']]){
   const live=create(host,query);files.push(live);assert.ok(live.clock()>0,'Normal playback keeps native time: '+host+query);
  }
 }finally{for(const file of files)file.dispose();globalThis.location=saved;}
});

test('GFX2FIXbRFU frozen local weather cannot request a gust; live/public weather keeps the seeded schedule',()=>{
 const saved=globalThis.location,weather={revision:37,state:'showers',wind:.8,transitionStart:1800000000000};
 const at=gustSchedule({revision:37,wind:.8})[0].timeS*1000;
 try{
  for(const [hostname,search,frozen]of [['127.0.0.1','?qa=1&timefreeze=1',true],['example.com','?qa=1&timefreeze=1',false],['localhost','?qa=1',false]]){
   globalThis.location={hostname,search};let callback,now=weather.transitionStart;const calls=[];
   const fx=installWeatherSfx({audio:{event:name=>calls.push(name)},getWeather:()=>({...weather,now}),raf:fn=>(callback=fn,1),caf(){}});
   try{callback();now+=at;callback();assert.deepEqual(calls,frozen?[]:['weather.gust'],hostname+search);}
   finally{fx.dispose();}
  }
 }finally{globalThis.location=saved;}
});
