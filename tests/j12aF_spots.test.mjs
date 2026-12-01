import test from 'node:test';
import assert from 'node:assert/strict';
import {FISHING_SPOTS as spots} from '../js/shared/fish_spots.js';
import {ROADS_DT} from '../js/mapdata.js';
import {segmentDistance,shortSuffix} from '../tools/gen_fish_spots.mjs';
test('F8 no Kênh water remains eligible in core or cityx',()=>{assert.ok(spots.every(s=>!s.water.startsWith('Kênh')));});
test('F12 tier 2/3 ground occlusions and F13 known parked stand are excluded',()=>{
 for(const s of spots.filter(s=>s.zone!=='far')){for(const [x,z] of [[210.6,1233.9],[203.5,1233.8],[1592.8,-154],[1596.5,-125.7],[1599.3,-68.1],[1597.8,-100.2],[1599.9,-54.5],[-44.1,885]])assert.ok(Math.hypot(s.cx-x,s.cz-z)>1.5,s.id+' cast at an excluded scene obstruction');assert.ok(Math.hypot(s.x+27.9,s.z-1061)>2.5,s.id+' parked stand');}
});
test('F16 generated labels use the nearest named ROADS_DT segment within 80 m and remain unique per water',()=>{
 const used=new Set();let named=0;for(const s of spots){const key=s.water+'|'+s.vi;assert.ok(!used.has(key),key);used.add(key);if(spots.indexOf(s)<6)continue;
  let best='',distance=80;for(const r of ROADS_DT){if(!r.name?.trim())continue;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],d=segmentDistance(s.x,s.z,a[0],a[1],b[0],b[1]);if(d<distance||d===distance&&(!best||r.name<best)){best=r.name;distance=d;}}}
  if(best){named++;assert.ok(s.vi===s.water+' · '+shortSuffix(best,30-[...s.water].length-3)||Array.from({length:25},(_,i)=>i+2).some(n=>s.vi===s.water+' · '+shortSuffix(best,30-[...s.water].length-3-[...(' · '+n)].length)+' · '+n),s.id+' expected '+best+' got '+s.vi);}
 }assert.ok(named>50,'committed road polylines should name most banks');console.log('F16 street-named generated spots',named);
});
