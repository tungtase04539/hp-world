// CVHKHU2: owner photographs 14/11/2026. Metres, original canvas lettering,
// opaque surfaces and merged geometry. The hospital is a different landmark.
import * as THREE from 'three';
import SIGNS from '../../content/lm/cvhkhu2_signs.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain } from '../shared/ui_text.js';

const TEXT = contentTable(SIGNS, 'content/lm/cvhkhu2_signs.json');
const atlases = new Map();
export const PALETTE = Object.freeze({ white:0xeeede7, stone:0xa8a59b, dark:0x454e4b,
  glass:0x687e7b, gold:0xc7a34c, orange:0xdf9a46, metal:0x8c9698, green:0x4d6941 });
export const PALACE_FRAME = Object.freeze({ ox:1022.2, oz:1042.65, th:Math.atan2(-.915,.402) });

// These are index spans in the actual emitted buffers, not geometry substitutes.
// They also let the independent audit charge every repeated prop and near band.
export function part(B, parts, id, draw) {
  const before = new Map([...B.bufs].map(([key,b])=>[key,b.i.length]));
  draw();
  const spans=[];
  for(const [key,b] of B.bufs) {
    const start=before.get(key)||0;
    if(b.i.length>start)spans.push({builder:B.cvhIndex,buffer:key,start,count:b.i.length-start});
  }
  (parts[id]||(parts[id]=[])).push(...spans);
}
export const rectangle = (x0,z0,x1,z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
export const circle = (x,z,r,n=24) => Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]);

function paintLetter(g, key, box, colour, inventory) {
  const value=contentText(TEXT,key), text=uiPlain(value);
  let font=Math.floor(box.h*.56);
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=colour;
  do {g.font=`700 ${font}px "Be Vietnam Pro", Arial, sans-serif`;if(g.measureText(text).width<=box.w*.94)break;font--;}while(font>8);
  const m=g.measureText(text), ascent=m.actualBoundingBoxAscent||font, descent=m.actualBoundingBoxDescent||font*.22;
  const x=box.x+box.w/2,y=box.y+(box.h+ascent-descent)/2;
  drawUiText(g,value,x,y);
  inventory.push({key,text,font,box:{...box},ink:{left:x-m.width/2,right:x+m.width/2,top:y-ascent,bottom:y+descent}});
}
export function drawSignAtlas(g,w,h,{emission=false}={}) {
  const inventory=[];
  g.fillStyle=emission?'#000000':'#eeede7';g.fillRect(0,0,w,h);
  if(!emission) {
    paintLetter(g,'palace',{x:0,y:0,w,h:h*.25},'#b89743',inventory);
    paintLetter(g,'youth',{x:0,y:h*.28,w,h:h*.25},'#164b78',inventory);
  }
  g.fillStyle=emission?'#000000':'#2e4535';g.fillRect(0,h*.58,w,h*.42);
  paintLetter(g,'night',{x:w*.20,y:h*.61,w:w*.60,h:h*.33},'#df659d',inventory);
  return inventory;
}
export function signAtlas(k) {
  const size=k.tier<=1?1024:2048;
  let a=atlases.get(size);
  if(!a) {
    const cv=document.createElement('canvas');cv.width=size;cv.height=size/4;
    const inventory=drawSignAtlas(cv.getContext('2d'),cv.width,cv.height);
    const em=document.createElement('canvas');em.width=cv.width;em.height=cv.height;
    drawSignAtlas(em.getContext('2d'),em.width,em.height,{emission:true});
    const map=new THREE.CanvasTexture(cv),emissiveMap=new THREE.CanvasTexture(em);
    map.colorSpace=emissiveMap.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=emissiveMap.anisotropy=4;
    const material=new THREE.MeshLambertMaterial({map,emissiveMap,emissive:0xffffff,emissiveIntensity:0,depthWrite:true});
    material.name='cvhkhu2_signs';a={material,inventory,size};atlases.set(size,a);
  }
  if(k.world.facadeMats&&!k.world.facadeMats.includes(a.material))k.world.facadeMats.push(a.material);
  return a;
}
export function signQuad(B, atlas, key, x,y,z,w,h) {
  const rows={palace:[0,.25],youth:[.28,.53],night:[.58,1]},[v0,v1]=rows[key];
  B.use('cvh_signs',atlas.material).color(0xffffff);
  const ao=B.ao;B.ao=false;
  B.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],[[0,1-v1],[1,1-v1],[1,1-v0],[0,1-v0]]);
  B.ao=ao;B.mat('stucco');
}

// Walkable stairs have the very same treads in render and the deck index.
// Canopies and elevated fascia never become ground-level solids.
export function stairFlight(k,B,parts,id,{x,z,w,n=6,rise=.15,tread=.35}) {
  const rows=[];
  part(B,parts,id,()=>{
    B.mat('stucco').color(0x89887f);
    for(let i=0;i<n;i++) {
      const d0=z-(i+1)*tread,d1=z-i*tread,y=(i+1)*rise;
      B.box(x,y/2,(d0+d1)/2,w,y,tread,{skip:['bottom']});rows.push({d0,d1,y});
    }
  });
  k.terrace({id:'cvhkhu2_'+id,kind:'straight',frame:{ox:0,oz:0,th:0},ring:rectangle(x-w/2,z-n*tread,x+w/2,z),u0:x-w/2,u1:x+w/2,rows:rows.sort((a,b)=>a.d0-b.d0),stairs:[]});
}
export function pane(B,x0,y0,x1,y1,z,color=PALETTE.glass) {
  B.mat('stucco').color(color).quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]);
}

export default {
  build(k) {
    k.frame(PALACE_FRAME.ox,PALACE_FRAME.oz,PALACE_FRAME.th);
    const B=k.builder();B.cvhIndex=0;
    const parts={},atlas=signAtlas(k),white=PALETTE.white;
    // Keep the surveyed irregular footprint. The left glazed wing and taller
    // rear auditorium are individual volumes, not a cream central cuboid.
    const local=k.polyLocal().map(([x,z])=>[x*.987,z<0?z+.4:z-.4]);
    part(B,parts,'palace-body',()=>B.mat('stucco').color(white).prism(local,.05,10.3));
    part(B,parts,'left-wing',()=>{
      B.color(white).box(-21,12.45,-14,28,4.3,24,{skip:['bottom']});
      pane(B,-35.2,.9,-7.0,9.35,.12);
      for(let i=0;i<=10;i++)B.color(white).box(-35.2+i*2.82,5.1,.4,.18,8.7,.55,{skip:['bottom']});
      for(const y of [.8,5.2,9.5])B.color(white).box(-21.1,y,.45,28.4,.25,.7,{skip:['bottom']});
    });
    part(B,parts,'entrance-glass',()=>{
      pane(B,-6.6,.9,25.7,5.0,.25,0x485552);
      for(let i=0;i<9;i++)B.color(white).box(-6.4+i*4,2.9,.58,.25,4.0,.6,{skip:['bottom']});
    });
    part(B,parts,'horizontal-bands',()=>{
      B.color(white).box(9.4,6.8,.6,34.2,3.5,1.0,{skip:['bottom']});
      B.box(9.4,10.5,.6,34.2,.55,1.0,{skip:['bottom']});
      B.box(9.4,14.2,.6,34.2,1.15,1.1,{skip:['bottom']});
    });
    part(B,parts,'upper-windows',()=>{
      pane(B,-7.25,10.8,26.0,13.6,-.10,0x625f4f);
      for(let i=0;i<=12;i++)B.color(white).box(-7.3+i*2.78,12.2,.30,.15,2.85,.80,{skip:['bottom']});
    });
    // The fretwork is open geometric relief over a recessed dark backing.
    // Low tiers retain every bay and its depth; only short returns simplify.
    part(B,parts,'fret-grid',()=>{
      B.lodTier('near');
      pane(B,-6.9,5.5,15.5,8.65,1.16,0x3c4440);
      B.color(white);
      for(let i=0;i<22;i++) {
        const x=-6.5+i*1.0;
        B.box(x,7.05,1.27,.105,3.0,.19,{skip:['bottom']});
        for(const y of [5.65,6.35,7.65,8.45])B.box(x+.30,y,1.28,.59,.105,.19,{skip:['bottom']});
        if(k.hi)B.box(x+.58,i%2?6.72:7.28,1.29,.105,1.65,.20,{skip:['bottom']});
      }
      B.lodTier('core');
    });
    part(B,parts,'orange-emblem',()=>{
      B.color(PALETTE.orange).push().translate(21.0,7.1,1.25).rotateX(Math.PI/2);
      B.lathe(0,0,[[1.53,0],[1.53,.09]],k.hi?40:24,{cap:true,capBottom:true});B.pop();
      // Original white rays; one orange disc, placed in the last fascia quarter.
      B.color(white);
      for(let i=0;i<9;i++) {
        const a=i*Math.PI*2/9;
        B.tube([[21+.78*Math.sin(a),7.1+.78*Math.cos(a),1.38],[21+1.28*Math.sin(a),7.1+1.28*Math.cos(a),1.38]],.055,4);
      }
    });
    part(B,parts,'palace-name',()=>signQuad(B,atlas,'palace',9.4,14.2,1.17,33.0,1.02));
    stairFlight(k,B,parts,'palace-steps',{x:9,z:3.45,w:28.5,n:6});
    // Ground collision is only the wall at the back of the recessed entrance.
    // A visitor can reach the supported top tread, including at TIER 0.
    const walls=[rectangle(-36,-67.2,33,-2.0),rectangle(-36,-2,-7.1,.1),rectangle(25.7,-2,26.4,.1)];
    for(const ring of walls)k.solid(ring,14.7);
    // The forecourt is retained public paving; add only the photographed piers.
    part(B,parts,'forecourt-piers',()=>{
      for(const x of [-22,0,25]) {
        B.mat('stucco').color(white).box(x,1.35,12.2,1.8,2.7,1.8,{skip:['bottom']});
        B.color(0x4e514b).box(x,.13,12.2,1.85,.26,1.85,{skip:['bottom']});
        B.color(PALETTE.metal).box(x,3.1,12.2,.85,.75,.85);
        k.solid(rectangle(x-.9,11.3,x+.9,13.1),3.5);
      }
    });
    // Existing far-hide retires the fretwork at 220 m. The white horizontal
    // body, recessed upper bays, emblem and entrance stay in the core draw.
    B.clean();
    return {parts,signs:atlas.inventory.filter(s=>s.key==='palace'),
      plantExclusions:[k.poly],plantReuse:'installed forecourt/street trees; no new queued plants',
      ownership:'palace only; square and neighbourhood belong to cvhkhu',
      entrances:[k.toWorld(9,3.6)],lod:{tier:k.tier,exclusive:true,nearRadius:220,far:'core silhouette and entrances',extraFrameJS:0}};
  },
};
