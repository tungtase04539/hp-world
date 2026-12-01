await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {createWeather}=await import('../js/weatherfx.js');
const {WEATHER_EPOCH,WEATHER_SURFACE_U}=await import('../js/weather.js');
const {setTrafficClock,trafficNow}=await import('../js/traffic_rules.js');

// Exercise the production weather owner. Only this fixture supplies wall time;
// native GPU captures leave Date, performance and RAF untouched.
function clockCase(hostname,search,visit){
 const saved={location:globalThis.location,now:Date.now,dispatch:window.dispatchEvent,CustomEvent:globalThis.CustomEvent};
 let ms=WEATHER_EPOCH+1234567;
 globalThis.location={hostname,search};Date.now=()=>ms;
 window.dispatchEvent=()=>true;globalThis.CustomEvent??=class {constructor(type,options){this.type=type;this.detail=options?.detail;}};
 setTrafficClock(()=>Date.now());
 const scene=new T.Scene(),dayNight={mode:'vietnam',hours:20.5,night:1,setWeather(){},syncTo(){}};
 let weather;
 try{
  weather=createWeather(scene,{},dayNight,null);weather.force('showers',true);
  const read=()=>{weather.update();return {rain:scene.getObjectByName('weather_rain').material.uniforms.uTime.value,wet:WEATHER_SURFACE_U.time.value,traffic:trafficNow()};};
  visit({read,advance:dt=>{ms+=dt;},weather,scene});
 }finally{
  weather?.dispose();globalThis.location=saved.location;Date.now=saved.now;window.dispatchEvent=saved.dispatch;
  if(saved.CustomEvent===undefined)delete globalThis.CustomEvent;else globalThis.CustomEvent=saved.CustomEvent;
  setTrafficClock(()=>Date.now());
 }
}

for(const host of ['127.0.0.1','localhost','192.168.1.7']){
 test(`GFX2FIXbRFUFU ${host} freezes rain, splash and wet phase under explicit QA timefreeze`,()=>{
  clockCase(host,'?qa=1&timefreeze=1',({read,advance})=>{
   const first=read();
   for(const dt of [17,2222,3600123]){advance(dt);const next=read();assert.equal(next.rain,first.rain,'Rain/splash phase cannot consume native milliseconds');assert.equal(next.wet,first.wet,'Wet surface phase must use the same frozen clock');}
  });
 });
 test(`GFX2FIXbRFUFU ${host} freezes the existing traffic clock only in explicit QA timefreeze`,()=>{
  clockCase(host,'?qa=1&timefreeze=1',({read,advance})=>{const first=read();advance(45000);assert.equal(read().traffic,first.traffic,'Signal aspects cannot drift between frozen captures');});
 });
}

for(const [hostname,search]of [['example.com','?qa=1&timefreeze=1'],['localhost','?timefreeze=1'],['localhost','?qa=1'],['localhost','?qa=1&timefreeze=0'],['192.168.1.7','?timefreeze=1']]){
 test(`GFX2FIXbRFUFU live clocks remain native on ${hostname}${search}`,()=>{
  clockCase(hostname,search,({read,advance})=>{
   const first=read();advance(2222);const next=read();
   assert.ok(Math.abs(next.rain-first.rain-2.222)<1e-9);assert.equal(next.wet,next.rain);assert.ok(Math.abs(next.traffic-first.traffic-2.222)<1e-6);
  });
 });
}

test('GFX2FIXbRFUFU frozen animation still applies explicit weather edits',()=>{
 clockCase('localhost','?qa=1&timefreeze=1',({read,advance,weather,scene})=>{
  const before=read(),rain=scene.getObjectByName('weather_rain');assert.equal(rain.visible,true);
  advance(30000);weather.force('clear',true);read();assert.equal(rain.visible,false);
  weather.force('showers',true);assert.deepEqual(read(),before);assert.equal(rain.visible,true);
 });
});
