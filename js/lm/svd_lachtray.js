// Lạch Tray: OSM 655573588–591 / pitch 242712123 (ODbL 1.0, 2026-11-13).
// All elevations are estimates: no height/levels tags in the supplied survey.
import { STAND_ZONES } from '../shared/stand_zones.js';
import { material as kitMaterial } from './kit.js';
import { exteriorPlan, buildLachTrayExterior } from './lachtray_exterior.js';
import { makeLachTrayMaterials, exteriorPalette } from './lachtray_materials.js';

const PITCH=[727.33,627.805],TRACK_Y=2,TREAD=.8,RISE=.4;
const LACH_TRAY_SEATS={vi:'LẠCH TRAY',en:'LẠCH TRAY'}; // Keep the public name literal for the release analyser.
const SEAT_TEXTURE_SPAN=2; // Four painted buckets, .50 m per bucket.
// Daylight lift is baked into the palette (+15 %, clamped): a >1 material colour is
// clamped to 1 by Material.toJSON on the serialized landmark path.
const SEAT_COLORS=['#e63b32','#ca4c69','#dc5370'].map(h=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*1.15)).toString(16).padStart(2,'0')).join(''));
const round=n=>+n.toFixed(8);
const point=(t,u,d)=>{const c=Math.cos(t.frame.th),s=Math.sin(t.frame.th);return [t.frame.ox+u*c+d*s,t.frame.oz-u*s+d*c];};
const local=(f,[x,z])=>{const c=Math.cos(f.th),s=Math.sin(f.th),dx=x-f.ox,dz=z-f.oz;return [dx*c-dz*s,dx*s+dz*c];};
const angle=(a,mid)=>mid+Math.atan2(Math.sin(a-mid),Math.cos(a-mid));
function circle(P) {
  const M=Array.from({length:3},()=>[0,0,0,0]);
  for(const[x,z]of P){const a=[2*x,2*z,1],b=x*x+z*z;for(let i=0;i<3;i++){for(let j=0;j<3;j++)M[i][j]+=a[i]*a[j];M[i][3]+=a[i]*b;}}
  for(let k=0;k<3;k++){const s=M[k][k];for(let j=k;j<4;j++)M[k][j]/=s;for(let i=0;i<3;i++)if(i!==k){const v=M[i][k];for(let j=k;j<4;j++)M[i][j]-=v*M[k][j];}}
  const center=[M[0][3],M[1][3]];return {center,r:Math.sqrt(M[2][3]+center[0]**2+center[1]**2)};
}
function rowsFor(start,end,cross) {
  const rows=[],rear=cross?1.2:0,limit=end-rear;let d=start,y=TRACK_Y+1.6,n=0;
  while(d<limit-1e-6){const aisle=cross&&n===12,width=aisle?1.2:Math.min(TREAD,limit-d);rows.push({d0:round(d),d1:round(Math.min(limit,d+width)),y:round(aisle||width<TREAD-.001?(rows.at(-1)?.y??y):y),aisle:!!aisle||width<TREAD-.001});d+=width;if(!aisle){y+=RISE;n++;}else cross=false;}
  if(rear)rows.push({d0:round(limit),d1:round(end),y:rows.at(-1).y,aisle:true});
  return rows;
}
function stairRows(rows,lo,hi,entrance=rows[0][lo]) {
  const out=[],start=rows[0][lo],end=rows.at(-1)[hi];
  // Short entry flight catches the 1.6 m front wall inside the footprint.
  // Thereafter each .4 m terrace riser is split into two .20 m stair risers.
  for(let d=start;d<end-1e-7;d=round(d+.2)){
    const e=Math.min(end,round(d+.2)),m=(d+e)/2,row=rows.find(r=>m>=r[lo]-1e-8&&m<r[hi]+1e-8);
    const half=row.aisle?0:(m-row[lo]<.4? .2:0);
    const y=round(Math.min(row.y-half,TRACK_Y+.2+Math.max(0,Math.floor((m-entrance)/.2))*.2,(out.at(-1)?.y??TRACK_Y)+.2));
    if(out.at(-1)?.y===y)out.at(-1)[hi]=e;else out.push({[lo]:round(d),[hi]:e,y});
  }
  return out;
}
function straight(zone) {
  const edges=zone.ring.map((a,i)=>{const b=zone.ring[(i+1)%zone.ring.length];return {a,b,L:Math.hypot(b[0]-a[0],b[1]-a[1]),mid:a.map((v,j)=>(v+b[j])/2)};}).filter(e=>e.L>100);
  const front=edges.sort((a,b)=>Math.hypot(a.mid[0]-PITCH[0],a.mid[1]-PITCH[1])-Math.hypot(b.mid[0]-PITCH[0],b.mid[1]-PITCH[1]))[0];
  let ux=(front.b[0]-front.a[0])/front.L,uz=(front.b[1]-front.a[1])/front.L;
  if(-uz*(front.mid[0]-PITCH[0])+ux*(front.mid[1]-PITCH[1])<0){ux=-ux;uz=-uz;}
  const frame={ox:front.mid[0],oz:front.mid[1],th:Math.atan2(-uz,ux),y0:0},P=zone.ring.map(p=>local(frame,p));
  const u0=Math.min(...P.map(p=>p[0])),u1=Math.max(...P.map(p=>p[0]));
  const rear=edges[1];
  const depth=Math.min(local(frame,rear.a)[1],local(frame,rear.b)[1]);
  const rows=rowsFor(.02,depth-.08,depth>15),stairs=[];
  // The rear survey edge is slightly skewed. Its whole service aisle stays
  // covered, including the narrow wedge behind the shorter measured depth.
  rows[0].d0=round(Math.min(...P.map(p=>p[1]))-.001);
  rows.at(-1).d1=round(Math.max(...P.map(p=>p[1]))+.001);
  const n=Math.ceil((u1-u0-3)/24);
  for(let i=0;i<=n;i++){const u=u0+1.5+(u1-u0-3)*i/n;stairs.push({u0:u-.7,u1:u+.7,rows:stairRows(rows,'d0','d1')});}
  return {id:zone.id,kind:'straight',frame,ring:zone.ring,u0,u1,rows,stairs,solidBelow:true,depth,length:front.L};
}
function arc(zone) {
  const outer=zone.id==='NW'?zone.ring.slice(0,9):zone.ring.slice(9),inner=zone.id==='NW'?zone.ring.slice(9):zone.ring.slice(0,9);
  const fit=circle(outer),fitInner=circle(inner),[ox,oz]=fit.center,mid=Math.atan2(oz-PITCH[1],ox-PITCH[0]);
  const a=zone.ring.map(p=>angle(Math.atan2(p[1]-oz,p[0]-ox),mid)),r=P=>P.map(p=>Math.hypot(p[0]-ox,p[1]-oz));
  const edgeR=zone.ring.map((p,i)=>{const q=zone.ring[(i+1)%zone.ring.length],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((ox-p[0])*dx+(oz-p[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p[0]+t*dx-ox,p[1]+t*dz-oz);});
  const r0=Math.min(...edgeR)-.02,r1=Math.max(...r(outer))+.02;
  const rows=rowsFor(r0,r1,false).map(({d0,d1,...o})=>({r0:d0,r1:d1,...o}));
  const a0=Math.min(...a)+.0001,a1=Math.max(...a)-.0001,stairs=[],n=Math.ceil((a1-a0)*fit.r/23);
  const t={id:zone.id,kind:'arc',frame:{ox,oz,th:0,y0:0},ring:zone.ring,a0,a1,rows,stairs,solidBelow:true,fit:{outer:fit.r,inner:fitInner.r},depth:fit.r-fitInner.r};
  for(let i=0;i<=n;i++){const at=a0+.025+(a1-a0-.05)*i/n,w=.7/fitInner.r;
    // The surveyed inner edge is polygonal, not a perfect fitted circle.
    // Every aisle starts at its own real entrance, without a floating first step.
    const entrance=intervals(t,at)?.[0]??r0;
    stairs.push({a0:at-w,a1:at+w,rows:stairRows(rows,'r0','r1',entrance)});
  }
  return t;
}
export const terraces=STAND_ZONES.map(z=>['W','E'].includes(z.id)?straight(z):arc(z));
// Same rectangle as build(): roofZ=back-depth*.36, half=depth*.73/2;
// box centre top-.45, height .22, and the underside quad at top-.56.
export const camSlabs=terraces.filter(t=>t.id==='W').map(t=>{
  const back=t.rows.at(-1).d1,top=t.rows.at(-1).y+3.1;
  return {id:'W_roof',ring:[[-t.length/2,back-t.depth*.725],[t.length/2,back-t.depth*.725],
    [t.length/2,back+t.depth*.005],[-t.length/2,back+t.depth*.005]].map(p=>point(t,...p)),y0:top-.56,y1:top-.34};
});
function intervals(t,at) {
  const hits=[],P=t.ring.map(p=>local(t.frame,p));
  if(t.kind==='straight'){
    for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i];if((a[1]>at)!==(b[1]>at))hits.push(a[0]+(b[0]-a[0])*(at-a[1])/(b[1]-a[1]));}
  }else{
    const ux=Math.cos(at),uz=Math.sin(at);
    for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[j],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],det=ux*dz-uz*dx;if(Math.abs(det)<1e-10)continue;
      const r=(a[0]*dz-a[1]*dx)/det,s=(a[0]*uz-a[1]*ux)/det;if(r>=0&&s>=-1e-8&&s<=1+1e-8)hits.push(r);}
  }
  hits.sort((a,b)=>a-b);return hits.length>1?[hits[0],hits.at(-1)]:null;
}
function spans(t) {
  const lo=t.kind==='straight'?t.u0:t.a0,hi=t.kind==='straight'?t.u1:t.a1;
  let start=lo;const out=[];
  for(const s of t.stairs){const a=Math.max(lo,s.u0??s.a0),b=Math.min(hi,s.u1??s.a1);if(a>start)out.push([start,a]);start=b;}
  if(start<hi)out.push([start,hi]);return out;
}
function arcAt(t,a,r){return point(t,Math.cos(a)*r,Math.sin(a)*r);}
function seatRows() {
  const out=[];
  for(const t of terraces)for(const row of t.rows){
    if(row.aisle)continue;
    const d=t.kind==='straight'?(row.d0+row.d1)/2:(row.r0+row.r1)/2;
    if((row.d1??row.r1)-(row.d0??row.r0)<.7)continue;
    for(const [lo,hi]of spans(t)){
      if(t.kind==='straight'){
        const bounds=intervals(t,d);if(!bounds)continue;
        const u0=Math.max(lo,bounds[0])+.4,u1=Math.min(hi,bounds[1])-.4;if(u1-u0<.5)continue;
        const a=point(t,u0,d),b=point(t,u1,d),mid=a.map((v,i)=>(v+b[i])/2);
        out.push({stand:t.id,a,b,y:row.y,yaw:Math.atan2(PITCH[0]-mid[0],PITCH[1]-mid[1]),pitch:.5});
      }else{
        const a0=lo+.4/d,a1=hi-.4/d,n=Math.ceil((a1-a0)*d/4);
        for(let i=0;i<n;i++){
          const x=a0+(a1-a0)*i/n,z=a0+(a1-a0)*(i+1)/n,m=(x+z)/2;
          if([x,m,z].some(a=>{const b=intervals(t,a);return !b||d-b[0]<.4||b[1]-d<.4;}))continue;
          const a=arcAt(t,x,d),b=arcAt(t,z,d),mid=a.map((v,i)=>(v+b[i])/2);
          out.push({stand:t.id,a,b,y:row.y,yaw:Math.atan2(PITCH[0]-mid[0],PITCH[1]-mid[1]),pitch:.5});
        }
      }
    }
  }
  return out;
}
// Reject an entire short arc segment if the polygonal survey clips a seat.
// Dense samples also cover the descriptor endpoints used by LTSTADb.
function seatClear(row){
 const t=terraces.find(t=>t.id===row.stand),dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],n=Math.ceil(Math.hypot(dx,dz)/.125);
 for(let k=0;k<=n;k++){const x=row.a[0]+dx*k/n,z=row.a[1]+dz*k/n;
  for(let i=0,j=t.ring.length-1;i<t.ring.length;j=i++){const a=t.ring[j],b=t.ring[i],u=b[0]-a[0],v=b[1]-a[1],f=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)));if(Math.hypot(x-a[0]-f*u,z-a[1]-f*v)<.38)return false;}
 }return true;
}
export const seats=seatRows().filter(seatClear);
const LT=(t,off)=>[478+.7586*t+.6518*off,624+.6518*t-.7586*off];
const th=Math.atan2(-.6518,.7586);
// Exact DL12 coordinates after cell reconciliation, measured before the hook
// on pinned BASE. Keep original coordinates for the unshifted seeded fixture.
export const relocatedLegacyCircles=[
 [613.4450447926481,705.7931399725228,10],
 [620.2316626346521,727.0392640294792,1.6],
 [639.9521352156855,743.9833769062488,1.6],
 [615.6807843467215,723.12908413484,1.1],
 [644.5030135036162,747.8935568008881,1.1],
];
export const suppress={names:['dl_svd_khandai150','dl_svd_khandai240','dl_svd_cong'],circles:[...[150,240].flatMap(t=>{
 const[x,z]=LT(t+27,26);return [-18,0,18].map(d=>[x+d*Math.cos(th),z-d*Math.sin(th),10]);
}),...[-13,13,-19,19].map(d=>{const[x,z]=LT(188,9);return [x+d*Math.cos(th),z-d*Math.sin(th),Math.abs(d)===13?1.6:1.1];}),...relocatedLegacyCircles]};
let seatMaterial,railMaterial,concreteMaterial,lampMaterial,roofMaterial;
function materials(k) {
  if(!seatMaterial){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=768;
  const c=canvas.getContext('2d');
  // Three saturated palette rows share one draw call. U still repeats every
  // four buckets; V stays inside its palette row, including the emissive map.
  for(let band=0;band<3;band++){
    c.save();c.translate(0,band*128);c.scale(4,1);c.fillStyle=SEAT_COLORS[band];c.fillRect(0,0,256,128);
    for(let i=0;i<4;i++){
      const x=i*64;c.fillStyle='rgba(0,0,0,.16)';c.fillRect(x+6,18,53,99);
      c.fillStyle=SEAT_COLORS[band];c.fillRect(x+8,8,48,98);
      c.fillStyle='rgba(0,0,0,.10)';c.fillRect(x+13,23,38,67);
      c.fillStyle='rgba(255,255,255,.24)';c.fillRect(x+11,11,42,7);
      c.fillStyle='rgba(0,0,0,.20)';c.fillRect(x+20,94,24,6);
    }
    c.restore();
  }
  c.fillStyle='#e65a79';c.fillRect(0,384,1024,384);c.fillStyle='#fff6e9';c.textAlign='center';c.textBaseline='middle';c.font='700 164px \"Be Vietnam Pro\", sans-serif';c.fillText(LACH_TRAY_SEATS.vi,512,580,970);
  const tex=new k.THREE.CanvasTexture(canvas);tex.wrapS=k.THREE.RepeatWrapping;tex.colorSpace=k.THREE.SRGBColorSpace;
  seatMaterial=new k.THREE.MeshLambertMaterial({map:tex,vertexColors:true,emissiveMap:tex,emissive:0x585858,emissiveIntensity:0,side:k.THREE.DoubleSide});
  concreteMaterial=kitMaterial('stucco').clone();
  const edge=document.createElement('canvas');edge.width=16;edge.height=128;
  const e=edge.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,16,128);
  e.fillStyle='#d3e6f1';e.fillRect(0,123,16,5);
  const et=new k.THREE.CanvasTexture(edge);et.wrapS=et.wrapT=k.THREE.RepeatWrapping;et.colorSpace=k.THREE.SRGBColorSpace;
  concreteMaterial.emissiveMap=et;concreteMaterial.emissive.setHex(0xbec4cc);concreteMaterial.emissiveIntensity=0;
  // Reuse the stadium's existing flat bucket for a faint roof/mast night fill.
  // A local clone keeps the shared kit material and the draw-call count intact.
  roofMaterial=kitMaterial('flat').clone();roofMaterial.emissive.setHex(0x36414d);roofMaterial.emissiveIntensity=0;
  railMaterial=makeLachTrayMaterials(k).atlas;
  const glow=document.createElement('canvas');glow.width=128;glow.height=256;
  const g=glow.getContext('2d');g.clearRect(0,0,128,256);
  // Upper atlas half: lamp array alpha card. Lower half: a soft glow sprite,
  // emitted on crossed cards so it is visible from both sides of the bowl.
  g.fillStyle='#e8f4ff';for(let y=14;y<116;y+=26)for(let x=8;x<120;x+=28)g.fillRect(x,y,20,15);
  const halo=g.createRadialGradient(64,192,2,64,192,62);halo.addColorStop(0,'rgba(208,233,255,.48)');halo.addColorStop(.25,'rgba(163,208,255,.16)');halo.addColorStop(1,'rgba(163,208,255,0)');g.fillStyle=halo;g.fillRect(0,128,128,128);
  const gt=new k.THREE.CanvasTexture(glow);gt.colorSpace=k.THREE.SRGBColorSpace;
  lampMaterial=new k.THREE.MeshLambertMaterial({map:gt,emissiveMap:gt,color:0x000000,emissive:0xe0efff,emissiveIntensity:0,transparent:true,blending:k.THREE.AdditiveBlending,depthWrite:false,side:k.THREE.DoubleSide,fog:false,toneMapped:false,forceSinglePass:true});
  }
  // Standard material properties and this existing night registration survive
  // worker/IndexedDB serialization; no clock hook or custom shader is needed.
  for(const m of [seatMaterial,concreteMaterial,lampMaterial,roofMaterial])if(k.world.facadeMats&&!k.world.facadeMats.includes(m))k.world.facadeMats.push(m);
}
function clipRect(P,u0,u1,d0,d1){
 let R=P;
 for(const[axis,bound,sign]of [[0,u0,1],[0,u1,-1],[1,d0,1],[1,d1,-1]]){
  const Q=[];for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[j],b=R[i],ia=(a[axis]-bound)*sign>=-1e-9,ib=(b[axis]-bound)*sign>=-1e-9;
   if(ia!==ib){const f=(bound-a[axis])/(b[axis]-a[axis]);Q.push(a.map((v,k)=>v+(b[k]-v)*f));}if(ib)Q.push(b);
  }R=Q;if(!R.length)break;
 }return R;
}
function build(k) {
  k.frame(0,0,0,0);materials(k);const B=k.builder({aliases:{stucco:'stadium_concrete'}});
  B.use('stadium_concrete',concreteMaterial,{raw:false,tile:4});
  B.use('flat',roofMaterial,{raw:false});
  const exteriorMaterials=makeLachTrayMaterials(k);
  const facadeParts=[];
  const palette=(t,at)=>Math.max(0,Math.min(2,Math.floor((at-(t.u0??t.a0))/((t.u1??t.a1)-(t.u0??t.a0))*3)));
  const uv=(len,band=0)=>[[0,.5+(2-band)/6],[len/SEAT_TEXTURE_SPAN,.5+(2-band)/6],[len/SEAT_TEXTURE_SPAN,.5+(3-band)/6],[0,.5+(3-band)/6]];
  const letterUv=(t,p,y)=>{const q=local(t.frame,p);return [(t.u1-q[0])/(t.u1-t.u0),Math.max(.005,Math.min(.495,(y===undefined?(q[1]-3)/13:(y-3.2)/8.2)*.5))];};
  function surface(t,a,b,d0,d1,y,previous,paint=false) {
    let Q,clipped;
    if(t.kind==='straight'){
      clipped=clipRect(t.ring.map(p=>local(t.frame,p)),a,b,d0,d1);if(clipped.length<3)return;
      Q=[];
    }else{
      const x=intervals(t,a),z=intervals(t,b);if(!x||!z)return;
      const l0=Math.max(d0,x[0]+.002),h0=Math.min(d1,x[1]-.002),l1=Math.max(d0,z[0]+.002),h1=Math.min(d1,z[1]-.002);
      if(h0<=l0||h1<=l1)return;Q=[arcAt(t,a,l0),arcAt(t,b,l1),arcAt(t,b,h1),arcAt(t,a,h0)];
    }
    const band=palette(t,(a+b)/2);
    if(paint)B.use('stadium_seats',seatMaterial).color(0xffffff);else B.mat('stucco').color(0xc2bcae);
    const topBuffer=B._buf(),begin=topBuffer.p.length;
    const pts=Q.map(([x,z])=>[x,y,z]);
    // World X/Z winding differs for the two fitted end arcs.
    if(t.kind==='straight'){
      B.flatPoly(clipped.map(p=>point(t,...p)),y);
    }
    else B.quad(...pts);
    for(let i=begin;i<topBuffer.p.length;i+=3){
      const p=local(t.frame,[topBuffer.p[i],topBuffer.p[i+2]]),v=i/3*2,d=t.kind==='straight'?p[1]:Math.hypot(...p);
      topBuffer.u[v]=(t.kind==='straight'?p[0]-a:angle(Math.atan2(p[1],p[0]),a)*d)/SEAT_TEXTURE_SPAN;
      const depth=Math.max(0,Math.min(1,(d-d0)/(d1-d0)));
      topBuffer.u[v+1]=paint?.5+(2-band+.01+depth*.98)/6:.01+depth*.98;
      if(paint&&t.id==='E'){const q=letterUv(t,[topBuffer.p[i],topBuffer.p[i+2]],topBuffer.p[i+1]);topBuffer.u[v]=q[0];topBuffer.u[v+1]=q[1];}
    }
    if(paint)B.use('stadium_seats',seatMaterial).color(0xffffff);else B.mat('stucco').color(0xaba79d);
    const riserUv=(A,C)=>t.id==='E'?[letterUv(t,A,y),letterUv(t,C,y),letterUv(t,C,previous),letterUv(t,A,previous)]:uv(Math.hypot(C[0]-A[0],C[1]-A[1]),band);
    if(t.kind==='straight')for(let i=0;i<clipped.length;i++){
      const p=clipped[i],q=clipped[(i+1)%clipped.length];
      // A clipped corner may begin behind d0. Only its real front edge gets a
      // riser; an inverted rectangle here would otherwise bridge an aisle.
      if(Math.abs(p[1]-d0)>1e-7||Math.abs(q[1]-d0)>1e-7||Math.abs(p[0]-q[0])<1e-7)continue;
      const A=point(t,...(p[0]<q[0]?p:q)),C=point(t,...(p[0]<q[0]?q:p));B.quad([A[0],y,A[1]],[C[0],y,C[1]],[C[0],previous,C[1]],[A[0],previous,A[1]],paint?riserUv(A,C):undefined);
    }
    else B.quad([Q[0][0],previous,Q[0][1]],[Q[1][0],previous,Q[1][1]],pts[1],pts[0],paint?riserUv(Q[0],Q[1]):undefined);
  }
  for(const t of terraces){
    k.terrace(t);const cuts=spans(t);
    for(let j=0;j<t.rows.length;j++){
      const r=t.rows[j],d0=r.d0??r.r0,d1=r.d1??r.r1,prev=j?t.rows[j-1].y:TRACK_Y;
      for(const[a,b]of cuts){const n=t.kind==='arc'?Math.ceil((b-a)*(d0+d1)/2/(k.hi?8:20)):1;
        for(let i=0;i<n;i++)surface(t,a+(b-a)*i/n,a+(b-a)*(i+1)/n,d0,d1,r.y,prev,!k.hi&&!r.aisle&&t.kind==='straight');
      }
    }
    for(const s of t.stairs){
      if(k.hi)for(let i=0;i<s.rows.length;i++){const r=s.rows[i];surface(t,s.u0??s.a0,s.u1??s.a1,r.d0??r.r0,r.d1??r.r1,r.y,i?s.rows[i-1].y:TRACK_Y);}
      else {
        // T1 keeps the stepped bowl; narrow aisle flights use textured slopes.
        // Collision retains every .20 m step from the same declarative plan.
        // T1 uses one continuous textured aisle slope. All collision treads
        // and step heights remain in the byte-frozen terrace descriptors.
        const groups=[{d0:t.rows[0].d0,d1:t.rows.at(-1).d1,r0:t.rows[0].r0,r1:t.rows.at(-1).r1}];
        for(const r of groups){const lo=r.d0??r.r0,hi=r.d1??r.r1,rows=s.rows.filter(q=>(q.d0??q.r0)>=lo-1e-7&&(q.d0??q.r0)<hi-1e-7);if(!rows.length)continue;
          const a=s.u0??s.a0,b=s.u1??s.a1;let q;
          if(t.kind==='straight'){const P=clipRect(t.ring.map(p=>local(t.frame,p)),a,b,lo,hi);if(P.length<3)continue;q=P.map(p=>point(t,...p));}
          else {const A=intervals(t,a),C=intervals(t,b);if(!A||!C||Math.max(lo,A[0])>=Math.min(hi,A[1])||Math.max(lo,C[0])>=Math.min(hi,C[1]))continue;q=[arcAt(t,a,Math.max(lo,A[0])),arcAt(t,b,Math.max(lo,C[0])),arcAt(t,b,Math.min(hi,C[1])),arcAt(t,a,Math.min(hi,A[1]))];}
          const h0=rows[0].y,h1=rows.at(-1).y;B.mat('stucco').color(0xc2bcae);const p=q.map(([x,z])=>{const p=local(t.frame,[x,z]),d=t.kind==='straight'?p[1]:Math.hypot(...p);return [x,h0+(h1-h0)*Math.max(0,Math.min(1,(d-lo)/(hi-lo))),z];});B.poly(t.kind==='straight'?p.reverse():p);
        }
      }
    }
    // Back/side/front walls follow the OSM boundary and each entrance cut.
    // Sampling the staircase height keeps the ground-level aisle mouth open.
    const P=t.ring.map(p=>local(t.frame,p));
    for(let i=0;i<P.length;i++){
      const a=P[i],b=P[(i+1)%P.length],splits=[0,1];
      if(t.kind==='straight'&&Math.abs(b[0]-a[0])>1e-8)for(const stair of t.stairs)for(const u of [stair.u0,stair.u1]){const f=(u-a[0])/(b[0]-a[0]);if(f>0&&f<1)splits.push(f);}
      if(t.kind==='arc')for(const stair of t.stairs)for(const at of [stair.a0,stair.a1]){
        const ux=Math.cos(at),uz=Math.sin(at),dx=b[0]-a[0],dz=b[1]-a[1],det=ux*dz-uz*dx;
        if(Math.abs(det)<1e-9)continue;
        const f=(a[0]*uz-a[1]*ux)/det,r=(a[0]*dz-a[1]*dx)/det;
        if(f>0&&f<1&&r>=0)splits.push(f);
      }
      splits.sort((a,b)=>a-b);
      for(let j=1;j<splits.length;j++){
        const p=a.map((v,k)=>v+(b[k]-v)*splits[j-1]),q=a.map((v,k)=>v+(b[k]-v)*splits[j]),m=p.map((v,k)=>(v+q[k])/2);
        const u=t.kind==='straight'?m[0]:angle(Math.atan2(m[1],m[0]),(t.a0+t.a1)/2);
        const stair=t.stairs.find(s=>u>=(s.u0??s.a0)&&u<=(s.u1??s.a1)),rows=stair?.rows||t.rows;
        // A long aisle side wall must start at its entrance height, rather
        // than using its midpoint's much higher stair tread for the whole face.
        const height=p=>{const d=t.kind==='straight'?p[1]:Math.hypot(...p);return (rows.find(r=>d>=(r.d0??r.r0)&&d<=(r.d1??r.r1))||(d<(rows[0].d0??rows[0].r0)?rows[0]:rows.at(-1))).y;};
        const A=point(t,...p),C=point(t,...q);
        // Rear recesses are visual only. The frozen solid-below collision
        // remains authoritative; the portico lies outside that footprint.
        const worldMid=[(A[0]+C[0])/2,(A[1]+C[1])/2],along=(worldMid[0]-478)*.7586+(worldMid[1]-624)*.6518;
        const mouth=t.id==='W'&&m[1]>t.depth*.7&&[164,188,200,224,248].some(u=>Math.abs(u-along)<5);
        const rear=t.id==='W'&&m[1]>t.depth*.7;
        const bottom=mouth?TRACK_Y+3.4:TRACK_Y;
        // Pale backing sits behind the exterior glazing. Retain the wall mass
        // and entrance cuts; exposing the bowl here would erase the facade.
        const shift=rear?1.5:0,aa=[A[0]+.6518*shift,A[1]-.7586*shift],cc=[C[0]+.6518*shift,C[1]-.7586*shift];
        const from=rear?(B.mat('flat')._buf().i.length):0;
        (rear?B.mat('flat').color(exteriorPalette.wall):B.mat('stucco').color(0xb5b0a5)).quad([aa[0],bottom,aa[1]],[cc[0],bottom,cc[1]],[cc[0],height(q),cc[1]],[aa[0],height(p),aa[1]]);
        if(rear)facadeParts.push({id:'facade.backing.'+facadeParts.length,ranges:[{key:'flat|core',from,to:B._buf().i.length}]});
      }
    }
    if(t.id==='W'){
      const back=t.rows.at(-1).d1,top=t.rows.at(-1).y+3.1;
      B.push().translate(t.frame.ox,0,t.frame.oz).rotateY(t.frame.th);
      const roofZ=back-t.depth*.36,roofHalf=t.depth*.73/2;
      B.mat('flat').color(0xb42e25).box(0,top-.45,roofZ,t.length,.22,t.depth*.73,{skip:['bottom']});
      B.color(0xf5f7fb).quad([-t.length/2,top-.56,roofZ-roofHalf],[t.length/2,top-.56,roofZ-roofHalf],[t.length/2,top-.56,roofZ+roofHalf],[-t.length/2,top-.56,roofZ+roofHalf]);
      for(let u=t.u0+3;u<t.u1-2;u+=16){
        // Vertical roof posts must not repeat the tread-edge emission mask.
        const from=B.mat('flat')._buf().i.length;
        B.color(exteriorPalette.wall).box(u,(TRACK_Y+top)/2,back-.35,.38,top-TRACK_Y,.38,{skip:['bottom']});
        facadeParts.push({id:'roof.column.'+facadeParts.filter(p=>p.id.startsWith('roof.column.')).length,ranges:[{key:'flat|core',from,to:B._buf().i.length}]});
        const ring=[[u-.2,back-.55],[u+.2,back-.55],[u+.2,back-.15],[u-.2,back-.15]].map(p=>point(t,...p));k.solid(ring,top-TRACK_Y,{local:false});
        // Ribs below the opaque soffit remain visible from the pitch. The old
        // endpoints were above that plane, completely hidden by the roof.
        {B.mat('flat').color(exteriorPalette.recess).tube([[u,top-.85,back-.35],[u,top-.95,back-t.depth*.725]],.20,k.hi?4:3,{cap:k.hi});
          if(k.hi)B.tube([[u,top-1.15,back-.35],[u,top-.95,back-t.depth*.725]],.085,4);}
      }
      B.pop();
    }
    if(k.hi){
      // Front guard follows the polygonal track edge; leave every stair mouth open.
      for(const[a,b]of cuts){const n=t.kind==='arc'?Math.ceil((b-a)*t.fit.inner/8):1;for(let i=0;i<n;i++){
        const l=a+(b-a)*i/n,h=a+(b-a)*(i+1)/n,dl=t.kind==='arc'?(intervals(t,l)?.[0]??t.rows[0].r0)+.03:t.rows[0].d0+.03,dh=t.kind==='arc'?(intervals(t,h)?.[0]??t.rows[0].r0)+.03:t.rows[0].d0+.03;
        const A=t.kind==='arc'?arcAt(t,l,dl):point(t,l,dl),C=t.kind==='arc'?arcAt(t,h,dh):point(t,h,dh);
        const rowL=t.rows.find(r=>dl>=(r.d0??r.r0)&&dl<=(r.d1??r.r1))||t.rows[0],rowH=t.rows.find(r=>dh>=(r.d0??r.r0)&&dh<=(r.d1??r.r1))||t.rows[0];
        const length=Math.hypot(C[0]-A[0],C[1]-A[1]);B.use('stadium_rail',railMaterial).color(0xbac3c0).quad([A[0],rowL.y,A[1]],[C[0],rowH.y,C[1]],[C[0],rowH.y+1.05,C[1]],[A[0],rowL.y+1.05,A[1]],exteriorMaterials.uv('rail',length/2));
      }}
      const r=t.rows.at(-1),d=(r.d1??r.r1)-.08;
      for(const[a,b]of cuts){const n=t.kind==='arc'?Math.ceil((b-a)*d/6):1;for(let i=0;i<n;i++){
        const l=a+(b-a)*i/n,h=a+(b-a)*(i+1)/n,A=t.kind==='arc'?arcAt(t,l,d):point(t,l,d),C=t.kind==='arc'?arcAt(t,h,d):point(t,h,d);
        B.use('stadium_rail',railMaterial).color(0xc7cdca).quad([A[0],r.y,A[1]],[C[0],r.y,C[1]],[C[0],r.y+1.05,C[1]],[A[0],r.y+1.05,A[1]],exteriorMaterials.uv('rail',Math.hypot(C[0]-A[0],C[1]-A[1])/2));
      }}
    }
  }
  if(k.hi)for(const row of seats){
    const dx=row.b[0]-row.a[0],dz=row.b[1]-row.a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
    const mid=row.a.map((v,i)=>(v+row.b[i])/2),away=(mid[0]-PITCH[0])*nx+(mid[1]-PITCH[1])*nz>0?1:-1;
    const a=[row.a[0]+nx*away*.25,row.a[1]+nz*away*.25],b=[row.b[0]+nx*away*.25,row.b[1]+nz*away*.25];
    const t=terraces.find(t=>t.id===row.stand),p=local(t.frame,mid),at=t.kind==='straight'?p[0]:angle(Math.atan2(p[1],p[0]),(t.a0+t.a1)/2);
    const band=palette(t,at);
    const rowUv=t.id==='E'?[letterUv(t,a,row.y+.08),letterUv(t,b,row.y+.08),letterUv(t,b,row.y+.5),letterUv(t,a,row.y+.5)]:uv(len,band);
    B.use('stadium_seats',seatMaterial).color([1.18,1.18,1.18]);
    B.quad([a[0],row.y+.08,a[1]],[b[0],row.y+.08,b[1]],[b[0],row.y+.5,b[1]],[a[0],row.y+.5,a[1]],rowUv);
    const rearA=[a[0]+nx*away*.07,a[1]+nz*away*.07],rearB=[b[0]+nx*away*.07,b[1]+nz*away*.07];
    // A double-sided seat back replaces its hidden reverse face, releasing
    // real geometry for the exterior while preserving every seat descriptor.
    B.quad([rearA[0],row.y+.5,rearA[1]],[rearB[0],row.y+.5,rearB[1]],[b[0],row.y+.5,b[1]],[a[0],row.y+.5,a[1]],rowUv);
    B.color(0xffffff).quad([a[0],row.y+.12,a[1]],[b[0],row.y+.12,b[1]],[b[0]-nx*away*.32,row.y+.12,b[1]-nz*away*.32],[a[0]-nx*away*.32,row.y+.12,a[1]-nz*away*.32],rowUv);
  }
  // Four estimated lighting masts at the rear corners; no walking/collision
  // descriptors change. The additive lamp/glow bucket contributes zero by day.
  for(const t of terraces.filter(t=>t.kind==='straight'))for(const u of [t.u0+5,t.u1-5]){
    const [x,z]=point(t,u,t.rows.at(-1).d1-1.3),height=26;
    B.mat('flat').color(0xc7cfd2).cyl(x,z,TRACK_Y,height,.30,.17,4);
    B.push().translate(x,height,z).rotateY(t.frame.th);
    B.mat('flat').color(0xaab7bf).box(0,0,0,3.8,1.8,.5,{skip:['nz']}); // lamp atlas supplies this face
    B.use('stadium_lamps',lampMaterial).color(0xffffff);
    B.quad([-1.8,-.8,-.26],[1.8,-.8,-.26],[1.8,.8,-.26],[-1.8,.8,-.26],[[0,.5],[1,.5],[1,1],[0,1]]);
    for(const ry of [0,Math.PI/2]){
      B.push().rotateY(ry).quad([-5,-5,-.28],[5,-5,-.28],[5,5,-.28],[-5,5,-.28],[[0,0],[1,0],[1,.5],[0,.5]]).pop();
    }
    B.pop();
  }
  const exterior=buildLachTrayExterior(k,B,exteriorPlan(),exteriorMaterials);
  exterior.parts.push(...facadeParts);
  return {exterior,rows:Object.fromEntries(terraces.map(t=>[t.id,t.rows.filter(r=>!r.aisle).length])),terraces:terraces.length,seats:seats.length,heights:'ESTIMATES',trackY:TRACK_Y,arcFits:terraces.filter(t=>t.fit).map(t=>({stand:t.id,...t.fit}))};
}
export default {build,suppress,seats,zones:STAND_ZONES,camSlabs};
