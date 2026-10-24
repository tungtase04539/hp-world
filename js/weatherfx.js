import * as THREE from 'three';
import { TIER } from './device.js';
import { waterSD, groundHeightNoDeck } from './terrain.js';
import { qaAllowed } from './qagate.js';
import { createWeatherSchedule, PRESETS, STATES, WEATHER_EPOCH, WEATHER_WET_U, weatherLabel, weatherGrip } from './weather.js';

// One non-shadow-casting GPU batch. Static random attributes; falling/wind in GLSL.
// Shelter sampled on a 9x9 roof mask, not per particle raycasts.
export function createWeather(scene, world, dayNight, net, footprints) {
  const count=[200,600,1800,3200][TIER], geo=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3);
  let rng=0x48505735;
  for(let i=0;i<count*3;i++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;pos[i]=(rng>>>0)/4294967296;}
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const mask=new Uint8Array(81*4), tex=new THREE.DataTexture(mask,9,9,THREE.RGBAFormat,THREE.UnsignedByteType);
  tex.magFilter=tex.minFilter=THREE.NearestFilter;
  const u={ uTime:{value:0}, uRain:{value:0}, uWind:{value:0}, uRoof:{value:tex}, uCenter:{value:new THREE.Vector3()}, uGround:{value:2} };
  const mat=new THREE.ShaderMaterial({ uniforms:u, transparent:true, depthWrite:false,
    vertexShader:`uniform float uTime,uRain,uWind,uGround; uniform vec3 uCenter; varying float vAlpha; varying vec2 vRoofUV; varying float vHeight;
    void main(){vec3 p=position; p.xz=(p.xz-.5)*36.; p.y=mod(p.y*24.-uTime*mix(7.,19.,uRain),24.);
    p.xz+=vec2(1.,.3)*uWind*(24.-p.y)*.14; p+=uCenter; p.y-=4.;
    vRoofUV=clamp((p.xz-uCenter.xz)/36.+.5,0.,1.); vHeight=p.y;
    vAlpha=uRain*step(uGround+.1,p.y);
    vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(180./max(1.,-mv.z),3.,14.); }`,
    fragmentShader:`uniform sampler2D uRoof; varying float vAlpha; varying vec2 vRoofUV; varying float vHeight; void main(){if(vHeight<texture2D(uRoof,vRoofUV).r*255.+.1)discard; vec2 p=gl_PointCoord-.5; float a=(1.-smoothstep(.025,.09,abs(p.x+p.y*.12)))*(1.-smoothstep(.22,.5,abs(p.y))); gl_FragColor=vec4(.40,.52,.62,a*vAlpha*.42); }` });
  const rain=new THREE.Points(geo,mat); rain.name='weather_rain'; rain.frustumCulled=false; rain.visible=false; scene.add(rain);
  let schedule=createWeatherSchedule(), clockKey='', pendingClock=null, correction=null, lastClockOffset=null, forced=null, forceAt=0, forceFrom=null, current=null, rendered=null, lastState=null, roofAt=-Infinity;
  const anchor=Date.now()-performance.now(); let enabled=true, disconnectLimit=null, wasLive=false;
  const qa=qaAllowed();
  const q=new URLSearchParams(location.search);
  let soloClock=!q.has('time');
  const aliases={sun:'clear',sunny:'clear',rain:'showers',mist:'fog'};
  const resolve=s=>aliases[s]||s;
  if(qa&&STATES.includes(resolve(q.get('weather')))) forced=resolve(q.get('weather'));
  if(qa&&q.get('weather')==='off') enabled=false;
  const flags={ vehicleGrip:false, npcUmbrella:false, npcShelter:false };
  const api={ flags, get current(){return current;}, get rendered(){return rendered;}, get enabled(){return enabled;},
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
      if(clock && (clock.key!==clockKey || lastClockOffset===null || Math.abs(off-lastClockOffset)>1000)) {
        if(current)correction={from:{...(rendered||current)},at:performance.now()};
        if(clock.key!==clockKey && pendingClock?.key!==clock.key){
          const candidate=createWeatherSchedule({dayEpoch:clock.dayEpoch,dayLength:clock.dayLength});
          const request={key:clock.key};pendingClock=request;
          const prepare=()=>{
            if(pendingClock!==request)return;
            if(!candidate.prepare(clock.now)){setTimeout(prepare,0);return;}
            schedule=candidate;clockKey=clock.key;pendingClock=null;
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
      if (!net?.online && soloClock) dayNight.syncTo(schedule.hourAt(ms)/24);
      let w=schedule.sample(Math.max(WEATHER_EPOCH,ms));
      if(forced || forceAt){
        const p=forced?PRESETS[forced]:[w.cloud,w.precipitation,w.humidity,w.fog,w.wind];
        const f=forceFrom;
        const get=(key,v)=>{
          const duration=key==='precipitation'?10000:key==='wetness'&&f&&v<f[key]?300000:60000;
          const a=forceAt?Math.max(0,Math.min(1,(ms-forceAt)/duration)):1, t=a*a*(3-2*a);
          return f?f[key]+(v-f[key])*t:v;
        };
        w={...w,state:forced||w.state,cloud:get('cloud',p[0]),precipitation:get('precipitation',p[1]),humidity:get('humidity',p[2]),fog:get('fog',p[3]),wind:get('wind',p[4]),wetness:get('wetness',forced?(forced==='drizzle'?.85:forced==='humid'?.15:p[1]):w.wetness)};
        if(!forced && ms-forceAt>=300000)forceAt=0;
      }
      if(!enabled)w={...w,state:'clear',cloud:.4,precipitation:0,fog:0,wind:0,wetness:0};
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
      rendered=w; WEATHER_WET_U.value=w.wetness;
      if(lastState!==w.state){const from=lastState;lastState=w.state;window.dispatchEvent(new CustomEvent('weatherchange',{detail:{...current,from}}));}
      dayNight.setWeather(w);
      rain.visible=w.precipitation>.005;
      u.uTime.value=(ms%3600000)/1000; u.uRain.value=w.precipitation; u.uWind.value=w.wind;
      return w;
    },
    visuals(camera){
      const w=rendered;if(!w)return;
      const x=camera.position.x,z=camera.position.z;
      const nearWater=1-Math.min(1,Math.max(0,waterSD(x,z))/180);
      dayNight.setWeather({...w,fog:w.fog*(.18+.82*nearWater)});
      if(rain.visible){
        if(performance.now()-roofAt>500||Math.hypot(x-u.uCenter.value.x,z-u.uCenter.value.z)>4){
          roofAt=performance.now();u.uCenter.value.copy(camera.position);
          u.uGround.value=groundHeightNoDeck(x,z);
          for(let j=0;j<9;j++)for(let i=0;i<9;i++)mask[(j*9+i)*4]=Math.max(0,Math.min(255,Math.ceil(Math.max(u.uGround.value,footprints?.topAt(x+(i-4)*4,z+(j-4)*4)||-1))));
          tex.needsUpdate=true;
        }
      }
    },
    dispose(){pendingClock=null;scene.remove(rain);geo.dispose();mat.dispose();tex.dispose();}
  };
  function now(){return net?.weatherClock?.()?.now || anchor+performance.now();}
  // Replay once during world construction, before Start, not on first gameplay frame.
  schedule.sample(Math.max(WEATHER_EPOCH,now()));
  return api;
}
