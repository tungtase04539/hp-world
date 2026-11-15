import { DataArrayTexture, DataTexture, RedFormat, RGBAFormat, UnsignedByteType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Vector2, Vector4 } from 'three';
import { SKY_DATA } from './sky_data.js';
import { transitionAt, weatherLight } from './tod.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const unsmooth=x=>x<=0?0:x>=1?1:.5-Math.sin(Math.asin(1-2*x)/3);
const wrap=(x,n)=>((x%n)+n)%n;
/** View footprint for a horizontal cloud layer; sin(el) is the unit ray's Y. */
export function cloudViewAt(sinEl,resolution,footprintTexels=1){
  return {lod:Math.max(0,Math.min(Math.log2(resolution),Math.max(Math.log2(1/Math.max(sinEl,.05))*1.25,Math.log2(Math.max(1,footprintTexels))))),densityFade:smooth((sinEl-.025)/.175)};
}
export function coverageMask(tex,coverage,soft){return smooth((tex-(1-coverage-soft))/(2*soft));}
function styleStats(data,resolution){
  let mean=0,square=0;
  for(let i=0;i<data.length;i++){
    const value=data[i]/255;mean+=value;
    if(!resolution){square+=value*value;continue;}
    // Exact second moment integrated over every periodic bilinear cell.
    // Adjacent texel correlations matter: point moments overstate the
    // contrast of a high-frequency fallback once linear filtering is applied.
    const x=i%resolution,y=Math.floor(i/resolution),down=(y+1)%resolution*resolution,right=(x+1)%resolution,left=(x+resolution-1)%resolution;
    square+=value*(4*value+2*data[y*resolution+right]/255+2*data[down+x]/255+(data[down+right]+data[down+left])/510)/9;
  }
  mean/=data.length;return {mean,contrast:Math.sqrt(Math.max(0,square/data.length-mean*mean))};
}
/** Match numeric mask style only when either moment differs by more than 10%.
 * Authored pixels are immutable. Flat synthetic references cannot define style. */
export function matchFallbackStyle(data,reference,resolution){
  const before=styleStats(data,resolution),target=styleStats(reference,resolution),meanDiff=Math.abs(before.mean-target.mean)/Math.max(target.mean,1/255),contrastDiff=Math.abs(before.contrast-target.contrast)/Math.max(target.contrast,1/255);
  if(target.contrast<1/255||meanDiff<=.1&&contrastDiff<=.1)return {data,before,target,after:before,adjusted:false};
  const scale=contrastDiff>.1&&before.contrast>0?target.contrast/before.contrast:1,mean=meanDiff>.1?target.mean:before.mean,out=Uint8Array.from(data,x=>Math.round(255*clamp((x/255-before.mean)*scale+mean)));
  return {data:out,before,target,after:styleStats(out,resolution),adjusted:true,scale};
}
export function windAt({state='clear',season='autumn',wind=0}={}){
  const speed=SKY_DATA.weather[state]?.cloud.speedMs??SKY_DATA.weather.clear.cloud.speedMs,fromDeg=state==='cold'||season==='winter'?45:season==='summer'?135:90,speedMs=mix(speed[0],speed[1],clamp(wind)),a=fromDeg*Math.PI/180;
  // Meteorological "from": the pattern travels away from this bearing.
  return {fromDeg,speedMs,x:-Math.sin(a)*speedMs,z:Math.cos(a)*speedMs};
}
/** XD6 §4/§10 masks have their own authored resolution, whereas X0e's generic
 * maskDivisor=2 targets material masks. Give the XD6-only texture system this
 * budget; never mutate the shared material texture system or owner table. */
export function xd6TextureBudget(budget){
  if(!budget?.profiles?.T1||!budget?.rules?.sizes)throw Error('XD6 texture budget requires X0e profiles and rules');
  return {...budget,profiles:{...budget.profiles,T1:{...budget.profiles.T1,tilingTexRes:SKY_DATA.profiles.T1.resolution}},rules:{...budget.rules,sizes:{...budget.rules.sizes,maskDivisor:1}}};
}
function lattice(x,y,n,seed){let v=(Math.imul(wrap(x,n),0x1f123bb5)^Math.imul(wrap(y,n),0x5f356495)^seed)>>>0;v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);return((v^(v>>>16))>>>0)/4294967295;}
function noise(x,y,period,seed){const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);return mix(mix(lattice(a,b,period,seed),lattice(a+1,b,period,seed),u),mix(lattice(a,b+1,period,seed),lattice(a+1,b+1,period,seed),u),v);}
function fbm(u,v,seed,grid){
  // The envelope owns the mass; each detail octave has half its amplitude.
  // Boosting the last, two-texel octave above the envelope left only isolated
  // lattice peaks above clear-sky coverage (pink pinpoints at low sun).
  // Keep the same periodic seeded field and a common band limit on all tiers.
  // A low-frequency periodic warp removes the axis-aligned lattice silhouette
  // without new randomness, a blur, or frame-dependent noise. Detail lives on
  // this coherent envelope rather than defining hundreds of separate specks.
  const x=u+.12*(noise(u*4,v*4,4,seed+701)-.5),y=v+.12*(noise(u*4,v*4,4,seed+907)-.5);
  let sum=0,total=0,weight=1,period=8;
  for(let i=0;i<6&&period<=grid/2;i++,period*=2){sum+=weight*noise(x*period,y*period,period,seed+i*1013);total+=weight;weight*=.5;}
  return total?clamp(.5+(sum/total-.5)*1.15):.5;
}
function samplePlane(data,w,h,u,v,channel=0,channels=1){
  const x=wrap(u,1)*w-.5,y=wrap(v,1)*h-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
  const at=(ix,iy)=>data[(wrap(iy,h)*w+wrap(ix,w))*channels+channel]/255;
  return mix(mix(at(x0,y0),at(x0+1,y0),fx),mix(at(x0,y0+1),at(x0+1,y0+1),fx),fy);
}
function mipChain(data,w,h,channels=1){
  const levels=[{data,width:w,height:h}];
  while(w>1||h>1){const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),next=new Uint8Array(nw*nh*channels);for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)for(let c=0;c<channels;c++){let s=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)s+=data[((y*2+j)%h*w+(x*2+i)%w)*channels+c];next[(y*nw+x)*channels+c]=Math.round(s/4);}data=next;w=nw;h=nh;levels.push({data,width:w,height:h});}return levels;
}
function sampleMips(levels,u,v,lod,channel=0,channels=1){const l=Math.max(0,Math.min(levels.length-1,lod)),a=levels[Math.floor(l)],b=levels[Math.ceil(l)];return mix(samplePlane(a.data,a.width,a.height,u,v,channel,channels),samplePlane(b.data,b.width,b.height,u,v,channel,channels),l%1);}
function resizePlane(data,w,h,size){if(w===size&&h===size)return new Uint8Array(data);const out=new Uint8Array(size*size);for(let y=0;y<size;y++)for(let x=0;x<size;x++)out[y*size+x]=Math.round(255*samplePlane(data,w,h,(x+.5)/size,(y+.5)/size));return out;}

/** One state array for the sky; one RG pair for the shadow's single fetch.
 * R and G hold the two unremapped states. Shader remaps each before blending,
 * so changing coverage never replaces the authored cross-fade with a threshold.
 * Pair construction happens only when the pair/source changes, not per frame. */
export function createClouds({profile='T0',textures,texManifest,seed=1}={}){
  const id=typeof profile==='string'?profile:profile.id,settings=SKY_DATA.profiles[id];if(!settings)throw new RangeError('Unknown cloud profile: '+id);
  const resolution=settings.resolution,states=SKY_DATA.states;let disposed=false,noted=false,fallback=true,loadError=null,cpuReady=true,sourceResolution=resolution;
  let rawLayers=[],rawMips=[],skyMips=[],pairMips=[],pairKey='',clock=0,lastState=null,forced=null,windowClock=null,motionForQA=false,styleMatches=[];
  const baked=new Set(states.map((_,i)=>i));
  const offsetM=[0,0],grid=Math.min(256,resolution);
  for(let layer=0;layer<states.length;layer++){const small=new Uint8Array(grid*grid);for(let y=0;y<grid;y++)for(let x=0;x<grid;x++)small[y*grid+x]=Math.round(255*fbm((x+.5)/grid,(y+.5)/grid,(seed^Math.imul(layer+1,0x9e3779b1))>>>0,grid));rawLayers.push(resizePlane(small,grid,grid,resolution));}
  rawMips=rawLayers.map(data=>mipChain(data,resolution,resolution));
  const arrayData=new Uint8Array(resolution*resolution*states.length);
  function skyLayer(layer,i){const c=SKY_DATA.weather[states[i]].cloud;return baked.has(i)?Uint8Array.from(layer,x=>Math.round(255*coverageMask(x/255,c.coverage,c.soft))):layer;}
  function prepareSky(layers){const planes=layers.map(skyLayer);skyMips=planes.map(data=>mipChain(data,resolution,resolution));planes.forEach((layer,i)=>arrayData.set(layer,i*resolution*resolution));}
  // Coverage is nonlinear. Filter the resolved fallback coverage, rather than
  // thresholding mip-averaged raw noise (which creates isolated lattice peaks
  // and loses the mass between them). Authored masks retain their own contract.
  prepareSky(rawLayers);
  const fallbackTexture=new DataArrayTexture(arrayData,resolution,resolution,states.length);fallbackTexture.format=RedFormat;fallbackTexture.type=UnsignedByteType;fallbackTexture.wrapS=fallbackTexture.wrapT=RepeatWrapping;fallbackTexture.minFilter=LinearMipmapLinearFilter;fallbackTexture.magFilter=LinearFilter;fallbackTexture.colorSpace=NoColorSpace;fallbackTexture.generateMipmaps=true;fallbackTexture.unpackAlignment=1;fallbackTexture.needsUpdate=true;
  const pairTexture=new DataTexture(null,resolution,resolution,RGBAFormat,UnsignedByteType);pairTexture.wrapS=pairTexture.wrapT=RepeatWrapping;pairTexture.minFilter=LinearMipmapLinearFilter;pairTexture.magFilter=LinearFilter;pairTexture.colorSpace=NoColorSpace;pairTexture.generateMipmaps=false;pairTexture.flipY=false;pairTexture.unpackAlignment=1;
  const uniforms={gfx4a_cloudArray:{value:fallbackTexture},gfx4a_decodeArray:{value:fallbackTexture},gfx4a_cloudPair:{value:pairTexture},gfx4a_cloudIndices:{value:new Vector2()},gfx4a_cloudBaked:{value:new Vector2()},gfx4a_cloudCoverage:{value:new Vector4()},gfx4a_cloudMix:{value:1},gfx4a_cloudProjection:{value:new Vector4()},gfx4a_cloudShape:{value:new Vector4()},gfx4a_cloudEnabled:{value:1}};
  let current={a:'clear',b:'clear',t:1,cloud:SKY_DATA.weather.clear.cloud,weather:{state:'clear'},light:weatherLight({state:'clear'})};
  // Browser policy is read only at construction, never on module import.
  const automation=typeof navigator!=='undefined'&&navigator.webdriver===true;
  function open(){if(disposed)throw Error('Clouds disposed');}
  function note(reason){if(noted)return;noted=true;console.info('XB4a: deterministic procedural cloud fallback ('+reason+')');}
  function derivePair(layers,a,b){
    const ia=states.indexOf(a),ib=states.indexOf(b),key=ia+':'+ib;
    const data=new Uint8Array(resolution*resolution*4);for(let i=0;i<resolution*resolution;i++){data[i*4]=layers[ia][i];data[i*4+1]=layers[ib][i];data[i*4+3]=255;}
    return {key,mips:mipChain(data,resolution,resolution,4),image:{data,width:resolution,height:resolution}};
  }
  function publishPair(pair){
    pairKey=pair.key;pairMips=pair.mips;pairTexture.image=pair.image;pairTexture.mipmaps=pairMips;pairTexture.needsUpdate=true;
  }
  function rebuildPair(a,b){
    const key=states.indexOf(a)+':'+states.indexOf(b);if(pairKey===key)return;publishPair(derivePair(rawLayers,a,b));
  }
  function update(frame={}){
    open();const elapsed=Math.max(0,frame.dt??frame.realDt??0)*1000;clock+=frame.timefreeze?0:elapsed;const sample=frame.weather??{},state=states.includes(sample.state)?sample.state:'clear',hasWindow=Number.isFinite(sample.transitionStart)&&sample.transitionEnd>sample.transitionStart;
    let a=state,b=state,t=1;
    if(hasWindow){
      a=states.includes(sample.from)?sample.from:state;b=state;
      const key=[a,b,sample.transitionStart,sample.transitionEnd].join(':'),nativeT=transitionAt(sample);
      if(windowClock?.key!==key)windowClock={key,t:nativeT,phase:unsmooth(nativeT),paused:!!frame.timefreeze};
      else if(frame.timefreeze)windowClock.paused=true;
      else if(windowClock.paused){
        // Once paused, advance only active frame time. Native ENV5 timestamps
        // may already be past the window on resume; they are not catch-up time.
        windowClock.phase=clamp(windowClock.phase+elapsed/(sample.transitionEnd-sample.transitionStart));windowClock.t=smooth(windowClock.phase);
      }else{windowClock.t=nativeT;windowClock.phase=unsmooth(nativeT);}
      t=windowClock.t;forced=null;
    }
    else{
      windowClock=null;
      if(lastState!==null&&state!==lastState)forced={from:lastState,state,start:clock,end:clock+60000}; // ENV5 normal transition: 60 real seconds.
      if(forced?.state===state){a=forced.from;b=state;t=transitionAt({state,from:a,transitionStart:forced.start,transitionEnd:forced.end,now:clock});if(t===1)forced=null;}
    }
    lastState=state;const wa=SKY_DATA.weather[a],wb=SKY_DATA.weather[b],ca=wa.cloud,cb=wb.cloud,c={};
    for(const name of ['altitudeM','tileM','baseDark','silver','highVeil'])c[name]=mix(ca[name],cb[name],t);
    const normalized={...sample,state:b,from:a,transitionT:t},va=windAt({...sample,state:a}),vb=windAt({...sample,state:b}),vx=mix(va.x,vb.x,t),vz=mix(va.z,vb.z,t);
    const gameDt=settings.static||frame.timefreeze||automation&&!motionForQA?0:Math.max(0,frame.gameDt??0);offsetM[0]+=vx*gameDt;offsetM[1]+=vz*gameDt;
    uniforms.gfx4a_cloudIndices.value.set(states.indexOf(a),states.indexOf(b));uniforms.gfx4a_cloudCoverage.value.set(ca.coverage,ca.soft,cb.coverage,cb.soft);uniforms.gfx4a_cloudMix.value=t;
    uniforms.gfx4a_cloudBaked.value.set(+baked.has(states.indexOf(a)),+baked.has(states.indexOf(b)));
    // Offset in the sample formula is positive: pattern velocity is -offset'.
    uniforms.gfx4a_cloudProjection.value.set(c.altitudeM,c.tileM,-offsetM[0],-offsetM[1]);uniforms.gfx4a_cloudShape.value.set(c.baseDark,c.silver,c.highVeil,0);
    current={a,b,t,cloud:c,weather:normalized,light:weatherLight(normalized),wind:{x:vx,z:vz,speedMs:Math.hypot(vx,vz),fromDeg:vb.fromDeg}};rebuildPair(a,b);return current;
  }
  function samplePair(u,v,lod=0){open();if(!cpuReady)throw Error('Cloud CPU mirror awaits decoded layers');const p=uniforms.gfx4a_cloudCoverage.value,t=current.t,a=coverageMask(sampleMips(pairMips,u,v,lod,0,4),p.x,p.y),b=coverageMask(sampleMips(pairMips,u,v,lod,1,4),p.z,p.w);return {a,b,mask:mix(a,b,t)};}
  function setDecodedLayers(layers,w,h){
    open();const pixels=w*h;
    if(!Number.isInteger(w)||w<=0||!Number.isInteger(h)||h<=0||!Number.isSafeInteger(pixels))throw Error('Expected positive integer cloud dimensions with a safe pixel count');
    if(!Array.isArray(layers))throw Error('Expected decoded published cloud layers in STATES order');
    const indices=layers.length===states.length?states.map((_,i)=>i):authoredIndices;
    if(!indices.length||layers.length!==indices.length)throw Error('Expected decoded published cloud layers in STATES order');
    const decoded=[];
    for(let i=0;i<indices.length;i++){
      const data=layers[i];
      if(!ArrayBuffer.isView(data)||!(data instanceof Uint8Array||data instanceof Uint8ClampedArray)||data.length!==pixels)throw Error('Expected a complete one-channel byte cloud layer');
      decoded.push(data);
    }
    // Derive every mirror locally; a rejected update leaves the live state usable.
    const nextLayers=rawLayers.slice(),nextStyleMatches=[];
    decoded.forEach((data,i)=>{nextLayers[indices[i]]=resizePlane(data,w,h,resolution);});
    if(indices.length<states.length){
      for(let i=0;i<states.length;i++)if(!indices.includes(i)){
        const cloud=SKY_DATA.weather[states[i]].cloud,score=index=>{const ref=SKY_DATA.weather[states[index]].cloud;return Math.abs(cloud.coverage-ref.coverage)+(cloud.class===ref.class?0:.15);},reference=indices.reduce((best,index)=>score(index)<score(best)?index:best);
        const {data,...style}=matchFallbackStyle(nextLayers[i],nextLayers[reference],resolution);nextLayers[i]=data;nextStyleMatches.push({state:states[i],reference:states[reference],footprint:'periodic bilinear',...style});
      }
    }
    const nextMips=nextLayers.map(data=>mipChain(data,resolution,resolution)),nextPair=derivePair(nextLayers,current.a,current.b);
    // Published/decoded masks use the public raw-mask style contract. Baking
    // is confined to the wholly procedural source; mixed authored arrays keep
    // their original remap and immutable authored byte values.
    baked.clear();
    rawLayers=nextLayers;rawMips=nextMips;styleMatches=nextStyleMatches;
    if(fallback){
      // Merge the decoded published subset with the seeded gaps once, before
      // warm-up. Both sky and shadow then use the same nine source layers.
      prepareSky(nextLayers);fallbackTexture.needsUpdate=true;uniforms.gfx4a_cloudArray.value=fallbackTexture;
    }
    uniforms.gfx4a_cloudBaked.value.set(+baked.has(states.indexOf(current.a)),+baked.has(states.indexOf(current.b)));
    cpuReady=true;publishPair(nextPair);
  }
  update();lastState=null; // First caller sample is a snapshot, not a forced change from clear.
  const manifestRows=texManifest?.rows??(Array.isArray(texManifest)?texManifest:[]),rows=states.map(state=>manifestRows.find(row=>row.uid==='XD6/cloud_'+state));
  const authoredIndices=textures?states.map((_,i)=>i).filter(i=>rows[i]?.maps?.mask?.full&&rows[i].maps.mask.lite):[],missing=states.filter((_,i)=>!authoredIndices.includes(i));
  if(missing.length)note('unavailable states: '+missing.join(', '));
  const ready=authoredIndices.length?Promise.resolve().then(()=>textures.loadArray(authoredIndices.map(i=>rows[i]),'mask')).then(texture=>{if(disposed)return;uniforms.gfx4a_decodeArray.value=texture;if(!missing.length){uniforms.gfx4a_cloudArray.value=texture;baked.clear();uniforms.gfx4a_cloudBaked.value.set(0,0);}sourceResolution=texture.image.width;fallback=missing.length?{states:[...missing]}:false;cpuReady=false;}).catch(error=>{if(disposed)return;loadError=error.message;fallback=true;note(loadError);}):Promise.resolve();
  return {uniforms,ready,update,settings,states,state:()=>current,
    raw(u,v,layer=0,lod=0,skyCoverage=false){open();if(!cpuReady)throw Error('Cloud CPU mirror awaits decoded layers');return sampleMips(skyCoverage&&baked.has(layer)?skyMips[layer]:rawMips[layer],u,v,lod);},
    sample:(u,v,lod=0)=>samplePair(u,v,lod).mask,samplePair,setDecodedLayers,
    setMotionForQA(enabled){motionForQA=enabled===true;},
    info(){return {profile:id,resolution,sourceResolution,states:[...states],fallback:fallback&&typeof fallback==='object'?{states:[...fallback.states]}:fallback,loadError,cpuReady,styleMatches:styleMatches.map(row=>({...row,before:{...row.before},target:{...row.target},after:{...row.after}})),layers:settings.layers,steps:settings.steps,static:settings.static,automationStill:automation&&!motionForQA,transition:current.t,from:current.a,state:current.b,offsetM:[...offsetM],wind:{...current.wind}};},
    dispose(){if(disposed)return;disposed=true;fallbackTexture.dispose();pairTexture.dispose();rawLayers=[];rawMips=[];skyMips=[];pairMips=[];},
  };
}

/** Shared with sky2. Every material gets the very same uniform objects. */
export function cloudUniformGLSL(sky=true){return `
uniform sampler2D gfx4a_cloudPair;
uniform vec2 gfx4a_cloudIndices;
uniform vec4 gfx4a_cloudCoverage, gfx4a_cloudProjection, gfx4a_cloudShape;
uniform float gfx4a_cloudMix, gfx4a_cloudEnabled;
float gfx4a_remap(float gfx4a_tex, float gfx4a_c, float gfx4a_soft) {
  return smoothstep(1.0-gfx4a_c-gfx4a_soft, 1.0-gfx4a_c+gfx4a_soft, gfx4a_tex);
}
vec2 gfx4a_remappedPair(vec2 gfx4a_uv, float gfx4a_lod) {
  vec2 gfx4a_raw = textureLod(gfx4a_cloudPair, gfx4a_uv, gfx4a_lod).rg;
  return vec2(gfx4a_remap(gfx4a_raw.r,gfx4a_cloudCoverage.x,gfx4a_cloudCoverage.y),gfx4a_remap(gfx4a_raw.g,gfx4a_cloudCoverage.z,gfx4a_cloudCoverage.w));
}
`+(sky?`
uniform highp sampler2DArray gfx4a_cloudArray, gfx4a_decodeArray;
uniform vec2 gfx4a_cloudBaked;
float gfx4a_skyLod(vec2 gfx4a_uv,float gfx4a_minLod) {
  vec2 gfx4a_size=vec2(textureSize(gfx4a_cloudArray,0).xy);
  vec2 gfx4a_dx=dFdx(gfx4a_uv)*gfx4a_size,gfx4a_dy=dFdy(gfx4a_uv)*gfx4a_size;
  float gfx4a_footprint=max(dot(gfx4a_dx,gfx4a_dx),dot(gfx4a_dy,gfx4a_dy));
  return clamp(max(gfx4a_minLod,0.5*log2(max(1.0,gfx4a_footprint))),0.0,log2(max(gfx4a_size.x,gfx4a_size.y)));
}
float gfx4a_skyMask(vec2 gfx4a_uv, float gfx4a_lod) {
  float gfx4a_a = textureLod(gfx4a_cloudArray,vec3(gfx4a_uv,gfx4a_cloudIndices.x),gfx4a_lod).r;
  float gfx4a_b = textureLod(gfx4a_cloudArray,vec3(gfx4a_uv,gfx4a_cloudIndices.y),gfx4a_lod).r;
  return mix(mix(gfx4a_remap(gfx4a_a,gfx4a_cloudCoverage.x,gfx4a_cloudCoverage.y),gfx4a_a,gfx4a_cloudBaked.x),mix(gfx4a_remap(gfx4a_b,gfx4a_cloudCoverage.z,gfx4a_cloudCoverage.w),gfx4a_b,gfx4a_cloudBaked.y),gfx4a_cloudMix);
}`:'');}
