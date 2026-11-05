import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeason, realDateParts, dayOfYear } from '../js/gfx/veg/season.js';
import fs from 'node:fs';
const monthly=JSON.parse(fs.readFileSync(new URL('../content/gfx/veg/seasons.json',import.meta.url))).monthly15th;
import { bloomShare } from '../js/trees.js';
const now=()=>Date.parse('2026-11-04T17:30:00Z');
const at=md=>{const s=createSeason({now});s.setPreview(md);return s;};
test('XB6 date source: Vietnam, leap folding, URL priority, preview and real ticks',()=>{
  assert.deepEqual(realDateParts(now()),{year:2026,month:11,day:5,doy:309});
  assert.equal(realDateParts(Date.parse('2028-02-29T05:00Z')).doy,59);
  for (const [search,md] of [['?date=05-25','05-25'],['?month=12','12-15'],['?date=2024-02-29','02-28']]) {
    const s=createSeason({now,search}); assert.ok(s.dateKey().endsWith(md)); s.setPreview('ha'); assert.ok(s.dateKey().endsWith('06-10')); s.setPreview(null); assert.ok(s.dateKey().endsWith(md));
  }
  let t=now(),count=0;const s=createSeason({now:()=>t,search:''});s.onChange(()=>count++);
  s.setPreview('dong');s.setPreview('dong');assert.equal(count,1);s.setPreview(null);assert.equal(count,2);
  t+=86400000;s.tick(t);s.tick(t+600000);assert.equal(count,3);
  const tet=createSeason({now:()=>Date.parse('2027-01-01'),search:''});tet.setPreview('tet');assert.ok(tet.dateKey().endsWith('02-06'));assert.ok(tet.isTet());
  assert.ok(Math.abs(s.regrowth('catcut')-.69)<.01);assert.ok(Math.abs(s.regrowth('lop')-.41)<.01);
});
test('XB6 season switch: every specified day and central jitter population',()=>{
  const cases=[['bang','red','12-25','01-20',.85,1],['bang','foliage','02-12','02-26',0,.1],['phuong','flower','05-25','07-05',.75,1],['phuong','flower','10-01','04-20',0,.05],['banglang','flower','06-05','07-08',.7,1]];
  for(const [sp,ch,a,b,lo,hi] of cases) for(let d=dayOfYear(a),end=dayOfYear(b)+(dayOfYear(b)<dayOfYear(a)?365:0);d<=end;d++) {
    const dt=new Date(Date.UTC(2025,0,(d-1)%365+1)), md=dt.toISOString().slice(5,10),v=at(md).channels(sp,.5)[ch];assert.ok(v>=lo&&v<=hi,`${sp} ${ch} ${md}: ${v}`);
  }
  for(const [sp,ch,md,lo,hi] of [['bang','red','01-05',.85,1],['bang','foliage','02-19',0,.1],['phuong','flower','06-15',.75,1],['banglang','flower','06-20',.7,1]]) {
    const s=at(md);let n=0;for(let i=0;i<1000;i++){const v=s.channels(sp,i/999)[ch];if(v>=lo&&v<=hi)n++;}assert.ok(n>=900,`${sp}: ${n}`);
  }
});
test('XB6 monthly keyframes and unchanged bloom function',()=>{
  for(let m=1;m<=12;m++){const s=at(`${String(m).padStart(2,'0')}-15`);
    for(const [sp,channels] of Object.entries(monthly)) for(const [ch,values] of Object.entries(channels)) {
      const v=s.rawChannels(sp,.5)[ch];assert.ok(Math.abs(v-values[m-1])<=.03,`${sp} ${ch} ${m}: ${v} vs ${values[m-1]}`);
    }
    assert.deepEqual(s.bloom(),bloomShare(dayOfYear(`${m}-15`)));
    assert.equal(s.channels('phuong',.5).flower,s.bloom()[0]);assert.equal(s.channels('banglang',.5).flower,s.bloom()[1]);
  }
});

test('XB6 presets are transient, colour weights are bounded, and leap fallback is UTC+7',async()=>{
 const previous=globalThis.localStorage;globalThis.localStorage=new Proxy({},{get(){throw Error('season must not access storage');}});
 try {const s=createSeason({now});for(const [preset,md] of [['xuan','03-20'],['ha','06-10'],['thu','10-15'],['dong','12-28'],['tet','02-17'],['today','11-05']]){s.setPreview(preset);assert.ok(s.dateKey().endsWith(md));}
 for(let d=1;d<=365;d++){s.setPreview(new Date(Date.UTC(2025,0,d)).toISOString().slice(5,10));for(let sp=0;sp<13;sp++){const c=s.channels(sp,.5);assert.ok(c.flush+c.turn+c.red<=1+1e-12);for(const n of Object.values(c))assert.ok(n>=0&&n<=1);}}
 } finally {globalThis.localStorage=previous;}
 const original=Intl.DateTimeFormat;try {Intl.DateTimeFormat=function(){throw Error('no time zones');};const {realDateParts:fallback}=await import('../js/gfx/veg/season.js?fallback');assert.deepEqual(fallback(now()),{year:2026,month:11,day:5,doy:309});assert.deepEqual(fallback(Date.parse('2028-02-29T12:00Z')),{year:2028,month:2,day:28,doy:59});}finally{Intl.DateTimeFormat=original;}
});

test('XB6 design input accepts the season table itself and reports the incompatible monthly colour row',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../content/gfx/veg/seasons.json',import.meta.url))),s=createSeason({now,data});s.setPreview('01-15');
 const raw=s.rawChannels('bang',.5),c=s.channels('bang',.5);assert.ok(Math.abs(raw.red-.95)<.001);assert.ok(raw.turn+raw.red>1.07);assert.equal(c.red,.95);assert.ok(c.turn+c.red<=1);assert.ok(c.turn<raw.turn-.03,'explicit red-first normalisation; raw monthly row cannot be returned as bounded weights');
});
