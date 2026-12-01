// Real Vietnamese calendar. This module does not use rendering or the game clock.
import { bloomShare } from '../../trees.js';
import { VEG_DATA } from './veg_data.js';
const DAYS=[31,28,31,30,31,30,31,31,30,31,30,31], DAY=86400000;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const pad=n=>String(n).padStart(2,'0');
export function dayOfYear(md,day) {
  const [m,d]=day===undefined?String(md).split('-').map(Number):[md,day];
  return DAYS.slice(0,m-1).reduce((a,b)=>a+b,0)+Math.min(DAYS[m-1],Math.max(1,d));
}
export function monthDay(doy) {
  let d=((Math.round(doy)-1)%365+365)%365+1,m=1;
  while(d>DAYS[m-1])d-=DAYS[m++-1];return `${pad(m)}-${pad(d)}`;
}
let formatter;
export function realDateParts(nowMs=Date.now()) {
  let year,month,day;
  try {
    formatter ||= new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
    const p=Object.fromEntries(formatter.formatToParts(new Date(nowMs)).map(p=>[p.type,p.value]));
    year=+p.year;month=+p.month;day=+p.day;
    if(!Number.isFinite(year+month+day))throw Error('date parts');
  } catch {
    const d=new Date(nowMs+7*3600000);year=d.getUTCFullYear();month=d.getUTCMonth()+1;day=d.getUTCDate();
  }
  if(month===2&&day===29)day=28;
  return {year,month,day,doy:dayOfYear(month,day)};
}
function parseDate(value) {
  if(!value)return null;const p=String(value).split('-').map(Number),m=p.length>=3?p[1]:p[0],d=p.length>=3?p[2]:p[1];
  if(!Number.isInteger(m)||m<1||m>12)return null;
  return monthDay(dayOfYear(m,clamp(d||15,1,DAYS[m-1])));
}
function urlDate(search) {
  try {const q=new URLSearchParams(search),date=parseDate(q.get('date'));if(date)return date;
    const m=Math.round(+q.get('month'));return m>=1&&m<=12?`${pad(m)}-15`:null;
  }catch{return null;}
}
const compiled=new WeakMap();
export function interpolate(keys,doy,fallback=0) {
  if(!Array.isArray(keys)||!keys.length)return fallback;
  let k=compiled.get(keys);if(!k){k=keys.map(([md,v])=>[dayOfYear(md),v]).sort((a,b)=>a[0]-b[0]);compiled.set(keys,k);}
  if(k.length===1)return k[0][1];
  const d=((doy-1)%365+365)%365+1;let i=k.findIndex(p=>p[0]>d);if(i<0)i=0;
  const a=k[(i+k.length-1)%k.length],b=k[i],end=b[0]<=a[0]?b[0]+365:b[0],x=d<a[0]?d+365:d,t=clamp((x-a[0])/(end-a[0]));
  return a[1]+(b[1]-a[1])*t*t*(3-2*t);
}
export function createSeason({now=Date.now,data=VEG_DATA,search}={}) {
  const clock=typeof now==='function'?now:()=>now;
  const spec=data.seasons||data,spData=Array.isArray(data.species)?data.species:VEG_DATA.species;
  let lastRead=clock(),real=realDateParts(lastRead),preview=null,selected=null;
  if(search===undefined){try{search=location.search;}catch{search='';}}
  const url=urlDate(search),listeners=new Set(),warned=new Set();
  const presets=Object.freeze({today:null,xuan:'03-20',ha:'06-10',thu:'10-15',dong:'12-28',tet:'tet'});
  function tetDate() {
    const dates=spec.tet.dates;if(dates[real.year])return dates[real.year];
    const year=Object.keys(dates).map(Number).sort((a,b)=>a-b).at(-1);
    if(!warned.has(real.year)){warned.add(real.year);console.warn(`[veg season] Tết ${real.year}: using month-day from ${year}`);}
    return dates[year];
  }
  const effective=()=>preview==='today'?`${pad(real.month)}-${pad(real.day)}`:selected||url||`${pad(real.month)}-${pad(real.day)}`;
  const dateKey=()=>`${real.year}-${effective()}`;
  const notify=before=>{if(before!==dateKey())for(const fn of listeners)fn(api);};
  function setPreview(value) {
    let md=null;if(value!=null&&value!=='today')md=value==='tet'?tetDate():presets[value]||parseDate(value);
    if(value!=null&&value!=='today'&&!md)throw new RangeError('Unknown season preview');
    const before=dateKey();preview=value==null?null:value in presets?value:md;selected=md;notify(before);return api;
  }
  function regrowth(sp) {
    const years=(Date.UTC(real.year,real.month-1,real.day)-Date.UTC(2024,8,7))/(365.2425*DAY);
    return sp==='catcut'||sp===6?clamp(.30+.18*years,.30,.85):sp==='lop'||sp===11?clamp(.15+.12*years,.15,.70):1;
  }
  function rawChannels(sp,jitterHash=.5) {
    const id=typeof sp==='number'?spData[sp]?.id:sp,def=spec.species[id];
    if(!def)throw new RangeError('Unknown tree species');
    if(def.inherit) {
      const metadata=spData.find(s=>s.id===id),dist=metadata?.hostDist||metadata?.youngOf||{xacu:1};let h=clamp(jitterHash),host=Object.keys(dist).at(-1);
      for(const [k,v] of Object.entries(dist)){h-=v;if(h<=0){host=k;break;}}
      const c=rawChannels(host,jitterHash);c.foliage*=typeof def.foliageMul==='number'?def.foliageMul:regrowth(id);return c;
    }
    const doy=((dayOfYear(effective())+(clamp(jitterHash)-.5)*2*(def.jitterDays||0)-1)%365+365)%365+1;
    const c={};for(const ch of ['foliage','flush','turn','red','flower','fruit'])c[ch]=clamp(interpolate(def[ch],doy,ch==='foliage'?1:0));
    if(id==='phuong'||id==='banglang')c.flower=bloomShare(doy)[id==='phuong'?0:1];
    const l=def.litter||{};let litter=l.base||0;
    for(const [key,keys] of Object.entries(l))if(key!=='kind'&&Array.isArray(keys))litter=Math.max(litter,interpolate(keys,doy));
    if(l.phuong_petals)litter=Math.max(litter,.85*c.flower);if(l.petals)litter=Math.max(litter,.7*c.flower);
    c.litter=clamp(litter);return c;
  }
  function channels(sp,jitterHash=.5) {
    const c=rawChannels(sp,jitterHash);
    // XD4 monthly rows are unnormalised (bàng Jan: .95 red + .124 turn).
    // Keep the mandatory red signature, then fresh leaves, then turning leaves.
    c.red=clamp(c.red);c.flush=clamp(c.flush,0,1-c.red);c.turn=clamp(c.turn,0,1-c.red-c.flush);return c;
  }
  const api={dateKey,setPreview,get preview(){return preview;},channels,rawChannels,regrowth,presets,
    bloom:()=>bloomShare(dayOfYear(effective())),
    date:()=>{const [month,day]=effective().split('-').map(Number);return {year:real.year,month,day,doy:dayOfYear(month,day)};},
    isTet:()=>{const delta=((dayOfYear(effective())-dayOfYear(tetDate())+547)%365)-182;return delta>=spec.tet.window[0]&&delta<=spec.tet.window[1];},
    tick(ms=clock()){if(ms-lastRead<600000&&ms>=lastRead)return false;const before=dateKey();lastRead=ms;real=realDateParts(ms);if(preview==='tet')selected=tetDate();notify(before);return before!==dateKey();},
    onChange(fn){listeners.add(fn);return ()=>listeners.delete(fn);}};
  return api;
}
