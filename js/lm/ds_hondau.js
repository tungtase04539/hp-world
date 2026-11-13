// Hon Dau procedural landmark. Geometry: OpenStreetMap contributors, ODbL 1.0.
// osm_geometry: snapshot 2026-11-05, game metres (+x east, +z south).
// D9: docs/v2/design/D9/SPEC.md sections 1, 5.1, 5.7, 7.1.
// design: all tessellation, ashlar, facade and weather instruments are self-drawn.
import * as THREE from 'three';
import {TIER} from '../device.js';
import {HI, seg, rng, holePoly} from './kit.js';

// osm_tag: tower height 22.7. osm_geometry: exact closed survey rings.
export const HONDAU_OSM = Object.freeze({"tower":{"osm":"way/967471570","pts":[[13998.77,21131.86],[13997.77,21131.71],[13996.83,21131.3],[13996.04,21130.67],[13995.45,21129.85],[13995.09,21128.9],[13994.98,21127.89],[13995.14,21126.9],[13995.55,21125.98],[13996.19,21125.2],[13997.01,21124.6],[13997.96,21124.23],[13998.97,21124.13],[13999.97,21124.29],[14000.9,21124.7],[14001.69,21125.33],[14002.29,21126.15],[14002.66,21127.1],[14002.76,21128.1],[14002.61,21129.1],[14002.19,21130.02],[14001.55,21130.8],[14000.72,21131.4],[13999.78,21131.76],[13998.77,21131.86]],"centroid":[13998.87,21128]},"keepers":{"osm":"way/594845825","pts":[[13980.31,21123.03],[13981.07,21135.08],[14017.33,21132.8],[14016.56,21120.75],[13980.31,21123.03]],"centroid":[13998.82,21127.92]},"annex":{"osm":"way/1411365895","pts":[[14036.29,21114.13],[14035.84,21104.32],[14063.46,21103.07],[14063.91,21112.88],[14036.29,21114.13]],"centroid":[14049.88,21108.6]},"weather_yard":{"osm":"way/1222432336","pts":[[14047.8,21124.08],[14067.03,21123.84],[14067.74,21140.11],[14049.36,21140.9],[14047.8,21124.08]],"centroid":[14057.92,21132.17]}});
// D9: hard caps, never a registry modification in this package.
export const HONDAU_BUDGET = Object.freeze({3:25000,1:9000,calls:6});
const TAU=Math.PI*2;
const CENTRE=HONDAU_OSM.tower.centroid;
const JETTY=[13746.15,20910.85]; // osm_geometry: bearing reference only.
const open=P=>P.slice(0,-1);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function hull(points) {
  const P=points.map(p=>[...p]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),lo=[],hi=[];
  for(const p of P){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}
  for(const p of [...P].reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}
  return [...lo.slice(0,-1),...hi.slice(0,-1)];
}
function offset(P,d) {
  // design: exact outward intersection of adjacent offset lines (convex rings).
  let area=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];area+=p[0]*q[1]-q[0]*p[1];});
  const sign=area>0?1:-1;
  const lines=P.map((p,i)=>{const q=P[(i+1)%P.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]),n=[sign*(q[1]-p[1])/L,-sign*(q[0]-p[0])/L];return {n,c:n[0]*p[0]+n[1]*p[1]+d};});
  return P.map((p,i)=>{const a=lines[(i+P.length-1)%P.length],b=lines[i],det=a.n[0]*b.n[1]-a.n[1]*b.n[0];return [(a.c*b.n[1]-a.n[1]*b.c)/det,(a.n[0]*b.c-a.c*b.n[0])/det];});
}
// osm_geometry + design: hull of the three occupied footprints, buffered 4 m.
export const HONDAU_SITE=Object.freeze(offset(hull(['keepers','annex','weather_yard'].flatMap(n=>open(HONDAU_OSM[n].pts))),4).map(Object.freeze));
const near=(o,x,z,d)=>Math.abs(o.position.x-x)<d&&Math.abs(o.position.z-z)<d;
export const HONDAU_TARGET_ROW=Object.freeze({
  key:'hondau',site:HONDAU_SITE,
  legacy:{
    circles:()=>[[13999,21128,3.2]], // D9: legacy collider, not the OSM axis.
    // D9: old tower group, old pier group and the three individual tree pairs.
    groups:o=>(o.isGroup&&(near(o,13999,21128,.5)||near(o,13999-14,21128+4,.5)))||
      (o.isMesh&&[[13999-10,21128-12],[13999+14,21128-6],[13999+6,21128+14]].some(([x,z])=>near(o,x,z,.05))),
  },
});
// D9: items.json colour tokens; stucco and stone follow SPEC 7.1 / materials_coast.
const C=Object.freeze({stone:'#8F8674',wall:'#E3D3AA',trim:'#E4DED0',shutter:'#3E6B4A',roof:'#A0583A',iron:'#2F4A3C',dome:'#2F353D',concrete:'#A39C8C',glass:'#FFF1D6'});
const SOURCES=Object.freeze({osm:'OpenStreetMap contributors, ODbL 1.0; snapshot 2026-11-05',tower:'way/967471570 height=22.7 (osm_tag)',footprints:['way/594845825','way/1411365895','way/1222432336'],island:'way/60897787 (reference only)',dimensions:'D9 SPEC 7.1; secondary structures: design',palette:'D9 data/items.json and materials_coast.json',fallbacks:[]});
// design: lazy caches are assigned only by build(), never during import.
let ashlarMat,facadeMat;
function atlas(kind) {
  if(kind==='ashlar'&&ashlarMat)return ashlarMat;
  if(kind==='facade'&&facadeMat)return facadeMat;
  const cv=document.createElement('canvas'),W=TIER<=1?512:1024;cv.width=cv.height=W;
  const g=cv.getContext('2d'),r=rng(967471570);g.scale(W/1024,W/1024);
  if(kind==='ashlar'){
    // design: staggered coursed ashlar, neutral grain, no painted colour bands.
    g.fillStyle='#bcb8ac';g.fillRect(0,0,1024,1024);
    for(let row=-1;row<17;row++){
      let x=(row%2)*-110;
      while(x<1024){const w=128+r()*95,v=211+Math.floor(r()*27);g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(x+2,row*64+2,w-4,60);
        g.strokeStyle='rgba(255,255,255,0.32)';g.lineWidth=2;g.beginPath();g.moveTo(x+4,row*64+60);g.lineTo(x+4,row*64+4);g.lineTo(x+w-4,row*64+4);g.stroke();
        x+=w;
      }
    }
    for(let i=0;i<16000;i++){g.fillStyle=r()<.5?'rgba(40,34,25,0.06)':'rgba(255,255,255,0.10)';g.fillRect(r()*1024,r()*1024,1+r()*2,1+r()*2);}
  }else{
    // design: three cells: slit, recessed veranda arch, paired louvred shutters.
    g.fillStyle=C.wall;g.fillRect(0,0,1024,1024);
    g.fillStyle='#5a5549';g.fillRect(20,24,218,972);g.fillStyle='#252c28';g.fillRect(44,46,170,926);
    g.fillStyle='#b4aa90';g.fillRect(16,978,226,26);
    g.fillStyle='#5c594b';g.beginPath();g.moveTo(270,1000);g.lineTo(270,430);g.bezierCurveTo(270,90,740,90,740,430);g.lineTo(740,1000);g.closePath();g.fill();
    g.strokeStyle=C.trim;g.lineWidth=24;g.stroke();
    g.fillStyle='#444d3d';g.fillRect(780,160,224,690);g.fillStyle=C.shutter;g.fillRect(790,176,204,660);
    for(let y=192;y<830;y+=25){g.fillStyle='#23432f';g.fillRect(795,y,194,7);g.fillStyle='#70906c';g.fillRect(795,y+7,194,3);}
    g.fillStyle=C.trim;for(const x of [776,886,998])g.fillRect(x,158,6,700);
    g.fillRect(775,150,234,12);g.fillRect(775,850,234,14);
    // design: white weather-screen louvres in the unused strip above the shutters.
    g.fillStyle=C.trim;g.fillRect(780,20,224,120);
    for(let y=28;y<138;y+=16){g.fillStyle='#788276';g.fillRect(784,y,216,5);g.fillStyle='#F0EBDD';g.fillRect(784,y+5,216,3);}
  }
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  if(kind==='ashlar')map.wrapS=map.wrapT=THREE.RepeatWrapping;
  const mat=new THREE.MeshLambertMaterial({map,vertexColors:true});mat.name='ds_hondau_'+kind;
  // design: stable atlas overlays at the 400 m view, including worker hydration.
  if(kind==='facade'){mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-4;}
  if(kind==='ashlar')ashlarMat=mat;else facadeMat=mat;
  return mat;
}
function obb(P) {
  // osm_geometry: minimum area box in the footprint's own axes.
  let best;
  for(let i=0;i<P.length;i++){
    const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<1e-6)continue;
    let u=[(b[0]-a[0])/L,(b[1]-a[1])/L],v=[-u[1],u[0]];
    const us=P.map(p=>p[0]*u[0]+p[1]*u[1]),vs=P.map(p=>p[0]*v[0]+p[1]*v[1]);
    const a0=Math.min(...us),a1=Math.max(...us),b0=Math.min(...vs),b1=Math.max(...vs),A=(a1-a0)*(b1-b0);
    if(!best||A<best.A)best={A,u,v,c:[u[0]*(a0+a1)/2+v[0]*(b0+b1)/2,u[1]*(a0+a1)/2+v[1]*(b0+b1)/2],w:a1-a0,d:b1-b0};
  }
  if(best.d>best.w){const {u,v,w,d}=best;best={...best,u:v,v:[-u[0],-u[1]],w:d,d:w};}
  return best;
}
function groundSite(k,name,P,report=true) {
  // design: seven inclusive positions per edge (six intervals), plus OSM centre.
  const average=P.reduce((s,p)=>s.map((v,j)=>v+p[j]/P.length),[0,0]);
  const centre=report?(HONDAU_OSM[name==='yard'?'weather_yard':name]?.centroid??average):average;
  const contact=P.flatMap((a,i)=>Array.from({length:7},(_,j)=>{const b=P[(i+1)%P.length],x=a[0]+(b[0]-a[0])*j/6,z=a[1]+(b[1]-a[1])*j/6;return [x,k.ground(x,z),z];}));
  const ys=[k.ground(...centre),...contact.map(p=>p[1])],min=Math.min(...ys),max=Math.max(...ys);
  if(report&&max-min>2.5)k.log('GROUND_SPAN',name,+(max-min).toFixed(3));
  return {min,max,contact,sill:max+.51}; // design: three 0.17 m steps above the high side.
}
function slab(B,P,y,color) {B.mat('flat').color(color).flatPoly(P,y);}
function skirt(k,B,P,site,top,cap=true) {
  // design: skirt meets the sampled terrain exactly; the high-side sill stays clear.
  const contacts=site.contact;
  B.mat('stucco').color('#A59B84');
  const area=P.reduce((sum,a,i)=>{const b=P[(i+1)%P.length];return sum+a[0]*b[1]-b[0]*a[1];},0);
  for(let i=0;i<contacts.length;i++){
    const a=contacts[i],b=contacts[(i+1)%contacts.length],A=k.toLocal(a[0],a[2]),D=k.toLocal(b[0],b[2]);
    const face=[[A[0],a[1],A[1]],[D[0],b[1],D[1]],[D[0],top,D[1]],[A[0],top,A[1]]];
    B.poly(area<0?face:face.reverse());
  }
  if(cap)slab(B,P,top,C.trim);
}
function clip(P,a,b,inside) {
  const out=[],test=p=>cross(a,b,p),sign=inside?1:-1;
  for(let i=0;i<P.length;i++){
    const p=P[i],q=P[(i+1)%P.length],fp=test(p)*sign,fq=test(q)*sign;
    if(fp>=-1e-9)out.push(p);
    if((fp>0&&fq<0)||(fp<0&&fq>0)){const t=fp/(fp-fq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
  }return out;
}
function withoutHole(P,H) {
  if(!H)return [P];let rest=P;const pieces=[];
  for(let i=0;i<H.length&&rest.length>=3;i++){
    const a=H[i],b=H[(i+1)%H.length],part=clip(rest,a,b,false);if(part.length>=3)pieces.push(part);rest=clip(rest,a,b,true);
  }return pieces;
}
function hip(B,o,eave,hole=null) {
  // D9: 28 degree clay hip, 0.6 m overhang; hole keeps the shaft clear of roof faces.
  const hx=o.w/2+.6,hz=o.d/2+.6,tan=Math.tan(28*Math.PI/180),ridge=hx-hz;
  const surfaces=[
    {P:[[-hx,hz],[hx,hz],[ridge,0],[-ridge,0]],y:p=>eave+(hz-p[1])*tan},
    {P:[[hx,-hz],[-hx,-hz],[-ridge,0],[ridge,0]],y:p=>eave+(hz+p[1])*tan},
    {P:[[-hx,-hz],[-hx,hz],[-ridge,0]],y:p=>eave+(hx+p[0])*tan},
    {P:[[hx,hz],[hx,-hz],[ridge,0]],y:p=>eave+(hx-p[0])*tan},
  ];
  B.mat('tileFR').color(C.roof);
  for(const S of surfaces)for(const Q of withoutHole(S.P,hole))B.poly(Q.map(p=>[p[0],S.y(p),p[1]]));
  B.mat('flat').color(C.trim);
  const ring=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
  for(let i=0;i<4;i++){const a=ring[i],b=ring[(i+1)%4];B.quad([b[0],eave-.16,b[1]],[a[0],eave-.16,a[1]],[a[0],eave,a[1]],[b[0],eave,b[1]]);}
  return eave+hz*tan;
}
function card(B,a,b,y0,y1,cell,z=.025) {
  // design: atlas cells have padded UVs; +z offset avoids coplanar facade faces.
  const U={slit:[.02,.24,.025,.975],arch:[.255,.735,.015,.985],shutter:[.755,.99,.15,.86],weather:[.763,.978,.864,.978]}[cell];
  B.mat('ds_facade').color('#FFFFFF').quad([a,y0,z],[b,y0,z],[b,y1,z],[a,y1,z],[[U[0],U[2]],[U[1],U[2]],[U[1],U[3]],[U[0],U[3]]]);
}
function tower(k,B,y0) {
  // D9: across flats 7.7 -> 5.6 over 16.4 m; octagon vertices stay inside r=4.2.
  const [tx,tz]=k.toLocal(...CENTRE),base=7.7/(2*Math.cos(Math.PI/8)),tip=5.6/(2*Math.cos(Math.PI/8));
  const radius=y=>base+(tip-base)*y/16.4;
  B.push().translate(tx,y0,tz).mat('ds_ashlar').color(C.stone);
  const ring=Array.from({length:8},(_,i)=>{const a=Math.PI/8+i*TAU/8;return [Math.cos(a),Math.sin(a)];});
  for(let i=0;i<8;i++){
    const a=ring[i],b=ring[(i+1)%8],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const point=(u,y,d=0)=>{const r=radius(y),nx=(a[0]+b[0])/(2*Math.cos(Math.PI/8)),nz=(a[1]+b[1])/(2*Math.cos(Math.PI/8));return [(a[0]+(b[0]-a[0])*u)*r-nx*d,y,(a[1]+(b[1]-a[1])*u)*r-nz*d];};
    const slits=i%2===0?[3.6,7,10.4,13.8].map(y=>{const du=.6/(radius(y+.5)*length)/2;return {u0:.5-du,u1:.5+du,v0:y,v1:y+1};}):[];
    if(HI){
      const outer=[[0,0],[1,0],[1,16.4],[0,16.4]],holes=slits.map(h=>holePoly(h)),all=[...outer,...holes.flat()];
      for(const face of THREE.ShapeUtils.triangulateShape(outer.map(p=>new THREE.Vector2(...p)),holes.map(H=>H.map(p=>new THREE.Vector2(...p)))))
        B.poly([...face].reverse().map(j=>point(...all[j])));
      for(const h of slits){
        const P=holePoly(h);B.mat('ds_ashlar').color(C.stone);
        for(let j=0;j<P.length;j++){const a=P[j],b=P[(j+1)%P.length];B.quad(point(...a),point(...b),point(...b,.18),point(...a,.18));}
        B.mat('flat').color('#28352E');B.poly([...P].reverse().map(p=>point(...p,.18)));
      }
    }else{
      B.mat('ds_ashlar').color(C.stone).quad(point(1,0),point(0,0),point(0,16.4),point(1,16.4));
      if(TIER===1)for(const h of slits){
        B.mat('ds_facade').color('#FFFFFF').quad(point(h.u1,h.v0,-.015),point(h.u0,h.v0,-.015),point(h.u0,h.v1,-.015),point(h.u1,h.v1,-.015),[[.24,.025],[.02,.025],[.02,.975],[.24,.975]]);
      }
    }
    B.mat('ds_ashlar').color(C.stone);
  }
  // D9: corbel 16.4--17.0, deck 17.0--17.2, rail top 18.3.
  if(TIER>=1){
    const profile=HI?[[tip,16.4],[tip+.16,16.47],[tip+.16,16.57],[3.25,16.64],[3.25,16.77],[3.5,16.87],[3.5,17]]:[[tip,16.4],[3.5,17]];
    B.mat('ds_ashlar').lathe(0,0,profile,8,{facets:true,a0:Math.PI/8,a1:TAU+Math.PI/8});
  }
  B.mat('flat').color(C.trim).cyl(0,0,17,17.2,3.5,3.5,seg(32),{cap:true});
  if(TIER>=1){
    const count=TIER===1?24:seg(64),r=3.35;
    B.lathe(0,0,[[r-.05,18.21],[r+.05,18.21],[r+.05,18.3],[r-.05,18.3]],seg(40));
    for(let i=0;i<count;i++){const a=i/count*TAU;B.box(r*Math.cos(a),17.75,r*Math.sin(a),.055,1.1,.055);}
    if(HI)B.cyl(0,0,17.68,17.73,r,r,seg(40));
  }
  // D9: 10 lantern mullions, diameter 3.0, glazing 17.2--19.6, 4200 K.
  B.mat('glass').color(C.glass).light(1).cyl(0,0,17.2,19.6,1.5,1.5,10);
  B.light(0).mat('flat').color(C.iron);
  if(TIER>=1)for(let i=0;i<10;i++){const a=i/10*TAU;B.box(1.5*Math.cos(a),18.4,1.5*Math.sin(a),.065,2.4,.065,{ry:-a});}
  for(const y of [17.2,19.5])B.cyl(0,0,y,y+.1,1.53,1.53,10);
  // D9: dome 19.6--21.0, vent ball diameter .5 to 21.5, finial to 22.7.
  const n=seg(32),rings=TIER>=2?seg(10):3,profile=[];
  for(let i=0;i<=rings;i++){const t=i/rings*Math.PI/2;profile.push([Math.max(.001,1.62*Math.cos(t)),19.6+1.4*Math.sin(t)]);}
  B.color(C.dome).lathe(0,0,profile,n,{smooth:true});
  B.lathe(0,0,[[.001,21],[.1768,21.0732],[.25,21.25],[.1768,21.4268],[.001,21.5]],seg(12),{smooth:true});
  B.cyl(0,0,21.5,22.7,.045,.012,seg(8),{cap:true});B.pop();
  k.solid(ring.map(p=>[tx+p[0]*base,tz+p[1]*base]),22.7);
}
function building(k,B,name,site,main) {
  const P=open(HONDAU_OSM[name].pts),O=obb(P),centre=HONDAU_OSM.keepers.centroid;
  // osm_geometry: orient +Z toward the jetty, independent of input ring winding.
  if(O.v[0]*(JETTY[0]-centre[0])+O.v[1]*(JETTY[1]-centre[1])<0){O.u=O.u.map(v=>-v);O.v=O.v.map(v=>-v);}
  const toLocal=p=>[(p[0]-O.c[0])*O.u[0]+(p[1]-O.c[1])*O.u[1],(p[0]-O.c[0])*O.v[0]+(p[1]-O.c[1])*O.v[1]];
  const Q=P.map(toLocal),ox=k.toLocal(...O.c),th=Math.atan2(O.v[0],O.v[1])-k.F.th;
  const eave=site.max+(main?4:3.6); // D9: eave above high-side ground, design: raised plinth on slopes.
  skirt(k,B,k.polyLocal(P),site,site.sill);
  // design: three exposed 0.17 m treads outside the wall, within the apron.
  // The tread rings exclude their inner platform, avoiding overlapping floor caps.
  const terraces=[.36,.24,.12].map(d=>offset(Q,d));
  const supportWorld=terraces[0].map(p=>[O.c[0]+p[0]*O.u[0]+p[1]*O.v[0],O.c[1]+p[0]*O.u[1]+p[1]*O.v[1]]);
  skirt(k,B,k.polyLocal(supportWorld),groundSite(k,name,supportWorld,false),site.max,false);
  for(let j=0;j<3;j++){
    const R=terraces[j],top=site.max+(j+1)*.17;
    B.push().translate(ox[0],0,ox[1]).rotateY(th).mat('stucco').color('#C2BBA4');
    B.prism(R,site.max+j*.17,top,{top:false}).flatPoly(R,top,{holes:[j===2?Q:terraces[j+1]]});
    B.pop();
  }
  B.push().translate(ox[0],0,ox[1]).rotateY(th);
  let front=0,best=-Infinity;
  for(let i=0;i<Q.length;i++){
    const a=Q[i],b=Q[(i+1)%Q.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),z=(a[1]+b[1])/2;
    if(L>O.w*.8&&z>best){best=z;front=i;}
  }
  let veranda;
  for(let i=0;i<Q.length;i++){
    let a=Q[i],b=Q[(i+1)%Q.length];
    // Input OSM orientation can be either winding; outside is computed from centre.
    if((-((b[1]-a[1]))*((a[0]+b[0])/2)+(b[0]-a[0])*((a[1]+b[1])/2))<0)[a,b]=[b,a];
    B.push();const L=B.onWall(a,b),holes=[];
    if(main&&i===front&&HI)for(let j=0;j<9;j++)holes.push({u0:j*L/9+.24,u1:(j+1)*L/9-.24,v0:site.sill,v1:eave-.38,arch:'semi',cap:false,depth:.32});
    B.mat('stucco').color(C.wall);
    if(holes.length)B.wall(L,site.sill,eave,holes);else B.quad([0,site.sill,0],[L,site.sill,0],[L,eave,0],[0,eave,0]);
    if(main&&i===front){
      if(TIER===1)for(let j=0;j<9;j++)card(B,j*L/9+.16,(j+1)*L/9-.16,site.sill,eave-.25,'arch');
      // D9: veranda depth 2.4 m is inside the survey outline, not an extension.
      B.mat('stucco').color(C.wall).quad([0,site.sill,-2.4],[L,site.sill,-2.4],[L,eave,-2.4],[0,eave,-2.4]);
      if(TIER>=1)for(let j=0;j<9;j++)card(B,(j+.5)*L/9-.65,(j+.5)*L/9+.65,site.sill+.6,eave-.65,'shutter',-2.375);
      veranda={a:k.toWorld(...localInFrame(O,a,k)),b:k.toWorld(...localInFrame(O,b,k)),outward:[...O.v],arches:9,depth:2.4};
    }else if(TIER>=1){
      // design: shutters at 3.4 m centres on the annex; same atlas on both tiers.
      const pitch=3.4,count=Math.max(1,Math.floor((L-1.3)/pitch)+1),first=(L-(count-1)*pitch)/2;
      for(let j=0;j<count;j++)card(B,first+j*pitch-.65,first+j*pitch+.65,site.sill+.6,eave-.65,'shutter');
    }
    B.pop();
  }
  const axisLocal=toLocal(CENTRE),hole=main?Array.from({length:8},(_,i)=>{const a=Math.PI/8+i*TAU/8;return [axisLocal[0]+3.94*Math.cos(a),axisLocal[1]+3.94*Math.sin(a)];}):null;
  const roofTop=hip(B,O,eave,hole);B.pop();
  k.solid(P,main?4:3.6,{local:false});
  return {veranda,roofTop,eave};
}
function localInFrame(O,p,k) {return k.toLocal(O.c[0]+p[0]*O.u[0]+p[1]*O.v[0],O.c[1]+p[0]*O.u[1]+p[1]*O.v[1]);}
function groundRibbon(k,B,a,b,width) {
  // design: draped paving strips, subdivision keeps the six-metre mound closed.
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(L/1.5)),nx=-dz/L*width/2,nz=dx/L*width/2;
  const p=(t,s)=>{const x=a[0]+dx*t+nx*s,z=a[1]+dz*t+nz*s,q=k.toLocal(x,z);return [q[0],k.ground(x,z)+.025,q[1]];};
  B.mat('flat').color('#B4AD99');
  for(let j=0;j<n;j++)B.quad(p(j/n,-1),p(j/n,1),p((j+1)/n,1),p((j+1)/n,-1));
}
function yard(k,B,site) {
  const P=open(HONDAU_OSM.weather_yard.pts),Q=k.polyLocal(P),c=HONDAU_OSM.weather_yard.centroid,keeper=HONDAU_OSM.keepers.centroid;
  // design: closest edge midpoint to the keepers gets the 1.2 m gate.
  let gate=0,best=Infinity;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],d=Math.hypot((a[0]+b[0])/2-keeper[0],(a[1]+b[1])/2-keeper[1]);if(d<best){best=d;gate=i;}}
  let gateAt;
  for(let i=0;i<Q.length;i++){
    const a=Q[i],b=Q[(i+1)%Q.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    const ranges=i===gate?[[0,L/2-.6],[L/2+.6,L]]:[[0,L]];
    if(i===gate)gateAt=k.toWorld((a[0]+b[0])/2,(a[1]+b[1])/2);
    for(const [s,e] of ranges){
      const A=[a[0]+t[0]*s,a[1]+t[1]*s],D=[a[0]+t[0]*e,a[1]+t[1]*e];
      B.push();const len=B.onWall(A,D);B.mat('stucco').color(C.wall).box(len/2,site.max+.45,0,len,.9,.22);
      B.mat('flat').color(C.iron).box(len/2,site.max+1.47,0,len,.06,.06);
      const count=Math.ceil(len/(TIER<=1?.9:.32));
      if(TIER>=1)for(let j=0;j<=count;j++)B.box(j/count*len,site.max+1.2,0,.035,.6,.035);
      B.pop();
      // design: each solid is a wall strip; the gate and yard interior remain walkable.
      const n=[-t[1]*.11,t[0]*.11];k.solid([[A[0]-n[0],A[1]-n[1]],[D[0]-n[0],D[1]-n[1]],[D[0]+n[0],D[1]+n[1]],[A[0]+n[0],A[1]+n[1]]],1.5);
      const worldA=k.toWorld(...A),worldD=k.toWorld(...D);groundRibbon(k,B,worldA,worldD,.25);
      // design: sample-matched retaining skirt below the 0.9 m wall on slopes.
      for(let j=0;j<7;j++){
        const p=[worldA[0]+(worldD[0]-worldA[0])*j/7,worldA[1]+(worldD[1]-worldA[1])*j/7],q=[worldA[0]+(worldD[0]-worldA[0])*(j+1)/7,worldA[1]+(worldD[1]-worldA[1])*(j+1)/7];
        const pL=k.toLocal(...p),qL=k.toLocal(...q);B.mat('stucco').color('#A59B84').quad([pL[0],k.ground(...p),pL[1]],[qL[0],k.ground(...q),qL[1]],[qL[0],site.max,qL[1]],[pL[0],site.max,pL[1]]);
      }
    }
  }
  // design: two louvred screens on four legs, two gauges and an 8 m mast.
  const [cx,cz]=k.toLocal(...c),floor=site.max;
  if(TIER>=1){
    for(const x of [-4,2]){
      B.mat('flat').color(C.trim);
      for(const dx of [-.55,.55])for(const dz of [-.4,.4])B.box(cx+x+dx,floor+.7,cz-3+dz,.055,1.4,.055);
      B.mat('stucco').color(C.trim).box(cx+x,floor+1.85,cz-3,1.3,.9,1);
      if(HI){
        B.mat('flat').color('#6A746A');
        for(let j=0;j<7;j++)for(const side of [-1,1]){
          B.box(cx+x,floor+1.5+j*.11,cz-3+side*.52,1.15,.035,.025);
          B.box(cx+x+side*.67,floor+1.5+j*.11,cz-3,.025,.035,.85);
        }
      }else{
        for(let face=0;face<4;face++){
          B.push().translate(cx+x,floor,cz-3).rotateY(face*Math.PI/2);
          card(B,-(face%2?.48:.63),face%2?.48:.63,1.43,2.27,'weather',face%2?.665:.515);
          B.pop();
        }
      }
      B.mat('flat').color(C.trim).box(cx+x,floor+2.34,cz-3,1.5,.1,1.2);
    }
    for(const x of [-3,2]){B.mat('flat').color('#8D9792').cyl(cx+x,cz+3,floor,floor+.8,.045,.045,seg(8)).lathe(cx+x,cz+3,[[.16,floor+.8],[.16,floor+1.02],[.22,floor+1.08]],seg(12),{cap:true});}
  }
  const mx=cx+6,mz=cz+4;
  B.mat('flat').color(C.iron);
  if(HI){
    const legs=[[mx-.32,mz-.32],[mx+.32,mz-.32],[mx,mz+.32]];
    for(const [x,z] of legs)B.cyl(x,z,floor,floor+8,.035,.025,seg(6));
    for(let j=0;j<8;j++)for(let l=0;l<3;l++){const a=legs[l],b=legs[(l+1)%3];B.tube([[a[0],floor+j,a[1]],[b[0],floor+j+1,b[1]]],.018,4);}
  }else B.cyl(mx,mz,floor,floor+8,.07,.035,6);
  return gateAt;
}
export default {
  target:'hondau',
  build(k) {
    const kp=open(HONDAU_OSM.keepers.pts),O=obb(kp);
    if(O.v[0]*(JETTY[0]-O.c[0])+O.v[1]*(JETTY[1]-O.c[1])<0){O.u=O.u.map(v=>-v);O.v=O.v.map(v=>-v);}
    const grounds={keepers:groundSite(k,'keepers',kp),annex:groundSite(k,'annex',open(HONDAU_OSM.annex.pts)),yard:groundSite(k,'yard',open(HONDAU_OSM.weather_yard.pts))};
    // design: absolute height buffers; frame y=0 deliberately bypasses LAND_H clamping.
    k.frame(O.c[0],O.c[1],Math.atan2(O.v[0],O.v[1]),0);
    const B=k.builder({night:{wash:.08,height:24}});
    B.use('ds_ashlar',atlas('ashlar'),{tile:8,raw:false});
    if(TIER>=1)B.use('ds_facade',atlas('facade'));
    const main=building(k,B,'keepers',grounds.keepers,true);
    building(k,B,'annex',grounds.annex,false);
    tower(k,B,grounds.keepers.min);
    const gateAt=yard(k,B,grounds.yard);
    // D9/design: 1.5 m apron and 1.8 m connecting path, entirely terrain-draped.
    for(const name of ['keepers','annex']){
      const P=open(HONDAU_OSM[name].pts),A=offset(P,.75);
      for(let i=0;i<A.length;i++)groundRibbon(k,B,A[i],A[(i+1)%A.length],1.5);
    }
    const a=HONDAU_OSM.keepers.centroid,b=HONDAU_OSM.annex.centroid;
    const exit=[a[0]+18.8,a[1]-1.2],entry=[b[0]-14.4,b[1]+6.8],annexExit=[b[0]+6,b[1]+6.8];
    groundRibbon(k,B,exit,entry,1.8);groundRibbon(k,B,entry,annexExit,1.8);groundRibbon(k,B,annexExit,gateAt,1.8);
    B.clean();
    return {towerTop:grounds.keepers.min+22.7,y0:{keepers:grounds.keepers.min,annex:grounds.annex.min,yard:grounds.yard.min},
      lantern:[CENTRE[0],grounds.keepers.min+18.4,CENTRE[1]],sources:SOURCES,veranda:main.veranda,
      foundations:grounds,roofTop:main.roofTop};
  },
};
