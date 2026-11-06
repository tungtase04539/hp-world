import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { declinationDeg, sunDirectionAt, keyBlend, lightAt, weatherLight, fogDensityMul } from '../js/gfx/sky/tod.js';
import { sunDirection, elevDeg } from '../js/skymodel.js';

const design=JSON.parse(await fs.readFile(new URL('./fixtures/gfx_xb4a/xd6.json',import.meta.url),'utf8'));
const pins=[[278,-4.5,'oct05'],[171,23.4,'jun20'],[349,-23.3,'dec15']];
const close=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} versus ${b}, tolerance ${e}`);
const hour=s=>{const [h,m]=s.split(':').map(Number);return h+m/60;};
const at=(hours,doy,extra={})=>keyBlend({hours,doy,...extra});

test('XB4a Spencer declination matches three XD6 calendar pins',()=>{
  for(const [doy,d] of pins)close(declinationDeg(doy),d,.15);
  close(declinationDeg(1),declinationDeg(366));
  assert.throws(()=>declinationDeg(NaN),/doy/);
});
test('XB4a sun uses legacy axes and caller-owned output at the exact legacy declination',()=>{
  let lo=278,hi=280;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(declinationDeg(m)>-4.5)lo=m;else hi=m;}
  for(let h=0;h<24;h+=.25){const out=new Float64Array(3);assert.equal(sunDirectionAt(h,(lo+hi)/2,out),out);const old=sunDirection(h);for(let c=0;c<3;c++)close(out[c],old[c],1e-3);close(Math.hypot(...out),1);}
});
test('XB4a 42 XD6 sun positions: elevation .3 deg; integer azimuth rounding .6 deg',()=>{
  // XD6 writes az.toFixed(0). Raw ±.3 cannot hold for all rounded values;
  // the report separately lists every strict-acceptance miss, without hiding it.
  for(const [doy,,date] of pins)for(const k of design.keys){const s=sunDirectionAt(hour(k.clock),doy),az=(Math.atan2(s[0],-s[2])*180/Math.PI+360)%360;close(elevDeg(s[1]),k.sun[date].el,.3);close(az,k.sun[date].az,.6);}
});
test('XB4a key order is monotonic across each date, including midnight and seasonal noon',()=>{
  for(const [doy] of pins){let last=0;const seen=new Set();for(let i=0;i<1440;i++){const blend=at(2+i/60,doy),a=Number(blend.a.slice(1)),b=Number(blend.b.slice(1));const rank=a+(b===0?14-a:b-a)*blend.t;assert.ok(rank+1e-8>=last,`${doy}/${i}: ${JSON.stringify(blend)} after ${last}`);last=rank;seen.add(blend.a);seen.add(blend.b);}assert.equal(seen.size,14);assert.equal(at(26,doy).a,'K00');}
});
test('XB4a winter anchors, K10 crossing bridge and pre-dawn follow XD6 §2.2',()=>{
  const doy=349,max=elevDeg(sunDirectionAt(11.75,doy)[1]);
  for(const [el,id]of[[Math.min(36,max-12),'K03'],[Math.min(54,max-6),'K04'],[max,'K05']]){const b=at(9,doy,{sunEl:el,sunElMax:max,rising:true});assert.ok(b.a===id&&b.t===0||b.b===id&&b.t===1);}
  let lo=12,hi=23;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(elevDeg(sunDirectionAt(m,doy)[1])>-8.6)lo=m;else hi=m;}const crossing=(lo+hi)/2;
  const left=at(crossing-1e-6,doy),right=at(crossing+1e-6,doy);assert.equal(left.mode,'elev');assert.equal(right.mode,'clock');assert.equal(right.a,'K10');close(right.t,0,1e-5);
  const mid=at((crossing+19.5)/2,doy);assert.deepEqual([mid.a,mid.b],['K10','K11']);close(mid.t,.5);
  assert.equal(at(21.5,doy).mode,'clock');assert.equal(at(1,doy).mode,'clock');
  for(const[el,t]of[[-12,0],[-7,.5],[-2,1]]){const b=at(5,doy,{sunEl:el,rising:true});assert.deepEqual([b.a,b.b,b.mode],['K00','K01','elev']);close(b.t,t);}
});
test('XB4a lights interpolate all numeric fields and do not apply LUT EV twice',()=>{
  const a=design.keys.find(k=>k.id==='K07'),b=design.keys.find(k=>k.id==='K08'),v=lightAt({a:a.id,b:b.id,t:.25});
  for(const k of Object.keys(a.light))close(v[k],a.light[k]*.75+b.light[k]*.25);
  for(const k of ['lamps','windows','shops'])close(v.city[k],a.city[k]*.75+b.city[k]*.25);
  close(v.evBias,a.grade.evBias*.75+b.grade.evBias*.25);assert.equal(v.exposureMul,1);
});
test('XB4a weather light cross-fades real-time windows, including different shadow modes',()=>{
  for(const duration of [60000,90000]){let previous;for(let ms=0;ms<=duration;ms+=1000){const w=weatherLight({state:'showers',from:'clear',transitionStart:0,transitionEnd:duration,now:ms});if(previous)for(const k of ['sunMul','skyMul','skyDesat','ambMul','fogMul','shadowDensity','shadowMode'])assert.ok(Math.abs(w[k]-previous[k])<.08,k);previous=w;}close(previous.sunMul,.35);close(previous.shadowDensity,.92);close(previous.fogMul,3.2);}
  const l=lightAt({a:'K01',b:'K01',t:0}),w=weatherLight({state:'fog'});close(fogDensityMul(l,w),1.6*9);
  const end=weatherLight({state:'overcast',from:'clear',transitionStart:0,transitionEnd:60000,now:60000});assert.equal(end.shadowMode,1);close(end.sunMul,.12);
});
