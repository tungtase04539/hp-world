// CVHKHU2: owner photographs 14/11/2026. Metres, original canvas lettering,
// opaque surfaces and merged geometry. The hospital is a different landmark.
import * as THREE from 'three';
import { Builder, material } from './kit.js';
import SIGNS from '../../content/lm/cvhkhu2_signs.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain } from '../shared/ui_text.js';

// Only-activation and the local fallback must paint the same three existing
// Vietnamese font subsets as the worker before their atlas is cached.
async function prepareSignFont() {
  const set=globalThis.document?.fonts||globalThis.fonts;
  if(typeof FontFace!=='function'||!set)return;
  const source=import.meta.url.startsWith('blob:')?globalThis.location.href:import.meta.url;
  const cssURL=new URL('../../css/ui3/fonts.css',source),response=await fetch(cssURL);
  if(!response.ok)throw Error('cvhkhu2 font declarations unavailable');
  const css=await response.text(),faces=[...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(m=>m[1])
    .filter(block=>/font-family:\s*['"]?Be Vietnam Pro['"]?/.test(block)&&/font-weight:\s*700\s*(;|$)/.test(block));
  if(faces.length!==3)throw Error('cvhkhu2 requires the three existing Vietnamese subsets');
  await Promise.all(faces.map(async block=>{
    const relative=/src:\s*url\(\s*['"]?([^'"\s)]+)/.exec(block)[1],unicodeRange=/unicode-range:\s*([^;]+)/.exec(block)[1].trim(); // HOTFIX-F1
    set.add(await new FontFace('Be Vietnam Pro',`url("${new URL(relative,cssURL).href}")`,{style:'normal',weight:'700',unicodeRange}).load());
  }));
}
await prepareSignFont().catch(error=>console.warn("cvhkhu2 font fallback",error)); // HOTFIX-F1

const TEXT = contentTable(SIGNS, 'content/lm/cvhkhu2_signs.json');
const atlases = new Map();
export const PALETTE = Object.freeze({ white:0xf2efe6, stone:0xa8a59b, dark:0x454e4b,
  glass:0x929e97, gold:0xd5b65f, orange:0xe07a1f, metal:0xa7b6b6, green:0x4d6941 });
export const PALACE_FRAME = Object.freeze({ ox:1022.2, oz:1042.65, th:Math.atan2(-.915,.402) });
const latticeMaterials = new Map();
let brightStucco;

// One continuous, regular jali. Every light bar meets the outer frame; there
// are no detached strokes or letter-like islands at either raster resolution.
export function drawLattice(g,w,h) {
  g.fillStyle='#465c60';g.fillRect(0,0,w,h);
  g.fillStyle='#f2efe6';
  const columns=28,rows=4,bar=Math.max(2,Math.round(h/48));
  for(let i=0;i<=columns;i++)g.fillRect(Math.round(i*(w-bar)/columns),0,bar,h);
  for(let i=0;i<=rows;i++)g.fillRect(0,Math.round(i*(h-bar)/rows),w,bar);
}
function latticeMaterial(k) {
  const w=k.hi?1024:512,h=w/7;
  let m=latticeMaterials.get(w);
  if(!m){const c=document.createElement('canvas');c.width=w;c.height=Math.round(h);
    drawLattice(c.getContext('2d'),c.width,c.height);const map=new THREE.CanvasTexture(c);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    m=new THREE.MeshLambertMaterial({map,depthWrite:true});m.name='cvhkhu2_lattice';latticeMaterials.set(w,m);}
  return m;
}

// The worker deliberately serializes expanded audit buffers. Restore this
// module's own GPU instances after hydration using its immutable descriptors;
// fallback already has InstancedMesh from Builder.instances. No codec changes.
export function finishMeshes(meshes,info) {
  // Material JSON stores colour as bounded hex. Restore this private stucco's
  // brighter diffuse term after hydration, identically on the local path.
  for(const mesh of meshes){
    if(/^lmp_viettiep_stucco(?:_far)?$/.test(mesh.name))mesh.material.color.setRGB(3.1,3.1,3.02);
    if(/^lmp_(?:viettiep|cvhkhu)_cvh_signs$/.test(mesh.name))mesh.material.color.setRGB(1.35,1.35,1.35);
  }
  for(const row of info.instances||[]) {
    const at=meshes.findIndex(m=>m.name.endsWith('_'+row.key));if(at<0||meshes[at].isInstancedMesh)continue;
    const old=meshes[at],q=row.prototype,g=new THREE.BufferGeometry();
    for(const [key,field,size]of [['position','p',3],['normal','n',3],['color','c',3],['uv','u',2]])g.setAttribute(key,new THREE.Float32BufferAttribute(q[field],size));
    g.setIndex(q.i);g.computeBoundingSphere();const m=new THREE.InstancedMesh(g,old.material,row.matrices.length);
    row.matrices.forEach((a,i)=>{m.setMatrixAt(i,new THREE.Matrix4().fromArray(a));m.setColorAt(i,new THREE.Color(...row.colors[i]));});
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();
    m.name=old.name;m.userData={...old.userData};old.geometry.dispose();meshes[at]=m;
  }
  return meshes;
}
export function instanceReceipt(B,key) {
  const b=[...B.bufs.values()].find(b=>b.mk===key),q=b.instances.q;
  return {key,prototype:Object.fromEntries(['p','n','c','u','i'].map(k=>[k,[...q[k]]])),matrices:b.instances.matrices.map(m=>m.toArray()),colors:b.instances.colors.map(c=>[...c])};
}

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

function paintLetter(g, key, box, colour, inventory, heightFraction=.56) {
  const value=contentText(TEXT,key), text=uiPlain(value);
  let font=Math.floor(box.h*heightFraction);
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=colour;
  do {
    g.font=`700 ${font}px "Be Vietnam Pro", Arial, sans-serif`;
    const m=g.measureText(text),height=(m.actualBoundingBoxAscent||font)+(m.actualBoundingBoxDescent||font*.22);
    if(m.width<=box.w*.94&&height<=box.h*.98)break;
    font--;
  }while(font>8);
  const m=g.measureText(text), ascent=m.actualBoundingBoxAscent||font, descent=m.actualBoundingBoxDescent||font*.22;
  const x=box.x+box.w/2,y=box.y+(box.h+ascent-descent)/2;
  drawUiText(g,value,x,y);
  inventory.push({key,text,font,box:{...box},ink:{left:x-m.width/2,right:x+m.width/2,top:y-ascent,bottom:y+descent}});
}
export function drawSignAtlas(g,w,h,{emission=false}={}) {
  const inventory=[];
  // The upper half retains the sign rows. The lower half supplies the two
  // facade tiles in the SAME material bucket, with no facade emission.
  const sh=h/2;
  g.fillStyle=emission?'#000000':'#eeede7';g.fillRect(0,0,w,h);
  if(!emission) {
    g.fillStyle='#f6e5c8';g.fillRect(0,0,w,sh*.26);
    paintLetter(g,'palace',{x:0,y:0,w,h:sh*.25},'#1b2a3a',inventory,.75);
    paintLetter(g,'youth',{x:0,y:sh*.28,w,h:sh*.25},'#164b78',inventory);
  }
  g.fillStyle=emission?'#e6cf9a':'#f6e5c8';g.fillRect(0,sh*.58,w,sh*.42);
  // Fill the short title's row; black emission leaves the diffuse ink dark
  // against the lit backing instead of adding warm light to the strokes.
  paintLetter(g,'night',{x:w*.25,y:sh*.58,w:w*.50,h:sh*.42},emission?'#000000':'#1b2a3a',inventory,1.05);
  g.fillStyle=emission?'#ffd49a':'#f6e5c8';g.fillRect(0,sh*.54,w*.04,sh*.035);
  if(!emission) {
    drawFacade(g,0,h*.52,w*.60,h*.46,{floors:10,bays:5});
    drawFacade(g,w*.64,h*.52,w*.36,h*.46,{floors:4,bays:8});
  }
  return inventory;
}
// Original canvas panels: warm plaster, thin joints, continuous floor bands
// and recessed blue-grey slots. The reference photos never become textures.
export function drawFacade(g,x,y,w,h,{floors,bays}) {
  g.fillStyle='#eee8d9';g.fillRect(x,y,w,h);
  for(let r=0;r<floors;r++) {
    const top=y+r*h/floors,fh=h/floors;
    g.fillStyle='#c8c2b4';g.fillRect(x,top,w,Math.max(1,fh*.055));
    g.fillStyle='#faf5e9';g.fillRect(x,top+fh*.07,w,Math.max(1,fh*.06));
    for(let c=0;c<bays;c++) {
      const left=x+c*w/bays,bw=w/bays;
      g.fillStyle='#b4afa3';g.fillRect(left,top,Math.max(1,bw*.015),fh);
      g.fillStyle='#b9b8ab';g.fillRect(left+bw*.20,top+fh*.26,bw*.60,fh*.55);
      g.fillStyle='#5b827d';g.fillRect(left+bw*.24,top+fh*.30,bw*.52,fh*.44);
      g.fillStyle='#e3ded0';g.fillRect(left+bw*.20,top+fh*.81,bw*.60,Math.max(1,fh*.05));
    }
  }
}
export function signAtlas(k) {
  const size=k.tier<=1?1024:2048;
  let a=atlases.get(size);
  if(!a) {
    const cv=document.createElement('canvas');cv.width=size;cv.height=size/2;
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
  const rows={palace:[0,.125],youth:[.14,.265],night:[.29,.5]},[v0,v1]=rows[key];
  // A short title needs a narrower atlas crop than the long official names;
  // sampling the full row squeezed PHỐ ĐÊM into thin, illegible strokes.
  const [u0,u1]=key==='night'?[.255,.745]:[0,1];
  B.use('cvh_signs',atlas.material).color(0xffffff);
  const ao=B.ao;B.ao=false;
  B.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],[[u0,1-v1],[u1,1-v1],[u1,1-v0],[u0,1-v0]]);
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
  finishMeshes,
  build(k) {
    k.frame(PALACE_FRAME.ox,PALACE_FRAME.oz,PALACE_FRAME.th);
    const B=k.builder();B.cvhIndex=0;
    const parts={},atlas=signAtlas(k),white=PALETTE.white;
    if(!brightStucco){brightStucco=material('stucco').clone();brightStucco.name='cvhkhu2_white_stucco';brightStucco.color.setRGB(3.1,3.1,3.02);}
    B.custom.set('stucco',{m:brightStucco,tile:4,raw:false});
    // Keep the surveyed irregular footprint. The left glazed wing and taller
    // rear auditorium are individual volumes, not a cream central cuboid.
    const local=k.polyLocal().map(([x,z])=>[x*.987,z<0?z+.4:z-.4]);
    part(B,parts,'palace-body',()=>{
      B.mat('stucco').color(white).prism(local,.05,10.3,{sides:false});
      // Keep the mapped shell, but leave the two glazed frontage edges open.
      // The old opaque prism wall covered part of the left curtain wall.
      const area=local.reduce((n,a,i)=>{const b=local[(i+1)%local.length];return n+a[0]*b[1]-b[0]*a[1];},0);
      for(let i=0;i<local.length;i++){
        if(i===0||i===14)continue;
        let a=local[i],b=local[(i+1)%local.length];if(area>0)[a,b]=[b,a];
        B.quad([a[0],.05,a[1]],[b[0],.05,b[1]],[b[0],10.3,b[1]],[a[0],10.3,a[1]]);
      }
    });
    part(B,parts,'left-wing',()=>{
      B.color(white).box(-21,12.45,-14,28,4.3,24,{skip:['bottom']});
      pane(B,-35.2,.9,-7.0,9.35,3.32);
      for(let i=0;i<=10;i++)B.color(white).box(-35.2+i*2.82,5.1,3.6,.18,8.7,.55,{skip:['bottom']});
      for(const y of [.8,5.2,9.5])B.color(white).box(-21.1,y,3.65,28.4,.25,.7,{skip:['bottom']});
    });
    part(B,parts,'entrance-glass',()=>{
      pane(B,-6.6,.9,25.7,5.0,.25,PALETTE.glass);
      for(let i=0;i<9;i++)B.color(white).box(-6.4+i*4,2.9,.58,.25,4.0,.6,{skip:['bottom']});
    });
    part(B,parts,'horizontal-bands',()=>{
      // A real recess: four coplanar fascia pieces surround the jali,
      // leaving its panel clear of the wall's depth buffer.
      B.color(white).box(9.4,5.275,.6,34.2,.45,1.0,{skip:['bottom']});
      B.box(9.4,8.725,.6,34.2,.15,1.0,{skip:['bottom']});
      B.box(-7.3,7.075,.6,.8,3.15,1.0,{skip:['bottom']});
      B.box(21,7.075,.6,11,3.15,1.0,{skip:['bottom']});
      B.box(9.4,10.5,.6,34.2,.55,1.0,{skip:['bottom']});
      B.box(9.4,14.2,.6,34.2,1.65,1.0,{skip:['bottom']});
    });
    part(B,parts,'upper-windows',()=>{
      pane(B,-7.25,10.8,26.0,13.6,-.10,0x908879);
      for(let i=0;i<=12;i++)B.color(white).box(-7.3+i*2.78,12.2,.30,.15,2.85,.80,{skip:['bottom']});
    });
    // A single recessed painted quad replaces the disconnected fin fragments.
    part(B,parts,'fret-grid',()=>{
      B.use('cvh_lattice',latticeMaterial(k)).color(0xffffff);
      const ao=B.ao;B.ao=false;
      B.quad([-6.9,5.5,.70],[15.5,5.5,.70],[15.5,8.65,.70],[-6.9,8.65,.70],[[0,0],[1,0],[1,1],[0,1]]);
      B.ao=ao;B.mat('stucco');
    });
    part(B,parts,'orange-emblem',()=>{
      B.color(PALETTE.orange).push().translate(21.0,7.1,1.25).rotateX(Math.PI/2);
      B.lathe(0,0,[[1.53,0],[1.53,.09]],k.hi?40:24,{cap:true,capBottom:true});B.pop();
      B.color(PALETTE.gold).push().translate(21,7.1,1.39).rotateX(Math.PI/2);
      B.lathe(0,0,[[1.39,0],[1.47,.025],[1.53,0]],k.hi?40:24);B.pop();
      // Simple original raised leaf relief; no radial ticks or clock hands.
      B.color(0xf8dea2);
      for(const s of [-1,1])B.tube([[21+s*.12,6.25,1.40],[21+s*.62,6.75,1.40],[21+s*.65,7.45,1.40],[21+s*.2,7.85,1.40]],.07,4);
      B.box(21,7.03,1.41,.18,1.10,.06);
    });
    part(B,parts,'palace-name',()=>signQuad(B,atlas,'palace',9.4,14.2,1.17,33.0,1.52));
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
    // Three repeated sets outside the monument square share one GPU instance
    // prototype: a bollard, a slim flagpole and a globe lamp. All are charged
    // as expanded triangles by the unchanged checker.
    const prototype=new Builder();prototype.ao=false;
    prototype.color(0x9a9f98).cyl(-1.2,0,0,.8,.12,.10,6,{cap:true});
    prototype.color(PALETTE.metal).cyl(0,0,0,7,.045,.03,5,{cap:true});
    prototype.color(PALETTE.metal).cyl(1.2,0,0,3.3,.06,.045,6,{cap:true});
    prototype.color(0xf2ecce).lathe(1.2,0,[[.04,3.3],[.23,3.45],[.23,3.65],[.04,3.8]],8,{cap:true});prototype.clean();
    part(B,parts,'outside-props',()=>B.instances('cvh_props',prototype,[-22,0,25].map(x=>({p:[x,0,10]})),material('stucco')));
    const instances=[instanceReceipt(B,'cvh_props')];
    for(const x of [-22,0,25])for(const dx of [-1.2,0,1.2])k.collider(x+dx,10,.13);
    // The existing far-hide scheduler switches the entire near building and
    // this independent, cheap silhouette. There is no landmark frame callback.
    B.lodTier('far');
    part(B,parts,'far-silhouette',()=>{
      B.mat('stucco').color(white).box(-3,5.2,-19,69,10.4,38,{skip:['bottom']});
      B.box(9.4,12.2,-2,34.2,5.2,4,{skip:['bottom']});
      pane(B,-6.6,.9,25.7,5,.25,PALETTE.glass);
    });B.lodTier('core');
    B.clean();
    return {parts,instances,signs:atlas.inventory.filter(s=>s.key==='palace'),
      plantExclusions:[k.poly,rectangle(-34,0,30,74).map(p=>k.toWorld(...p))],plantReuse:'installed avenue trunks retained; facade strip inside palace parcel thinned; no queued plants',
      ownership:'palace only; square and neighbourhood belong to cvhkhu',
      entrances:[k.toWorld(9,3.6)],lod:{tier:k.tier,exclusive:true,nearRadius:220,far:'independent low-detail silhouette and entrance',extraFrameJS:0}};
  },
};
