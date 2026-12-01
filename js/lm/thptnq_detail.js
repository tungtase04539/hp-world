// NQCAMPUS4C: original eye-level artwork, anchored to the runtime plan.
import SIGNS from '../../content/lm/thptnq_signs.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain, uiSlice } from '../shared/ui_text.js';
import { HI } from './kit.js';
import {DRUM_CELLS,S9_GRANITE,paintDrumCells,paintS9Granite} from './thptnq_r1.js';
import { add, sub, mul, dot, unit, centre, signedArea, basis, at, uv, rect, difference } from './thptnq_geometry.js';

const COPY = contentTable(SIGNS, 'content/lm/thptnq_signs.json');
// Main street name island. All three lines, including the approved address,
// retain UiText provenance from the already-shipped school content table.
// GATESIGN1: both gate name boards (main G1 page-0 band, side G2 DETAIL_CELLS.name).
export const GATE_SIGN_INK=Object.freeze({field:'#f4ecd2',teal:'#1f4a45',name:'#7a1a2a',sideFrame:'#7e1d1a',sideTop:'#6e1f1a'});
export function paintGateName(g,W,H){
  g.save();g.letterSpacing='0px';
  // GATESIGN1 (19/11): ivory enamel field + deeper teal/plum ink (canvas contrast ≥ 8:1; was #d6cfb2 / #2e5550 / #7a3a4c
  // ≈ 5.3:1, read as a dull olive panel in the roof shadow). Self-lit term: night_glow.js applyGateSignLight.
  g.fillStyle=GATE_SIGN_INK.field;g.fillRect(0,0,W,H);
  g.strokeStyle=GATE_SIGN_INK.teal;g.lineWidth=H*.023;g.strokeRect(H*.035,H*.035,W-H*.07,H*.93);
  g.lineWidth=H*.014;g.strokeRect(H*.105,H*.105,W-H*.21,H*.79);
  const line=(key,y,size,maxWidth,family,align='center')=>{
    const text=contentText(COPY,key,'vi');g.textAlign=align;g.textBaseline='middle';g.font=`700 ${size}px ${family}`;
    const measured=g.measureText(uiPlain(text)).width;size*=Math.min(1,maxWidth/Math.max(1,measured));
    g.font=`700 ${size}px ${family}`;
    if(key==='gateName'){
      // The accented E may use a fallback font with a wider advance. Fit the
      // final pair by its painted bounds, keeping the same UiText and atlas.
      const n=uiPlain(text).length,prefix=uiSlice(text,0,n-1),last=uiSlice(text,n-1,n);
      g.textAlign='left';
      const a=g.measureText(uiPlain(prefix)),b=g.measureText(uiPlain(last));
      const al=a.actualBoundingBoxLeft||0,ar=a.actualBoundingBoxRight??a.width,bl=b.actualBoundingBoxLeft||0,br=b.actualBoundingBoxRight??b.width,gap=Math.max(1.5,H*.006);
      const x=(W-al-ar-gap-bl-br)/2+al;
      drawUiText(g,prefix,x,y);drawUiText(g,last,x+ar+gap+bl,y);
    }else drawUiText(g,text,align==='left'?W*.038:W/2,y,maxWidth);
  };
  g.fillStyle=GATE_SIGN_INK.teal;line('gateTop',H*.2,H*.16,W*.79,'"Be Vietnam Pro", Arial, sans-serif');
  // The bundled 700 face has Vietnamese stacked marks on every platform and
  // is already loaded by the landmark worker before it paints this atlas.
  g.fillStyle=GATE_SIGN_INK.name;line('gateName',H*.64,H*.34,W*.86,'"Be Vietnam Pro", Arial, sans-serif');
  g.fillStyle=GATE_SIGN_INK.teal;line('gateAddress',H*.82,H*.092,W*.69,'"Be Vietnam Pro", Arial, sans-serif','left');
  g.restore();
}
// Canvas x,y,width,height / W. Only the unused MIDDLE page is owned here.
// All sampling and all painting read this table, so merge can repack it alone.
export const DETAIL_CELLS = Object.freeze({
  name: [.01,1.01,.98,.12],
  guard: [.01,1.15,.23,.07], reception: [.26,1.15,.23,.07],
  hall: [.51,1.15,.23,.07], gym: [.76,1.15,.23,.07],
  meeting: [.01,1.24,.23,.07], office: [.26,1.24,.23,.07],
  wcMale: [.51,1.24,.23,.07], wcFemale: [.76,1.24,.23,.07],
  room10: [.01,1.33,.08,.10], room11: [.11,1.33,.08,.10],
  room12: [.21,1.33,.08,.10], room13: [.31,1.33,.08,.10],
  room14: [.41,1.33,.08,.10], room15: [.51,1.33,.08,.10],
  room19: [.61,1.33,.08,.10], room21: [.71,1.33,.08,.10],
  room22: [.81,1.33,.08,.10], room23: [.91,1.33,.08,.10],
  a2: [.01,1.45,.09,.09], basket: [.12,1.45,.25,.16],
  manhole: [.39,1.45,.14,.14], net: [.55,1.45,.27,.13],
  globe: [.84,1.45,.06,.06], paper: [.92,1.45,.06,.09],
  fabric: [.01,1.63,.25,.12], scallop: [.28,1.63,.25,.08],
  mosaic: [.55,1.63,.25,.16], steel: [.82,1.63,.16,.06],
  blank: [.01,1.81,.25,.14], pool: [.28,1.81,.16,.16],
  ironGate: [.46,1.81,.25,.16], door: [.73,1.81,.09,.16],
  blueFold: [.28,1.72,.14,.08],
  drumHead: DRUM_CELLS.drumHead, drumRim: DRUM_CELLS.drumRim,
  s9Granite: S9_GRANITE,
});

function fitted(g, text, x, y, w, h, size, ink) {
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='alphabetic';
  g.font=`700 ${size}px "Be Vietnam Pro", Arial, sans-serif`;
  const m=g.measureText(uiPlain(text))||{};
  const width=Number.isFinite(m.width)?m.width:w;
  size*=Math.min(1,w/Math.max(1,width),h/Math.max(1,(m.actualBoundingBoxAscent||size)+(m.actualBoundingBoxDescent||size*.22)));
  g.font=`700 ${size}px "Be Vietnam Pro", Arial, sans-serif`;
  const n=g.measureText(uiPlain(text))||{},a=n.actualBoundingBoxAscent||size*.8,d=n.actualBoundingBoxDescent||size*.22;
  drawUiText(g,text,x,y+(h-a-d)/2+a,w);
}

export function paintDetailAtlas(g,W) {
  for(const [key,c]of Object.entries(DETAIL_CELLS)){
    const [x,y,w,h]=c.map(v=>v*W);g.save();g.translate(x,y);g.clearRect(0,0,w,h);
    if(key==='drumHead'||key==='drumRim')paintDrumCells(g,W,{[key]:[0,0,c[2],c[3]]});
    else if(key==='s9Granite')paintS9Granite(g,W,w,h);
    else if(Object.hasOwn(COPY,key)){
      const numeric=key.startsWith('room'),name=key==='name',a2=key==='a2';
      g.fillStyle=numeric?'#242d42':name?GATE_SIGN_INK.field:a2?'#e9c87e':'#244e67';g.fillRect(0,0,w,h);
      g.strokeStyle=numeric?'#d7d7c9':name?GATE_SIGN_INK.sideFrame:'#e4e6db';g.lineWidth=Math.max(1,W*.0012);g.strokeRect(w*.035,h*.045,w*.93,h*.91);
      const text=contentText(COPY,key,'vi');
      if(name){
        fitted(g,uiSlice(text,0,26),w/2,h*.09,w*.9,h*.32,h*.3,GATE_SIGN_INK.sideTop);
        fitted(g,uiSlice(text,27,uiPlain(text).length),w/2,h*.43,w*.9,h*.48,h*.46,GATE_SIGN_INK.name);
      }else fitted(g,text,w/2,h*.12,w*.9,h*.76,h*(numeric?.8:.46),a2?'#824036':'#f4f0df');
    }else if(key==='basket'){
      g.fillStyle='#315b50';g.fillRect(0,0,w,h);g.strokeStyle='#e9e6d4';g.lineWidth=h*.035;g.strokeRect(w*.03,h*.04,w*.94,h*.92);g.strokeRect(w*.34,h*.52,w*.32,h*.4);
    }else if(key==='manhole'){
      g.fillStyle='#686d66';g.beginPath();g.arc(w/2,h/2,w*.48,0,Math.PI*2);g.fill();g.strokeStyle='#363e38';g.lineWidth=w*.035;g.stroke();
      g.strokeStyle='#969c90';g.lineWidth=w*.018;for(let i=-3;i<=3;i++){const yy=i*.1,r=Math.sqrt(.42**2-yy**2);g.beginPath();g.moveTo((.5-r)*w,(.5+yy)*h);g.lineTo((.5+r)*w,(.5+yy)*h);g.stroke();}
      g.fillStyle='#252d29';g.fillRect(w*.46,h*.46,w*.08,h*.06);
    }else if(key==='net'){
      g.strokeStyle='#d3d2bd';g.lineWidth=Math.max(.7,W*.0007);for(let i=0;i<=22;i++){g.beginPath();g.moveTo(i*w/22,0);g.lineTo(i*w/22,h);g.stroke();}for(let i=0;i<=5;i++){g.beginPath();g.moveTo(0,i*h/5);g.lineTo(w,i*h/5);g.stroke();}g.fillStyle='#ede9d2';g.fillRect(0,0,w,h*.05);
    }else if(key==='globe'){
      g.fillStyle='#fff0c4';g.beginPath();g.ellipse(w/2,h/2,w*.48,h*.48,0,0,Math.PI*2);g.fill();g.fillStyle='#fff9dd';g.beginPath();g.ellipse(w*.4,h*.35,w*.19,h*.25,0,0,Math.PI*2);g.fill();
    }else if(key==='paper'){
      g.fillStyle='#e8e3c9';g.fillRect(w*.08,0,w*.84,h);g.strokeStyle='#c5bda1';g.lineWidth=w*.04;g.strokeRect(w*.08,h*.01,w*.84,h*.98);g.fillStyle='#a6ad86';g.beginPath();g.arc(w/2,h*.06,w*.04,0,Math.PI*2);g.fill();
    }else if(key==='fabric'||key==='scallop'||key==='blueFold'){
      g.fillStyle=key==='blueFold'?'#315573':'#296954';g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,key==='scallop'?h*.55:h);
      if(key==='scallop')for(let i=12;i>=0;i--)g.lineTo(i*w/12,h*(.55+.4*Math.sin(Math.PI*(i%3)/3)));else g.lineTo(0,h);g.closePath();g.fill();
      g.strokeStyle=key==='blueFold'?'#557a91':'#78a18a';g.lineWidth=Math.max(1,W*.001);for(let i=0;i<12;i++){g.beginPath();g.moveTo(i*w/12,0);g.lineTo(i*w/12,h*(key==='scallop'?.5:1));g.stroke();}
    }else if(key==='mosaic'){
      g.fillStyle='#c4b8a2';g.fillRect(0,0,w,h);g.strokeStyle='#8e897a';g.lineWidth=Math.max(.7,W*.0008);for(let i=0;i<10;i++)for(let j=0;j<7;j++){g.strokeRect(i*w/10,j*h/7,w/10,h/7);g.beginPath();g.arc((i+.5)*w/10,(j+.5)*h/7,Math.min(w/10,h/7)*.35,0,Math.PI*2);g.stroke();}
    }else if(key==='steel'){
      for(let i=0;i<12;i++){g.fillStyle=['#aebbb7','#e2e8dd','#9aa9a7','#cad6cd'][i%4];g.fillRect(i*w/12,0,w/12+1,h);}
    }else if(key==='blank'){
      g.fillStyle='#315d50';g.fillRect(0,0,w,h);g.strokeStyle='#c2c1a2';g.lineWidth=w*.025;g.strokeRect(w*.02,h*.02,w*.96,h*.96);
    }else if(key==='pool'){
      for(let i=10;i>0;i--){g.fillStyle=i>7?'#b9b9aa':i>4?'#c9c5ad':'#d3ccb4';g.beginPath();g.arc(w/2,h/2,w*.047*i,0,Math.PI*2);g.fill();}
    }else if(key==='ironGate'){
      g.strokeStyle='#556159';g.lineWidth=w*.018;for(let i=0;i<=14;i++){g.beginPath();g.moveTo(i*w/14,0);g.lineTo(i*w/14,h);g.stroke();}for(const yy of [.02,.18,.88,.98]){g.beginPath();g.moveTo(0,yy*h);g.lineTo(w,yy*h);g.stroke();}
    }else if(key==='door'){
      g.fillStyle='#234c45';g.fillRect(0,0,w,h);g.strokeStyle='#638174';g.lineWidth=w*.04;g.strokeRect(w*.05,h*.02,w*.9,h*.96);g.strokeRect(w*.14,h*.16,w*.72,h*.35);g.strokeRect(w*.14,h*.58,w*.72,h*.32);g.fillStyle='#c9c4aa';g.fillRect(w*.77,h*.49,w*.04,h*.08);
    }
    g.restore();
  }
}

export function buildCampusDetail(B,E,{k,feature,colour,surface,footprints,doors,stairs,camRoofs=[]}) {
  const paving=B.custom.get('nq_paving')?.m,lampUV=paving?.userData.nqLampUV;
  const cellUV=(key,u,v)=>{const [x,y,w,h]=DETAIL_CELLS[key];return [x+w*u,1-(y+h*(1-v))/3];};
  const tex=(P,key)=>{B.mat(key==='globe'&&lampUV?'nq_paving':'sign_thptnq').color(0xffffff);B.poly(P,key==='globe'&&lampUV?P.map(()=>lampUV):[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>cellUV(key,u,v)));};
  const card=(f,u,y,w,h,key,v=.026)=>{
    const p=(x,yy)=>{const q=at(f,x,v);return [q[0],yy,q[1]];};
    tex([p(u-w/2,y),p(u+w/2,y),p(u+w/2,y+h),p(u-w/2,y+h)],key);
  };
  const floor=(P,y,key)=>tex((signedArea(P)>0?P.slice().reverse():P).map(p=>[p[0],y,p[1]]),key);
  const frame=q=>{const P=q.yard_face||[q.poly[0],q.poly[1]],f=basis(...P);return uv(f,centre(q.poly))[1]>0?basis(P[1],P[0]):f;};
  const faces=q=>{const P=signedArea(q.poly)<0?q.poly:q.poly.slice().reverse();return P.map((p,i)=>basis(p,P[(i+1)%P.length]));};
  const face=(q,d)=>faces(q).sort((a,b)=>dot(b.n,d)-dot(a.n,d))[0];
  const metal=()=>B.mat('stucco').color(0x446254);
  const solid=(P,h)=>k.solid(P,h,{local:false});
  const disc=(p,y,r,key,n)=>{
    const points=Array.from({length:n},(_,i)=>{const a=-i*Math.PI*2/n;return [p[0]+Math.cos(a)*r,y,p[1]+Math.sin(a)*r];});
    B.mat(key==='globe'&&lampUV?'nq_paving':'sign_thptnq').color(0xffffff);B.poly(points,points.map(q=>key==='globe'&&lampUV?lampUV:cellUV(key,(q[0]-p[0])/r/2+.5,.5-(q[2]-p[1])/r/2)));
  };
  const label=(id,host,f,u,y,w,key,v=.026)=>feature(id,'detail-label',()=>card(f,u,y,w,.30,key,v),{host,key,wallOffset:v,position:at(f,u,v)});

  // Generic uses sit on the host's actual outward faces, including after 4B.
  for(const [id,key]of [['G1a','guard'],['G1b','reception']]){
    const f=face(E[id],unit(sub(centre(E.Y1.poly),centre(E[id].poly))));
    label('detail_'+id,id,f,f.L/2,2.78,Math.min(2.7,f.L-.3),key);
  }
  const south=face(E.D1,[0,1]),north=face(E.D1,[0,-1]);
  label('detail_D1','D1',south,south.L*.12,3.05,2.5,'hall');
  const d2face=face(E.D2,unit(sub(centre(E.Y5.poly),centre(E.D2.poly))));
  label('detail_D2','D2',d2face,d2face.L/2,3.4,2.5,'gym');
  const d3west=face(E.D3,[-1,0]),d3south=face(E.D3,[0,1]);
  label('detail_D3','D3',d3west,d3west.L*.65,3.4,2.5,'gym');
  label('detail_D3_meeting','D3',d3south,d3south.L/2,3.7,2.6,'meeting',.054);
  const d4face=face(E.D4,unit(sub(centre(E.D4.loggia),centre(E.D4.poly))));
  feature('detail_D4_door','detail-door',()=>card(d4face,d4face.L*.36,.08,1.35,2.7,'door',.024),{host:'D4',position:at(d4face,d4face.L*.36,.024)});
  label('detail_D4','D4',d4face,d4face.L*.36,2.87,2.0,'office');
  const gate=E.G2,t=[Math.cos(gate.facing_deg*Math.PI/180),Math.sin(gate.facing_deg*Math.PI/180)],gf=basis(add(gate.point,mul(t,-4.27)),add(gate.point,mul(t,4.27)));
  const streetGate=basis(at(gf,gf.L,0),gf.a);
  feature('detail_G2','detail-label',()=>card(streetGate,streetGate.L/2,4.055,5.4,.485,'name',.526),{host:'G2',key:'name',wallOffset:.526,clearanceFromPanel:.026,side:'street'});

  // PC13: six doors on the walkable D7 veranda. The S2/S8 stair bays stay open.
  // New door skins stand 12 mm ahead of the old window cards. No door solid.
  const f7=frame(E.D7),bw=f7.L/E.D7.bays,ground=[0,1,3,4,5,6];
  const rooms=ground.map((bay,i)=>({key:'room'+(10+i),bay,row:0})).concat([
    {key:'room22',bay:1,row:1},{key:'room21',bay:E.S2.bay,row:1},{key:'room19',bay:5,row:1},
  ]);
  for(const q of rooms){
    const y=q.row*E.D7.upperFloor+.08,u=(q.bay+.5)*bw,v=-E.D7.verandaDepth+.024;
    feature('detail_'+q.key,'room-plate',()=>{
      card(f7,u,y,1.40,2.85,'door',v);card(f7,u,y+2.44,.25,.32,q.key,v+.006);
    },{host:'D7',key:q.key,bay:q.bay+1,row:q.row,position:at(f7,u,v),veranda:'D7_veranda_'+q.row,plateGap:.006});
  }
  const j=E.J1,jedge=face(j,[-1,0]),jf=basis(at(jedge,jedge.L,0),jedge.a),ju=jf.L*.60;
  feature('detail_room23','room-plate',()=>{
    card(jf,ju,j.upperFloor+.08,1.3,2.8,'door',.024);card(jf,ju,j.upperFloor+2.52,.25,.32,'room23',.030);
  },{host:'J1',key:'room23',row:1,bay:2,position:at(jf,ju,.024),veranda:'J1_deck',plateGap:.006});
  const f8=frame(E.D8),a2u=f8.L/E.D8.bays*1.5;
  feature('detail_A2','detail-label',()=>card(f8,a2u,3.55,.38,.36,'a2',.032),{host:'D8',key:'a2',bayFromEast:2});

  // Basketball baselines are the short edges of K1; every axis follows K1.
  const court=E.K1.poly,courtCentre=centre(court);
  for(const [i,edge]of [[0,[court[0],court[1]]],[1,[court[2],court[3]]]]){
    const mid=centre(edge),out=unit(sub(mid,courtCentre)),cross=[out[1],-out[0]],p=add(mid,mul(out,.75)),f=basis(add(p,mul(cross,-1)),add(p,cross));
    feature('detail_basket_'+i,'basketball',()=>{
      B.push();B.onWall(f.a,at(f,f.L,0));metal();B.box(1,1.94,0,.12,3.72,.12,{skip:['bottom']});
      for(const x of [.40,1.60]){
        const P=[[x,.08,.30],[x+.07,.08,.30],[1.04,3.18,-.10],[.96,3.18,-.10]];B.poly(P.slice().reverse());
        if(HI)B.poly(P.map(p=>[p[0],p[1],p[2]+.06]));
      }
      B.box(1,3.35,-.38,.10,.12,.76);B.pop();
      card(f,1,3.05,1.80,1.05,'basket',-.82);
      const rim=at(f,1,-1.10),n=HI?12:6;B.mat('stucco').color(0xc2aa83);
      for(let j=0;j<n;j++){const point=(r,a)=>[rim[0]+Math.cos(a)*r,3.05,rim[1]+Math.sin(a)*r],a=j*Math.PI*2/n,b=(j+1)*Math.PI*2/n;B.quad(point(.235,a),point(.235,b),point(.205,b),point(.205,a));}
      if(HI)for(let j=0;j<8;j++){const a=j*Math.PI/4,r=add(rim,[Math.cos(a)*.21,Math.sin(a)*.21]);const ff=basis(r,add(r,cross));card(ff,0,2.68,.015,.35,'paper',0);}
      solid(rect(f,.90,1.10,-.10,.38),4.1);
    },{host:'K1',board:[1.8,1.05],rimHeight:3.05,post:p,braces:2});
  }
  for(const id of ['K6','K7']){
    const P=E[id].poly,a=centre([P[0],P[1]]),b=centre([P[2],P[3]]),f=basis(a,b);
    feature('detail_net_'+id,'badminton',()=>{
      for(const p of [a,b]){B.mat('stucco').color(0xd4d4bd);B.cyl(...p,.08,1.63,.035,.035,HI?6:4);k.collider(...p,.045,{local:false});}
      card(f,f.L/2,.87,f.L,.76,'net',0);
    },{host:id,height:1.55,posts:[a,b]});
  }
  // Extend the four existing features, never publish a second manhole id.
  for(const q of Object.values(E).filter(q=>q.kind==='manhole')){
    const old=B.nqCampusFeatures.find(f=>f.id===q.id);
    const addition=feature(q.id,'manhole',()=>disc(q.point,.086,.28,'manhole',HI?16:8));
    B.nqCampusFeatures.pop();old.ranges.push(...addition.ranges);old.roundDisc={radius:.28,y:.086,gap:.003};
  }
  const zf=basis(E.Z1.point,add(E.Z1.point,unit(sub(court[1],court[0]))));
  feature('detail_Z1','yard-prop',()=>{
    card(zf,0,.70,1.45,.78,'blank',0);
    for(const u of [-.62,.62]){const p=at(zf,u,0);if(HI)metal().box(p[0],.48,p[1],.07,.80,.07);else card(zf,u,.08,.07,.80,'blank',-.006);k.collider(...p,.045,{local:false});}
    for(const u of [-1.15,1.15]){const P=rect(zf,u-.24,u+.24,-.23,.23);B.mat('stucco').color(0xa99e81).prism(P,.08,.43);B.color(0x65734c).flatPoly(P,.435);solid(P,.43);}
  },{host:'Z1',text:false,planters:2});

  const tree=E.T7,nCards=HI?30:10,nBulbs=HI?20:8,axis=unit(sub(E.G1.point,E.C1.point));
  feature('detail_T7','tree-decoration',()=>{
    for(let i=0;i<nCards;i++){
      const a=i*2.399963,r=tree.height_m.crown_radius*(.16+.31*(i%5)/4),p=add(tree.point,[Math.cos(a)*r,Math.sin(a)*r]),f=basis(p,add(p,[Math.cos(a),Math.sin(a)])),top=2.4+(i%6)*.32;
      card(f,0,top-.25,.16,.24,'paper',0);B.mat('stucco').color(0x6f6c51);card(f,0,top,.012,.32,'ironGate',.003);
    }
    for(let i=0;i<nBulbs;i++){
      const a=i*Math.PI*2/nBulbs,r=tree.height_m.crown_radius*.43,p=add(tree.point,[Math.cos(a)*r,Math.sin(a)*r]),f=basis(p,add(p,axis)),y=3.0+.30*Math.cos(a*2);
      card(f,0,y,.10,.14,'globe',0);if(HI)card(basis(p,add(p,[-axis[1],axis[0]])),0,y,.10,.14,'globe',0);
      const next=add(tree.point,[Math.cos(a+Math.PI*2/nBulbs)*r,Math.sin(a+Math.PI*2/nBulbs)*r]),wire=basis(p,next);
      card(wire,wire.L/2,y+.15,wire.L,.012,'ironGate',0);
    }
  },{host:'T7',cards:nCards,bulbs:nBulbs,text:false});

  // PC19 west Y5: a fitting, two supported risers, and a small tree box.
  const sf=south,wc=rect(sf,.16,2.56,.12,3.25),platform=rect(sf,.08,4.5,.05,3.85);
  feature('detail_Y5_floor','fitting',()=>{
    floor(platform,.38,'mosaic');
    for(const [u,y]of [[4.5,.23],[4.8,.08]])floor(rect(sf,u,u+.30,.05,3.85),y,'mosaic');
    for(const [u,y0,y1]of [[4.5,.23,.38],[4.8,.08,.23]]){
      const f=basis(at(sf,u,3.85),at(sf,u,.05));card(f,f.L/2,y0,f.L,y1-y0,'mosaic',0);
    }
  },{host:'Y5',steps:2,rise:.15,top:.38});
  surface('detail_Y5_platform',platform,.38);surface('detail_Y5_step',rect(sf,4.5,4.8,.05,3.85),.23);
  const wf=basis(at(sf,2.56,3.25),at(sf,2.56,.12));
  feature('detail_Y5_WC','fitting',()=>{
    const edges=[[wc[0],wc[1]],[wc[2],wc[3]],[wc[3],wc[0]]];
    for(const [a,b]of edges){const f=basis(a,b);B.mat('stucco').color(0xf5d497);B.quad([a[0],.38,a[1]],[b[0],.38,b[1]],[b[0],2.95,b[1]],[a[0],2.95,a[1]]);solid(rect(f,0,f.L,-.07,.07),2.95);}
    B.mat('stucco').color(0xd8cda6).flatPoly(wc,2.95);
    for(const [i,key]of ['wcMale','wcFemale'].entries()){
      const u=wf.L*(.27+i*.46);card(wf,u,.38,.84,2.10,'door',.008);card(wf,u,2.53,1.25,.28,key,.014);
    }
  },{host:'Y5',facing:'east',keys:['wcMale','wcFemale'],building:false,doorApproaches:[.27,.73].map(t=>[0,.5,1,1.5].map(d=>at(wf,wf.L*t,.014+d)))});
  feature('detail_Y5_treebox','fitting',()=>{
    const P=rect(sf,3.10,4.05,3.31,3.79),p=centre(P);B.mat('stucco').color(0xb4aa8d).prism(P,.38,.85);B.color(0x536b46).flatPoly(P,.855);
    B.mat('stucco').color(0x73664e).cyl(...p,.85,2.9,.06,.035,HI?6:4);
    if(HI){B.color(0x507249);B.cyl(...p,2.5,3.0,.55,.2,6);}
    solid(P,.85);
  },{host:'Y5',treeBox:true});
  feature('detail_Y5_sink','fitting',()=>{
    B.push();B.onWall(sf.a,at(sf,sf.L,0));B.mat('stucco').color(0xb8c4bd);
    // Five stainless faces form an open trough, without intersecting boxes.
    for(const P of [
      [[7.6,.79,.04],[10.4,.79,.04],[10.4,.79,.46],[7.6,.79,.46]],
      [[7.6,.79,.04],[10.4,.79,.04],[10.4,1.11,.04],[7.6,1.11,.04]],
      [[7.6,.79,.46],[10.4,.79,.46],[10.4,.96,.46],[7.6,.96,.46]],
      [[7.6,.79,.04],[7.6,.79,.46],[7.6,.96,.46],[7.6,1.11,.04]],
      [[10.4,.79,.46],[10.4,.79,.04],[10.4,1.11,.04],[10.4,.96,.46]],
    ])tex(P,'steel');
    if(HI)for(const u of [8.2,9.7]){B.box(u,1.17,.16,.04,.28,.04);B.box(u,1.31,.24,.04,.04,.20);}
    B.pop();floor(rect(sf,7.65,10.35,.10,.40),.845,'steel');solid(rect(sf,7.6,10.4,.02,.49),1.05);
  },{host:'D1',sinkLength:2.8});
  feature('detail_Y5_canopy','fitting',()=>{
    const folds=HI?20:6,L=Math.min(13.8,sf.L*.36),v0=.12,v1=3.68;
    for(let i=0;i<folds;i++){
      const u0=L*i/folds,u1=L*(i+1)/folds,a=at(sf,u0,v0),b=at(sf,u1,v0),c=at(sf,u1,v1),d=at(sf,u0,v1),h0=3.75+(i%2)*.12,h1=3.75+((i+1)%2)*.12;
      tex([[a[0],h0,a[1]],[b[0],h1,b[1]],[c[0],h1,c[1]],[d[0],h0,d[1]]],'fabric');
    }
    const front=basis(at(sf,0,v1),at(sf,L,v1));card(front,L/2,3.46,L,.30,'scallop',0);
    if(HI)for(const u of [.10,L-.10])for(const v of [v0+.08,v1-.08]){const p=at(sf,u,v);metal().box(p[0],1.90,p[1],.045,3.64,.045);}
  },{host:'Y5',folds:HI?20:6,minHeadroom:3.08,scalloped:true});
  // NQCAM2: the awning is a camera ceiling for people on the Y5 platform below it (scallop edge at 3.31 m).
  camRoofs.push({ring:rect(sf,0,Math.min(13.8,sf.L*.36),.12,3.68),y0:3.3,y1:3.9,cover:true});
  // Both sliding leaves are stowed parallel to a wall; never span a route.
  const stowed=(id,f,u,y,w)=>feature(id,'fitting',()=>card(f,u,y,w,2.35,'ironGate',.038),{open:true,host:id.includes('Y5')?'Y5':'D7',projection:.038});
  stowed('detail_Y5_sliding',sf,11.9,.08,2.2);
  const lane=basis(E.D7.poly[1],E.D7.poly[2]);stowed('detail_D7_D3_sliding',lane,lane.L-1.25,.08,2.35);

  // D1's rounded survey edge sits slightly beyond the lot and is clamped by
  // the campus builder. A shallow cassette pocket is therefore necessary:
  // placing a folded card on that edge would be clamped onto the wall too.
  // Cut only D1's stucco in the empty band between the existing window rows.
  // Its envelope, windows, roof, collision footprint and height stay intact.
  const cassetteCount=HI?9:2,cassetteWidth=Math.min(3.8,north.L/cassetteCount-.16);
  const pockets=Array.from({length:cassetteCount},(_,i)=>{
    const u=(i+.5)*north.L/cassetteCount,w=cassetteWidth+.03;
    return [[u-w/2,3.00],[u+w/2,3.00],[u+w/2,3.30],[u-w/2,3.30]];
  });
  const host=B.nqCampusFeatures.find(f=>f.id==='D1');
  for(const key of new Set((host?.ranges||[]).map(r=>r.key))){
    const b=B.bufs.get(key);if(b?.mk!=='stucco')continue;
    const ranges=host.ranges.filter(r=>r.key===key),next=[],map=new Map();
    for(let j=0;j<b.i.length;j+=3){
      const ids=b.i.slice(j,j+3),P=ids.map(i=>b.p.slice(i*3,i*3+3)),local=P.map(p=>[...uv(north,[p[0],p[2]]),p[1]-B.y0]);
      const front=ranges.some(r=>j>=r.start&&j<r.start+r.count)&&local.every(p=>p[1]>-.25&&p[1]<.06)&&ids.every(i=>b.n[i*3]*north.n[0]+b.n[i*3+2]*north.n[1]>.9);
      const start=next.length;
      if(front){
        const Q=local.map(p=>[p[0],p[2]]),[a,c,d]=Q,den=(c[1]-d[1])*(a[0]-d[0])+(d[0]-c[0])*(a[1]-d[1]);
        for(const part of difference([Q],pockets)){
          const verts=part.map(q=>{
            const w0=((c[1]-d[1])*(q[0]-d[0])+(d[0]-c[0])*(q[1]-d[1]))/den,w1=((d[1]-a[1])*(q[0]-d[0])+(a[0]-d[0])*(q[1]-d[1]))/den,weights=[w0,w1,1-w0-w1],id=b.p.length/3;
            for(const [name,size]of [['p',3],['n',3],['c',3],['u',2],['e',2]])if(b[name])for(let k=0;k<size;k++)b[name].push(ids.reduce((s,i,n)=>s+weights[n]*b[name][i*size+k],0));
            return id;
          });
          for(let i=1;i<verts.length-1;i++)next.push(verts[0],verts[i],verts[i+1]);
        }
      }else next.push(...ids);
      map.set(j,{start,count:next.length-start});
    }
    for(const f of B.nqCampusFeatures){
      const updated=[];for(const r of f.ranges){if(r.key!==key){updated.push(r);continue;}for(let j=r.start;j<r.start+r.count;j+=3){const q=map.get(j);if(q?.count){const last=updated.at(-1);if(last?.key===key&&last.start+last.count===q.start)last.count+=q.count;else updated.push({key,...q});}}}f.ranges=updated;
    }
    b.i=next;
  }
  feature('detail_D1_awning','fitting',()=>{
    B.push();B.onWall(north.a,at(north,north.L,0));
    for(let i=0;i<cassetteCount;i++){
      const w=cassetteWidth,u=(i+.5)*north.L/cassetteCount;B.mat('stucco').color(0x6c7d82).box(u,3.18,-.145,w,.17,.15,{skip:['bottom','nz']});
      card(basis([0,0],[1,0]),u,3.01,w,.13,'blueFold',-.065);
    }B.pop();
  },{host:'D1',state:'retracted',outerProjection:-.065,recesses:pockets});
  // N136 shows one umbrella INSIDE the lot at the D1 east entrance.
  const east=face(E.D1,[1,0]),umbrella=at(east,east.L*.32,.67);
  feature('detail_D1_umbrella','fitting',()=>{
    B.mat('stucco').color(0x394c40).cyl(...umbrella,.08,2.55,.025,.025,4);
    const n=HI?8:4;for(let i=0;i<n;i++){const a=i*Math.PI*2/n,b=(i+1)*Math.PI*2/n,r=.75;B.poly([[umbrella[0],2.65,umbrella[1]],[umbrella[0]+Math.cos(a)*r,2.36,umbrella[1]+Math.sin(a)*r],[umbrella[0]+Math.cos(b)*r,2.36,umbrella[1]+Math.sin(b)*r]]);}
    k.collider(...umbrella,.035,{local:false});
  },{host:'D1',photo:'N136',radius:.75,insideLot:true});

  for(const id of ['Q1','Q2','Q3']){
    const q=E[id],uv0=lampUV||cellUV('globe',.5,.5),n=HI?12:4;
    feature('detail_'+id+'_globe','lamp-shell',()=>{
      B.mat(lampUV?'nq_paving':'sign_thptnq').color(0xffffff);
      for(let i=0;i<n;i++){
        const p=(j,r,y)=>{const a=j*Math.PI*2/n;return [q.point[0]+Math.cos(a)*r,y,q.point[1]+Math.sin(a)*r];};
        B.quad(p(i,.27,4.135),p(i,.21,4.52),p(i+1,.21,4.52),p(i+1,.27,4.135),[uv0,uv0,uv0,uv0]);
      }
      disc(q.point,4.52,.21,'globe',n);
    },{host:id,shellGap:.03,nightMaterial:'nq_paving',poolRadius:3.8});
  }
  // Earlier walls are cut around atlas doors/tiles/archivolts by mesh finishing.
  // Keep this shared bucket in core: farHide would also remove those faces.
  // Standard material properties survive worker/cache hydration. The existing
  // day/night switch supplies their intensity, including the baked paving
  // pools; no additional light or per-frame campus callback is needed.
  const atlas=B.custom.get('sign_thptnq')?.m;
  if(atlas){
    atlas.emissive.setRGB(.30,.285,.257);
    const map=atlas.emissiveMap,cv=map?.image;
    if(cv&&!map.userData.r1Dimmed){
      const g=cv.getContext('2d');g.save();
      // Keep the original emission palette: brighter daytime hide/rim paint
      // must not cancel the night reduction. Other cells keep their op logs.
      paintDrumCells(g,cv.width,DRUM_CELLS,{night:true});
      g.globalCompositeOperation='multiply';
      // 0.55 linear emission, encoded in the atlas's sRGB colour space.
      g.fillStyle='#c4c4c4';
      for(const cell of Object.values(DRUM_CELLS))g.fillRect(...cell.map(v=>v*cv.width));
      g.fillStyle='#000000';g.fillRect(...S9_GRANITE.map(v=>v*cv.width));g.restore();
      map.userData.r1Dimmed=true;map.needsUpdate=true;
    }
  }
  const night=k.world?.facadeMats;
  if(paving&&night){
    if(!night.includes(paving))night.push(paving);
  }
}
