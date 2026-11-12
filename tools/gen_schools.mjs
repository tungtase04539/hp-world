#!/usr/bin/env node
// Deterministic, offline schools2011 data compiler. Inputs are read-only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { BUILDINGS, ROADS_DT, LM_FACE } from '../js/mapdata.js';
import { LM_POLY } from '../js/landmark_polys.js';
import { facadeLine } from '../js/xsection.js';
import { overlapArea } from './gfx/xb1_lib/geometry.mjs';
import { brandHits } from './ci_brand_grep.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FILES = { features:'tools/data/ring/features.json.gz', mapdata:'js/mapdata.js', curated:'tools/data/schools_curated.json' };
const LEVELS = ['mn','th','thcs','thpt','lc','voc'];
const RANK = { p:5, s:4, t:3, r:2, w:1, h:0 };
const WIDTH = { mn:4, th:5, thcs:6, thpt:7, lc:7, voc:7 };
const FLOORS = { mn:[1,2], th:[2,3], thcs:[3,3], thpt:[3,4], lc:[3,4], voc:[3,4] };
const FULL = { mn:'MẦM NON', th:'TIỂU HỌC', thcs:'TRUNG HỌC CƠ SỞ', thpt:'TRUNG HỌC PHỔ THÔNG', lc:'LIÊN CẤP', voc:'DẠY NGHỀ' };
const ENGLISH = { mn:'KINDERGARTEN', th:'PRIMARY SCHOOL', thcs:'LOWER SECONDARY SCHOOL', thpt:'UPPER SECONDARY SCHOOL', lc:'MULTILEVEL SCHOOL', voc:'VOCATIONAL SCHOOL' };
const order = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const round = (n, scale=10) => Math.round(n*scale)/scale || 0;
const point = p => p.map(n=>round(n));
const text = s => String(s ?? '').normalize('NFC').trim().replace(/\s+/gu,' ');
const upper = s => text(s).toLocaleUpperCase('vi');
const fold = s => text(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
export function seedOf(id) {
  let n=2166136261; for (const c of id) n=Math.imul(n^c.charCodeAt(0),16777619)>>>0; return n;
}
const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const signed = P => P.reduce((sum,a,i)=>{const b=P[(i+1)%P.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2;
function ring(P) {
  const out=[];
  for (const p of P ?? []) { const q=point(p.slice(0,2)); if (!out.length || q.some((v,i)=>v!==out.at(-1)[i])) out.push(q); }
  if (out.length>1 && out[0].every((v,i)=>v===out.at(-1)[i])) out.pop();
  return signed(out)<0 ? out.reverse() : out;
}
function inside(p,P) {
  let yes=false;
  for (let i=0,j=P.length-1;i<P.length;j=i++) {
    const a=P[i],b=P[j];
    if ((a[1]>p[1])!==(b[1]>p[1]) && p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) yes=!yes;
  }
  return yes;
}
function centroid(P) {
  let x=0,z=0,s=0;
  for(let i=0;i<P.length;i++) {const a=P[i],b=P[(i+1)%P.length],c=a[0]*b[1]-b[0]*a[1];s+=c;x+=(a[0]+b[0])*c;z+=(a[1]+b[1])*c;}
  if (Math.abs(s)<1e-8) throw new Error('Degenerate polygon centroid');
  return [x/(3*s),z/(3*s)];
}
function projection(p,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
  const t=l ? Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)) : 0;
  const q=[a[0]+dx*t,a[1]+dz*t]; return {q,d:Math.hypot(q[0]-p[0],q[1]-p[1])};
}
function intersects(a,b,c,d) {
  const on=(p,q,r)=>Math.abs(cross(p,q,r))<1e-8 && r[0]>=Math.min(p[0],q[0])-1e-8 && r[0]<=Math.max(p[0],q[0])+1e-8 && r[1]>=Math.min(p[1],q[1])-1e-8 && r[1]<=Math.max(p[1],q[1])+1e-8;
  return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0 || on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
function simple(P) {
  for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++) {
    if(j===i+1 || i===0 && j===P.length-1) continue;
    if(intersects(P[i],P[(i+1)%P.length],P[j],P[(j+1)%P.length])) return false;
  }
  return P.length>=3;
}
const edgeDist = (p,P) => Math.min(...P.map((a,i)=>projection(p,a,P[(i+1)%P.length]).d));
const polyDist = (p,P) => inside(p,P) ? 0 : edgeDist(p,P);
const bounds = P => [Math.min(...P.map(p=>p[0])),Math.min(...P.map(p=>p[1])),Math.max(...P.map(p=>p[0])),Math.max(...P.map(p=>p[1]))];
const boxesOverlap = (a,b,pad=0) => a[0]<=b[2]+pad && b[0]<=a[2]+pad && a[1]<=b[3]+pad && b[1]<=a[3]+pad;
function segmentDistance(a,b,c,d) {
  return intersects(a,b,c,d) ? 0 : Math.min(projection(a,c,d).d,projection(b,c,d).d,projection(c,a,b).d,projection(d,a,b).d);
}
const roadDistance = (P,r) => inside(r.a,P)||inside(r.b,P) ? 0 : Math.min(...P.map((a,i)=>segmentDistance(a,P[(i+1)%P.length],r.a,r.b)));
const landmarks = Object.entries(LM_POLY).map(([id,P])=>({id,P,bounds:bounds(P)}));
const buildings = BUILDINGS.map((b,index)=>({...b,index,P:ring(b.p),center:centroid(b.p)}));
const segments = ROADS_DT.flatMap((way,ri)=>way.pts.slice(1).map((p,i)=>{
  if (!(way.c in RANK)) throw new Error('Unknown road rank '+way.c);
  const a=way.pts[i].slice(0,2),b=p.slice(0,2);return {a,b,fl:facadeLine(way),rank:RANK[way.c],ri,bounds:bounds([a,b])};
})).filter(r=>Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1])>1e-8);
function validCampus(P) {
  const area=signed(P),box=bounds(P);
  return area>=50 && simple(P) && landmarks.every(l=>!boxesOverlap(box,l.bounds) || overlapArea(P,l.P)<=area*.01+1e-7);
}
function edges(P) {
  return P.map((a,i)=>{
    const b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    return {a,b,L,u:[(b[0]-a[0])/L,(b[1]-a[1])/L],n:[(b[1]-a[1])/L,-(b[0]-a[0])/L],mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};
  });
}

export function levelOf(name,cat,override) {
  if (override!==undefined) { if(!LEVELS.includes(override)) throw new Error('Invalid level override');return override; }
  const s=fold(name);
  if (/lien cap/.test(s)) return 'lc';
  if (/trung cap|cao dang|day nghe|gdt x|gdtx|giao duc thuong xuyen|dai hoc/.test(s)) return 'voc';
  if (/trung hoc pho thong|\bthpt\b|chuyen|nang khieu/.test(s)) return 'thpt';
  if (/trung hoc co so|\bthcs\b/.test(s)) return 'thcs';
  if (/tieu hoc|\bth\b/.test(s)) return 'th';
  if (/mam non|mau giao|nha tre|\bmn\b/.test(s)) return 'mn';
  if(cat==='kindergarten') return 'mn';
  if(cat==='college'||cat==='university') return 'voc';
  throw new Error('Unresolved school level: '+name);
}
export function nonSchool(name) {
  const normalized=fold(name).replace(/^(?:truong\s+)+(?=vien|hoc vien|ktx|ky tuc xa|san)/,'');
  return /^(?:vien|hoc vien|truong chinh tri|ktx|ky tuc xa|san|duong|pho)\b|\bstreet\b/.test(normalized);
}
export function namesFor(name,lv,generic=false) {
  let n=upper(name).replace(/MÂM NON/gu,'MẦM NON');
  if(generic||!n) return {vi:'TRƯỜNG '+FULL[lv],en:ENGLISH[lv]};
  if(lv==='voc') {
    n=n.replace(/^(?:TRƯỜNG\s+)+/u,'');
    const vi=/^(?:TRUNG CẤP|CAO ĐẲNG)\b/u.test(n) ? 'TRƯỜNG '+n : n;
    const rest=n.replace(/^(?:TRUNG TÂM\s+)?(?:GIÁO DỤC THƯỜNG XUYÊN|GDTX|DẠY NGHỀ|TRUNG CẤP|CAO ĐẲNG|ĐẠI HỌC)\s*/u,'');
    return {vi,en:[rest,ENGLISH[lv]].filter(Boolean).join(' ')};
  }
  // Strip repeated school/level prefixes, while retaining private/gifted qualifiers
  // and genuine nursery/preschool type words rather than discarding them as names.
  const type=lv==='mn' && /(?:MẪU GIÁO|NHÀ TRẺ)/u.exec(n)?.[0];
  const prefix=/^(?:(?:TRƯỜNG|MẦM NON|MẪU GIÁO|NHÀ TRẺ|MN|TIỂU HỌC|TH|TRUNG HỌC CƠ SỞ|THCS|TRUNG HỌC PHỔ THÔNG|THPT|LIÊN CẤP)\s+)+/u;
  n=(n+' ').replace(prefix,'').trim();
  const vi=['TRƯỜNG',type||FULL[lv],n].filter(Boolean).join(' ');
  const proper=n.replace(/\bTƯ THỤC\b/gu,'PRIVATE').replace(/NĂNG KHIẾU/gu,'GIFTED').replace(/CHUYÊN/gu,'SPECIALIZED');
  return {vi,en:[proper,type==='NHÀ TRẺ'?'NURSERY':ENGLISH[lv]].filter(Boolean).join(' ')};
}

// Minimum-area oriented bounding rectangle over the building's hull directions.
function obb(P) {
  const sorted=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const chain=points=>{
    const result=[];
    for(const p of points) {
      while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0) result.pop();
      result.push(p);
    }
    return result;
  };
  const hull=[...chain(sorted).slice(0,-1),...chain(sorted.slice().reverse()).slice(0,-1)];
  let best;
  for(const e of edges(hull)) {
    const U=e.u,V=[-U[1],U[0]],xs=P.map(p=>p[0]*U[0]+p[1]*U[1]),zs=P.map(p=>p[0]*V[0]+p[1]*V[1]);
    const ext=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],area=(ext[2]-ext[0])*(ext[3]-ext[1]);
    if(!best||area<best.area-1e-7) best={U,V,ext,area};
  }
  return best;
}
export function synthCampus(building, context={roads:segments,buildings}) {
  const {U,V,ext}=obb(building.P),limits=[ext[0]-.25,ext[1]-.25,ext[2]+.25,ext[3]+.25];
  let box=[ext[0]-5,ext[1]-5,ext[2]+5,ext[3]+5];
  const make=B=>ring([[B[0],B[1]],[B[2],B[1]],[B[2],B[3]],[B[0],B[3]]].map(([u,v])=>[u*U[0]+v*V[0],u*U[1]+v*V[1]]));
  const near=context.roads.filter(r=>boxesOverlap(bounds(make(box)),r.bounds,r.fl+5));
  for(let step=0;step<200;step++) {
    const P=make(box),badRoads=near.filter(r=>roadDistance(P,r)<r.fl+.3-1e-7);
    const other=context.buildings.filter(b=>b!==building&&inside(b.center,P));
    if(!badRoads.length&&!other.length) {
      if(!validCampus(P)||building.P.some(p=>!inside(p,P)||edgeDist(p,P)<.25-1e-7)) return null;
      return P;
    }
    // Each constraint selects the side nearest it. Pull only that side by 0.1 m;
    // never cross the building's 0.25 m envelope. Check the rounded ring too.
    const targets=[...badRoads.map(r=>projection(building.center,r.a,r.b).q),...other.map(b=>b.center)];
    const sides=new Set();
    for(const p of targets) {
      const local=[p[0]*U[0]+p[1]*U[1],p[0]*V[0]+p[1]*V[1]];
      const choices=[Math.abs(local[0]-box[0]),Math.abs(local[1]-box[1]),Math.abs(local[0]-box[2]),Math.abs(local[1]-box[3])];
      sides.add(choices.indexOf(Math.min(...choices)));
    }
    let changed=false;
    for(const side of sides) {
      const delta=side<2?.1:-.1,next=box[side]+delta;
      if(side<2 ? next>limits[side]+1e-8 : next<limits[side]-1e-8) return null;
      box[side]=next;changed=true;
    }
    if(!changed) return null;
  }
  return null;
}
function clipHalfPlane(P,q,n,d) {
  const distance=p=>(p[0]-q[0])*n[0]+(p[1]-q[1])*n[1]-d,out=[];
  for(let i=0;i<P.length;i++) {
    const a=P[i],b=P[(i+1)%P.length],da=distance(a),db=distance(b);
    if(da>=0) out.push(a);
    if((da>=0)!==(db>=0)) {const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}
  }
  return out;
}
// A point without a usable building can still have a modest courtyard. Each
// road cut is a supporting plane of its finite segment's clearance capsule.
// Reserve 0.1 m before rounding to the 0.1 m grid (max error sqrt(2)*0.05 m).
export function* yardCampuses(gate,context={roads:segments,buildings},blocked=new Set()) {
  const n=[Math.sin(gate.th),Math.cos(gate.th)],u=[n[1],-n[0]],g=[gate.x,gate.z];
  for(const width of [12,10]) for(const depth of [12,8]) for(const shift of [0,-3,3]) {
    const at=(x,z)=>g.map((v,i)=>v+u[i]*(x+shift)-n[i]*(z+.2));
    let P=[at(-width/2,0),at(width/2,0),at(width/2,depth),at(-width/2,depth)];
    const center=at(0,depth/2),box=bounds(P);
    const near=context.roads.filter(r=>boxesOverlap(box,r.bounds,r.fl+.5));
    for(const r of near) {
      if(P.length<3) break;
      if(roadDistance(P,r)>=r.fl+.4) continue;
      blocked.add(r);
      const {q,d}=projection(center,r.a,r.b);
      if(d<1e-8) {P=[];break;}
      P=clipHalfPlane(P,q,center.map((v,i)=>(v-q[i])/d),r.fl+.4);
    }
    P=ring(P);
    if(!validCampus(P)||near.some(r=>roadDistance(P,r)<r.fl+.3-1e-7)) continue;
    const occupied=context.buildings.some(b=>boxesOverlap(bounds(P),bounds(b.P),.25)&&
      (P.some(p=>inside(p,b.P))||edges(b.P).some(e=>roadDistance(P,e)<.25)));
    if(!occupied) yield P;
  }
}
function gateOnly(p,lv) {
  const preferred=segments.filter(r=>r.rank>0);
  const road=(preferred.length?preferred:segments).map(r=>({r,...projection(p,r.a,r.b)})).sort((a,b)=>a.d-b.d||a.r.ri-b.r.ri)[0];
  if(!road) throw new Error('No road for gate-only school');
  let inward=[p[0]-road.q[0],p[1]-road.q[1]],len=Math.hypot(...inward);
  if(len<1e-8) {inward=[road.r.b[1]-road.r.a[1],road.r.a[0]-road.r.b[0]];len=Math.hypot(...inward);}
  inward=inward.map(v=>v/len);
  const g=road.q.map((v,i)=>v+inward[i]*(road.r.fl+.3));
  return gateResult(g,road.r,WIDTH[lv]);
}
function gateResult(g,r,w,far=false) {
  const {q,d}=projection(g,r.a,r.b);
  const gate={x:round(g[0],1000),z:round(g[1],1000),th:round(Math.atan2(q[0]-g[0],q[1]-g[1]),1e6),w,d:round(d,1000)};
  if(far) gate.far=true;
  return {gate,road:[r.a,r.b]};
}
// The usable span is the part of an edge within 11.5 m of the finite road
// segment. A long edge can approach a road near one end even when its whole
// midpoint is far away. Distance to a segment is convex along the edge.
function roadSpan(e,r) {
  if(!boxesOverlap(bounds([e.a,e.b]),r.bounds,11.5)) return null;
  const at=t=>[e.a[0]+e.u[0]*t,e.a[1]+e.u[1]*t];
  const distance=t=>projection(at(t),r.a,r.b).d;
  let lo=0,hi=e.L;
  for(let i=0;i<48;i++) {
    const x=lo+(hi-lo)/3,y=hi-(hi-lo)/3;
    if(distance(x)<=distance(y)) hi=y;else lo=x;
  }
  const closest=(lo+hi)/2;
  if(distance(closest)>11.5) return null;
  const boundary=(start,end)=>{
    for(let i=0;i<40;i++) {
      const mid=(start+end)/2;
      if(distance(mid)>11.5) start=mid;else end=mid;
    }
    return end;
  };
  const start=distance(0)<=11.5 ? 0 : boundary(0,closest);
  const end=distance(e.L)<=11.5 ? e.L : boundary(e.L,closest);
  return {...e,a:at(start),b:at(end),L:end-start,mid:at((start+end)/2)};
}
function campusGate(P,lv,seed) {
  const w=WIDTH[lv],all=edges(P).filter(e=>e.L>=w+2).flatMap(e=>segments.map(r=>({e,r,...projection(e.mid,r.a,r.b),edgeD:segmentDistance(e.a,e.b,r.a,r.b)})));
  const near=[];
  for(const c of all) {
    const span=roadSpan(c.e,c.r);
    if(!span||span.L<w+2) continue;
    const projected=projection(span.mid,c.r.a,c.r.b);
    if((projected.q[0]-span.mid[0])*span.n[0]+(projected.q[1]-span.mid[1])*span.n[1]>0) near.push({...c,e:span,...projected});
  }
  const far=edges(P).every(e=>segments.every(r=>segmentDistance(e.a,e.b,r.a,r.b)>11.5));
  const candidates=near.length ? near.sort((a,b)=>(b.r.rank*10-b.d)-(a.r.rank*10-a.d)) : all.sort((a,b)=>a.edgeD-b.edgeD||b.r.rank-a.r.rank||a.d-b.d);
  for(const c of candidates) {
    const {e,r}=c;
    if((c.q[0]-e.mid[0])*e.n[0]+(c.q[1]-e.mid[1])*e.n[1]<=0) continue;
    const offset=(seed/0xffffffff-.5)*.3*e.L;
    const t=Math.max(w/2+1,Math.min(e.L-w/2-1,e.L/2+offset));
    const edge=[e.a[0]+e.u[0]*t,e.a[1]+e.u[1]*t];
    for(let step=3;step<=80;step++) {
      // Millimetre serialization can otherwise round a 0.3 m inset outward.
      const inset=Math.min(8,step/10+.001);
      const g=edge.map((v,i)=>v-e.n[i]*inset);
      if(!inside(g,P)||edgeDist(g,P)<.3-1e-7) continue;
      if(projection(g,r.a,r.b).d<r.fl+.3-1e-7) continue;
      const result=gateResult(g,r,w,far);
      const emitted=[result.gate.x,result.gate.z];
      if(!inside(emitted,P)||edgeDist(emitted,P)<.3) continue;
      if(result.gate.d>12&&!far) continue;
      return result;
    }
  }
  return null;
}
function flagFor(P,blocks,gate,audit,id) {
  const n=[Math.sin(gate.th),Math.cos(gate.th)];
  const target=[gate.x-n[0]*8,gate.z-n[1]*8];
  const valid=p=>inside(p,P)&&edgeDist(p,P)>=1 && blocks.every(b=>polyDist(p,b.P)>=3);
  for(let step=6;step<=12;step++) {
    const p=[round(gate.x-n[0]*step,1000),round(gate.z-n[1]*step,1000)];
    if(valid(p)) return {x:p[0],z:p[1]};
  }
  const [xmin,zmin,xmax,zmax]=bounds(P);let best,score=Infinity;
  for(let x=Math.ceil(xmin);x<=Math.floor(xmax);x++) for(let z=Math.ceil(zmin);z<=Math.floor(zmax);z++) {
    const d=(x-target[0])**2+(z-target[1])**2;
    if(d<score&&valid([x,z])) {score=d;best={x,z};}
  }
  if(best) audit.flagGrid.push(id);
  return best;
}
function localRoads(P,g) {
  const box=P.length?bounds(P):[g.x,g.z,g.x,g.z];
  return segments.filter(r=>boxesOverlap(box,r.bounds,30)&&(P.length?roadDistance(P,r):projection([g.x,g.z],r.a,r.b).d)<=30).map(r=>[...r.a,...r.b,r.fl,r.rank]);
}

function requiredMatch(source,re,label) {
  const match=re.exec(source);if(!match) throw new Error('Missing anchor source symbol: '+label);return match;
}
export function anchorsFrom(world,curated) {
  const out=[];
  for(const a of curated.anchors) {
    if(a.from==='schoolCompound') {
      const body=world.slice(world.indexOf('function schoolCompound('),world.indexOf("schoolCompound('thcsnq'"));
      requiredMatch(body,/Math\.hypot\(b\[0\] - a\[0\], b\[1\] - a\[1\]\) \* Math\.max\(0, nx \* F\[0\] \+ nz \* F\[1\]\)/,'schoolCompound front score');
      const inset=Number(requiredMatch(body,/UV\(0,\s*([\d.]+)\)\), th = Math\.atan2\(F\[0\], F\[1\]\)/,'schoolCompound gate inset')[1]);
      const w=Number(requiredMatch(body,/new THREE\.BoxGeometry\(([\d.]+), 1\.2, 1\)/,'schoolCompound lintel width')[1]);
      const P=LM_POLY[a.key],F=LM_FACE[a.key]; if(!P||!F) throw new Error('Missing landmark anchor '+a.key);
      let front;
      for(const e of edges(P)) {
        if(inside([e.mid[0]+e.n[0]*.05,e.mid[1]+e.n[1]*.05],P)) e.n=e.n.map(v=>-v);
        const score=e.L*Math.max(0,e.n[0]*F[0]+e.n[1]*F[1]);
        if(!front||score>front.score) front={...e,score};
      }
      out.push({id:a.id,gate:{x:round(front.mid[0]-front.n[0]*inset,1000),z:round(front.mid[1]-front.n[1]*inset,1000),th:round(Math.atan2(F[0],F[1]),1e6),w},src:'js/world.js#schoolCompound:'+a.key});
    } else if(a.from==='txGate') {
      if(!/^TX\d+$/.test(a.frame)) throw new Error('Invalid anchor frame');
      const m=requiredMatch(world,new RegExp('const '+a.frame+' = \\{ A: \\[([^\\]]+)\\], U: \\[([^\\]]+)\\], N: \\[([^\\]]+)\\] \\}'),a.frame);
      const [A,U,N]=m.slice(1).map(s=>s.split(',').map(Number));
      // A frame can serve several compounds: TX233 also has a temple gate.
      // Locate the gate following this frame's txSchool call, never the first
      // txGate in the file. Whitespace/comments inserted between them are safe.
      const g=requiredMatch(world,new RegExp('txSchool\\(x, z, txRy\\('+a.frame+', [\\d.-]+\\)[^;]*;[\\s\\S]*?const \\[gx, gz\\] = txPt\\('+a.frame+', ([\\d.-]+), ([\\d.-]+)\\); txGate\\(gx, gz, txRy\\('+a.frame+', ([\\d.-]+)\\), ([\\d.]+),'),'txSchool gate:'+a.frame);
      requiredMatch(world,/const txPt = \(F, s, off\) => \[F\.A\[0\] \+ F\.U\[0\] \* s \+ F\.N\[0\] \* off, F\.A\[1\] \+ F\.U\[1\] \* s \+ F\.N\[1\] \* off\];/,'txPt');
      requiredMatch(world,/const txRy = \(F, off\) => \{ const s = off >= 0 \? -1 : 1; return Math\.atan2\(s \* F\.N\[0\], s \* F\.N\[1\]\); \};/,'txRy');
      const [s,off,ryOff,w]=g.slice(1).map(Number),sign=ryOff>=0?-1:1;
      out.push({id:a.id,gate:{x:round(A[0]+U[0]*s+N[0]*off,1000),z:round(A[1]+U[1]*s+N[1]*off,1000),th:round(Math.atan2(sign*N[0],sign*N[1]),1e6),w},src:'js/world.js#txGate:'+a.frame});
    } else throw new Error('Unknown anchor source '+a.from);
  }
  if(out.length!==4||new Set(out.map(a=>a.id)).size!==4||out.some(a=>a.id==='thptnq')) throw new Error('Expected four distinct legacy anchors');
  return out.sort((a,b)=>order(a.id,b.id));
}

export function generate() {
  const source=Object.fromEntries(Object.entries(FILES).map(([key,file])=>[key,fs.readFileSync(path.join(ROOT,file))]));
  const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/data/ring/MANIFEST.json'),'utf8'));
  if(manifest.schema!=='hp.ring.manifest/1') throw new Error('Unsupported ring manifest');
  const features=JSON.parse(gunzipSync(source.features)),curated=JSON.parse(source.curated);
  if(curated.version!==1) throw new Error('Unsupported curated schema');
  const fingerprints=Object.fromEntries(Object.entries(source).map(([key,bytes])=>[key,createHash('sha256').update(key==='features'?bytes:bytes.toString('utf8').replace(/\r\n/g,'\n')).digest('hex').slice(0,16)]));
  const audit={drops:[],merges:[],far:[],fallbacks:[],yards:[],flagGrid:[],brandGeneric:curated.brandGeneric.map(b=>b.id)};
  const drop=new Map(curated.drop.map(r=>[r.id,r.why])),generic=new Set(audit.brandGeneric);
  let candidates=features.poi.filter(p=>['school','kindergarten','college','university'].includes(p.cat)&&Math.hypot(p.x,p.z)<=1700).map(p=>({...p,name:text(curated.nameOverride[p.id]??p.name)}));
  candidates=candidates.filter(p=>{
    let why=drop.get(p.id);
    if(!why&&nonSchool(p.name)) why='Non-school education or street feature';
    if(!why&&p.poly?.length) {const c=centroid(p.poly);if(['thptnq','thcsnq','thcstp'].some(k=>inside(c,LM_POLY[k]))) why='Centroid inside existing school landmark';}
    if(why) audit.drops.push({id:p.id,why});return !why;
  });
  // Largest first makes duplicate-ID and nearby same-name choices independent of
  // input order. Empty names are separate schools, never a shared merge key.
  candidates.sort((a,b)=>(b.poly?Math.abs(signed(b.poly)):0)-(a.poly?Math.abs(signed(a.poly)):0)||order(a.id,b.id)||a.x-b.x||a.z-b.z);
  const kept=[];
  for(const p of candidates) {
    const prior=kept.find(q=>q.id===p.id || p.name&&upper(q.name)===upper(p.name)&&Math.hypot(p.x-q.x,p.z-q.z)<300);
    if(prior) audit.merges.push({id:p.id,into:prior.id,area:p.poly?round(Math.abs(signed(p.poly))):0});else kept.push(p);
  }
  const names={},schools=[];
  for(const p of kept.sort((a,b)=>order(a.id,b.id))) {
    const seed=seedOf(p.id),lv=levelOf(p.name,p.cat,curated.levelOverride[p.id]);
    let P=ring(p.poly),synth=0;
    if(!validCampus(P)) {
      const nearest=buildings.map(b=>({b,d:polyDist([p.x,p.z],b.P)})).filter(b=>b.d<=25).sort((a,b)=>a.d-b.d||b.b.a-a.b.a||a.b.index-b.b.index)[0];
      P=nearest?synthCampus(nearest.b):null;synth=P?1:2;
    }
    let blocks=P?buildings.filter(b=>inside(b.center,P)):[],gateInfo=P?campusGate(P,lv,seed):null,flag;
    if(P&&gateInfo) flag=flagFor(P,blocks,gateInfo.gate,audit,p.id);
    if(!P||!gateInfo||!flag) {
      const entrance=gateOnly([p.x,p.z],lv);
      // Keep an inferred yard close to its POI, rather than moving a campus
      // onto a distant street merely because the legacy gate is there.
      if(Math.hypot(p.x-entrance.gate.x,p.z-entrance.gate.z)<=25) {
        for(const yard of yardCampuses(entrance.gate)) {
          const info=campusGate(yard,lv,seed);
          if(!info||info.gate.far) continue;
          const pole=flagFor(yard,[],info.gate,audit,p.id);
          if(!pole) continue;
          P=yard;blocks=[];synth=1;gateInfo=info;flag=pole;audit.yards.push(p.id);break;
        }
      }
    }
    if(!P||!gateInfo||!flag) {
      audit.fallbacks.push({id:p.id,why:!P?'No safe campus envelope':!gateInfo?'No safe gate span':'No courtyard flag clearance'});
      P=[];blocks=[];synth=2;gateInfo=gateOnly([p.x,p.z],lv);
      const n=[Math.sin(gateInfo.gate.th),Math.cos(gateInfo.gate.th)],u=[n[1],-n[0]],g=gateInfo.gate;
      flag={x:round(g.x+u[0]*(g.w/2+1)-n[0]*.6,1000),z:round(g.z+u[1]*(g.w/2+1)-n[1]*.6,1000)};
    }
    if(gateInfo.gate.far) audit.far.push(p.id);
    const [lo,hi]=FLOORS[lv];
    schools.push({id:p.id,lv,zone:'core',synth,seed,poly:P.flat(),blocks:blocks.map((b,i)=>({ring:b.P.flat(),fl:Math.max(lo,Math.min(hi,Math.round(b.l)||lo+((seed+i)%(hi-lo+1))))})),...gateInfo,flag,roads:localRoads(P,gateInfo.gate)});
    const label=namesFor(p.name,lv,generic.has(p.id)||brandHits(p.name).length>0);
    names[p.id]=Object.fromEntries(Object.entries(label).map(([lang,value])=>[lang,upper(value)]));
    if(Object.values(names[p.id]).some(value=>brandHits(value).length)) throw new Error('Blocked school label '+p.id);
  }
  const anchors=anchorsFrom(fs.readFileSync(path.join(ROOT,'js/world.js'),'utf8'),curated);
  const ascii=value=>JSON.stringify(value).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const js='// GENERATED by tools/gen_schools.mjs. Do not edit. OSM data (ODbL).\n'+
    'export const SCHOOLS_SRC = '+ascii(fingerprints)+';\n'+
    'export const SCHOOLS = [\n'+schools.map(s=>'  '+ascii(s)).join(',\n')+'\n];\n'+
    'export const SCHOOL_ANCHORS = '+ascii(anchors)+';\n';
  return {js,names:JSON.stringify(names,null,2)+'\n',schools,audit};
}
function main(args) {
  let check=false,outJS='js/schools/data.js',outNames='content/schools/names.json';
  for(let i=0;i<args.length;i++) {
    const flag=args[i];
    if(flag==='--check') check=true;
    else if(flag==='--out-js'||flag==='--out-names') {
      const value=args[++i];if(!value||value.startsWith('--')) throw new Error('Missing path for '+flag);
      if(flag==='--out-js') outJS=value;else outNames=value;
    } else throw new Error('Unknown argument '+flag);
  }
  const canonical=file=>{
    const absolute=path.resolve(ROOT,file);
    if(fs.existsSync(absolute)) return fs.realpathSync(absolute);
    const parent=path.dirname(absolute);
    return fs.existsSync(parent)?path.join(fs.realpathSync(parent),path.basename(absolute)):absolute;
  };
  const targets=[outJS,outNames].map(canonical);
  if(targets[0]===targets[1]) throw new Error('School outputs must use distinct paths');
  const inputPaths=[...Object.values(FILES),'tools/data/ring/MANIFEST.json','js/world.js','js/landmark_polys.js',
    'js/xsection.js','js/brands.js','tools/gen_schools.mjs','tools/ci_brand_grep.mjs',
    'tools/gfx/xb1_lib/geometry.mjs','js/gfx/kits/signature.js'].map(canonical);
  if(targets.some(target=>inputPaths.includes(target))) throw new Error('School outputs must not overwrite read-only inputs');
  const result=generate();let stale=false;
  for(const [file,bytes] of [[outJS,result.js],[outNames,result.names]]) {
    const target=path.resolve(ROOT,file);
    if(check) {
      if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==bytes) {console.error('School output differs: '+path.relative(ROOT,target));stale=true;}
    } else {fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}
  }
  const table=Object.fromEntries(LEVELS.map(lv=>[lv,[0,1,2].map(synth=>result.schools.filter(s=>s.lv===lv&&s.synth===synth).length)]));
  console.log(JSON.stringify({core:result.schools.length,table,...result.audit}));
  if(stale) process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  try {main(process.argv.slice(2));}catch(error) {console.error(error.message);process.exitCode=1;}
}
