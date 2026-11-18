// Chủ dự án 18/11/2026: "Bỏ thời tiết đi nhé, tôi thấy có những lúc vào game nhìn rất tối mà lúc ấy trời sáng".
// (1) js/weather_flag.js: thời tiết máy khách tắt mặc định ⇒ luôn trời quang (hình, đường ướt, âm thanh, lối chơi);
//     QA ?weather=on khôi phục lịch ENV5; __hp.weather.force vẫn dùng được.
// (2) giờ tăng tốc 'fast' cũ (khoá v1, kể cả do nút truyện ghi bền) không còn làm mọi lần vào chạy ngày 24 phút.
await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const T=await import('three');
const {WEATHER_LIVE,weatherLive,clearWeather}=await import('../js/weather_flag.js');
const {createWeather}=await import('../js/weatherfx.js');
const {createWeatherSchedule,weatherScheduleOptions,WEATHER_EPOCH,WEATHER_WET_U,WEATHER_SURFACE_U}=await import('../js/weather.js');
const {weatherLight}=await import('../js/gfx/sky/tod.js');
const {createFog2Pass}=await import('../js/gfx/weather/fog2.js');
const {gustSchedule}=await import('../js/audio/weather_sfx.js');
const {loadTimeMode,saveTimeMode,TIME_MODE_KEY}=await import('../js/game_time.js');
const {setTrafficClock}=await import('../js/traffic_rules.js');

// Real ENV5 schedule (display mode 'vietnam', solo) — find instants the old client rendered as rain/fog/storm.
const schedule=createWeatherSchedule(weatherScheduleOptions(false,'vietnam'));
const wetTimes=[];
for(let t=WEATHER_EPOCH+86400000*300;wetTimes.length<6&&t<WEATHER_EPOCH+86400000*330;t+=600000){
  const w=schedule.sample(t);if(['showers','thunderstorm','drizzle','fog','overcast'].includes(w.state)&&(w.precipitation>.2||w.fog>.3||w.cloud>.85))wetTimes.push(t);
}

function withWeather(hostname,search,visit){
  const saved={location:globalThis.location,now:Date.now,dispatch:window.dispatchEvent,CustomEvent:globalThis.CustomEvent};
  let ms=wetTimes[0];const events=[];
  globalThis.location={hostname,search};Date.now=()=>ms;
  window.dispatchEvent=e=>{events.push(e);return true;};globalThis.CustomEvent??=class {constructor(type,options){this.type=type;this.detail=options?.detail;}};
  setTrafficClock(()=>Date.now());
  const scene=new T.Scene(),seen=[];
  const dayNight={mode:'vietnam',hours:8,night:0,setWeather(w){seen.push(w);},syncTo(){},hemi:{color:new T.Color(1,1,1)}};
  let weather;
  try{weather=createWeather(scene,{},dayNight,null);visit({weather,scene,seen,events,at:t=>{ms=t;}});}
  finally{
    weather?.dispose();globalThis.location=saved.location;Date.now=saved.now;window.dispatchEvent=saved.dispatch;
    if(saved.CustomEvent===undefined)delete globalThis.CustomEvent;else globalThis.CustomEvent=saved.CustomEvent;
    setTrafficClock(()=>Date.now());
  }
}

test('weather flag: off by default on every host; only a QA page with ?weather=on restores it',()=>{
  assert.equal(WEATHER_LIVE,false);
  assert.equal(weatherLive(''),false);assert.equal(weatherLive('?weather=on'),false,'public page (qa=false) cannot turn weather back on');
  assert.equal(weatherLive('?weather=on',true),true);assert.equal(weatherLive('weather=on&qa=1',true),true);
  assert.equal(weatherLive('?weather=showers',true),false);assert.equal(weatherLive(undefined,true),false);
  assert.ok(wetTimes.length>=3,'fixture must contain real rain/fog/overcast instants of the schedule');
});

for(const [host,search] of [['phocang.app',''],['127.0.0.1','?qa=1'],['localhost','?qa=1&time=08:00&timefreeze=1']]){
  test(`weather off ${host}${search}: every frame is clear, dry, silent and has no gameplay effect`,()=>{
    withWeather(host,search,({weather,scene,seen,events,at})=>{
      assert.equal(weather.live,false);
      for(const t of wetTimes){
        at(t);const w=weather.update();
        assert.equal(schedule.sample(t).state!=='clear',true,'schedule itself is not clear here');
        assert.equal(w.state,'clear');assert.equal(w.from,'clear');
        for(const k of ['precipitation','fog','wetness'])assert.equal(w[k],0,k);
        assert.equal(w.wind,.1,'clear-preset breeze (kites)');
        assert.equal(w.cloud,.4);assert.equal(w.temperatureBand,'mild');assert.equal(w.riverFog,false);
        assert.deepEqual(w.windVector,{x:.1,z:.03});
        assert.equal(scene.getObjectByName('weather_rain').visible,false,'no rain particles');
        assert.equal(WEATHER_WET_U.value,0,'roads stay dry');assert.equal(WEATHER_SURFACE_U.rain.value,0);
        assert.equal(seen.at(-1).state,'clear');assert.equal(seen.at(-1).precipitation,0);assert.equal(seen.at(-1).fog,0);
        assert.deepEqual(weather.gameplay(),{grip:1,umbrella:false,shelter:false});
        assert.match(weather.current.label,/^(Nắng|Trời quang)$/,'UI never claims rain');
        // Audio: rain/shelter ambience follows precipitation, gusts need wind ≥ .45 (weather_sfx.js).
        assert.equal(weather.rendered.precipitation,0);assert.deepEqual(gustSchedule({wind:weather.rendered.wind}),[]);
        // Sky/light: the clear sample cannot inherit a stormy 'from' state in tod.weatherLight.
        const light=weatherLight({...w,now:t});
        for(const [k,v] of [['sunMul',1],['skyMul',1],['ambMul',1],['fogMul',1],['shadowMode',0]])assert.equal(light[k],v,k);
      }
      assert.deepEqual(events.filter(e=>e.type==='weatherchange').map(e=>e.detail.state),['clear'],'one clear state, no rain notifications');
    });
  });
}

test('QA ?weather=on restores the ENV5 schedule; force() still works while weather is off',()=>{
  withWeather('127.0.0.1','?qa=1&weather=on',({weather,at})=>{
    assert.equal(weather.live,true);
    for(const t of wetTimes){at(t);const w=weather.update(),s=schedule.sample(t);assert.equal(w.state,s.state);assert.equal(w.precipitation,s.precipitation);assert.equal(w.riverFog,undefined);}
  });
  withWeather('127.0.0.1','?qa=1',({weather,at,scene})=>{
    at(wetTimes[0]);assert.equal(weather.update().state,'clear');
    assert.equal(weather.force('showers',true),true);
    const w=weather.update();assert.equal(w.state,'showers');assert.ok(w.precipitation>.8);assert.equal(scene.getObjectByName('weather_rain').visible,true);
    weather.force(null,true);assert.equal(weather.update().state,'clear');
  });
  withWeather('phocang.app','?weather=on',({weather})=>{assert.equal(weather.live,false,'public hosts ignore ?weather=on');});
});

test('river fog (morning/evening, independent of the weather state) stays off when weather is off',()=>{
  const fog=createFog2Pass({profile:'T1'});
  try{
    const frame={hours:6.2,sunEl:4,rising:true,weather:clearWeather({state:'clear',season:'winter',humidity:.9})};
    fog.update({...frame,weather:{...frame.weather,riverFog:undefined}});assert.ok(fog.uniforms.gfx4d_fogAmount.value>.5,'fixture: clear dawn normally forms river fog');
    fog.update(frame);assert.equal(fog.uniforms.gfx4d_fogAmount.value,0);
  }finally{fog.dispose();}
});

test('stale accelerated clock: old v1 "fast" is ignored, story shortcut is session only, Settings choice persists',()=>{
  const saved={localStorage:globalThis.localStorage,sessionStorage:globalThis.sessionStorage,window:globalThis.window};
  const local=new Map([['hp3d.timeMode.v1','fast']]),session=new Map(),events=[];
  const store=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
  globalThis.localStorage=store(local);globalThis.sessionStorage=store(session);globalThis.window={dispatchEvent:e=>events.push(e.detail)};
  try{
    assert.equal(loadTimeMode(),'vietnam','a stale v1 fast (old default/story jump) no longer survives into a new visit');
    saveTimeMode('fast',{persist:false});assert.equal(loadTimeMode(),'fast','story jump applies to this session');
    assert.equal(local.get(TIME_MODE_KEY),undefined,'…but is not written to the persistent choice');
    session.clear();assert.equal(loadTimeMode(),'vietnam','next visit: real Vietnam time');
    saveTimeMode('fast');assert.equal(local.get(TIME_MODE_KEY),'fast');assert.equal(loadTimeMode(),'fast','explicit Settings choice persists');
    saveTimeMode('fast',{persist:false});saveTimeMode('vietnam');assert.equal(loadTimeMode(),'vietnam','a persistent choice clears the session override');
    assert.deepEqual(events,['fast','fast','fast','vietnam']);
    globalThis.sessionStorage=undefined;assert.equal(loadTimeMode(),'vietnam','no sessionStorage is safe');
  }finally{Object.assign(globalThis,saved);}
});

test('story "accelerated game time" button does not persist the fast clock',async()=>{
  const fs=await import('node:fs');
  const src=fs.readFileSync(new URL('../js/ui/story3.js',import.meta.url),'utf8');
  assert.doesNotMatch(src,/saveTimeMode\('fast'\)/);assert.match(src,/saveTimeMode\('fast',\{persist:false\}\)/);
});

test('weather off keeps the clear-preset breeze so kites still fly inland (review 18/11)', async () => {
  const { clearWeather } = await import('../js/weather_flag.js');
  const { PRESETS } = await import('../js/weather.js');
  const w = clearWeather();
  assert.equal(w.wind, PRESETS.clear[4]);
  assert.ok(w.wind > 0, 'wind 0 drops kites to the calm-stall base');
});
