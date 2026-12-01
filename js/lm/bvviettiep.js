// BV Hữu nghị Việt Tiệp, phố Nhà Thương. This is distinct from Cung Văn hóa at Lạch Tray.
// Footprints and the provisional 1–4 storey recipe are retained from the pinned legacy world.
// NYAf owns registration. Cars and trees remain with their original producers in world.js.
import * as THREE from 'three';
import { LM_POLY, LM_PARTS, LM_LOTS } from '../landmark_polys.js';
import { ROADS_DT } from '../mapdata.js';
import { facadeLine as XS_FL } from '../xsection.js';
import { obbOf as lmOBB } from './index.js';
import HOSPITAL_COPY from '../../content/v2/ui/hospital_labels.json' with { type: 'json' };
import { contentTable, contentText, uiUpper, uiPlain, drawUiText } from '../shared/ui_text.js';

const HOSPITAL_LABELS = contentTable(HOSPITAL_COPY, 'content/v2/ui/hospital_labels.json');

const NAMES=['lm_bvviettiep','lm_bvviettiep_far','lm_bvviettiep_wall','lm_bvviettiep_rail','lm_bvviettiep_sign','lm_bvviettiep_hedge'];
// Coordinates are evaluated only when installPlan requests the exact legacy circles.
export const suppress={masses:'all',names:NAMES,groups:o=>!o?.name?.startsWith('lmp_')&&NAMES.includes(o?.name),circles:()=>[[-988.8195328692666,551.367943737079,0.804],[-989.8089779449818,550.0409175722493,0.5],[-990.4305664169406,543.5828894079,0.804],[-990.8120743048543,545.1936195937038,0.5],[-1008.7772849474601,433.0052712509194,0.6],[-1009.83792870641,424.2694235635682,0.6],[-1009.6799278489301,432.2082544427994,0.4],[-1031.694976536886,638.3673983057511,0.7],[-1022.888139661234,636.5127759060003,0.7],[-1015.8777232672473,392.77654476754657,0.7]]};
const _lmIn=(x,z,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
const hash=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
const lmAt=(o,u,v)=>[o.cx+o.ux*u+o.vx*v,o.cz+o.uz*u+o.vz*v];
function lmOutN(P,a,b){const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;return _lmIn((a[0]+b[0])/2+nx*.05,(a[1]+b[1])/2+nz*.05,P)?[-nx,-nz]:[nx,nz];}
function lmShrink(P,d){let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1];}return P.map((b,i)=>{const a=P[(i+P.length-1)%P.length],c=P[(i+1)%P.length],n1=[-(b[1]-a[1]),b[0]-a[0]],n2=[-(c[1]-b[1]),c[0]-b[0]],l1=Math.hypot(...n1)||1,l2=Math.hypot(...n2)||1;let nx=n1[0]/l1+n2[0]/l2,nz=n1[1]/l1+n2[1]/l2;const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;const q=Math.max(.5,(n1[0]*nx+n1[1]*nz)/l1);return[b[0]+Math.sign(s)*nx*d/q,b[1]+Math.sign(s)*nz*d/q];});}
// Read the generated roads locally in both worker and fallback. Only clipping,
// fence and pier points are tested; no area raster or worker/main query retry.
// Per-way facadeLine includes the actual road and sidewalk widths, as in world.js.
function sampleRoads(P){
  if(P.length<3||P.length>256||P.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('hospital invalid road-test boundary');
  const x0=Math.min(...P.map(p=>p[0]))-12,x1=Math.max(...P.map(p=>p[0]))+12,
    z0=Math.min(...P.map(p=>p[1]))-12,z1=Math.max(...P.map(p=>p[1]))+12;
  const segments=[];
  for(const r of ROADS_DT){
    const w=XS_FL(r);
    for(let i=1;i<r.pts.length;i++){
      const [ax,az]=r.pts[i-1],[bx,bz]=r.pts[i];
      if(Math.max(ax,bx)+w<x0||Math.min(ax,bx)-w>x1||Math.max(az,bz)+w<z0||Math.min(az,bz)-w>z1)continue;
      const dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz;
      if(l2>0)segments.push([ax,az,dx,dz,l2,w*w]);
    }
  }
  if(!segments.length||segments.length>1024)throw Error('hospital local road data unavailable or excessive');
  const road={count:0,nonzero:0,clipOnRoad(x,z){
    if(++road.count>32768)throw Error('hospital local road probe limit (32768)');
    if(!Number.isFinite(x)||!Number.isFinite(z)||x<x0||x>x1||z<z0||z>z1)throw Error('hospital local road probe bounds');
    for(const [ax,az,dx,dz,l2,w2] of segments){
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2));
      if((x-ax-dx*t)**2+(z-az-dz*t)**2<=w2){road.nonzero++;return true;}
    }
    return false;
  }};
  // Fence/pier occupancy keeps the legacy half-metre sampling convention.
  road.onRoad=(x,z)=>road.clipOnRoad(Math.round(x*2)/2,Math.round(z*2)/2);
  return road;
}
function clipStreet(P,m,on){
  const n=P.length,off=Array(n).fill(0);let moved=false;
  for(let i=0;i<n;i++){
    const a=P[i],b=P[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)continue;
    const [nx,nz]=lmOutN(P,a,b),ns=Math.max(2,Math.ceil(L));let dMax=0;
    for(let j=0;j<=ns;j++){const t=.03+.94*j/ns,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if(!on(x,z))continue;
      let d=.5;while(d<=10&&on(x-nx*d,z-nz*d))d+=.5;
      // The crossing lies within this half-metre bracket. Its midpoint error
      // is at most .25 m, covered by both callers' .3/.4 m safety margins.
      if(d<=10&&d-.25>dMax)dMax=d-.25;}
    if(dMax>0){off[i]=dMax+m;moved=true;}
  }
  if(!moved)return P.map(p=>p.slice());
  const lines=P.map((a,i)=>{const b=P[(i+1)%n],[nx,nz]=lmOutN(P,a,b);return[a[0]-nx*off[i],a[1]-nz*off[i],b[0]-a[0],b[1]-a[1]];});
  return lines.map(([qx,qz,vx,vz],i)=>{const [px,pz,ux,uz]=lines[(i+n-1)%n],den=ux*vz-uz*vx;if(Math.abs(den)<1e-6*Math.hypot(ux,uz)*Math.hypot(vx,vz))return[qx,qz];const t=((qx-px)*vz-(qz-pz)*vx)/den;return[px+ux*t,pz+uz*t];});
}
const LM_STYLE={hospital:{storeyH:3.6,bayW:3.4},hospital_old:{storeyH:4.2,bayW:3.6}};
const ROOF={tile:0xa5533e,maroon:0x7a3a30,tin:0x6f7d86,conc:0xa9a59b};
function roofConcrete(id,lift=0){
  const c=new THREE.Color(ROOF.conc),hsl={};c.getHSL(hsl);
  return c.setHSL(hsl.h,hsl.s,hsl.l*(.94+.12*hash(id,29)+lift));
}
const materials=new Map();
function canvas(w,h){const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h;return c;}
function texture(w,h,draw,repeat=true){const c=canvas(w,h);draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
function facade(old,hi){
  const key=(old?'old':'modern')+(hi?'Hi':'Lo');if(materials.has(key))return materials.get(key);
  const W=hi?256:128,H=Math.round(W*(old?4.2/3.6:3.6/3.4));
  const draw=(g,w,h,em=false)=>{
    g.fillStyle=em?'#000':old?'#e8d6a6':'#ece7da';g.fillRect(0,0,w,h);
    if(!em){g.fillStyle=old?'#f6efdc':'#f7f4ec';g.fillRect(0,0,w,h*.07);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(0,h*.07,w,h*.02);}
    const ww=w*(old?.36:.6),x=(w-ww)/2,y=h*.2,wh=h*(old?.6:.5),f=old?'#f2ead2':'#d9d4c6';
    if(!em){g.fillStyle=f;g.fillRect(x-w*.047,y-w*.047,ww+w*.094,wh+w*.094);g.fillStyle='#f7f4ec';g.fillRect(x-w*.07,y-w*.094,ww+w*.14,w*.055);g.fillRect(x-w*.07,y+wh+w*.031,ww+w*.14,w*.039);}
    g.fillStyle=em?'#6a5530':old?'#33403f':'#3f5866';g.fillRect(x,y,ww,wh);
    if(!em&&old){g.fillStyle='#3f6a4e';g.fillRect(x-ww*.42-w*.047,y,ww*.4,wh);g.fillRect(x+ww+w*.047,y,ww*.4,wh);g.fillStyle='rgba(0,0,0,.25)';for(let v=y;v<y+wh;v+=h/28){g.fillRect(x-ww*.42-w*.047,v,ww*.4,h/100);g.fillRect(x+ww+w*.047,v,ww*.4,h/100);}}
    if(!em){g.fillStyle=f;g.fillRect(w/2-w*.012,y,w*.024,wh);g.fillRect(x,y+wh*.38,ww,w*.024);}
  };
  const map=texture(W,H,(...a)=>draw(...a));
  const emissiveMap=texture(160,Math.round(128*H/W),(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);const ew=w/5,eh=h/4;for(let i=0;i<5;i++)for(let j=0;j<4;j++)if(hash(i+7,j+3)<.55){g.save();g.translate(i*ew,j*eh);draw(g,ew,eh,true);g.restore();}});
  emissiveMap.repeat.set(1/5,1/4);
  const m=new THREE.MeshLambertMaterial({map,emissiveMap,emissive:0xffd9a0,emissiveIntensity:0});m.name='lm_bvvt_'+key;materials.set(key,m);return m;
}
function walls(B,R,y0,y1,style,local,k){
  const old=style==='hospital_old',S=LM_STYLE[style],m=facade(old,k.hi);
  // This is the existing context material queue, consumed by worker hydration/daynight.
  if(k.world.facadeMats&&!k.world.facadeMats.includes(m))k.world.facadeMats.push(m);
  B.lodTier('core').use(old?'oldFacade':'facade',m,{raw:true}).color(0xffffff);
  let tris=0;
  for(let i=0;i<R.length;i++){const a=R[i],b=R[(i+1)%R.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)continue;
    const [nx,nz]=lmOutN(R,a,b),f=(b[0]-a[0])*nz-(b[1]-a[1])*nx>0,p=f?a:b,q=f?b:a,nb=Math.max(1,Math.round(L/S.bayW)),v0=-.3/S.storeyH,v1=(y1-y0)/S.storeyH;
    B.quad(local([p[0],y0-.3,p[1]]),local([q[0],y0-.3,q[1]]),local([q[0],y1,q[1]]),local([p[0],y1,p[1]]),[[0,v0],[nb,v0],[nb,v1],[0,v1]]);
    tris+=2;
  }
  return tris;
}
function hip(G,B,o,u0,u1,v0,v1,y,{over=.7,pitch=.5,kind='tile'}={}){
  B.lodTier('core').mat('flat').color(ROOF[kind]);u0-=over;u1+=over;v0-=over;v1+=over;
  const lu=u1-u0,lv=v1-v0,cu=(u0+u1)/2,cv=(v0+v1)/2,hs=Math.min(lu,lv)/2,yr=y+hs*Math.tan(pitch),at=(u,v,h)=>{const p=lmAt(o,u,v);return[p[0],h,p[1]];};
  const a=at(u0,v0,y),b=at(u1,v0,y),c=at(u1,v1,y),d=at(u0,v1,y),r0=lu>=lv?at(u0+hs,cv,yr):at(cu,v0+hs,yr),r1=lu>=lv?at(u1-hs,cv,yr):at(cu,v1-hs,yr);
  const up=p=>{const n=(p[1][2]-p[0][2])*(p[2][0]-p[0][0])-(p[1][0]-p[0][0])*(p[2][2]-p[0][2]);if(n<0)p.reverse();if(p.length===4)G.quad(...p);else G.tri(...p);};
  if(lu>=lv){up([a,b,r1,r0]);up([c,d,r0,r1]);up([d,a,r0]);up([b,c,r1]);}else{up([d,a,r0,r1]);up([b,c,r1,r0]);up([a,b,r0]);up([c,d,r1]);}
  // One permanent roof, with an underside; there is no second coplanar near roof.
  G.quad(a,b,c,d);
}
function hospitalSign(hi,world){
  const key=hi?'signHi':'signLo';if(materials.has(key)){const m=materials.get(key);if(world&&world.facadeMats&&!world.facadeMats.includes(m))world.facadeMats.push(m);return m;}
  const W=hi?1024:512,H=Math.round(W/5.8),map=texture(W,H,(g,w,h)=>{
    g.fillStyle='#1d4f91';g.fillRect(0,0,w,h);g.strokeStyle='#f4f6f8';g.lineWidth=w/205;g.strokeRect(w*.007,h*.04,w*.986,h*.92);
    for(const cx of [w*78/1024,w*(1-78/1024)]){g.fillStyle='#ffffff';g.fillRect(cx-w*54/1024,h/2-w*54/1024,w*108/1024,w*108/1024);g.fillStyle='#1f9a4a';g.fillRect(cx-w*12/1024,h/2-w*40/1024,w*24/1024,w*80/1024);g.fillRect(cx-w*40/1024,h/2-w*12/1024,w*80/1024,w*24/1024);}
    // The physical hospital lettering stays Vietnamese in either language session.
    const text=uiUpper(contentText(HOSPITAL_LABELS, 'title', 'vi'));let size=w*76/1024;const font=()=>{g.font=`bold ${size}px Arial, sans-serif`;};font();while(g.measureText(uiPlain(text)).width>w*(1-300/1024)&&size>w*30/1024){size-=w/512;font();}g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';drawUiText(g,text,w/2,h/2+w*3/1024);
  },false),m=new THREE.MeshLambertMaterial({map,emissiveMap:map,emissive:0x5a5a5a,emissiveIntensity:0});m.name='lm_bvvt_sign';materials.set(key,m);if(world&&world.facadeMats)world.facadeMats.push(m);return m;
}
const FLOORS={1019670890:3,1390922496:2,1019670900:2,1019670901:2,1390922501:2,1019670899:2,1019670889:3,1019670898:3,1019670894:3,1019670895:4,241060812:4,1019670896:4,1019670892:4,1019670897:3,1390922497:1,1390922488:3,1390922489:3,1390922490:3,1390922492:2,1390922493:2,1390922494:2,1390922495:2,1390922498:3,1390922499:3,1390922500:3};
const OLD=new Set([1019670890,1390922496,1019670900,1019670901]);
const pendHeight=id=>(FLOORS[id]||2)*(OLD.has(id)?4.2:3.6);

export function build(k){
    const P = k.poly || LM_POLY.bvviettiep, K = 'bvviettiep';
    if (!P || !k.obb) throw new Error('bvviettiep needs its hospital site');
    const bb = P.reduce((a,[x,z]) => [Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],z),Math.max(a[3],z)], [Infinity,-Infinity,Infinity,-Infinity]);
    const ox=(bb[0]+bb[1])/2, oz=(bb[2]+bb[3])/2;
    k.frame(ox,oz,0,0);
    const B=k.builder({nearR:400}), road=sampleRoads(P), onRoad=road.onRoad;
    const lmBase=R=>k.baseAt(R), addCollider=(x,z,r)=>k.collider(x,z,r,{local:false});
    const local=p=>[p[0]-ox,p[1],p[2]-oz];
    let trisBlocks=0,trisExtra=0;
    const count=n=>{if(B.bk==='core')trisBlocks+=n;else trisExtra+=n;};
    const G={quad:(a,b,c,d,uv)=>{count(2);return B.quad(local(a),local(b),local(c),local(d),uv);},tri:(a,b,c)=>{count(1);return B.poly([local(a),local(b),local(c)]);}};
    const lmWalls=(G,R,y0,y1,style)=>{trisBlocks+=walls(B,R,y0,y1,style,local,k);};
    const lmFlatRoof=(G,R,y,id,kind)=>{B.lodTier('core').mat('flat').color(id?roofConcrete(id):ROOF[kind]);trisBlocks+=THREE.ShapeUtils.triangulateShape(R.map(([x,z])=>new THREE.Vector2(x,z)),[]).length;B.flatPoly(R.map(([x,z])=>[x-ox,z-oz]),y);};
    const lmHipRoof=(G,o,u0,u1,v0,v1,y,opt)=>hip(G,B,o,u0,u1,v0,v1,y,opt);
    const lmOffStreet=(R,m,onFn)=>clipStreet(R,m,onFn||road.clipOnRoad);
    const localPt=(x,z,u,v,th)=>[x+u*Math.cos(th)+v*Math.sin(th),z-u*Math.sin(th)+v*Math.cos(th)];
    const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9; let t = ((x - ax) * dx + (z - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - ax - dx * t, z - az - dz * t); };
    // phố chính p/s/t/r quanh khuôn viên: khoảng cách tới MÉP SAU VỈA HÈ (facadeLine RIÊNG từng phố — Nhà Thương 7,4 m, không phải 4,75 m theo cấp)
    const STRS = [];
    for (const r of ROADS_DT) {
      if (!'pstr'.includes(r.c)) continue;
      const back = XS_FL(r);
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
        if (Math.max(ax, bx) < -1230 || Math.min(ax, bx) > -900 || Math.max(az, bz) < 320 || Math.min(az, bz) > 720) continue;
        STRS.push([ax, az, bx, bz, back]);
      }
    }
    const streetD = (x, z) => { let d = 1e9; for (const s of STRS) d = Math.min(d, segD(x, z, s[0], s[1], s[2], s[3]) - s[4]); return d; };
    // khuôn viên lùi khỏi lòng + vỉa hè PHỐ CHÍNH (rào đứng ở mép sau vỉa hè); ngõ bỏ qua — đầu ngõ 934160145 gần vuông góc cạnh
    // Nhà Thương từng kéo cả cạnh lùi 8,3 m vào trong nhà (cổng chính lệch 5 m vào phòng thường trực, rào Nhà Thương mất)
    const Pos = lmOffStreet(P, 0.4, (x, z) => road.clipOnRoad(x, z) && streetD(x, z) < 0.6);
    const LOT = (LM_LOTS && LM_LOTS.bvviettiep && LM_LOTS.bvviettiep[0]) || null;   // bãi xe rợp cây phía bắc (OSM parking 241801953)
    const aAbs = (R) => { let s = 0; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
    const ringD = (x, z, R) => { let d = 1e9; for (let i = 0, j = R.length - 1; i < R.length; j = i++) d = Math.min(d, segD(x, z, R[j][0], R[j][1], R[i][0], R[i][1])); return _lmIn(x, z, R) ? -d : d; };
    // ---- (1) KHỐI NHÀ theo footprint OSM thật: f tầng × storeyH kiểu; roof 'tile'/'maroon'/'tin' = mái hông trên OBB (footprint gần chữ
    //      nhật) hoặc các hình chữ nhật con rects (chỉ số đỉnh OSM); không roof = mái bằng bê tông + lan can
    const SPEC = {
      1019670890: { f: 3, st: 'hospital_old', roof: 'maroon', pitch: 0.5 },   // Nhà A: khối vuông mái chóp ngói đỏ-nâu sẫm (vệ tinh)
      1390922496: { f: 2, st: 'hospital_old', roof: 'tile' },                 // dãy dài đông-tây 97 m mái ngói đỏ
      1019670900: { f: 2, st: 'hospital_old', roof: 'tile', rects: [[0, 1, 2, 7], [3, 4, 5, 6]] },   // Nhà M chữ T mái ngói đỏ lớn
      1019670901: { f: 2, st: 'hospital_old', roof: 'tile' },                 // Nhà E mái ngói đỏ
      1390922501: { f: 2, st: 'hospital', roof: 'tin', pitch: 0.14 },         // Căng tin — mái tôn xanh xám
      1019670899: { f: 2, st: 'hospital', roof: 'tin', pitch: 0.14 },         // Nhà N (liền căng tin) — mái tôn xanh xám
      1019670889: { f: 3 }, 1019670898: { f: 3 }, 1019670894: { f: 3 },      // Nhà B, C, I
      1019670895: { f: 4 }, 241060812: { f: 4 }, 1019670896: { f: 4 },       // Nhà H, D, khối dọc phía đông Nhà B
      1019670892: { f: 4 },                                                   // khối lớn góc Nhà Thương × Hai Bà Trưng
      1019670897: { f: 3 },
      1390922497: { f: 1 },                                                   // phòng thường trực 62 m² sát cổng chính
      1390922488: { f: 3 }, 1390922489: { f: 3 }, 1390922490: { f: 3 }, 1390922492: { f: 2 }, 1390922493: { f: 2 }, 1390922494: { f: 2 },
      1390922495: { f: 2 }, 1390922498: { f: 3 }, 1390922499: { f: 3 }, 1390922500: { f: 3 },
    };
    const parts = [],flatParts=[];
    for (const part of LM_PARTS.bvviettiep) {
      const sp = SPEC[part.id] || { f: 2 }, st = sp.st || 'hospital', H = sp.f * LM_STYLE[st].storeyH;
      // footprint OSM lấn lòng/vỉa hè game (phố Nhà Thương, ngõ nội bộ) → lùi cạnh; lùi hỏng (lật/teo) → giữ nguyên
      let ring = lmOffStreet(part.pts, 0.3);
      if (!(aAbs(ring) > 0.6 * aAbs(part.pts))) ring = part.pts.slice();
      const y0 = lmBase(ring);
      let rects = null;
      if (sp.roof) {
        if (sp.rects) rects = sp.rects.map((ix) => ix.map((i) => ring[i])).filter((q) => q.every(Boolean));
        else { const o = lmOBB(ring); if (aAbs(ring) >= 0.93 * 4 * o.hu * o.hv) rects = [ring]; }
      }
      if (rects && rects.length) {
        lmWalls(G, ring, y0, y0 + H, st);
        for (const q of rects) { const o = lmOBB(q); lmHipRoof(G, o, -o.hu, o.hu, -o.hv, o.hv, y0 + H, { kind: sp.roof, pitch: sp.pitch ?? 0.42, over: 0.7 }); }
      } else {
        lmWalls(G, ring, y0, y0 + H + 0.8, st); lmFlatRoof(G, ring, y0 + H, sp.roof?null:part.id, 'conc');
        if(!sp.roof&&aAbs(ring)>=400)flatParts.push({id:part.id,ring,y:y0+H,area:aAbs(ring)});
      }
      k.solid(ring, H, {local:false});
      parts.push(ring);
    }
    // Dispatch measurements: 2841/2471 triangles against NYAf's 2984/2595.
    // Spend only that tier's spare triangles; every face stays in core|flat.
    let roofHeadroom=k.hi?143:124;
    flatParts.sort((a,b)=>b.area-a.area||a.id-b.id);
    const roofTop=(q,y)=>{
      const p=q.map(([x,z])=>[x,y,z]);
      if((q[1][1]-q[0][1])*(q[2][0]-q[0][0])-(q[1][0]-q[0][0])*(q[2][1]-q[0][1])<0)p.reverse();
      G.quad(...p);
    };
    const largest=flatParts[0];
    if(largest){
      const {id,ring,y}=largest,o=lmOBB(ring);
      // A stable offset from the OBB centre, with bounded alternatives for a
      // concave footprint. Half-metre edge probes at 1.8 m clearance also keep
      // the intervening edge at least 1.5 m inside the actual clipped ring.
      for(let attempt=0;attempt<48;attempt++){
        const u=(hash(id,101+attempt*2)-.5)*o.hu*.9,v=(hash(id,102+attempt*2)-.5)*o.hv*.9;
        const q=[[-2.8,-2.2],[2.8,-2.2],[2.8,2.2],[-2.8,2.2]].map(([du,dv])=>lmAt(o,u+du,v+dv));
        const fits=q.every((a,i)=>{
          const b=q[(i+1)%q.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.5);
          for(let j=0;j<=n;j++)if(ringD(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,ring)>-1.8)return false;
          return true;
        });
        if(!fits)continue;
        const top=y+2.4+.8*hash(id,7);
        B.lodTier('core').mat('flat').color(roofConcrete(id,.07));
        for(let i=0;i<q.length;i++){
          const a=q[i],b=q[(i+1)%q.length],[nx,nz]=lmOutN(q,a,b),f=(b[0]-a[0])*nz-(b[1]-a[1])*nx>0,p=f?a:b,r=f?b:a;
          G.quad([p[0],y,p[1]],[r[0],y,r[1]],[r[0],top,r[1]],[p[0],top,p[1]]);
        }
        roofTop(q,top);roofHeadroom-=10;break;
      }
    }
    for(const {id,ring,y} of flatParts){
      const cost=ring.length*4;if(cost>roofHeadroom)continue;
      const inner=lmShrink(ring,.25);
      B.lodTier('core').mat('flat').color(roofConcrete(id,.10));
      for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length,a=ring[i],b=ring[j],[nx,nz]=lmOutN(ring,a,b),
          f=(b[0]-a[0])*nz-(b[1]-a[1])*nx>0,p=f?inner[j]:inner[i],q=f?inner[i]:inner[j];
        G.quad([p[0],y,p[1]],[q[0],y,q[1]],[q[0],y+.8,q[1]],[p[0],y+.8,p[1]]);
        roofTop([a,b,inner[j],inner[i]],y+.8);
      }
      roofHeadroom-=cost;
    }
    const nearPart = (x, z, r) => parts.some((R) => ringD(x, z, R) < r);
    const trisB=trisBlocks;
    // ---- (2) RÀO + CỔNG ----
    // mép khuôn viên nhìn ra phố p/s/t/r (≤ 8 m sau mép sau vỉa hè) → rào; ngõ cắt qua (mặt phố roadNet) / nhà sát mép / khe cổng → hở
    // điểm gần nhất trên vòng Pos: {x, z, u (dọc cạnh), n (pháp tuyến NGOÀI)}
    const onPos = (px, pz) => {
      let best = null;
      for (let i = 0; i < Pos.length; i++) {
        const a = Pos[i], b = Pos[(i + 1) % Pos.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; if (L2 < 0.04) continue;
        let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(px - x, pz - z);
        if (!best || d < best.d) { const L = Math.sqrt(L2), [nx, nz] = lmOutN(Pos, a, b); best = { d, x, z, ux: dx / L, uz: dz / L, nx, nz }; }
      }
      return best;
    };
    // 3 cổng (toạ độ từ OSM, đặt SẴN trên đường rào Pos — mép sau vỉa hè phố chính + 0,4 m): CHÍNH = khe 9,2 m giữa phòng thường
    // trực 1390922497 và khối 1019670892 trên Nhà Thương, đầu trục nội bộ way 934160145 (lọt lòng 7,2 m); BÃI XE = đầu way 1189133633
    // trên Nhà Thương; PHỤ = way 934160146 ra Hai Bà Trưng. Cạnh Nhà Thương thẳng của OSM lệch phố cong → rào lùi ~3 m sau vỉa hè ở đây.
    // "Cổng số 1" thật là cổng nào chưa xác nhận (không có pano trên Nhà Thương) — chủ dự án chụp ảnh rồi chỉnh.
    const GATES = [['main', -989.6, 547.7, 7.2], ['lot', -1009.0, 428.6, 8.0], ['south', -1027.3, 637.4, 8.0]]
      .map(([kind, x, z, w]) => ({ kind, w, ...onPos(x, z) }));
    // tự kiểm: cổng phải nằm trên mép khuôn viên gần điểm OSM (lệch > 1 m = vòng Pos hỏng → cổng chui vào nhà, như vòng sửa 1)
    for (const g of GATES) if (g.d > 1) console.warn('[lmproc] bvviettiep gate', g.kind, 'offset', g.d.toFixed(2), 'm from OSM anchor');
    const inGate = (x, z) => GATES.some((g) => { const a = (x - g.x) * g.ux + (z - g.z) * g.uz, b = (x - g.x) * g.nx + (z - g.z) * g.nz; return Math.abs(a) < g.w / 2 + 0.6 && Math.abs(b) < 3; });
    const LOTX = LOT ? lmShrink(LOT, -2.5) : null;      // bãi xe nở 2,5 m: mép bãi → bồn granite + bụi cắt xén thay rào sắt
    // All fence, gate, sign and hedge details use the shipped near band.
    B.lodTier('near');
    const vbox=(w,h,d,x,y,z,rot,hex)=>{trisExtra+=10;return B.lodTier('near').mat('flat').color(hex).box(x-ox,y,z-oz,w,h,d,{ry:rot,skip:['bottom']});};
    const CREAM=0xe9e2cf, WHITE=0xf6f3ea, GREEN=0x24452f, GRANITE=0x9c9a93, STEEL=0xb9bec2;
    const hedgeRuns=[];
    const railQuad=(ax,az,bx,bz,y0,y1)=>{
      const L=Math.hypot(bx-ax,bz-az);
      trisExtra+=2;
      B.lodTier('near').mat('cutout').color(GREEN).quad(local([ax,y0,az]),local([bx,y0,bz]),local([bx,y1,bz]),local([ax,y1,az]),[[0,0],[L/.6,0],[L/.6,1],[0,1]]);
    };
    let wallLen = 0, planterLen = 0;
    const piece = (ax, az, bx, bz, nx, nz, planter) => {
      const L = Math.hypot(bx - ax, bz - az); if (L < 1.2) return;
      const ux = (bx - ax) / L, uz = (bz - az) / L, rot = Math.atan2(-uz, ux);
      if (planter) {   // bồn cây bó đá granite cao 0,75 m, rộng 1,3 m (lùi vào trong) + hàng rào cây cắt xén trên bồn
        const cx = (ax + bx) / 2 - nx * 0.65, cz = (az + bz) / 2 - nz * 0.65, y0 = lmBase([[cx, cz]]);
        vbox(L, 0.75, 1.3, cx, y0 + 0.375, cz, rot, GRANITE);
        hedgeRuns.push([[ax - nx * 0.65, az - nz * 0.65], [bx - nx * 0.65, bz - nz * 0.65]]);
        const wr = [[ax, az], [bx, bz], [bx - nx * 1.3, bz - nz * 1.3], [ax - nx * 1.3, az - nz * 1.3]]; k.solid(wr,1.4,{local:false});
        planterLen += L; return;
      }
      // rào: chân tường kem 0,6 m + gờ trắng + song sắt sơn xanh lá đậm 1,45 m + tay vịn; trụ kem ≤ 3 m một trụ
      const cx = (ax + bx) / 2 - nx * 0.18, cz = (az + bz) / 2 - nz * 0.18, y0 = lmBase([[cx, cz]]);
      vbox(L, 0.6, 0.32, cx, y0 + 0.3, cz, rot, CREAM);
      vbox(L + 0.04, 0.08, 0.4, cx, y0 + 0.64, cz, rot, WHITE);
      vbox(L, 0.06, 0.07, cx, y0 + 2.12, cz, rot, GREEN);
      railQuad(ax - nx * 0.18, az - nz * 0.18, bx - nx * 0.18, bz - nz * 0.18, y0 + 0.68, y0 + 2.1);
      const np = Math.max(1, Math.ceil(L / 3));
      for (let k = 0; k <= np; k++) { const s = (L * k) / np, px = ax + ux * s - nx * 0.18, pz = az + uz * s - nz * 0.18; vbox(0.36, 2.3, 0.36, px, y0 + 1.15, pz, rot, CREAM); }
      const wr = [[ax, az], [bx, bz], [bx - nx * 0.36, bz - nz * 0.36], [ax - nx * 0.36, az - nz * 0.36]]; k.solid(wr,2.3,{local:false});
      wallLen += L;
    };
    for (let i = 0; i < Pos.length; i++) {
      const a = Pos[i], b = Pos[(i + 1) % Pos.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
      const [nx, nz] = lmOutN(Pos, a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, n = Math.max(1, Math.ceil(L / 0.5));
      let run = null;
      const flush = () => { if (run) piece(a[0] + ux * run.s0, a[1] + uz * run.s0, a[0] + ux * run.s1, a[1] + uz * run.s1, nx, nz, run.pl); run = null; };
      for (let k = 0; k <= n; k++) {
        const s = (L * k) / n, x = a[0] + ux * s, z = a[1] + uz * s, xi = x - nx * 0.3, zi = z - nz * 0.3;
        const ok = streetD(x, z) <= 8 && !onRoad(xi, zi) && !onRoad(x, z) && !nearPart(xi, zi, 0.9) && !inGate(x, z);
        const pl = ok && !!LOTX && _lmIn(xi, zi, LOTX);
        if (!ok || (run && run.pl !== pl)) flush();
        if (ok) { if (!run) run = { s0: s, s1: s, pl }; else run.s1 = s; }
      }
      flush();
    }
    // cổng: trụ, xà, biển tên, cánh xếp inox / barie; khung toạ độ cổng: a dọc rào (u), b ra phố (n)
    const gAt=(g,a,b)=>[g.x+g.ux*a+g.nx*b,g.z+g.uz*a+g.nz*b];
    const SR=5.8;
    const signPlane=(g,w,y,b)=>{
      const h=w/SR;
      B.lodTier('near').use('sign',hospitalSign(k.hi,k.world),{raw:true}).color(0xffffff);
      for(const side of [1,-1]){
        let a=gAt(g,-w/2,b*side), q=gAt(g,w/2,b*side);
        if((-g.uz*g.nx+g.ux*g.nz)*side<0)[a,q]=[q,a];
        G.quad([a[0],y-h/2,a[1]],[q[0],y-h/2,q[1]],[q[0],y+h/2,q[1]],[a[0],y+h/2,a[1]],[[0,0],[1,0],[1,1],[0,1]]);
      }
    };
    for (const g of GATES) {
      const rot = Math.atan2(-g.uz, g.ux), y0 = lmBase([[g.x, g.z]]), hw = g.w / 2;
      if (g.kind === 'main') {        // trụ kem 1,2 × 6 m, xà 1,7 m mang biển tên (lọt lòng 4,3 m cho xe cứu thương), cánh xếp inox mở sát trụ
        // khe cổng kẹp giữa 2 nhà OSM; ngõ trục (way 934160145) chạy SÁT phòng thường trực phía bắc → trụ 1,2 m rơi xuống mặt ngõ thì
        // thay bằng trụ MẢNH 0,8 m áp tường nhà (mép ngõ cách tường ~0,8 m); vẫn không chỗ thì bỏ trụ, xà gác vào tường
        const reach = (s) => { for (let a = 0.5; a < hw + 2.5; a += 0.1) { const [x, z] = gAt(g, s * a, -0.6); if (nearPart(x, z, 0.1)) return a; } return hw + 2.5; };
        const ends = [];
        for (const s of [-1, 1]) {
          const r = reach(s);
          let pa = Math.min(hw + 0.6, r - 0.65), pw = 1.2, [px, pz] = gAt(g, s * pa, 0);
          if (onRoad(px, pz) && r < hw + 2.5) { pa = r - 0.45; pw = 0.8; [px, pz] = gAt(g, s * pa, 0); }
          if (pa < 2 || onRoad(px, pz)) { ends.push(s * Math.min(r, hw + 1.2)); continue; }
          vbox(pw, 6.0, pw, px, y0 + 3.0, pz, rot, CREAM); vbox(pw + 0.25, 0.25, pw + 0.25, px, y0 + 6.12, pz, rot, WHITE); addCollider(px, pz, pw * 0.67);
          const [fx, fz] = gAt(g, s * (pa - 1.5), -0.7); if (!onRoad(fx, fz)) { vbox(1.8, 1.7, 0.45, fx, y0 + 0.85, fz, rot, STEEL); addCollider(fx, fz, 0.5); }
          ends.push(s * (pa + pw / 2));
        }
        g.pillars = ends;
        const lc = (ends[0] + ends[1]) / 2, lw = ends[1] - ends[0], [lx, lz] = gAt(g, lc, 0);
        vbox(lw, 1.7, 0.7, lx, y0 + 5.15, lz, rot, CREAM);
        signPlane({ ...g, x: lx, z: lz }, Math.min(lw - 0.6, 1.4 * SR), y0 + 5.15, 0.36);
      } else if (g.kind === 'south') {   // cổng phụ Hai Bà Trưng: trụ 1 × 4,4 m + xà mang biển nhỏ cùng chữ
        for (const s of [-1, 1]) { const [px, pz] = gAt(g, s * (hw + 0.5), 0); vbox(1.0, 4.4, 1.0, px, y0 + 2.2, pz, rot, CREAM); vbox(1.2, 0.2, 1.2, px, y0 + 4.5, pz, rot, WHITE); addCollider(px, pz, 0.7); }
        const [lx, lz] = gAt(g, 0, 0); vbox(g.w + 2, 1.0, 0.6, lx, y0 + 3.9, lz, rot, CREAM);
        signPlane(g, 0.82 * SR, y0 + 3.9, 0.31);
      } else {                          // cổng bãi xe: trụ thấp + barie sọc đỏ-trắng hạ ngang + hộp mô-tơ
        for (const s of [-1, 1]) { const [px, pz] = gAt(g, s * (hw + 0.4), 0); vbox(0.8, 2.6, 0.8, px, y0 + 1.3, pz, rot, CREAM); addCollider(px, pz, 0.6); }
        const [bx0, bz0] = gAt(g, -(hw - 0.5), -0.8); vbox(0.5, 1.0, 0.45, bx0, y0 + 0.5, bz0, rot, 0xd9d4c4); addCollider(bx0, bz0, 0.4);
        for (let k = 0; k < 7; k++) { const [ax2, az2] = gAt(g, -(hw - 0.9) + k + 0.5, -0.8); vbox(1.0, 0.09, 0.09, ax2, y0 + 0.95, az2, rot, k % 2 ? 0xf2f2ee : 0xc8302a); }
      }
    }
    // bảng tin dọc ĐỎ trên 2 cột đen ở mép bãi xe sát góc Nguyễn Đức Cảnh × Nhà Thương (pano_025 h180; KHÔNG chữ — kẻ dòng trắng)
    if (LOT) {
      const q = onPos(-1013.6, 392.5), th = Math.atan2(q.nx, q.nz), bx = q.x - q.nx * 2.2, bz = q.z - q.nz * 2.2, y0 = lmBase([[bx, bz]]);
      for (const s of [-0.55, 0.55]) { const [px, pz] = localPt(bx, bz, s, -0.05, th); vbox(0.08, 2.7, 0.08, px, y0 + 1.35, pz, th, 0x1c1c1c); }
      vbox(1.2, 1.6, 0.06, bx, y0 + 1.9, bz, th, 0xb3261e);
      for (let k = 0; k < 6; k++) { const [px, pz] = localPt(bx, bz, 0, 0.035, th); vbox(0.95, 0.035, 0.01, px, y0 + 1.35 + k * 0.2, pz, th, 0xf3efe6); }
      addCollider(bx, bz, 0.7);
    }
    // A continuous low-poly hedge preserves the planted strip without repeating legacy trees.
    for(const [a,b] of hedgeRuns){
      const L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.ceil(L/(k.hi?1.8:3.2)), th=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t, y=lmBase([[x,z]]);
        const jitter=hash(i+a[0],b[1])*.08;
        vbox(L/n+.015,.7+jitter,1,x,y+.74+(.7+jitter)/2,z,th,[0x4d7134,0x52773a,0x466b30][i%3]);
      }
    }
    return {blocks:parts.length,wallM:+wallLen.toFixed(1),planterM:+planterLen.toFixed(1),
      trisBlocks:trisB,trisExtra,nearR:400,
      gates:GATES.map(g=>[g.kind,+g.x.toFixed(1),+g.z.toFixed(1),+g.d.toFixed(2)]),
      gateLayout:GATES.map(g=>({...g})),mainBeam:(GATES[0].pillars||[]).map(v=>+v.toFixed(2)),
      parts:parts.map((ring,i)=>({id:LM_PARTS.bvviettiep[i].id,ring,h:pendHeight(LM_PARTS.bvviettiep[i].id)})),
      boundary:Pos,siteOBB:{cx:k.obb.cx,cz:k.obb.cz},
      roadData:'local-roads',roadSamples:road.count,roadNonzero:road.nonzero,
      trees:0,cars:0,retained:['bvvtLotCars','legacy trees','car and tree colliders'],heightsProvisional:true};
}

export default {build,suppress};
