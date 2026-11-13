// D9 7.6 / OQ7. Procedural landing, deliberately unregistered until the M2 hook.
// All dimensions not measured by D9 are design choices recorded in SOURCES.
import * as THREE from 'three';
import { material, rng } from './kit.js';
import { SITE, profileY, toWorld } from './ds_ben_nghieng_site.js';

export const NAME = Object.freeze({vi:'Bến Nghiêng',en:'Bến Nghiêng landing'});
// Uppercase rendering of NAME.vi, kept literal for the release sign analyser.
const TITLE = {vi:'BẾN NGHIÊNG',en:'BẾN NGHIÊNG'};
const DATE = {vi:'13/5/1955',en:'13/5/1955'};
const footprint = [[-10,-10],[70,-10],[70,10],[-10,10]].map(([s,l]) => Object.freeze(toWorld(s,l)));
export const TARGET = Object.freeze({key:'doson',title:NAME.vi,legacy:Object.freeze({}),site:Object.freeze(footprint)});
export const BUDGET = Object.freeze({3:8000,1:3000,calls:3});
let atlasMaterial, lampMaterial;

function materials(k) {
  if (!atlasMaterial) {
    const size=k.hi?1024:512, cv=document.createElement('canvas');cv.width=cv.height=size;
    const g=cv.getContext('2d'), r=rng(0x4d324c35), h=size/2;
    // Four original painted regions: concrete, wet algae, granite, title.
    for (const [x,y,base] of [[0,0,'#A39C8C'],[h,0,'#4E4A3E'],[0,h,'#4A4A48'],[h,h,'#4A4A48']]) {
      g.fillStyle=base;g.fillRect(x,y,h,h);
      for(let i=0;i<2400;i++) {
        g.fillStyle=i%3?'rgba(18,22,15,.10)':'rgba(239,233,211,.16)';
        g.fillRect(x+r()*h,y+r()*h,1+r()*size/600,1+r()*size/600);
      }
      // Title face stays clean polished granite: no stain layer behind the text.
      for(let i=0;i<(x===h&&y===h?0:14);i++) {
        g.fillStyle='rgba(32,35,24,.055)';g.beginPath();
        g.ellipse(x+r()*h,y+r()*h,h*(.03+r()*.08),h*(.02+r()*.05),r()*3,0,Math.PI*2);g.fill();
      }
    }
    // Low tiers retain the transverse anti-slip rhythm in the painted concrete.
    for(let i=0;i<8;i++) {g.fillStyle='rgba(42,42,32,.25)';g.fillRect(0,(i+.5)*h/8,h,Math.max(1,size/700));}
    g.strokeStyle='#b5ab8b';g.lineWidth=size*.002;g.strokeRect(h+h*.06,h+h*.04,h*.88,h*.92);
    g.fillStyle='#eee6ce';g.textAlign='center';g.textBaseline='alphabetic';
    let fs=Math.round(size*.040);const title=TITLE.vi;
    do {g.font=`700 ${fs}px "Be Vietnam Pro", sans-serif`;if(g.measureText(title).width<=h*.86)break;fs--;} while(fs>8);
    const m=g.measureText(title), asc=m.actualBoundingBoxAscent||fs, desc=m.actualBoundingBoxDescent||fs*.25;
    g.fillText(TITLE.vi,h*1.5,h*1.40+(asc-desc)/2);
    g.font=`700 ${Math.round(size*.033)}px "Be Vietnam Pro", sans-serif`;
    g.fillText(DATE.vi,h*1.5,h*1.65);
    const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=k.hi?8:4;
    atlasMaterial=new THREE.MeshLambertMaterial({vertexColors:true,map:t});atlasMaterial.name='lm_m2l5_atlas';
    // Kit night convention: facadeMats drives emissiveIntensity in daynight and
    // survives worker serialization/hydrateGeometry without custom shaders.
    lampMaterial=material('flat').clone();lampMaterial.name='lm_m2l5_night';
    lampMaterial.map=t;lampMaterial.emissiveMap=t;
    lampMaterial.emissive.set(0xffdfad);lampMaterial.emissiveIntensity=0;lampMaterial.color.set(0xffffff);
  }
  if(k.world.facadeMats&&!k.world.facadeMats.includes(lampMaterial))k.world.facadeMats.push(lampMaterial);
  return [atlasMaterial,lampMaterial];
}
const regionUV=(tile,u,v) => [((tile%2)*.5)+.012+u*.476,1-(Math.floor(tile/2)*.5+.012+(1-v)*.476)];
function clipped(P,below) {
  const out=[];
  for(let i=0;i<P.length;i++) {
    const a=P[i],b=P[(i+1)%P.length],ia=below?a[1]<=.6:a[1]>=.6,ib=below?b[1]<=.6:b[1]>=.6;
    if(ia)out.push(a);
    if(ia!==ib) {const t=(.6-a[1])/(b[1]-a[1]);out.push(a.map((v,j)=>v+(b[j]-v)*t));}
  }
  return out;
}
function face(B,P,tile=0) {
  // Concrete/algae is selected by world height, never by local footprint or LOD.
  if(tile===0&&P.some(p=>p[1]<.6)&&P.some(p=>p[1]>.6)) {
    face(B,clipped(P,true),1);face(B,clipped(P,false),0);return;
  }
  if(tile===0&&P.every(p=>p[1]<=.6))tile=1;
  const a=P[0],b=P[1],c=P[2];
  const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];
  const axes=Math.abs(n[1])>=Math.max(Math.abs(n[0]),Math.abs(n[2]))?[0,2]:Math.abs(n[0])>Math.abs(n[2])?[2,1]:[0,1];
  const min=axes.map(i=>Math.min(...P.map(p=>p[i]))),span=axes.map((i,j)=>Math.max(...P.map(p=>p[i]))-min[j]||1);
  B.poly(P,P.map(p=>regionUV(tile,(p[axes[0]]-min[0])/span[0],(p[axes[1]]-min[1])/span[1])));
}
function slab(B,x0,x1,s0,s1,y0,y1,depth,tile=0,ends=true) {
  const a=[x0,y0,s0],b=[x1,y0,s0],c=[x1,y1,s1],d=[x0,y1,s1];
  const low=p=>[p[0],p[1]-depth,p[2]];
  face(B,[d,c,b,a],tile);face(B,[low(a),low(b),low(c),low(d)],tile);
  face(B,[a,low(a),low(d),d],tile);face(B,[c,low(c),low(b),b],tile);
  if(ends){face(B,[b,low(b),low(a),a],tile);face(B,[d,low(d),low(c),c],tile);}
}
function box(B,x,y,s,w,h,d,tile=0) {slab(B,x-w/2,x+w/2,s-d/2,s+d/2,y+h/2,y+h/2,h,tile);}
function post(B,x,s,y0,y1,r,sides,tile=2) {
  const ring=Array.from({length:sides},(_,i)=>[x+r*Math.cos(i*Math.PI*2/sides),s+r*Math.sin(i*Math.PI*2/sides)]);
  for(let i=0;i<sides;i++) {const a=ring[i],b=ring[(i+1)%sides];face(B,[[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y0,b[1]]],tile);}
  face(B,ring.map(([x,z])=>[x,y1,z]).reverse(),tile);
  face(B,ring.map(([x,z])=>[x,y0,z]),tile);
}
function prism(B,P,y0,y1,tile=2) {
  // Clockwise from above in X/Z gives an upward top face after reversing.
  const area=P.reduce((v,a,i)=>{const b=P[(i+1)%P.length];return v+a[0]*b[1]-b[0]*a[1];},0);
  const Q=area>0?P:[...P].reverse();
  face(B,Q.map(([x,z])=>[x,y1,z]).reverse(),tile);face(B,Q.map(([x,z])=>[x,y0,z]),tile);
  for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length];face(B,[[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]],[b[0],y0,b[1]]],tile);}
}
const rect=(s0,s1,l0,l1)=>[[s0,l0],[s0,l1],[s1,l1],[s1,l0]].map(([s,l])=>toWorld(s,l));

export default {
  target:TARGET,budget:BUDGET,
  build(k) {
    const yaw=Math.atan2(SITE.axis[0],SITE.axis[1]);
    k.frame(SITE.backLine[0],SITE.backLine[1],yaw,0);
    const [atlas,night]=materials(k),B=k.builder();B.ao=false;B.use('m2l5_atlas',atlas).color(0xffffff);
    // The parapet is cut by M2 at the returned gap. Ignore its profile spike
    // until the descending 1:8 ramp first meets the dry sand + .15 m.
    let lo=3,hi=40;
    for(let i=0;i<48;i++){const s=(lo+hi)/2;if(4-s/8>profileY(s)+.15)lo=s;else hi=s;}
    const join=(lo+hi)/2,top=s=>s<=join?4-s/8:profileY(s)+.15;
    const breaks=[0,join,40,...SITE.profilePts.map(([s])=>s*SITE.profileScale).filter(s=>s>join&&s<40)];
    for(let s=4.8;s<40;s+=4.8)breaks.push(s);
    breaks.sort((a,b)=>a-b);
    const unique=[...new Set(breaks)];
    for(let i=1;i<unique.length;i++) {
      const a=unique[i-1],b=unique[i];slab(B,-3,3,a,b,top(a),top(b),.25,0,false);
      for(const [x0,x1] of [[-3,-2.75],[2.75,3]])slab(B,x0,x1,a,b,top(a)+.30,top(b)+.30,.30,0,false);
    }
    // Close only the exposed ramp ends, avoiding coincident interior end faces.
    for(const s of [0,40]) {
      let P=[[-3,top(s)-.25,s],[3,top(s)-.25,s],[3,top(s),s],[-3,top(s),s]];if(s===0)P.reverse();face(B,P);
      for(const [a,b] of [[-3,-2.75],[2.75,3]]){let P=[[a,top(s),s],[b,top(s),s],[b,top(s)+.3,s],[a,top(s)+.3,s]];if(s===0)P.reverse();face(B,P);}
    }
    // Filled ramp side webs meet the fitted beach; the .25 m slab stays above
    // them. They close the seawall cut without making a walk-blocking solid.
    const webBreaks=[...new Set([...unique,...SITE.profilePts.map(([s])=>s*SITE.profileScale).filter(s=>s>0&&s<40)])].sort((a,b)=>a-b);
    for(let i=1;i<webBreaks.length;i++) {
      const a=webBreaks[i-1],b=webBreaks[i],ta=top(a)-.25,tb=top(b)-.25;
      const ga=Math.min(ta,profileY(a)),gb=Math.min(tb,profileY(b));
      if(ta-ga<1e-8&&tb-gb<1e-8)continue;
      for(const x of [-3,3]) {
        let P=[[x,ga,a],[x,gb,b],[x,tb,b],[x,ta,a]];
        P=P.filter((p,i)=>!p.every((v,j)=>Math.abs(v-P[(i+1)%P.length][j])<1e-9));
        if(x>0)P.reverse();if(P.length>=3)face(B,P);
      }
    }
    if(k.hi)for(let s=.6;s<join-.02;s+=.6)slab(B,-2.75,2.75,s-.02,s+.02,top(s-.02)+.018,top(s+.02)+.018,.018);
    // Deck and beams stay aligned with the landing; three .15 m risers join it.
    slab(B,-2,2,40,65,1.6,1.6,.35);
    for(const x of [-1.85,1.85])box(B,x,1.10,52.5,.30,.30,25);
    for(let i=0;i<3;i++)box(B,0,(top(39.1+i*.3)+1.3+i*.15)/2,39.25+i*.3,3.2,1.3+i*.15-top(39.1+i*.3),.3);
    for(let s=40;s<=65;s+=5)for(const x of [-1.45,1.45]) {
      const h=.17,c=k.hi?.05:0;
      const P=c?[[x-h+c,s-h],[x+h-c,s-h],[x+h,s-h+c],[x+h,s+h-c],[x+h-c,s+h],[x-h+c,s+h],[x-h,s+h-c],[x-h,s-h+c]]:[[x-h,s-h],[x+h,s-h],[x+h,s+h],[x-h,s+h]];
      prism(B,P,-1.5,1.25,0);
    }
    const bollards=[];
    for(const s of [45,60])for(const x of [-1.6,1.6]) {
      post(B,x,s,1.6,2.10,.16,k.seg(12));box(B,x,2.12,s,.4,.06,.16,2);k.collider(x,s,.2);bollards.push(toWorld(s,x));
    }
    if(k.hi) {
      for(const s of [61.825,62.175])post(B,2.15,s,-.6,2.05,.035,k.seg(8));
      for(let y=-.45;y<=1.65;y+=.3)box(B,2.15,y,62,.06,.035,.35,2);
    }
    const l=SITE.side*5.5;
    box(B,l,4.1125,-6,3,.225,3,2);box(B,l,4.3375,-6,2.6,.225,2.6,2);
    const w=.6,d=.15,c=k.hi?.04:0;
    const P=c?[[l-w+c,-6-d],[l+w-c,-6-d],[l+w,-6-d+c],[l+w,-6+d-c],[l+w-c,-6+d],[l-w+c,-6+d],[l-w,-6+d-c],[l-w,-6-d+c]]:[[l-w,-6-d],[l+w,-6-d],[l+w,-6+d],[l-w,-6+d]];
    prism(B,P,4.45,k.hi?6.41:6.45,2);
    if(k.hi)box(B,l,6.43,-6,1.2,.04,.3,2);
    const panel=[[l-.55,4.56,-5.845],[l+.55,4.56,-5.845],[l+.55,6.30,-5.845],[l-.55,6.30,-5.845]];
    k.solid([[l-1.5,-7.5],[l+1.5,-7.5],[l+1.5,-4.5],[l-1.5,-4.5]],2.45);
    const lamps=[];
    for(const x of [-4,4]) {
      post(B,x,-1.5,4,10,.09,k.seg(12));box(B,x,9.85,-1.15,.12,.12,.7,2);
      box(B,x,9.96,-.9,.5,.08,.9,2);k.collider(x,-1.5,.15);lamps.push(toWorld(-1.5,x));
    }
    // A second kit-derived, worker-serializable material; no Light or animation.
    B.use('m2l5_night',night).color(0xffffff);
    // The same atlas gives a warm, readable title/plinth wash and diffusers.
    face(B,[[l-1.3,4.451,-4.7],[l+1.3,4.451,-4.7],[l+1.3,4.451,-7.3],[l-1.3,4.451,-7.3]],2);
    B.poly(panel,[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>regionUV(3,u,v)));
    for(const x of [-4,4])box(B,x,9.86,-.9,.44,.12,.82);
    for(const x of [l-.95,l+.95])box(B,x,4.47,-4.95,.16,.04,.28,2);
    return {layout:{anchor:SITE.anchor,axis:SITE.axis,backLine:SITE.backLine,side:SITE.side,
      ramp:{poly:rect(0,40,-3,3),size:[6,40]},jetty:{poly:rect(40,65,-2,2),size:[25,4],deckY:1.6},
      stele:{x:toWorld(-6,l)[0],z:toWorld(-6,l)[1],yaw},text:[TITLE.vi,DATE.vi],
      signAt:toWorld(-9,l),boatSpot:[...toWorld(71,0),yaw],parapetGap:[toWorld(0,-3),toWorld(0,3)],lampAt:lamps}};
  },
};
