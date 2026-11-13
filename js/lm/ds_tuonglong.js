// Authority: docs/v2/design/D9/SPEC.md 7.3 and data/landmarks.json
// ds_lm_tuonglong: OSM way/627899751 polygon and site centre [9206,15833];
// 37.14 m tower (web_multi), 10 m base, 9 storeys, 0.45 m taper, heights
// [4.6,4.2,3.9,3.6,3.4,3.2,3.1,3,3], 18 m platform / 1.2 m datum,
// 1.2 x 2 m niches, 12 x 8 m hall, 4.5 m painted finial; palette below.
// M2L3 task 1 supplies: 1 m grid/margin, 2.5 m ground range, 0.05 m ties,
// 20 m downhill probe, 6 m hall gap / stair run + 3 m, 0.17 m maximum rise,
// 0.15 m high-side clearance, 0.6 m buried skirt, 0.95 m rail / 4 m gap,
// 0.64 m crown, 3 m hall eave, 4 uplights, budgets 30000/10000/5 and
// geometry ceilings 27000/9000. Placement is printed by m2l3_place.mjs.
// Remaining dimensions are original procedural design: 0.32 m treads,
// 0.18 m reveals, 0.85 m eave projection / 0.32 m corner lift / 0.10 m
// thickness, 0.35 m hall plinth clearance, mouldings, joinery and lotus
// profile. LOD subdivisions, lamp sizes, wash 0.28, shading and numeric
// tolerances are implementation choices, not surveyed measurements.
import * as THREE from 'three';
import { balustrade, steps, vnRoof, vnRidge } from './kit.js';

export const POLY = Object.freeze([[9197,15759],[9300,15821],[9264,15879],[9231,15854],[9215,15888],[9174,15883],[9144,15855],[9131,15816],[9152,15780],[9197,15759]].map(p => Object.freeze(p)));
// Generated, not searched during build. See tools/doson/m2l3_place.mjs --print.
export const PLACE = Object.freeze({"x":9271.708,"z":15815.7,"th":4.171,"face":3,"lo":14.568,"hi":17.066,"mean":15.791});
export const DS_LM = Object.freeze({ name: 'ds_tuonglong', file: 'ds_tuonglong.js', key: 'tuonglong', flag: 'doson',
  budget: Object.freeze({ 3: 30000, 1: 10000, calls: 5 }), site: POLY,
  pos: Object.freeze([9206,15833]), heightM: 37.14, place: PLACE });
export function dsRegistration(search = '') { return new URLSearchParams(search).get('doson') === '1' ? DS_LM : null; }
const H = Object.freeze([4.6,4.2,3.9,3.6,3.4,3.2,3.1,3,3]);
const C = Object.freeze({ wall: 0xd8c7a2, eave: 0x4a3e36, gilt: 0xc9a24a, stone: 0xbdb6a6,
  trim: 0xe3d4b8, dark: 0x29231e, wood: 0x603d2a, clay: 0xe2b59c });
function inside(x, z, p) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j], b = p[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
// Same minimum-area edge-aligned OBB rule, including the long-axis swap, as
// index.js obbOf. Kept pure here so the dormant module cannot load the registry.
function obb(p) {
  let best;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x,z] of p) { const u = x * ux + z * uz, v = -x * uz + z * ux; u0 = Math.min(u0,u); u1 = Math.max(u1,u); v0 = Math.min(v0,v); v1 = Math.max(v1,v); }
    const area = (u1-u0)*(v1-v0);
    if (!best || area < best.area) best = { area, ux, uz, u0, u1, v0, v1 };
  }
  if (!best) throw Error('No feasible placement: degenerate polygon');
  const {ux,uz,u0,u1,v0,v1} = best, cu = (u0+u1)/2, cv = (v0+v1)/2;
  const o = {cx:cu*ux-cv*uz, cz:cu*uz+cv*ux, ux, uz, hu:(u1-u0)/2, hv:(v1-v0)/2};
  if (o.hv > o.hu) return {cx:o.cx,cz:o.cz,ux:-uz,uz:ux,hu:o.hv,hv:o.hu};
  return o;
}
function at(x,z,th,u,v) { const c=Math.cos(th),s=Math.sin(th); return [x+u*c+v*s,z-u*s+v*c]; }
function sampleGround(ground,x,z,th,halfX=9,halfZ=9) {
  let lo=Infinity,hi=-Infinity,sum=0,n=0,edgeMin=Infinity;
  for(let u=-halfX;u<=halfX;u++)for(let v=-halfZ;v<=halfZ;v++) {
    const h=ground(...at(x,z,th,u,v));
    if(!Number.isFinite(h))throw Error('Non-finite placement ground');
    lo=Math.min(lo,h);hi=Math.max(hi,h);sum+=h;n++;
    if(Math.abs(u)===halfX||Math.abs(v)===halfZ)edgeMin=Math.min(edgeMin,h);
  }
  return {lo,hi,mean:sum/n,edgeMin};
}
// Exact rectangle containment: corners inside and no polygon edge may enter
// the open rectangle. This also rejects concave notches between grid samples.
function rectangleInside(poly,x,z,th,hx,hz,offset=0) {
  const c=Math.cos(th),s=Math.sin(th);
  const local=poly.map(([px,pz])=>[(px-x)*c-(pz-z)*s,(px-x)*s+(pz-z)*c-offset]);
  for(const u of [-hx,hx])for(const v of [-hz,hz])if(!inside(...at(x,z,th,u,v+offset),poly))return false;
  for(let i=0;i<local.length;i++) {
    const a=local[i],b=local[(i+1)%local.length];let low=0,high=1;
    for(const [q,d,h]of [[a[0],b[0]-a[0],hx],[a[1],b[1]-a[1],hz]]) {
      if(Math.abs(d)<1e-12){if(Math.abs(q)>=h-1e-8){high=-1;break;}}
      else{let t0=(-h+1e-8-q)/d,t1=(h-1e-8-q)/d;if(t0>t1)[t0,t1]=[t1,t0];low=Math.max(low,t0);high=Math.min(high,t1);}
    }
    if(low<high)return false;
  }
  return true;
}
function stairAt(ground,x,z,th,yTop) {
  // First feasible whole-tread run, measured at the actual foot; no assumed
  // flat terrain and no discontinuous fixed-point iteration on the slope.
  for(let n=1;n<=256;n++) {
    const run=n*.32,footZ=9+run,footY=ground(...at(x,z,th,0,footZ)),rise=(yTop-footY)/n;
    if(rise>0&&rise<=.17)return {n,run,rise,footZ,footY};
  }
  return null;
}
export function placementCandidates(ground, poly=POLY) {
  const o=obb(poly),baseTh=Math.atan2(-o.uz,o.ux),cache=new Map(),candidates=[];
  const grid=(u,v)=>{const key=u+','+v;if(!cache.has(key))cache.set(key,ground(...at(o.cx,o.cz,baseTh,u,v)));return cache.get(key);};
  for(let u=Math.ceil(-o.hu+10);u<=Math.floor(o.hu-10);u++)for(let v=Math.ceil(-o.hv+10);v<=Math.floor(o.hv-10);v++) {
    const [x,z]=at(o.cx,o.cz,baseTh,u,v);
    if(!rectangleInside(poly,x,z,baseTh,10,10))continue;
    let lo=Infinity,hi=-Infinity,sum=0;
    for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){const h=grid(u+i,v+j);lo=Math.min(lo,h);hi=Math.max(hi,h);sum+=h;}
    if(!Number.isFinite(sum))throw Error('Non-finite placement ground');
    if(hi-lo>2.5)continue;
    const yTop=Math.max(lo+1.2,hi+.15),faces=[];
    const downhill=[ground(x-20,z)-ground(x+20,z),ground(x,z-20)-ground(x,z+20)];
    for(let face=0;face<4;face++) {
      const th=baseTh+face*Math.PI/2,stair=stairAt(ground,x,z,th,yTop);
      if(!stair||!inside(...at(x,z,th,0,stair.footZ),poly))continue;
      const hallZ=9+Math.max(6,stair.run+3)+4;
      if(!rectangleInside(poly,x,z,th,7,5,hallZ))continue;
      const outward=[Math.sin(th),Math.cos(th)],dot=outward[0]*downhill[0]+outward[1]*downhill[1],sea=outward[0]*-.811+outward[1]*.585;
      faces.push({face,th,dot,sea});
    }
    faces.sort((a,b)=>Math.abs(a.dot-b.dot)>1e-9?b.dot-a.dot:b.sea-a.sea||a.face-b.face);
    if(faces.length)candidates.push({x,z,th:faces[0].th,face:faces[0].face,lo,hi,mean:sum/361});
  }
  if(!candidates.length)throw Error('No feasible placement inside polygon');
  // Global best-score band avoids a non-transitive pairwise tie comparator.
  candidates.sort((a,b)=>b.mean-a.mean||a.x-b.x||a.z-b.z);
  const ranked=[];
  while(candidates.length) {
    const best=candidates[0].mean,band=[];
    while(candidates.length&&best-candidates[0].mean<=.05)band.push(candidates.shift());
    band.sort((a,b)=>Math.hypot(a.x-9206,a.z-15833)-Math.hypot(b.x-9206,b.z-15833)||b.mean-a.mean||a.x-b.x||a.z-b.z);
    ranked.push(...band);
  }
  return ranked;
}
export function derivePlacement(ground, poly=POLY) { return placementCandidates(ground,poly)[0]; }
const square=(w,z=0,d=w)=>[[-w/2,z-d/2],[w/2,z-d/2],[w/2,z+d/2],[-w/2,z+d/2]];
// An open annulus around each storey, with lifted corners and a closed exposed
// edge. No full hip-roof interior is hidden inside the nine masonry storeys.
function eaveRing(B,half,y,tier) {
  const ns=tier>=3?16:tier===2?12:8,nt=tier>=2?3:2,inner=half,outer=half+.85;
  for(let side=0;side<4;side++) {
    B.push().rotateY(side*Math.PI/2);
    const point=(j,k,dy=0)=>{const s=j/ns,t=k/nt,r=THREE.MathUtils.lerp(inner,outer,t),corner=Math.max(0,1-Math.min(s,1-s)/.3)**2.2;return [(s*2-1)*r,y-.05-.5*t+.32*corner*t*t-.08*Math.sin(Math.PI*t)+dy,r];};
    for(let j=0;j<ns;j++)for(let k=0;k<nt;k++) {
      const a=point(j,k),b=point(j+1,k),c=point(j+1,k+1),d=point(j,k+1);
      B.mat('tileVN').color(C.eave).poly([d,c,b,a]);
      B.mat('wood').color(C.wood).poly([point(j,k,-.10),point(j+1,k,-.10),point(j+1,k+1,-.10),point(j,k+1,-.10)]);
    }
    for(let j=0;j<ns;j++) B.mat('tileVN').color(C.eave).poly([point(j,nt,-.10),point(j+1,nt,-.10),point(j+1,nt),point(j,nt)]);
    B.pop();
  }
}
function finial(B,y,tier) {
  const profile=[[.42,0],[.65,.12],[.65,.24],[.42,.38],[.28,.55],[.62,.85],[.72,1.12],[.42,1.38],[.25,1.55],[.42,1.65],[.42,1.78],[.22,1.92],[.32,2.10],[.32,2.24],[.17,2.4],[.24,2.56],[.24,2.7],[.13,2.88],[.18,3.04],[.18,3.16],[.09,3.34],[.13,3.46],[.13,3.58],[.065,3.75],[.085,3.86],[.05,4.05],[.012,4.5]];
  B.mat('flat').color(C.gilt).lathe(0,0,profile.map(([r,h])=>[r,y+h]),tier>=3?20:tier===2?16:10,{cap:true,capBottom:true});
}
export default { build(k) {
  const ground=sampleGround(k.ground,PLACE.x,PLACE.z,PLACE.th),yTop=Math.max(ground.lo+1.2,ground.hi+.15);
  k.frame(PLACE.x,PLACE.z,PLACE.th,yTop);
  const B=k.builder({night:{wash:.28,height:37.14}}),tier=k.tier;
  const skirt=ground.edgeMin-.6-yTop;
  B.mat('stone').color(C.stone).box2(-9,skirt,-9,9,-.20,9,{skip:['bottom','top']});
  B.color(C.trim).box(0,-.10,0,18,.20,18,{skip:['bottom']});
  // The opening is four metres wide; rails and posts remain within the deck.
  balustrade(B,[[2.13,8.7],[8.7,8.7],[8.7,-8.7],[-8.7,-8.7],[-8.7,8.7],[-2.13,8.7]],0,
    {h:.95,pitch:tier>=2?.44:.9,postEvery:3.2,rail:.18,color:C.stone,matKey:'stone',geom:true});
  const stair=stairAt(k.ground,PLACE.x,PLACE.z,PLACE.th,yTop);
  if(!stair)throw Error('No feasible stair at live ground');
  B.push().translate(0,stair.footY-yTop,0);
  steps(B,0,9,yTop-stair.footY,4,stair.n,{rise:stair.rise,tread:.32,matKey:'stone',color:C.stone}); B.pop();
  k.solid(square(18),yTop-ground.lo);
  const storeys=[],niches=[];let y=0;
  for(let i=0;i<9;i++) {
    const h=H[i],w=10-.45*i,half=w/2;
    for(let face=0;face<4;face++) {
      B.push().rotateY(face*Math.PI/2).translate(-half,0,half).mat('stucco').color(C.wall);
      if(tier>=2)B.wall(w,y,y+h,[{u0:half-.6,u1:half+.6,v0:y+.5,v1:y+2.5,arch:'semi',depth:.18}],{revealColor:C.trim,capColor:C.dark});
      else {
        B.wall(w,y,y+h);
        B.mat('flat').color(C.dark).quad([half-.6,y+.5,.006],[half+.6,y+.5,.006],[half+.6,y+2.5,.006],[half-.6,y+2.5,.006]);
      }
      // Pale jambs and arched archivolt keep the openings legible at distance.
      B.mat('stucco').color(C.trim);
      for(const sx of [-1,1])B.box(half+sx*.69,y+1.20,.045,.14,1.4,.09,{skip:['bottom']});
      const segments=tier>=2?12:6;
      for(let j=0;j<segments;j++) {
        const a=j/segments*Math.PI,b=(j+1)/segments*Math.PI;
        B.poly([[half+.62*Math.cos(a),y+1.9+.62*Math.sin(a),.045],[half+.76*Math.cos(a),y+1.9+.76*Math.sin(a),.045],
          [half+.76*Math.cos(b),y+1.9+.76*Math.sin(b),.045],[half+.62*Math.cos(b),y+1.9+.62*Math.sin(b),.045]]);
      }
      B.pop();niches.push({storey:i,face,w:1.2,h:2,depth:tier>=2?.18:0});
    }
    B.mat('stucco').color(C.trim).box(0,y+.12,0,w+.12,.24,w+.12,{skip:['bottom']});
    // Wall caps also close the thin terrace between successive square storeys.
    B.mat('stucco').color(C.wall).flatPoly(square(w),y+h);
    eaveRing(B,half,y+h,tier);storeys.push({h,w,y});y+=h;
  }
  B.mat('stucco').color(C.trim).box(0,y+.18,0,6.4,.36,6.4,{skip:['bottom']});
  B.box(0,y+.50,0,5.8,.28,5.8,{skip:['bottom']});finial(B,y+.64,tier);
  k.solid(square(10),37.14);
  const hallZ=9+Math.max(6,stair.run+3)+4;
  // Measure the hall at its own position, away from the tower plateau.
  const hp=at(PLACE.x,PLACE.z,PLACE.th,0,hallZ),hallGround=sampleGround(k.ground,...hp,PLACE.th,6,4),hallY=hallGround.hi+.35-yTop;
  B.mat('stone').color(C.stone).box2(-6.5,hallGround.lo-.4-yTop,hallZ-4.5,6.5,hallY,hallZ+4.5,{skip:['bottom']});
  B.mat('stucco').color(C.wall).box(0,hallY+1.5,hallZ,12,3,8,{skip:['bottom']});
  // Doors face the tower. Three bays, with timber panels and expressed posts.
  B.push().translate(0,hallY,hallZ).rotateY(Math.PI);
  for(const x of [-3.6,0,3.6]) {
    B.mat('wood').color(C.wood).box(x,1.25,4.025,2.6,2.5,.10,{skip:['bottom']});
    for(const dx of [-1.38,1.38])B.mat('stucco').color(C.trim).box(x+dx,1.4,4.10,.18,2.8,.22,{skip:['bottom']});
    B.mat('wood').color(0x9b7048).box(x,2.65,4.10,2.8,.18,.20,{skip:['bottom']});
    if(tier>=2)for(let p=-1;p<=1;p++)B.color(C.wood).box(x+p*.78,1.15,4.095,.64,1.7,.06,{skip:['bottom']});
  }
  B.pop();
  const roof=vnRoof(B,-6,hallZ-4,6,hallZ+4,hallY+3,{rise:2.25,over:.85,lift:.60,flare:.45,sag:.18,color:C.clay,under:0x9a7658,ns:tier>=3?16:tier===2?12:8,nt:tier>=2?5:3,large:true});
  vnRidge(B,roof,{w:.24,h:.30,color:0xb5aa8b,dragons:tier>=3,pearl:true,curls:tier>=2,hipSegments:tier>=2?8:4});
  k.solid(square(12,hallZ,8),7);
  for(const x of [-7.6,7.6])for(const z of [-7.6,7.6]) {
    B.mat('flat').color(0x343638).box(x,.10,z,.34,.20,.34,{skip:['bottom']});
    B.light(1).color(0xffd9a0).box(x,.22,z,.25,.06,.25,{skip:['bottom']}).light(0);
  }
  B.clean();
  return {place:PLACE,yTop,storeys,niches,hall:{w:12,d:8,z:hallZ,y:hallY+yTop,eave:3,family:'chua'},face:PLACE.face,
    platform:{w:18,d:18,lo:ground.lo,hi:ground.hi,edgeMin:ground.edgeMin,skirt:skirt+yTop},stair};
} };
