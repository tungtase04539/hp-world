import { VEG_DATA } from './veg_data.js';
import { SURFACE_DATA } from '../surfaces/surface_data.js';
import { vegAtlasSource,onVegAtlasSource,placeholderCellMap } from './atlas_source.js';
import { leafLightGLSL } from './leaf_light.js';
import { WEATHER_SURFACE_U } from '../../weather.js';
export function treeHash(r) {
  let h=Math.imul(Math.round(r.x*8),374761393)^Math.imul(Math.round(r.z*8),668265263)^Math.imul(77,0x2545F491);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
}
// Source records and visible instance copies both yield at a 4 ms deadline.
// A cooperative deadline cannot prevent an OS pause or a garbage collection.
export function createTreeSeason({THREE,recs,season,groups=[],hash=treeHash,schedule,clock=()=>performance.now()}={}) {
  const values=new Float32Array(recs.length*4);let cursor=0,groupCursor=0,instanceCursor=0,pending=false,disposed=false,revision=0,ticks=0,maxSliceMs=0;
  // Timers yield between bounded slices even when a busy renderer has no idle budget.
  const queue=schedule|| (fn=>setTimeout(()=>fn({timeRemaining:()=>8,didTimeout:true}),0));
  for(const g of groups){g.aSeason=new THREE.InstancedBufferAttribute(new Float32Array(g.cap*4),4).setUsage(THREE.DynamicDrawUsage);g.mesh.geometry.setAttribute('aSeason',g.aSeason);}
  function compute(i){
    const c=season.channels(recs[i].sp,hash(recs[i])),phuong=recs[i].sp===2;
    // At peak bloom keep 70% red with 25% fresh green on both LOD paths.
    // Follow the existing flower curve into/out of summer; winter stays sparse.
    const red=phuong?Math.min(.7,c.flower):c.red;
    const flush=Math.max(0,Math.min(1-red,phuong?Math.max(c.flush,.25*c.flower/.8):c.flush));
    const turn=Math.max(0,Math.min(c.turn,1-flush-red));
    values.set([c.foliage,flush,turn,red],i*4);
  }
  function write(g,i,k){if(!g.aSeason)return;g.aSeason.array.set(values.subarray(i*4,i*4+4),k*4);g.aInst.array[k*4+2]=g.aInst.array[k*4+2]%8+recs[i].sp*8;g.aSeason.needsUpdate=g.aInst.needsUpdate=true;}
  function syncGroups(){for(const g of groups)for(let k=0;k<g.mesh.count;k++)if(g.idx[k]>=0)write(g,g.idx[k],k);}
  function run(deadline){pending=false;if(disposed)return;const start=clock();let count=0;do{
    if(cursor<recs.length)compute(cursor++);
    else {
      while(groupCursor<groups.length&&instanceCursor>=groups[groupCursor].mesh.count){groupCursor++;instanceCursor=0;}
      if(groupCursor===groups.length)break;
      const g=groups[groupCursor],k=instanceCursor++;if(g.idx[k]>=0)write(g,g.idx[k],k);
    }
    count++;
  }while(count<256&&clock()-start<4&&(deadline.didTimeout||deadline.timeRemaining()>1));
    maxSliceMs=Math.max(maxSliceMs,clock()-start);
    if(cursor<recs.length||groupCursor<groups.length){pending=true;queue(run);}else revision++;}
  function refill(){if(disposed)return;ticks++;cursor=0;groupCursor=instanceCursor=0;if(!pending){pending=true;queue(run);}}
  const off=season.onChange(refill);
  function flush(){for(let i=0;i<recs.length;i++)compute(i);cursor=recs.length;syncGroups();groupCursor=groups.length;instanceCursor=0;}
  flush();
  return {values,hash,write,flush,refill,stats:()=>({revision,seasonTicks:ticks,maxSliceMs,pending,remaining:recs.length-cursor}),dispose(){disposed=true;pending=false;off();}};
}
const vary=`varying vec4 vVegSeason;
varying float vVegVariant, vVegLeaf, vVegSpecies, vVegDepth;`;
const fdecl=`${vary}
uniform float uVegSeasonal, uVegNight, uVegWeatherLight;
uniform vec3 uVegRamp[12];
uniform float uVegK[13];
vec3 xb6LeafRamp(vec3 col,float variant) {
  // Phượng uses the blossom token for the same coverage path as red bàng.
  int i=abs(vVegSpecies-2.0)<0.5&&variant>2.5?9:(int(variant+0.5)-1)*3;
  float y=clamp(dot(col,vec3(0.2126,0.7152,0.0722))/0.28,0.0,1.0);
  return y<0.5?mix(uVegRamp[i],uVegRamp[i+1],y*2.0):mix(uVegRamp[i+1],uVegRamp[i+2],(y-0.5)*2.0);
}`;
const vdecl=`${vary}
attribute vec4 aSeason;
#define aSpecies floor(aInst.z/8.0)
uniform vec3 uVegWind[13]; uniform float uVegWeatherWind;
uniform float uVegSeasonal;
uniform vec4 uVegCells[65]; uniform vec4 uVegLegacy[24];
float xb6Variant(float rank,vec4 s) {return rank<s.y?1.0:rank<s.y+s.z?2.0:rank<s.y+s.z+s.w?3.0:0.0;}`;
function chain(mat,fn,key){const prev=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey();
 Object.defineProperty(mat,'__xb6Base',{value:{compile:prev,key:oldKey,map:mat.map,color:mat.color?.clone(),roughness:mat.roughness}});mat.onBeforeCompile=(sh,r)=>{prev.call(mat,sh,r);fn(sh);};mat.customProgramCacheKey=()=>oldKey+'|'+key;mat.needsUpdate=true;}
export function patchTreeMaterial(mat,{THREE,profile='T3',depth=false,impostor=false,atlas,legacy=[],uniforms}={}) {
  const ramps=['veg.leaf_flush','veg.leaf_turn','veg.leaf_bang_red','veg.flower_phuong'].flatMap(id=>{const t=VEG_DATA.light.tokens[id]||SURFACE_DATA.materials.find(m=>m.id===id).albedo_srgb;return ['dark','typ','light'].map(k=>new THREE.Color(t[k]));});
  const U=uniforms||{uVegNight:WEATHER_SURFACE_U.night,uVegWeatherLight:{value:1},uVegWeatherWind:{value:1}};
  Object.assign(U,{uVegRamp:{value:ramps},uVegK:{value:VEG_DATA.species.map(s=>s.translucency)},uVegWind:{value:VEG_DATA.species.map(s=>new THREE.Vector3(s.wind.amp,s.wind.freq,s.wind.flutter))},uVegSeasonal:{value:0},uVegCells:{value:Array.from({length:65},()=>new THREE.Vector4(0,0,1,1))},uVegLegacy:{value:Array.from({length:24},(_,i)=>new THREE.Vector4(...(legacy[i]||[0,0,1,1])))}});
  const updateSource=()=>{
    const source=vegAtlasSource({texture:atlas,cells:placeholderCellMap(legacy)});U.uVegSeasonal.value=source.cellsAreSeasonal?1:0;
    if(!impostor&&source.texture)mat.map=source.texture;
    for(const s of VEG_DATA.species)for(const [v,ch] of ['green','flush','turn','red','flower'].entries()){
      const r=source.cells?.[s.id]?.[ch]||source.cells?.[s.id]?.green;
      if(Array.isArray(r)&&r.length===4)U.uVegCells.value[s.sp*5+v].set(...r);
    }
  };updateSource();const unsubscribe=onVegAtlasSource(updateSource);mat.addEventListener('dispose',unsubscribe);
  chain(mat,sh=>{
    Object.assign(sh.uniforms,U);sh.vertexShader=sh.vertexShader.replace(/aInst\.z/g,'mod(aInst.z,8.0)');sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+vdecl);
    const init=`vVegSeason=aSeason;vVegSpecies=aSpecies;vVegVariant=0.0;vVegLeaf=0.0;vVegDepth=0.0;`;
    if(impostor){
      sh.vertexShader=sh.vertexShader.replace('vec3 transformed = hpPos;',`vec3 transformed = hpPos;${init}
      vVegLeaf=1.0;vVegDepth=0.3;`)
      .replace('uWind * 0.22','uWind * uVegWind[int(aSpecies+0.5)].x / 0.3 * uVegWeatherWind * 0.22');
    }else{
      sh.vertexShader=sh.vertexShader.replace('vec3 transformed = vec3( position );',`vec3 transformed = vec3( position );${init}
      float xbRank=fract(fract(aKind)*2.5+fract(mod(aInst.z,8.0)*0.6180339));
      vVegLeaf=step(1.5,aKind);vVegVariant=aKind>2.5?0.0:xb6Variant(xbRank,aSeason);
      vVegDepth=${depth?'0.3':'clamp(1.0-dot(color,vec3(0.2126,0.7152,0.0722)),0.0,1.0)'};`)
      .replace('float hpSw = aSway * uWind','float hpSw = aSway * uWind * uVegWind[int(aSpecies+0.5)].x / 0.3 * uVegWeatherWind')
      .replace('hpSw * 0.045','hpSw * 0.045 * uVegWind[int(aSpecies+0.5)].z / 0.5');
      // Keep original twig cards (kind 0, T3/T2). No replacement geometry.
      sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`if(aKind>1.5&&aKind<2.5&&xbRank>aSeason.x)transformed=vec3(0.0,-3.0,0.0);
      #include <project_vertex>`);
      sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #ifdef USE_MAP
      if(aKind>1.5&&uVegSeasonal>0.5){
        float xbR=fract(fract(aKind)*2.5+fract(mod(aInst.z,8.0)*0.6180339));
        float xbV=aKind>2.5?4.0:xb6Variant(xbR,aSeason);
        if(abs(aSpecies-2.0)<0.5&&xbV>2.5)xbV=4.0;
        vec2 localUv=uv;
        for(int i=0;i<24;i++){vec4 r=uVegLegacy[i];if(uv.x>=r.x&&uv.y>=r.y&&uv.x<=r.z&&uv.y<=r.w){localUv=(uv-r.xy)/max(r.zw-r.xy,vec2(0.00001));break;}}
        vec4 r=uVegCells[int(aSpecies+0.5)*5+int(xbV+0.5)];vMapUv=mix(r.xy,r.zw,localUv);
      }
      #endif`);
    }
    // Same frequency on every vertex of the card; no seam tearing.
    sh.vertexShader=sh.vertexShader.replace(/uTime \* ([0-9.]+)/g,'uTime * (uVegWind[int(aSpecies+0.5)].y / 0.4) * $1');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+fdecl);
    if(!depth){
      sh.fragmentShader=sh.fragmentShader.replace('diffuseColor *= hpTex;',impostor?`
        float xbGreen=step(hpTex.r*0.85,hpTex.g)*step(hpTex.b,hpTex.g);
        float xbCrown=step(-0.98,vHpS.y);
        float xbRank=fract(sin(dot(floor(vMapUv*2048.0),vec2(12.9898,78.233)))*43758.5453);
        if(xbCrown*xbGreen>0.5&&xbRank>vVegSeason.x)discard;
        float xbVariant=xbRank<vVegSeason.y?1.0:xbRank<vVegSeason.y+vVegSeason.z?2.0:xbRank<vVegSeason.y+vVegSeason.z+vVegSeason.w?3.0:0.0;
        if(xbVariant>0.5&&xbCrown*xbGreen>0.5)hpTex.rgb=xb6LeafRamp(hpTex.rgb,xbVariant);
        diffuseColor *= hpTex;`:`if(vVegLeaf>0.5&&vVegVariant>0.5&&uVegSeasonal<0.5)hpTex.rgb=xb6LeafRamp(hpTex.rgb,vVegVariant);
        diffuseColor *= hpTex;`);
      sh.fragmentShader=sh.fragmentShader.replace(/#include <lights_fragment_end>\s*if \( vHpLeaf > 0\.5 \) \{[\s\S]*?reflectedLight\.indirectDiffuse \+= hpTr \* BRDF_Lambert\( diffuseColor\.rgb \);\s*\}/,leafLightGLSL(profile));
    }
  },`xb6-veg-${profile}`);
  return U;
}
