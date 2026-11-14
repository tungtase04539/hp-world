import {ROOM_BUDGETS} from '../../../js/shared/interior.js';
import {readFileSync} from 'node:fs';

export const TOUR_ASSETS_SHA=readFileSync(new URL('../../../js/assets.js',import.meta.url),'utf8').match(/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m)?.[1];
if(!TOUR_ASSETS_SHA)throw Error('Missing exact tour asset revision');

const freeze = value => {
  if(value && typeof value==='object') {for(const child of Object.values(value))freeze(child);Object.freeze(value);}
  return value;
};
export const VARIANTS = freeze([
  {id:'t1',tier:1,viewport:{width:1280,height:720},mobile:false},
  {id:'t2',tier:2,viewport:{width:1280,height:720},mobile:false},
  {id:'t3',tier:3,viewport:{width:1280,height:720},mobile:false},
  {id:'m1',tier:1,viewport:{width:375,height:812},mobile:true}
]);
export const THRESHOLDS = freeze({room:.92,outdoor:.85,animated:.80});
const PLAN=freeze([
  {id:'gate',boot:'flag',class:'outdoor'},
  {id:'picker',boot:'flag',class:'room'},
  {id:'uniform',boot:'flag',class:'outdoor'},
  {id:'yard_gather',phase:'gather',boot:'gather',class:'animated'},
  {id:'yard_flag',phase:'flag',boot:'flag',class:'animated'},
  {id:'yard_show',phase:'show',boot:'show',class:'animated'},
  {id:'yard_confetti',phase:'confetti',boot:'confetti',class:'animated'},
  {id:'nq_hanh_lang',cell:'nq_hanh_lang',boot:'flag',class:'room'},
  {id:'nq_truyen_thong',cell:'nq_truyen_thong',boot:'flag',class:'room'},
  {id:'nq_lop_hoc',cell:'nq_lop_hoc',boot:'flag',class:'room'},
  {id:'nq_hoi_truong',cell:'nq_hoi_truong',boot:'flag',class:'animated'},
  {id:'wall',cell:'nq_hanh_lang',boot:'flag',class:'room'}
]);
export function planTour() {return PLAN;}

// Scene/perf measurements explicitly disable sync; a separate default audit
// leaves the switch absent so the product default remains observable.
export function tourQuery(tier,phase,enabled,sync='0') {
  if(![1,2,3].includes(tier)||!['flag','gather','show','confetti'].includes(phase))throw new RangeError('tour tier/phase');
  if(!['0','1','default'].includes(sync))throw new RangeError('sync must be 0, 1 or default');
  return `&qaTier=${tier}${enabled?'&nq2011=1':''}&nq2011date=2026-11-20T07:30&nq2011ceremony=${phase}&time=08:00&timefreeze=1&weather=clear${enabled&&sync!=='default'?'&nq2011sync='+sync:''}`;
}

export function ssim(a,b) {
  const {width:w,height:h}=a;
  if(w!==b.width||h!==b.height||!Number.isInteger(w)||!Number.isInteger(h)||w<8||h<8)throw new RangeError('SSIM image size mismatch or smaller than 8 by 8');
  if(a.data?.length!==w*h*4||b.data?.length!==w*h*4)throw new RangeError('SSIM RGBA data size');
  const A=new Float64Array(w*h),B=new Float64Array(w*h);
  for(let p=0;p<A.length;p++){const i=p*4;A[p]=.299*a.data[i]+.587*a.data[i+1]+.114*a.data[i+2];B[p]=.299*b.data[i]+.587*b.data[i+1]+.114*b.data[i+2];}
  const C1=(.01*255)**2,C2=(.03*255)**2;let sum=0,n=0;
  for(let y=0;y<=h-8;y+=4)for(let x=0;x<=w-8;x+=4) {
    let sa=0,sb=0,aa=0,bb=0,ab=0;
    for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){const i=(y+dy)*w+x+dx,u=A[i],v=B[i];sa+=u;sb+=v;aa+=u*u;bb+=v*v;ab+=u*v;}
    const ma=sa/64,mb=sb/64,va=Math.max(0,aa/64-ma*ma),vb=Math.max(0,bb/64-mb*mb),cov=ab/64-ma*mb;
    sum+=((2*ma*mb+C1)*(2*cov+C2))/((ma*ma+mb*mb+C1)*(va+vb+C2));n++;
  }
  return Math.max(-1,Math.min(1,sum/n));
}
function counts(value) {return typeof value==='number'?value:value?.main+value?.other;}
export function roomVerdict(tier,{calls,tris}) {
  const budget=ROOM_BUDGETS[tier], c=counts(calls),t=counts(tris);
  const shadow=typeof calls==='number'?0:calls?.shadow;
  const shadowTris=typeof tris==='number'?0:tris?.shadow;
  const pass=!!budget&&[c,t,shadow,shadowTris].every(v=>Number.isFinite(v)&&v>=0)&&c<=budget.calls&&t<=budget.triangles&&shadow===0&&shadowTris===0;
  return {pass,calls:c,tris:t,shadow,shadowTris,budget};
}
export function yardLimit(tier) {
  if(![1,2,3].includes(tier))throw new RangeError('yard tier');
  return (tier===1?4:8)+1+({1:12,2:32,3:48})[tier]+6;
}
export function fpsVerdict(onP50ms,offP50ms) {
  const ratio=offP50ms/onP50ms;
  return {pass:[onP50ms,offP50ms].every(v=>Number.isFinite(v)&&v>0)&&ratio>=.95,ratio};
}
export function manifestCheck(manifest,plan=PLAN) {
  const errors=[];
  if(!Array.isArray(manifest))return {pass:false,errors:['manifest must be an array']};
  const wanted=new Map(VARIANTS.flatMap(v=>plan.map(s=>[`${v.id}/${s.id}`,s]))),seen=new Set();let total=0;
  for(const entry of manifest) {
    const key=`${entry.variant}/${entry.scene}`,scene=wanted.get(key),variant=VARIANTS.find(v=>v.id===entry.variant);
    if(!scene||seen.has(key))errors.push(`unexpected or duplicate ${key}`);seen.add(key);
    if(scene&&entry.class!==scene.class)errors.push(`class ${key}`);
    const scale=variant?192/Math.max(variant.viewport.width,variant.viewport.height):0;
    if(!variant||entry.w!==Math.round(variant.viewport.width*scale)||entry.h!==Math.round(variant.viewport.height*scale))errors.push(`dimensions ${key}`);
    if(!/^[a-f0-9]{64}$/.test(entry.sha256??''))errors.push(`sha256 ${key}`);
    if(entry.assetsSha!==TOUR_ASSETS_SHA)errors.push(`assetsSha ${key}`);
    if(entry.bootErrors!==0)errors.push(`bootErrors ${key}`);
    if(!Number.isInteger(entry.bytes)||entry.bytes<=0||entry.bytes>64*1024)errors.push(`bytes ${key}`);
    total+=entry.bytes||0;
    if(Object.keys(entry).some(k=>!['scene','variant','class','w','h','sha256','bytes','assetsSha','bootErrors'].includes(k)))errors.push(`unexpected metadata ${key}`);
  }
  for(const key of wanted.keys())if(!seen.has(key))errors.push(`missing ${key}`);
  if(total>3*1024*1024)errors.push('total exceeds 3 MB');
  return {pass:errors.length===0,errors};
}
