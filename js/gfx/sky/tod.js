import { SKY_DATA } from './sky_data.js';

const RAD=Math.PI/180;
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const key=id=>{const k=SKY_DATA.keys.find(k=>k.id===id);if(!k)throw new RangeError('Unknown sky key: '+id);return k;};

/** Spencer (1971), day 1 = 1 January; caller supplies Vietnamese-calendar doy.
 * Fixed 365-day Fourier phase, also continuous for a fractional day. */
export function declinationDeg(doy){
  if(!Number.isFinite(doy))throw new RangeError('Invalid doy');
  const g=2*Math.PI*(doy-1)/365;
  return(.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.001480*Math.sin(3*g))/RAD;
}
export function sunDirectionAt(hours,doy,out=[0,0,0]){
  if(!Number.isFinite(hours))throw new RangeError('Invalid hours');
  const H=(hours-SKY_DATA.solar.noon)*15*RAD,p=SKY_DATA.solar.latDeg*RAD,d=declinationDeg(doy)*RAD;
  out[0]=-Math.cos(d)*Math.sin(H);out[1]=Math.sin(p)*Math.sin(d)+Math.cos(p)*Math.cos(d)*Math.cos(H);out[2]=-(Math.cos(p)*Math.sin(d)-Math.sin(p)*Math.cos(d)*Math.cos(H));return out;
}
export function elevationAt(hours,doy){return Math.asin(Math.max(-1,Math.min(1,sunDirectionAt(hours,doy)[1])))/RAD;}
export function eveningCrossing(doy,el=SKY_DATA.keyIndexing.nightBridgeEl){
  const p=SKY_DATA.solar.latDeg*RAD,d=declinationDeg(doy)*RAD;
  return SKY_DATA.solar.noon+Math.acos(Math.max(-1,Math.min(1,(Math.sin(el*RAD)-Math.sin(p)*Math.sin(d))/(Math.cos(p)*Math.cos(d)))))/(15*RAD);
}
function interval(a,b,t,mode){return {a,b,t:clamp(t),mode};}
/** a/b are stable key IDs; t is linear in elevation or clock (XD6 §2.2). */
export function keyBlend({hours,doy=SKY_DATA.datePins.default,sunEl,sunElMax,rising}={}){
  if(!Number.isFinite(hours))throw new RangeError('Invalid hours');
  const h=((hours%24)+24)%24,el=sunEl??elevationAt(h,doy),max=sunElMax??elevationAt(SKY_DATA.solar.noon,doy),am=rising??h<SKY_DATA.solar.noon;
  if(h>=22||h<2)return interval('K13','K00',((h<2?h+24:h)-22)/4,'clock');
  if(h>=21)return interval('K12','K13',h-21,'clock');
  if(h>=19.5)return interval('K11','K12',(h-19.5)/1.5,'clock');
  if(am){
    if(el<-12)return interval('K00','K00',0,'clock');
    if(el<=-2)return interval('K00','K01',(el+12)/10,'elev');
    const a=[['K01',-2],['K02',key('K02').anchor],['K03',Math.min(36,max-12)],['K04',Math.min(54,max-6)],['K05',max]]; // XD6 §2.2.
    for(let i=0;i<a.length-1;i++)if(el<=a[i+1][1])return interval(a[i][0],a[i+1][0],(el-a[i][1])/(a[i+1][1]-a[i][1]),'elev');
    return interval('K05','K05',0,'elev');
  }
  if(el<=-8.6){const start=eveningCrossing(doy);return interval('K10','K11',(h-start)/(19.5-start),'clock');}
  const a=[['K05',max],...['K06','K07','K08','K09','K10'].map(id=>[id,key(id).anchor])];
  for(let i=0;i<a.length-1;i++)if(el>=a[i+1][1])return interval(a[i][0],a[i+1][0],(a[i][1]-el)/(a[i][1]-a[i+1][1]),'elev');
  return interval('K10','K10',0,'elev');
}
export function lightAt(blend){
  const a=key(typeof blend.a==='string'?blend.a:blend.a.id),b=key(typeof blend.b==='string'?blend.b:blend.b.id),t=clamp(blend.t),result={};
  for(const name of ['shadowSoftDeg','bloom','bloomThr','fogMul'])result[name]=mix(a.light[name],b.light[name],t);
  result.evBias=mix(a.evBias,b.evBias,t);result.exposureMul=1; // X0d bakeLut already multiplies by 2^evBias.
  result.city={};for(const name of ['lamps','windows','shops'])result.city[name]=mix(a.city[name],b.city[name],t);return result;
}
/** now is in the same real/server milliseconds as the ENV5 window. ENV5's
 * existing rendered sample omits now: cloud inversion preserves its eased
 * progress on ordinary changes; XB4H should pass now for bridged/late joins. */
export function transitionAt(sample={}){
  if(!sample.from||sample.from===sample.state)return 1;
  if(Number.isFinite(sample.transitionT))return clamp(sample.transitionT);
  // An immediate rendered override (ENV5 QA force) keeps canonical window
  // metadata. Its exact destination cloud value means that blend is complete.
  const a=SKY_DATA.weather[sample.from]?.envCloud,b=SKY_DATA.weather[sample.state]?.envCloud;
  if(Number.isFinite(b)&&a!==b&&sample.cloud===b)return 1;
  const start=sample.transitionStart,end=sample.transitionEnd,now=sample.now;
  if(Number.isFinite(now)&&Number.isFinite(start)&&end>start)return smooth((now-start)/(end-start));
  if(Number.isFinite(sample.cloud)){
    if(Number.isFinite(a)&&Number.isFinite(b)&&a!==b)return clamp((sample.cloud-a)/(b-a));
  }
  return 1;
}
export function weatherLight(sample={}){
  const b=SKY_DATA.weather[sample.state]??SKY_DATA.weather.clear,a=SKY_DATA.weather[sample.from]??b,t=transitionAt(sample),result={};
  for(const name of ['sunMul','skyMul','skyDesat','ambMul'])result[name]=mix(a.light[name],b.light[name],t);
  result.fogMul=mix(a.fog.densityMul,b.fog.densityMul,t);result.densityMul=result.fogMul;
  // A numeric mode weight (0 mask, 1 uniform) permits continuous transitions.
  result.shadowMode=mix(a.shadow.mode==='uniform'?1:0,b.shadow.mode==='uniform'?1:0,t);
  result.shadowDensity=mix(a.shadow.density,b.shadow.density,t);result.maskBreaks=mix(a.shadow.maskBreaks,b.shadow.maskBreaks,t);return result;
}
/** XB4H: LIGHT.fogDensity * this product; do not add the legacy weather fog. */
export function fogDensityMul(light,weather){return light.fogMul*(weather.densityMul??weather.fogMul);}
