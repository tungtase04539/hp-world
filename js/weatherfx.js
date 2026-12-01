import * as THREE from 'three';
import { LIGHTGRID_GLSL } from './gfx/light/lightgrid.js';
import { TIER } from './device.js';
import { waterSD, groundHeight, groundHeightNoDeck } from './terrain.js';
import { qaAllowed } from './qagate.js';
import { setTrafficClock } from './traffic_rules.js';
import { createWeatherSchedule, weatherScheduleOptions, PRESETS, STATES, WEATHER_EPOCH, WEATHER_WET_U, WEATHER_SURFACE_U, weatherLabel, weatherGrip } from './weather.js';
import { weatherLive, clearWeather } from './weather_flag.js';

// One non-shadow-casting GPU batch. Static random attributes; falling/wind in GLSL.
// Shelter sampled on a 9x9 roof mask, not per particle raycasts.
export function rainParticleSpec(tier = TIER) {
  const count = [200,800,2400,5000][tier], splashCount = tier >= 2 ? 128 : 0, spawnSize = tier <= 1 ? 24 : 36;
  return {count,splashCount,spawnSize,
    vertexShader:`uniform float uTime,uRain,uWind,uGround,uFloorBase,uNight; uniform sampler2D uRoof; uniform vec3 uCenter,uLightColor; uniform vec4 uLamps[4];
    attribute float aSplash; varying float vAlpha,vSplash,vPhase,vSplashSquash; varying vec2 vRoofUV; varying float vHeight; varying vec3 vRainLight;
    void main(){vec3 p=position; p.xz=(p.xz-.5)*${spawnSize}.;
    p.y=mod(p.y*24.-uTime*mix(5.,22.,uRain),24.);
    if(aSplash<.5)p.xz+=vec2(1.,.3)*uWind*(24.-p.y)*.14;
    vRoofUV=clamp(p.xz/36.+.5,0.,1.);
    p+=uCenter; p.y-=4.; vSplash=aSplash; vPhase=fract(uTime*2.3+position.y*17.);
    ${splashCount ? `if(aSplash>.5){vec4 floorMask=texture2D(uRoof,vRoofUV);p.y=uFloorBase+floorMask.g*63.75+.035;
      vAlpha=uRain*floorMask.b*step(uFloorBase+floorMask.r*63.75,p.y+.2)*max(0.,1.-vPhase/.36);
    }else` : ''}{vAlpha=min(1.,uRain/.2)*mix(.45,.95,uRain)*step(position.y,mix(.28,1.,uRain))*step(uGround+.1,p.y);}
    vHeight=p.y;
    vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
    float depth=max(1.,-mv.z),depthFade=1.-smoothstep(4.,30.,depth);
    vAlpha*=mix(.28,1.,depthFade);
    vSplashSquash=clamp(abs(uCenter.y-p.y)/max(1.,length(p-uCenter)),.06,.7);
    float lamp=0.;
    ${tier>=2 ? `for(int i=0;i<4;i++){vec3 delta=p-uLamps[i].xyz;lamp=max(lamp,(1.-smoothstep(16.,144.,dot(delta,delta)))*uLamps[i].w);}` : ''}
    vRainLight=uLightColor+vec3(.24,.19,.12)*lamp*uNight;
    gl_PointSize=aSplash>.5?clamp(mix(28.,95.,min(1.,vPhase/.36))/depth,2.,10.):clamp(mix(100.,260.,uRain)/depth,1.2,24.)*mix(.65,1.,depthFade)*${tier<=1?'1.45':'1.'}; }`,
    fragmentShader:`uniform sampler2D uRoof; uniform float uRain,uFloorBase,uNight; varying float vAlpha,vSplash,vPhase,vSplashSquash; varying vec2 vRoofUV; varying float vHeight; varying vec3 vRainLight;
    void main(){float roof=texture2D(uRoof,vRoofUV).r;if(roof>.998||vHeight<uFloorBase+roof*63.75-.02)discard; vec2 p=gl_PointCoord-.5;
    float a=(1.-smoothstep(mix(.012,.02,uRain),mix(.045,.075,uRain),abs(p.x+p.y*.12)))*(1.-smoothstep(.22,.5,abs(p.y)));
    if(vSplash>.5){p.y/=vSplashSquash;a=(1.-smoothstep(.035,.13,abs(length(p)-mix(.08,.4,min(1.,vPhase/.36)))))*.6;}
    gl_FragColor=vec4(vRainLight,a*vAlpha*${tier<=1?'.85':'mix(.85,.48,uNight)'});
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`};
}

export function createWeather(scene, world, dayNight, net, footprints) {
  const spec=rainParticleSpec(), count=spec.count, geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3);
  let rng=0x48505735;
  for(let i=0;i<count*3;i++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;pos[i]=(rng>>>0)/4294967296;}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const kinds=new Float32Array(count);
  if(spec.splashCount) for(let i=count-spec.splashCount;i<count;i++) kinds[i]=1;
  geo.setAttribute('aSplash',new THREE.BufferAttribute(kinds,1));
  const pendingCenter=new THREE.Vector3();
  const mask=new Uint8Array(81*4), tex=new THREE.DataTexture(mask,9,9,THREE.RGBAFormat,THREE.UnsignedByteType);
  tex.magFilter=tex.minFilter=THREE.NearestFilter;
  const u={ uTime:{value:0}, uRain:{value:0}, uWind:{value:0}, uRoof:{value:tex}, uCenter:{value:new THREE.Vector3()}, uGround:{value:2}, uFloorBase:{value:-30} };
  u.uLightColor={value:new THREE.Color(.5,.5,.5)}; u.uNight={value:0}; u.uLamps=WEATHER_SURFACE_U.lamps;
  const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:spec.vertexShader,fragmentShader:spec.fragmentShader});
  let xb4=null;
  const rain=new THREE.Points(geo,mat); rain.name='weather_rain'; rain.frustumCulled=false; rain.visible=false; scene.add(rain);
  const initialOptions=weatherScheduleOptions(net?.online,dayNight.mode);
  let schedule=createWeatherSchedule(initialOptions), clockKey=`${initialOptions.timeMode}:solo`, pendingClock=null, correction=null, lastClockOffset=null, forced=null, forceAt=0, forceFrom=null, current=null, rendered=null, lastState=null, roofAt=-Infinity, waterAt=-Infinity, nearWater=0, maskRow=9, lampAt=-Infinity;
  const anchor=Date.now()-performance.now(); let enabled=true, disconnectLimit=null, wasLive=false;
  const qa=qaAllowed();
  const q=new URLSearchParams(location.search);
  // Chủ dự án 18/11/2026: bỏ thời tiết (js/weather_flag.js). Lịch ENV5 vẫn chạy (đồng hồ/hold cho mạng),
  // nhưng mẫu hiển thị/âm thanh/lối chơi luôn là trời quang; QA ?weather=on hoặc force() để xem lại.
  const weatherOn=weatherLive(location.search,qa);
  // Keep native schedule/server time. Only explicit local frozen QA uses the
  // initial animation phase, shared by rain/splashes, wet surfaces and signals.
  const frozenVisuals=qa&&q.get('qa')==='1'&&q.get('timefreeze')==='1';
  if(frozenVisuals)setTrafficClock(()=>0);
  let soloClock=!q.has('time');
  const aliases={sun:'clear',sunny:'clear',rain:'showers',mist:'fog'};
  const resolve=s=>aliases[s]||s;
  if(qa&&STATES.includes(resolve(q.get('weather')))) forced=resolve(q.get('weather'));
  if(qa&&q.get('weather')==='off') enabled=false;
  const flags={ vehicleGrip:false, npcUmbrella:false, npcShelter:false };
  let visualEffects = true;
  const api={ flags, get current(){return current;}, get rendered(){return rendered;}, get enabled(){return enabled;}, get live(){return weatherOn;},
    setXb4(hooks){
      xb4=hooks;
      if(hooks?.grid&&hooks?.wet){
        Object.assign(mat.uniforms,hooks.grid.uniforms);mat.defines.GFX4C_SPEC=0;
        mat.vertexShader=LIGHTGRID_GLSL+'\n'+mat.vertexShader.replace('vRainLight=uLightColor+vec3(.24,.19,.12)*lamp*uNight;', 'vRainLight=(uLightColor+vec3(.24,.19,.12)*lamp*uNight)*(1.+3.*gfx4c_grid(p,vec3(0.,1.,0.)));');
        mat.name='XB4H.rain.lightgrid';mat.needsUpdate=true;
      }
    },
    setVisualEffects(v){ visualEffects=!!v; rain.visible=visualEffects && (rendered?.precipitation||0)>.005; },
    setEnabled(v){if(qa)enabled=!!v;},
    releaseSoloClock(){soloClock=false;if(!net?.online)dayNight.syncTo(null);},
    force(state, immediate=false){
      if(!qa|| (net?.online&&!net.qaOn))return false;
      state=resolve(state); if(state!==null&&!STATES.includes(state))return false;
      forced=state; forceAt=immediate?0:now(); forceFrom=rendered?{...rendered}:null; return true;
    },
    gameplay(){return { grip:flags.vehicleGrip?weatherGrip(current?.precipitation):1,
      umbrella:flags.npcUmbrella&&(current?.precipitation||0)>.15, shelter:flags.npcShelter&&(current?.precipitation||0)>.6 };},
    update(){
      const clock=net?.weatherClock?.();
      const off=clock?clock.now-performance.now():null;
      const options=weatherScheduleOptions(net?.online,dayNight.mode,clock);
      const nextKey=`${options.timeMode}:${clock?.key||'solo'}`;
      if(nextKey!==clockKey || (clock && (lastClockOffset===null || Math.abs(off-lastClockOffset)>1000))) {
        if(current)correction={from:{...(rendered||current)},at:performance.now()};
        if(nextKey!==clockKey && pendingClock?.key!==nextKey){
          const candidate=createWeatherSchedule(options);
          const request={key:nextKey};pendingClock=request;
          const prepare=()=>{
            if(pendingClock!==request)return;
            if(!candidate.prepare(clock?.now||now())){setTimeout(prepare,0);return;}
            schedule=candidate;clockKey=nextKey;pendingClock=null;
            if(current)correction={from:{...(rendered||current)},at:performance.now()};
          };
          setTimeout(prepare,0);
        }
      }
      lastClockOffset=off;
      let ms=clock?.now||now();
      const live=!net?.online || net.conn==='live';
      if(net?.online && !live){
        if(disconnectLimit===null && current)disconnectLimit=Math.min(current.holdUntil-.01,Math.max(ms,current.transitionEnd));
        if(disconnectLimit!==null)ms=Math.min(ms,disconnectLimit);
      }else{
        if(!wasLive && disconnectLimit!==null && current)correction={from:{...(rendered||current)},at:performance.now()};
        disconnectLimit=null;
      }
      wasLive=live;
      // Solo shares the same world phase too; QA timefreeze remains authoritative.
      if (!net?.online && soloClock && dayNight.mode==='fast' && clockKey===nextKey) dayNight.syncTo(schedule.hourAt(ms)/24);
      let w=schedule.sample(Math.max(WEATHER_EPOCH,ms));
      if(!weatherOn)w=clearWeather(w);
      if(forced || forceAt){
        const p=forced?PRESETS[forced]:[w.cloud,w.precipitation,w.humidity,w.fog,w.wind];
        const f=forceFrom;
        const get=(key,v)=>{
          const duration=key==='precipitation'?10000:key==='wetness'&&f&&v<f[key]?300000:60000;
          const a=forceAt?Math.max(0,Math.min(1,(ms-forceAt)/duration)):1, t=a*a*(3-2*a);
          return f?f[key]+(v-f[key])*t:v;
        };
        w={...w,riverFog:forced?undefined:w.riverFog,state:forced||w.state,cloud:get('cloud',p[0]),precipitation:get('precipitation',p[1]),humidity:get('humidity',p[2]),fog:get('fog',p[3]),wind:get('wind',p[4]),wetness:get('wetness',forced?(forced==='drizzle'?.85:forced==='humid'?.15:p[1]):w.wetness)};
        if(!forced && ms-forceAt>=300000)forceAt=0;
      }
      if(!enabled)w=clearWeather(w);
      w.synced=!!clock && live;
      w.label=weatherLabel(w.state,dayNight.hours);w.windVector={x:w.wind,z:w.wind*.3};
      current={...w};
      // Canonical revision/times stay authoritative; render/audio correct over 10s.
      if(correction){
        const a=Math.min(1,(performance.now()-correction.at)/10000),t=a*a*(3-2*a);
        for(const k of ['cloud','precipitation','humidity','fog','wind','wetness'])w[k]=correction.from[k]+(w[k]-correction.from[k])*t;
        if(a>=1)correction=null;
      }
      w.windVector={x:w.wind,z:w.wind*.3};
      if(xb4){w.now=ms;xb4.wet?.setSample(w);}
      rendered=w; WEATHER_WET_U.value=visualEffects?w.wetness:0;
      const visualSeconds=frozenVisuals?0:(ms%3600000)/1000;
      WEATHER_SURFACE_U.time.value=visualSeconds;
      WEATHER_SURFACE_U.rain.value=visualEffects?w.precipitation:0;
      WEATHER_SURFACE_U.night.value=dayNight.night;
      if(lastState!==w.state){const from=lastState;lastState=w.state;window.dispatchEvent(new CustomEvent('weatherchange',{detail:{...current,from}}));}
      dayNight.setWeather(visualEffects?w:{...w,cloud:.4,precipitation:0,fog:0,wetness:0});
      rain.visible=visualEffects && w.precipitation>.005;
      u.uTime.value=visualSeconds; u.uRain.value=w.precipitation; u.uWind.value=w.wind;
      return w;
    },
    visuals(camera){
      const w=rendered;if(!w)return;
      const x=camera.position.x,z=camera.position.z;
      u.uNight.value=dayNight.night;
      u.uLightColor.value.copy(dayNight.hemi.color).multiplyScalar(.50-.30*dayNight.night).addScalar(.05);
      if(performance.now()-waterAt>750){waterAt=performance.now();nearWater=1-Math.min(1,Math.max(0,waterSD(x,z))/180);}
      dayNight.setWeather(visualEffects?{...w,fog:w.fog*(.18+.82*nearWater)}:{...w,cloud:.4,precipitation:0,fog:0,wetness:0});
      if(TIER>=2 && dayNight.night>.01 && w.wetness>.001 && performance.now()-lampAt>750){
        lampAt=performance.now();
        const nearest=(world.weatherLampHeads||[]).map(h=>({h,d:(h.x-x)**2+(h.z-z)**2})).filter(p=>p.d<10000).sort((a,b)=>a.d-b.d).slice(0,4);
        const a=WEATHER_SURFACE_U.lamps.value;a.fill(0);
        nearest.forEach(({h},i)=>a.set([h.x,h.y,h.z,1],i*4));
      }
      if(rain.visible){
        if(maskRow>=9 && (performance.now()-roofAt>750||Math.hypot(x-u.uCenter.value.x,z-u.uCenter.value.z)>4)){
          roofAt=performance.now();pendingCenter.copy(camera.position);
          u.uGround.value=groundHeightNoDeck(x,z);
          maskRow=0;
        }
        // Spread roof/ground queries across nine frames, avoiding a periodic CPU spike.
        if(maskRow<9){
          const j=maskRow++;
          for(let i=0;i<9;i++){
            const sx=pendingCenter.x+(i-4)*4, sz=pendingCenter.z+(j-4)*4, k=(j*9+i)*4;
            const g=groundHeightNoDeck(sx,sz), surf=world.roadNet?.surfaceAt(sx,sz)||0;
            const floor=Math.max(groundHeight(sx,sz),g+surf);
            const base=Math.floor(u.uGround.value)-32;
            mask[k]=Math.max(0,Math.min(255,Math.ceil((Math.max(floor,footprints?.topAt(sx,sz)||-1)-base)*4)));
            mask[k+1]=Math.max(0,Math.min(255,Math.round((floor-base)*4)));
            mask[k+2]=surf>0||floor>g+.5?255:0;mask[k+3]=255;
          }
          if(maskRow===9){u.uCenter.value.copy(pendingCenter);u.uFloorBase.value=Math.floor(u.uGround.value)-32;tex.needsUpdate=true;}
        }
      }
    },
    dispose(){pendingClock=null;scene.remove(rain);geo.dispose();mat.dispose();tex.dispose();}
  };
  function now(){return net?.weatherClock?.()?.now || (net?.online || (dayNight.mode==='vietnam'||dayNight.mode==='pho') ? Date.now() : anchor+performance.now());}
  // Replay once during world construction, before Start, not on first gameplay frame.
  schedule.sample(Math.max(WEATHER_EPOCH,now()));
  return api;
}
