// NQCAMPUS4C: original eye-level artwork, anchored to the runtime plan.
import SIGNS from '../../content/lm/thptnq_signs.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain, uiSlice } from '../shared/ui_text.js';
import { HI } from './kit.js';
import { add, sub, mul, dot, unit, centre, signedArea, basis, at, uv, rect } from './thptnq_geometry.js';

const COPY = contentTable(SIGNS, 'content/lm/thptnq_signs.json');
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
  blueFold: [.84,1.81,.14,.08],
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
    if(Object.hasOwn(COPY,key)){
      const numeric=key.startsWith('room'),name=key==='name',a2=key==='a2';
      g.fillStyle=numeric?'#242d42':name?'#eee1b6':a2?'#e9c87e':'#244e67';g.fillRect(0,0,w,h);
      g.strokeStyle=numeric?'#d7d7c9':name?'#8c3930':'#e4e6db';g.lineWidth=Math.max(1,W*.0012);g.strokeRect(w*.035,h*.045,w*.93,h*.91);
      const text=contentText(COPY,key,'vi');
      if(name){
        fitted(g,uiSlice(text,0,28),w/2,h*.09,w*.9,h*.32,h*.3,'#74302a');
        fitted(g,uiSlice(text,29),w/2,h*.43,w*.9,h*.48,h*.46,'#9b2b25');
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

export function buildCampusDetail(B,E,{k,feature,colour,surface,footprints,doors,stairs}) {
  // Geometry is added in the following implementation step.
}
