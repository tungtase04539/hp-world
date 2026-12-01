import { Data3DTexture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, NoColorSpace } from 'three';

const clamp=x=>Math.min(1,Math.max(0,x));
const linear=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
const encode=x=>x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;
const smooth=x=>{const t=clamp((x-.1)/.6);return t*t*(3-2*t);};
export function identityGrade(){return {temp:0,tint:0,contrast:1,sat:1,lift:0,splitShadow:[1,1,1],splitHigh:[1,1,1],splitAmt:0,evBias:0};}
export function blendGrades(a,b,t) {
  const A={...identityGrade(),...a},B={...identityGrade(),...b},f=clamp(t),out={};
  for(const k of Object.keys(A))out[k]=Array.isArray(A[k])?A[k].map((x,i)=>x+(B[k][i]-x)*f):A[k]+(B[k]-A[k])*f;
  return out;
}
export function applyWeatherGrade(grade,delta={}) {
  const out={...identityGrade(),...grade};
  for(const key of ['contrast','sat'])out[key]*=delta[key]??1;
  for(const key of ['temp','tint','lift','evBias'])out[key]+=delta[key]??0;
  return out;
}
// Original three-band Planck integration. XD6 specifies a normalised blackbody
// ratio but supplies no observer/colour-matching table. Keep that definition
// explicit for XB4a's colour review rather than adding authored grade values.
export function blackbody(kelvin) {
  const bands=[[600,620],[540,560],[450,470]],rgb=[];
  for(const [lo,hi] of bands){let sum=0;for(let nm=lo;nm<=hi;nm+=2){const um=nm/1000;sum+=1/(Math.pow(um,5)*Math.expm1(14387.76877/(um*kelvin)));}rgb.push(sum);}
  const norm=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  return rgb.map(v=>v/norm);
}
const white=blackbody(6500);
function prepareGrade(grade) {
  const g={...identityGrade(),...grade},bb=blackbody(6500*(1-g.temp/100)),exposure=Math.pow(2,g.evBias);
  const wb=bb.map((x,i)=>x/white[i]*exposure*(i===1?1-g.tint/100:1));
  function transform(r,gc,b,out,offset=0) {
    if(!out){r=linear(r);gc=linear(gc);b=linear(b);}
    r*=wb[0];gc*=wb[1];b*=wb[2];
    r+=g.lift*(1-r);gc+=g.lift*(1-gc);b+=g.lift*(1-b);
    if(g.contrast!==1){r=r<=0?0:.18*Math.pow(r/.18,g.contrast);gc=gc<=0?0:.18*Math.pow(gc/.18,g.contrast);b=b<=0?0:.18*Math.pow(b/.18,g.contrast);}
    let l=r*.2126+gc*.7152+b*.0722;
    r=l+(r-l)*g.sat;gc=l+(gc-l)*g.sat;b=l+(b-l)*g.sat;
    l=r*.2126+gc*.7152+b*.0722;const t=smooth(l),s=g.splitShadow,h=g.splitHigh;
    r*=1+(s[0]+(h[0]-s[0])*t-1)*g.splitAmt;
    gc*=1+(s[1]+(h[1]-s[1])*t-1)*g.splitAmt;
    b*=1+(s[2]+(h[2]-s[2])*t-1)*g.splitAmt;
    r=clamp(encode(Math.max(0,r)));gc=clamp(encode(Math.max(0,gc)));b=clamp(encode(Math.max(0,b)));
    if(out){out[offset]=Math.round(r*255);out[offset+1]=Math.round(gc*255);out[offset+2]=Math.round(b*255);out[offset+3]=255;return;}
    return [r,gc,b];
  }
  return transform;
}
export function gradeColor(rgb,grade){return prepareGrade(grade)(...rgb);}
function baker(grade,size) {
  const data=new Uint8Array(size*size*size*4),transform=prepareGrade(grade),levels=Float64Array.from({length:size},(_,i)=>linear(i/(size-1)));let x=0,y=0,z=0;
  function slice({now=()=>performance.now(),budgetMs=1,maxLayers=4}={}) {
    // The first, possibly partial, layer consumes one of this slice's slots.
    // An absolute boundary prevents a resumed slice from touching a fifth one.
    const started=now(),firstZ=z,stop=Math.min(size,firstZ+maxLayers);let voxels=0,layers=0;
    while(z<stop) {
      if(voxels%8===0&&now()-started>=budgetMs)break;
      const i=((z*size+y)*size+x)*4;
      transform(levels[x],levels[y],levels[z],data,i);voxels++;layers=z-firstZ+1;
      if(++x===size){x=0;if(++y===size){y=0;z++;}}
    }
    return {layers,voxels,elapsedMs:now()-started,done:z===size};
  }
  return {data,slice,get done(){return z===size;}};
}
export function bakeLut(grade,size=32) {
  const b=baker(grade,size);while(!b.done)b.slice({budgetMs:Infinity,maxLayers:size});return b.data;
}
function texture(data,size=32) {
  const t=new Data3DTexture(data,size,size,size);t.format=RGBAFormat;t.type=UnsignedByteType;
  t.minFilter=t.magFilter=LinearFilter;t.wrapS=t.wrapT=t.wrapR=ClampToEdgeWrapping;t.unpackAlignment=1;t.generateMipmaps=false;t.colorSpace=NoColorSpace;
  t.name='X0d.LUT';t.userData.gfx2=true;t.needsUpdate=true;return t;
}
const hour=clock=>{const [h,m]=clock.split(':').map(Number);return h+m/60;};
function clockPair(keys,hours) {
  const sorted=keys.slice().sort((a,b)=>hour(a.clock)-hour(b.clock));
  for(let i=0;i<sorted.length;i++) {
    const a=sorted[i],b=sorted[(i+1)%sorted.length],lo=hour(a.clock),hi=hour(b.clock)+(i===sorted.length-1?24:0),h=hours<lo?hours+24:hours;
    if(h>=lo&&h<hi)return {a,b,t:(h-lo)/(hi-lo)};
  }
  return {a:sorted[0],b:sorted[0],t:0};
}
/** Day keys use the supplied elevation, never a clock approximation of it.
 * XD6 has a default declination but no runtime season/eMax or sunset-crossing
 * input. Those two missing inputs have explicit provisional clock fallbacks. */
export function selectKeys(data,{hours=12,sunEl=0,eMax}={}) {
  const keys=data.keys,byId=Object.fromEntries(keys.map(k=>[k.id,k])),h=((hours%24)+24)%24;
  if(!keys?.length)throw Error('LUT keys are missing');
  const decl=String(data.datePins?.default??'').match(/decl\s+(-?[\d.]+)/),max=eMax??(decl?90-Math.abs(20.8575-Number(decl[1])):null);
  if(max===null)return {...clockPair(keys,h),provisional:true,gaps:['day maximum elevation absent: clock anchors']};
  if(h>=2&&h<12&&sunEl>=-12&&sunEl<-2)return {a:byId.K00,b:byId.K01,t:clamp((sunEl+12)/10)};
  if(h>=2&&h<12&&sunEl<-12)return {a:byId.K00,b:byId.K00,t:0};
  if(h>=19.5 || h<2)return clockPair(keys.filter(k=>k.branch==='night'),h);
  if(h>=12&&sunEl<-8.6) {
    // The exact clock of the K10 crossing depends on the season; XD6's data
    // supplies only the reference clock. XB4a will supply the live crossing.
    return {a:byId.K10,b:byId.K11,t:clamp((h-hour(byId.K10.clock))/(hour(byId.K11.clock)-hour(byId.K10.clock))),provisional:true,gaps:['K10 elevation crossing clock: reference anchor']};
  }
  const branch=h<12?'am':'pm',day=keys.filter(k=>k.branch===branch||k.id==='K05');
  const elevation=k=>k.anchor.el==='eMax'?max:k.id==='K03'?Math.min(k.anchor.el,max-12):k.id==='K04'?Math.min(k.anchor.el,max-6):k.anchor.el;
  day.sort((a,b)=>branch==='am'?elevation(a)-elevation(b):elevation(b)-elevation(a));
  for(let i=0;i<day.length-1;i++) {
    const a=day[i],b=day[i+1],lo=elevation(a),hi=elevation(b);
    if(branch==='am'?sunEl>=lo&&sunEl<hi:sunEl<=lo&&sunEl>hi)return {a,b,t:clamp((sunEl-lo)/(hi-lo))};
  }
  const k=branch==='am'?(sunEl<elevation(day[0])?day[0]:day.at(-1)):(sunEl>elevation(day[0])?day[0]:day.at(-1));
  return {a:k,b:k,t:0};
}

export function createLutDriver({data,taps=1,identity=false,now=()=>performance.now()}={}) {
  const pickKeys=arguments[0]?.pickKeys;if(pickKeys!=null&&typeof pickKeys!=='function')throw new TypeError('pickKeys must be a function');
  const size=32,neutral=bakeLut(identityGrade(),size),owned=new Set();
  let disposed=false;
  function assertLive(){if(disposed)throw new Error('LUT driver is disposed');}
  const make=bytes=>{assertLive();const t=texture(bytes,size);owned.add(t);return t;};
  let front=make(neutral),back=make(neutral.slice()),a=front,b=front,weatherTexture=front;
  let keySig='',weatherId='clear',weight=0,fromWeight=0,targetWeight=0,weatherAt=now(),mix=0;
  let fromDelta=identityGrade(),targetDelta=identityGrade(),currentDelta=identityGrade(),weatherBlend=null;
  let elapsedGame=Infinity,pendingJob=null,queuedGrade=null,selection=null,lastUpdate=null;
  let maxSliceMs=0,totalSlices=0,lastSlice=null,provisional=false;
  const gaps=new Set(identity?[]:['seasonal eMax: default date pin until XB4a supplies live season','normalised blackbody observer: explicit Planck RGB bands pending design review',
    ...(taps===3?['weather LUT base grade held until key-pair/weather change']:[])]);
  if(pickKeys)gaps.delete('seasonal eMax: default date pin until XB4a supplies live season');
  function schedule(grade,commit) { assertLive();pendingJob={baker:baker(grade,size),commit}; }
  function replace(which,grade) {
    assertLive();
    const bytes=bakeLut(grade,size),next=make(bytes),old=which==='a'?a:which==='b'?b:weatherTexture;
    if(which==='a')a=next;else if(which==='b')b=next;else weatherTexture=next;
    if(old!==front&&old!==a&&old!==b&&old!==weatherTexture){owned.delete(old);old.dispose();}
    assertLive();
  }
  function update(input) {
    assertLive();
    if(identity)return;
    lastUpdate=input;elapsedGame+=Math.max(0,input.gameDtHours??0)*3600;
    const pair=selectKeys(data,input);selection={a:pair.a.id,b:pair.b.id,t:pair.t};mix=pair.t;
    if(pickKeys){
      const chosen=pickKeys(input,data);assertLive();
      const resolve=value=>typeof value==='string'?data.keys.find(k=>k.id===value):value;
      const a=resolve(chosen?.a),b=resolve(chosen?.b);if(!a?.grade||!b?.grade||!Number.isFinite(chosen?.t))throw Error('Invalid pickKeys selection');
      assertLive();
      Object.assign(pair,{a,b,t:clamp(chosen.t),provisional:false});selection={a:a.id,b:b.id,t:pair.t};mix=pair.t;
    }
    if(pair.provisional){provisional=true;for(const gap of pair.gaps??[])gaps.add(gap);}
    const nextWeather=data.weather[input.weather]?input.weather:'clear',intensity=nextWeather==='clear'?0:clamp(input.weatherIntensity??1),at=now();
    assertLive();
    const oldWeight=weight,delta=data.weather[nextWeather]?.grade??{},changing=nextWeather!==weatherId;
    currentDelta=blendGrades(fromDelta,targetDelta,clamp((at-weatherAt)/2000));
    if(changing || intensity!==targetWeight){
      fromDelta=currentDelta;targetDelta=blendGrades(identityGrade(),delta,intensity);
      weatherId=nextWeather;fromWeight=oldWeight;targetWeight=intensity;weatherAt=at;
    }
    const weatherT=clamp((at-weatherAt)/2000);
    weight=fromWeight+(targetWeight-fromWeight)*weatherT;
    currentDelta=blendGrades(fromDelta,targetDelta,weatherT);
    const base=blendGrades(pair.a.grade,pair.b.grade,mix);
    if(taps===3) {
      const sig=`${pair.a.id}/${pair.b.id}/${weatherId}`;
      if(sig!==keySig){
        // Time keys are immutable; changing just t never re-bakes them.
        if(!keySig||keySig.split('/')[0]!==pair.a.id)replace('a',pair.a.grade);
        if(!keySig||keySig.split('/')[1]!==pair.b.id)replace('b',pair.b.grade);
        const previousWeather=weatherTexture.image.data;
        replace('weather',applyWeatherGrade(base,delta));
        if(changing&&oldWeight>0&&intensity>0){
          weatherBlend={from:previousWeather,to:weatherTexture.image.data,at};
          weatherTexture.image.data=previousWeather.slice();
        }else weatherBlend=null;
        keySig=sig;
      }
      if(weatherBlend){
        const t=clamp((at-weatherBlend.at)/2000),out=weatherTexture.image.data;
        for(let i=0;i<out.length;i++)out[i]=Math.round(weatherBlend.from[i]+(weatherBlend.to[i]-weatherBlend.from[i])*t);
        weatherTexture.needsUpdate=true;if(t===1)weatherBlend=null;
      }
    } else if(elapsedGame>=2&&!pendingJob) {
      elapsedGame=0;queuedGrade=applyWeatherGrade(base,currentDelta);
      schedule(queuedGrade,bytes=>{back.image.data=bytes;back.needsUpdate=true;const old=front;front=back;back=old;a=b=weatherTexture=front;});
    }
  }
  function slice() {
    if(disposed||!pendingJob)return {layers:0,voxels:0,elapsedMs:0,done:true};
    const job=pendingJob,result=job.baker.slice({now,budgetMs:1,maxLayers:4});
    if(disposed)return {layers:0,voxels:0,elapsedMs:0,done:true};
    totalSlices++;maxSliceMs=Math.max(maxSliceMs,result.elapsedMs);lastSlice=result;
    if(result.done){job.commit(job.baker.data);pendingJob=null;queuedGrade=null;}
    return result;
  }
  async function flush() { while(!disposed&&pendingJob){slice();if(!disposed)await new Promise(resolve=>setTimeout(resolve,0));} }
  function dispose(){
    if(disposed)return;disposed=true;
    pendingJob=queuedGrade=weatherBlend=lastUpdate=selection=null;
    fromDelta=targetDelta=currentDelta=null;
    for(const t of owned)t.dispose();owned.clear();
  }
  return {update,slice,flush,dispose,taps,identity,get textures(){return {a,b,weather:weatherTexture};},get mix(){return mix;},get weatherWeight(){return weight;},
    get pending(){return !!pendingJob;},get provisional(){return provisional||gaps.size>0;},get gaps(){return [...gaps];},
    describe:()=>({taps,identity,selection,weather:weatherId,weatherWeight:weight,pending:!!pendingJob,provisional:provisional||gaps.size>0,gaps:[...gaps],maxSliceMs,totalSlices,lastSlice})};
}
