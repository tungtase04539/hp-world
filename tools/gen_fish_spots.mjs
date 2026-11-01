// Offline, deterministic: only committed geometry, never the OSM scratch downloads.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {waterSD,isWater,groundHeightNoDeck,waterLevelAt,BRIDGES} from '../js/terrain.js';
import {WATER,RIVERS,ROADS_DT,BRIDGE_WAYS,LM} from '../js/mapdata.js';
import {RB_B64} from '../js/buildings_real.js';
import {decodeRB,makeFootprintGrid,signedArea} from '../js/buildings_data.js';
import {LM_POLY,LM_CENTROID} from '../js/landmark_polys.js';
import {ROAD_HW,roadHW} from '../js/xsection.js';
export const CONFIG = Object.freeze({step:4,spacing:20,maxPerWater:25,coreRadius:1580,
  cityx:{minX:-2250,maxX:4050,minZ:-900,maxZ:3150},
  // Reserved geographic region; no eligible committed water/playable bank here yet.
  doSon:{minX:8500,maxX:17000,minZ:14000,maxZ:25000}});
export const LEGACY = [
 {id:'tam_bac_ke_1',vi:'Kè sông Tam Bạc',en:'Tam Bạc riverbank',water:'Sông Tam Bạc',x:-450,z:-52},
 {id:'tam_bac_ke_2',vi:'Bến Tam Bạc',en:'Tam Bạc landing',water:'Sông Tam Bạc',x:-600,z:-13},
 {id:'tam_bac_ke_3',vi:'Kè Tam Bạc phía chợ',en:'Tam Bạc market riverbank',water:'Sông Tam Bạc',x:-900,z:-47},
 {id:'cam_ben_1',vi:'Bến sông Cấm',en:'Cấm River landing',water:'Sông Cấm',x:300,z:-1312},
 {id:'cam_ben_2',vi:'Kè sông Cấm',en:'Cấm River bank',water:'Sông Cấm',x:600,z:-1422},
 {id:'lach_tray_ke_1',vi:'Kè sông Lạch Tray',en:'Lạch Tray riverbank',water:'Sông Lạch Tray',x:-3000,z:3555},
];
const round = n=>Math.round(n*10)/10||0;
const insideBox=(x,z,b)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;
export const zoneAt=(x,z)=>Math.hypot(x,z)<=CONFIG.coreRadius?'core':insideBox(x,z,CONFIG.cityx)?'cityx':'far';
export function segmentDistance(x,z,ax,az,bx,bz){const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-ax-t*dx,z-az-t*dz);}
const rb=decodeRB(RB_B64),grid=makeFootprintGrid(rb);
function polygonDistance(x,z,pts){let inside=false,d=Infinity;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
 const a=pts[j],b=pts[i];d=Math.min(d,segmentDistance(x,z,a[0],a[1],b[0],b[1]));
 if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
}return inside?0:d;}
export function footprintClear(x,z,r){let ok=true;grid.near(x,z,r,b=>{if(!ok)return;if(grid.inside(b,x,z)){ok=false;return;}
 for(let v=rb.vStart[b],j=rb.vStart[b+1]-1;v<rb.vStart[b+1];j=v++)if(segmentDistance(x,z,rb.x[j],rb.z[j],rb.x[v],rb.z[v])<r){ok=false;break;}
});if(!ok)return false;for(const poly of Object.values(LM_POLY))if(polygonDistance(x,z,poly)<r)return false;return true;}
// A coarse static index keeps the offline full-bank scan quick even with RB01 and every road.
const roads=new Map(),cell=64;
for(const r of ROADS_DT)for(let i=1;i<r.pts.length;i++){
 const a=r.pts[i-1],b=r.pts[i],hw=Math.max(ROAD_HW[r.c]||2.75,roadHW(r))+.5,s=[...a.slice(0,2),...b.slice(0,2),hw];
 for(let x=Math.floor((Math.min(a[0],b[0])-hw)/cell);x<=Math.floor((Math.max(a[0],b[0])+hw)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-hw)/cell);z<=Math.floor((Math.max(a[1],b[1])+hw)/cell);z++){const key=x+','+z;if(!roads.has(key))roads.set(key,[]);roads.get(key).push(s);}
}
export function roadClear(x,z){for(const s of roads.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[])if(segmentDistance(x,z,s[0],s[1],s[2],s[3])<s[4])return false;return true;}
export function bridgeClear(x,z){for(const b of BRIDGE_WAYS)for(let i=0;i<b.pts.length;i++){
 const a=b.pts[i];if(Math.hypot(x-a[0],z-a[1])<15)return false;
 if(i&&segmentDistance(x,z,b.pts[i-1][0],b.pts[i-1][1],a[0],a[1])<15+(b.w||0)/2)return false;
}for(const b of BRIDGES){const dx=x-b.x,dz=z-b.zc,along=dx*b.sin+dz*b.cos,across=dx*b.cos-dz*b.sin;
 if(Math.hypot(Math.max(0,Math.abs(across)-10),Math.max(0,Math.abs(along)-b.half))<15)return false;
}return true;}
export function validateSpot(s){const sd=waterSD(s.x,s.z),dist=Math.hypot(s.cx-s.x,s.cz-s.z);
 if(isWater(s.x,s.z)||groundHeightNoDeck(s.x,s.z)<1||sd<.8||sd>5)return 'bank';
 if(!footprintClear(s.x,s.z,4))return 'footprint';if(!roadClear(s.x,s.z))return 'road';
 if(!bridgeClear(s.x,s.z)||!bridgeClear(s.cx,s.cz))return 'bridge';
 if(dist<8||dist>16||waterSD(s.cx,s.cz)>-3||!isWater(s.cx,s.cz))return 'cast';
 const dx=(s.cx-s.x)/dist,dz=(s.cz-s.z)/dist;
 for(let t=-3;t<=4;t+=.5)if(!footprintClear(s.x+dx*t,s.z+dz*t,2.5))return 'arc';
 let wet=false;for(let t=0;t<=dist;t+=.5){const x=s.x+dx*t,z=s.z+dz*t;const w=waterSD(x,z)<0;if(w)wet=true;else if(wet)return 'crossing';}
 if(Math.abs(waterLevelAt(s.cx,s.cz)-s.waterY)>.051)return 'waterY';return null;
}
function gradient(x,z){const gx=waterSD(x+.25,z)-waterSD(x-.25,z),gz=waterSD(x,z+.25)-waterSD(x,z-.25),l=Math.hypot(gx,gz);return l>.01?[gx/l,gz/l]:null;}
// Tam Bạc: 0.81 m from the mapped edge = about 0.64 m from the 0.17 m plinth face.
function candidate(x,z,water){
 if(zoneAt(x,z)==='far'&&!insideBox(x,z,CONFIG.doSon)&&!LEGACY.some(s=>Math.hypot(x-s.x,z-s.z)<45))return null;
 for(let i=0;i<5;i++){const g=gradient(x,z);if(!g)return null;const step=(water==='Sông Tam Bạc'?.81:2)-waterSD(x,z);x+=g[0]*step;z+=g[1]*step;if(Math.abs(step)<.05)break;}
 x=round(x);z=round(z);if(water==='Sông Tam Bạc'&&waterSD(x,z)>.87)return null;const g=gradient(x,z);if(!g||!footprintClear(x,z,4)||!roadClear(x,z)||!bridgeClear(x,z))return null;
 const yaw=Math.round(Math.atan2(-g[0],-g[1])*1e6)/1e6||0;
 for(let dm=160;dm>=80;dm--){const distance=dm/10,cx=round(x-g[0]*distance),cz=round(z-g[1]*distance);
 const s={water,kind:/^Sông/.test(water)?'river':/^Kênh/.test(water)?'canal':'lake',zone:zoneAt(x,z),x,z,yaw,cx,cz,waterY:round(waterLevelAt(cx,cz)),river:water};if(!validateSpot(s))return s;
 }return null;
}
function eligible(w){return !/^Kênh/.test(w.n)&&!/bể bơi/i.test(w.n)&&(/^(Sông Tam Bạc|Sông Cấm|Sông Đào Hạ Lý|Hồ Tam Bạc|Hồ Sen|Hồ Bán Nguyệt|Hồ Tiên Nga)/.test(w.n)||!w.n&&Math.abs(signedArea(w.pts))>=3000);}
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D').replace(/đ/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/_$/,'');
const waterEn=s=>s.startsWith('Sông ')?s.slice(5)+' River':s.startsWith('Hồ ')?s.slice(3)+' Lake':s.startsWith('Kênh')?(s.slice(4).trim()+' Canal').trim():s.replace('Ao ','Pond ');
// Read the committed display names without importing the browser/Three landmark renderer.
const landmarkSource=fs.readFileSync(new URL('../js/landmarks.js',import.meta.url),'utf8');
const namedLandmarks=[...landmarkSource.matchAll(/id:\s*'([^']+)'[\s\S]*?name:\s*\{\s*vi:\s*'([^']+)',\s*en:\s*'([^']+)'/g)].flatMap(m=>{const p=LM_CENTROID[m[1]]||LM[m[1]];return p?[{x:p[0],z:p[1],vi:m[2],en:m[3]}]:[];});
export function shortSuffix(value,limit){
 if([...value].length<=limit)return value;
 let s=value.replace(/^Đường đi bộ quanh hồ /,'Vòng ').replace(/^UBND thành phố /,'UBND ').replace(/^Ngân hàng Nhà nước$/,'NHNN').replace(/^(Đường|Phố|Tượng đài|Trường|Cung văn hóa) /,'');
 if([...s].length<=limit)return s;
 const words=s.split(' ');for(let i=0;i<words.length-1&&[...words.join(' ')].length>limit;i++)if([...words[i]].length>2)words[i]=[...words[i]][0]+'.';
 return words.join(' '); // Abbreviate whole words; never cut a name mid-word.
}
export function generate(exclusions=[],allCandidates=false){const candidates=[],dedup=new Set();
 const add=(x,z,n)=>{const s=candidate(x,z,n);if(!s)return;const k=s.x+','+s.z;if(dedup.has(k))return;dedup.add(k);s.id='fish_'+slug(n)+'_'+String(Math.round(s.x*10)).replace('-','m')+'_'+String(Math.round(s.z*10)).replace('-','m');if(exclusions.some(e=>typeof e==='string'?e===s.id:Array.isArray(e)?(Math.hypot(s.x-e[0],s.z-e[1])<=e[2]||Math.hypot(s.cx-e[0],s.cz-e[1])<=e[2]):false))return;candidates.push(s);};
 WATER.forEach((w,index)=>{if(!eligible(w))return;const n=w.n||'Ao '+(index+1);for(let i=0;i<w.pts.length;i++){const a=w.pts[i],b=w.pts[(i+1)%w.pts.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<length;t+=CONFIG.step)add(a[0]+(b[0]-a[0])*t/length,a[1]+(b[1]-a[1])*t/length,n);}});
 RIVERS.forEach((r,index)=>{const n=r.n||(index===0?'Sông Lạch Tray':r.w===620?'Sông Cấm':'Sông Tam Bạc');if(/^Kênh/.test(n))return;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<length;t+=CONFIG.step)for(const sign of [-1,1]){const x=a[0]+(b[0]-a[0])*t/length+sign*(b[1]-a[1])/length*r.w/2,z=a[1]+(b[1]-a[1])*t/length-sign*(b[0]-a[0])/length*r.w/2;if(Math.hypot(x,z)>1750)add(x,z,n);}}});
 candidates.sort((a,b)=>a.water.localeCompare(b.water,'en')||a.x-b.x||a.z-b.z);
 if(allCandidates)return candidates; // Browser audit may exclude trunks before selecting the 25 slots.
 const chosen=[],counts=new Map();const free=s=>chosen.every(a=>Math.hypot(a.x-s.x,a.z-s.z)>=CONFIG.spacing);
 for(const old of LEGACY){const s=candidates.filter(s=>s.water===old.water&&Math.hypot(s.x-old.x,s.z-old.z)<=40&&free(s)).sort((a,b)=>Math.hypot(a.x-old.x,a.z-old.z)-Math.hypot(b.x-old.x,b.z-old.z)||a.id.localeCompare(b.id))[0];
 const keep=s?{...s,id:old.id,vi:old.vi,en:old.en}:{...old,kind:'river',zone:'far',yaw:Math.PI,cx:old.x,cz:old.z-16,waterY:round(waterLevelAt(old.x,old.z-16)),river:old.water};
 if(exclusions.includes(old.id))keep.zone='far';chosen.push(keep);if(keep.zone!=='far')counts.set(keep.water,(counts.get(keep.water)||0)+1);
 }
 // Core first; farthest point sampling spreads the 25 slots around the whole bank.
 for(const zone of ['core','cityx','far'])for(const water of [...new Set(candidates.map(s=>s.water))].sort()){
 let pool=candidates.filter(s=>s.zone===zone&&s.water===water&&free(s));while(pool.length&&(counts.get(water)||0)<CONFIG.maxPerWater){
 let best=pool[0],score=-1;for(const s of pool){let d=1e9;for(const a of chosen)if(a.water===water&&a.zone!=='far')d=Math.min(d,Math.hypot(a.x-s.x,a.z-s.z));if(d>score){score=d;best=s;}}
 chosen.push(best);counts.set(water,(counts.get(water)||0)+1);pool=pool.filter(s=>free(s));
 }}
 const result=chosen.slice(0,6).concat(chosen.slice(6).sort((a,b)=>a.water.localeCompare(b.water,'en')||a.x-b.x||a.z-b.z));
 // Names come from committed road polylines and the bilingual landmark registry.
 const named=ROADS_DT.filter(r=>r.name?.trim()),used=new Set(),numbered=new Map();
 for(const s of result){const num=(numbered.get(s.water)||0)+1;numbered.set(s.water,num);
  let street='',distance=150;for(const r of named)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],d=segmentDistance(s.x,s.z,a[0],a[1],b[0],b[1]);if(d<distance||d===distance&&(!street||r.name<street)){distance=d;street=r.name;}}
  let landmark=null;if(!street){let d=Infinity;for(const lm of namedLandmarks){const next=Math.hypot(s.x-lm.x,s.z-lm.z);if(next<d){d=next;landmark=lm;}}}
  if(!s.vi){const suffix=street||landmark?.vi||String(num);let clash=1;
   do{const tail=clash===1?'':' · '+clash;s.vi=s.water+' · '+shortSuffix(suffix,30-[...s.water].length-3-[...tail].length)+tail;s.en=waterEn(s.water)+' · '+(street||landmark?.en||num)+tail;clash++;}while(used.has(s.water+'|'+s.vi));
  }used.add(s.water+'|'+s.vi);
 }
 return result.map(s=>Object.fromEntries(['id','vi','en','water','kind','zone','x','z','yaw','cx','cz','waterY','river'].map(k=>[k,s[k]])));
}
export function summary(spots){const counts={};for(const s of spots){counts[s.water]??={core:0,cityx:0,far:0};counts[s.water][s.zone]++;}return {total:spots.length,counts,doSon:spots.filter(s=>insideBox(s.x,s.z,CONFIG.doSon)).length};}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const ex=new URL('./data/fish_spots_exclude.json',import.meta.url),exclusions=fs.existsSync(ex)?JSON.parse(fs.readFileSync(ex,'utf8')):[];
 const spots=generate(exclusions);fs.writeFileSync(new URL('../js/shared/fish_spots.js',import.meta.url),'// SINH TỰ ĐỘNG bởi tools/gen_fish_spots.mjs — ĐỪNG SỬA TAY\nexport const FISHING_SPOTS = Object.freeze([\n'+spots.map(s=>'  '+JSON.stringify(s)+',').join('\n')+'\n]);\n');console.log(JSON.stringify(summary(spots),null,2));
}
