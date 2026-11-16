// Original, deterministic artwork. Owner photographs are reference evidence only.
import {paintDetailAtlas} from './thptnq_detail.js';
import { HI } from './kit.js';
export const CAMPUS_COLOURS = Object.freeze({
  ochre: '#f3d9a4', cream: '#d8ccb2', trim: '#f3eee0', green: '#386b70',
  curb: '#dfb044', tread: '#722e29', drum: '#af2833', wood: '#38251d',
  board: '#24543b', soil: '#55633b', iron: '#283b35', white: '#ffffff',
  fascia: '#b66a4d', soffit: '#847d6a',
  // Median of the three unoccluded N124 upper-wall patches, not its dark
  // window recesses. Keep yellow in the shaded arcade instead of grey cream.
  shadedOchre: '#d1b989',
});
// The old street/sign texels occupy v>=2/3 and receive exactly zero added light.
// Standard emissiveMap + facadeMats survive worker and IndexedDB hydration.
// The existing city day/night system controls intensity; no campus callback.
export function lightCampusAtlas(m, W, THREE) {
  const cv=document.createElement('canvas');cv.width=W;cv.height=3*W;
  const g=cv.getContext('2d');paintCampusAtlas(g,W);
  // A separate night island lights the timber openings on both floors. Using
  // the green diffuse slats here absorbed almost all of the warm night fill.
  g.fillStyle='#ffe1a4';g.fillRect(.03*W,2.065*W,.37*W,.72*W);
  g.fillStyle='#b89b63';
  for(let i=1;i<6;i++)g.fillRect((.03+.37*i/6)*W,2.065*W,.006*W,.72*W);
  g.fillStyle='#000000';g.fillRect(0,0,W,W);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;
  m.emissiveMap=t;m.emissive.setRGB(.28,.266,.24);m.emissiveIntensity=0;
  return m;
}
const names = Object.keys(CAMPUS_COLOURS);
export function campusColourUV(name) {
  const i = names.indexOf(name);
  if (i < 0) throw new TypeError('unknown campus colour');
  return [(i + .5) / names.length, .018];
}
export const CAMPUS_UV = Object.freeze({
  yard: [[0, 1 / 3], [1, 1 / 3], [1, 2 / 3], [0, 2 / 3]],
  paving: [[0,1/3],[8/32.5,1/3],[8/32.5,2/3],[0,2/3]],
  door: [[.015, .053], [.415, .053], [.415, .325], [.015, .325]],
  rail: [[.45,.04],[.99,.04],[.99,.055],[.45,.055]],
  corridor: [[.45, .055], [.99, .055], [.99, .18], [.45, .18]],
  // Opaque iron backing and >=6 px bars at W=512 survive distant mipmaps.
  gateLeaf: [[.02,.19],[.40,.19],[.40,.315],[.02,.315]],
});

// Replace only the map of the registered nq_louvres material. Four authored
// cells: rectangular shutters, segmental shutters, green glass, blind panel.
export function campusWindowMap(THREE){
  const cv=document.createElement('canvas'),S=HI?512:256;cv.width=2*S;cv.height=2*S;
  const g=cv.getContext('2d');
  for(let cell=0;cell<4;cell++){
    const x=(cell%2)*S,y=Math.floor(cell/2)*S;
    g.save();g.translate(x,y);g.scale(S/256,S/256);
    g.fillStyle='#e5c994';g.fillRect(0,0,256,256);
    // The shaded inner rim, pale archivolt and lower sill read at T1 too.
    g.fillStyle='#f3edda';g.fillRect(8,8,240,240);
    g.fillStyle='#8a7b60';g.fillRect(18,18,220,220);
    g.fillStyle=cell===3?'#d7b870':'#183e38';g.fillRect(26,26,204,204);
    if(cell===1){
      g.fillStyle='#d7bd87';g.beginPath();g.moveTo(8,8);g.lineTo(248,8);g.lineTo(248,57);
      g.quadraticCurveTo(128,-7,8,57);g.closePath();g.fill();
      g.strokeStyle='#f6f0dd';g.lineWidth=11;g.beginPath();g.moveTo(18,61);g.quadraticCurveTo(128,-3,238,61);g.stroke();
      g.fillStyle='#fff5dd';g.fillRect(121,15,14,31);
    }
    if(cell<2){
      for(let leaf=0;leaf<2;leaf++){
        const lx=30+leaf*101;g.fillStyle='#386f58';g.fillRect(lx,56,95,166);
        g.fillStyle='#1d4b3c';for(let i=0;i<17;i++)g.fillRect(lx+7,61+i*9,81,4);
        g.fillStyle='#619077';for(let i=0;i<17;i++)g.fillRect(lx+7,60+i*9,81,2);
        g.strokeStyle='#95ad87';g.lineWidth=3;g.strokeRect(lx+3,56,89,166);
      }
      g.fillStyle='#153f33';g.fillRect(125,48,6,180);
    }else if(cell===2){
      g.fillStyle='#547d78';g.fillRect(30,30,196,196);
      g.fillStyle='#7da29a';g.beginPath();g.moveTo(34,34);g.lineTo(222,34);g.lineTo(34,190);g.fill();
      g.fillStyle='#244d43';for(let i=0;i<4;i++)g.fillRect(28+i*65,27,6,202);g.fillRect(27,124,202,7);
    }else{
      g.fillStyle='#f3edda';g.fillRect(32,31,192,6);g.fillRect(32,219,192,6);g.fillRect(32,31,6,194);g.fillRect(218,31,6,194);
    }
    g.fillStyle='#fff3d8';g.fillRect(7,235,242,9);g.fillStyle='#8c7855';g.fillRect(14,244,228,6);
    g.restore();
  }
  const map=new THREE.CanvasTexture(cv);map.name='nq_b3_window_panels';map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;return map;
}
export function campusPanelUV(cell=0){
  const u=cell%2*.5,v=cell<2?.5:0;
  return [[u+.004,v+.004],[u+.496,v+.004],[u+.496,v+.496],[u+.004,v+.496]];
}

// The old square occupies the top third without resampling. Its UV transform
// is v'=(2+v)/3; the new yard and detail pages share its existing draw call.
export function paintCampusAtlas(g, W) {
  // One guard row also contains GPU Canvas2D's antialiased clip edge in the
  // main-thread fallback. No paving stroke reaches the street's last texel.
  g.save();g.beginPath();g.rect(0,W+1,W,2*W-1);g.clip();
  g.save();
  g.translate(0, W); g.scale(W / 52, W / 32);
  g.fillStyle = '#ddc1ac'; g.fillRect(0, 0, 52, 32);
  // Two cement motifs: inset squares and interlocking quarter-circle ribbons.
  for (let x = 0; x < 52; x += .5) for (let y = 0; y < 32; y += .5) {
    let hash=(Math.imul(Math.round(x*2)+17,73856093)^Math.imul(Math.round(y*2)+23,19349663))>>>0;
    hash=Math.imul(hash^(hash>>>13),1274126177)>>>0;
    const odd = (hash>>>8)%2;
    g.fillStyle = ['#ddc1ac','#d6c1b2','#e5c0b0','#dbbba4'][hash%4]; g.fillRect(x, y, .5, .5);
    g.strokeStyle = '#938475'; g.lineWidth = .025;
    g.strokeRect(x + .012, y + .012, .476, .476);
    g.save();g.translate(x+.25,y+.25);g.rotate((hash%4)*Math.PI/2);g.translate(((hash>>>12)%3-1)*.025,((hash>>>17)%3-1)*.025);g.translate(-x-.25,-y-.25);
    g.lineWidth=.032;
    if (odd) { g.strokeRect(x + .10, y + .10, .30, .30); g.strokeRect(x + .16, y + .16, .18, .18); }
    else { for (const r of [.11, .18]) { g.beginPath(); g.arc(x + .25, y + .25, r, 0, Math.PI * 2); g.stroke(); } }
    g.restore();
  }
  g.strokeStyle = '#f7f4e7'; g.lineWidth = .05;
  // The long court axis runs from the west clock block toward the main gate.
  const x = 36 - 23, y = 46.5 - 40;
  g.strokeRect(x, y, 28, 15); g.beginPath();
  g.moveTo(x + 14, y); g.lineTo(x + 14, y + 15); g.stroke();
  g.beginPath(); g.arc(x + 14, y + 7.5, 1.8, 0, Math.PI * 2); g.stroke();
  for (const sx of [x, x + 28 - 5.8]) g.strokeRect(sx, y + 5.05, 5.8, 4.9);
  g.restore();
  g.save(); g.translate(0, 2 * W);
  g.fillStyle = CAMPUS_COLOURS.cream; g.fillRect(0, 0, W, W);
  // Green timber panels, slats and a fanlight; no text or photographic pixels.
  const dx = .015 * W, dy = .025 * W, dw = .4 * W, dh = .815 * W;
  g.fillStyle = '#21434a'; g.fillRect(dx, dy, dw, dh);
  g.fillStyle = '#386b70';
  for (let leaf = 0; leaf < 2; leaf++) {
    const lx = dx + dw * (.035 + leaf * .49), lw = dw * .44;
    g.fillRect(lx, dy + dh * .035, lw, dh * .92);
    g.fillStyle = '#284e57';
    for (let j = 0; j < 17; j++) g.fillRect(lx + lw * .08, dy + dh * (.045 + j * .031), lw * .84, dh * .015);
    g.strokeStyle = '#63858a'; g.lineWidth = Math.max(1, W * .002);
    for (const yy of [.65, .80]) g.strokeRect(lx + lw * .12, dy + dh * yy, lw * .76, dh * .12);
    g.fillStyle = '#386b70';
  }
  g.fillStyle = '#163b42'; g.fillRect(dx + dw * .04, dy + dh * .025, dw * .92, dh * .15);
  g.strokeStyle = '#708d93'; g.lineWidth = Math.max(1, W * .004);
  for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(dx + dw * i / 7, dy + dh * .025); g.lineTo(dx + dw * i / 7, dy + dh * .175); g.stroke(); }
  // N116's unoccluded tiles have amber bounce; N043 supplies layout only
  // because its attached image is AI-cleaned. Both tiers use the same paint.
  g.fillStyle = '#947540'; g.fillRect(.44 * W, .445 * W, .56 * W, .39 * W);
  g.strokeStyle = '#7b633d'; g.lineWidth = Math.max(1, W * .0015);
  for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo((.44 + .56 * i / 12) * W, .445 * W); g.lineTo((.44 + .56 * i / 12) * W, .835 * W); g.stroke(); }
  for (let i = 0; i <= 18; i++) { g.beginPath(); g.moveTo(.44 * W, (.445 + .39 * i / 18) * W); g.lineTo(W, (.445 + .39 * i / 18) * W); g.stroke(); }
  // White segmental archivolt: one atlas island shared by every open bay.
  const ax=.445*W,ay=.015*W,aw=.55*W,ah=.42*W;
  g.clearRect(ax,ay,aw,ah);
  const curve=t=>HI?.95-.45*4*t*(1-t):.25-.11*4*t*(1-t);
  g.fillStyle=CAMPUS_COLOURS.ochre;g.beginPath();g.moveTo(ax,ay);g.lineTo(ax+aw,ay);
  for(let i=48;i>=0;i--){const t=i/48;g.lineTo(ax+t*aw,ay+curve(t)*ah);}g.closePath();g.fill();
  g.strokeStyle=CAMPUS_COLOURS.trim;g.lineWidth=.035*ah;g.beginPath();
  for(let i=0;i<=48;i++){const t=i/48,x=ax+t*aw,y=ay+curve(t)*ah;if(i)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();
  if(!HI){g.fillStyle=CAMPUS_COLOURS.trim;g.fillRect(ax,ay,aw*.045,ah);g.fillRect(ax+aw*.955,ay,aw*.045,ah);}
  // A new leaf island, wholly below the byte-pinned street page. Opaque dark
  // metal avoids the thin alpha-tested bars dissolving into dotted noise.
  g.fillStyle='#263c33';g.fillRect(.02*W,.055*W,.38*W,.375*W);
  g.fillStyle='#76806b';
  for(let i=0;i<12;i++)g.fillRect((.024+i*.032)*W,.06*W,Math.max(6,W*.012),.365*W);
  for(const y of [.07,.22,.39])g.fillRect(.02*W,y*W,.38*W,Math.max(6,W*.012));
  g.fillStyle=CAMPUS_COLOURS.trim;g.fillRect(.45*W,.84*W,.54*W,.04*W);
  g.fillStyle=CAMPUS_COLOURS.ochre;g.fillRect(.47*W,.847*W,.50*W,.026*W);
  names.forEach((name, i) => { g.fillStyle = CAMPUS_COLOURS[name]; g.fillRect(i * W / names.length, .89 * W, W / names.length + 1, .11 * W); });
  g.restore();
  if(typeof paintDetailAtlas==='function')paintDetailAtlas(g,W);
  g.restore();
}

let paving;
// One baked, world-aligned night map supplies the four local light pools.
// Its independent UV transform preserves the metre-scale diffuse paving.
// The existing facadeMats switch drives it in worker/cache/fallback builds.
export function lightCampusPaving(m,THREE,plan){
  if(m.userData.nqLampUV)return;
  const W=HI?512:256,P=plan.lot,x0=Math.min(...P.map(p=>p[0])),z0=Math.min(...P.map(p=>p[1])),dx=Math.max(...P.map(p=>p[0]))-x0,dz=Math.max(...P.map(p=>p[1]))-z0;
  const cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d');
  const emission=[1.25,1.0,.65],background=new THREE.Color().setRGB(.025/emission[0],.023/emission[1],.018/emission[2]).getStyle();
  g.fillStyle=background;g.fillRect(0,0,W,W);
  for(const id of ['Q1','Q2','Q3','T7']){
    const p=plan.elements[id].point,x=(p[0]-x0)/dx*W,y=(p[1]-z0)/dz*W,r=id==='T7'?4.0:3.8;
    g.save();g.translate(x,y);g.scale(W/dx,W/dz);
    const glow=g.createRadialGradient(0,0,0,0,0,r);glow.addColorStop(0,'#b5aa8a');glow.addColorStop(.28,'#9b927b');glow.addColorStop(.65,'#625f55');glow.addColorStop(1,background);
    g.fillStyle=glow;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.restore();
  }
  // The NW corner of the lot's bounding box is outside the lot. Reserve its
  // texels for lamp diffusers; no ground triangle samples this white patch.
  g.fillStyle='#fff2ce';g.fillRect(0,0,6,6);
  const map=new THREE.CanvasTexture(cv);map.name='nq_local_night_pools';map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;map.repeat.set(1/dx,1/dz);map.offset.set(-x0/dx,(z0+dz)/dz);
  m.emissiveMap=map;m.emissive.setRGB(...emission);m.emissiveIntensity=0;
  m.userData.nqLampUV=[x0+3*dx/W,-z0-3*dz/W];
}
export function campusPavingMaterial(THREE){
  if(paving)return paving;
  const cv=document.createElement('canvas'),W=HI?512:256;cv.width=cv.height=W;const g=cv.getContext('2d');
  g.fillStyle='#deded8';g.fillRect(0,0,W,W);g.strokeStyle='#96988f';g.lineWidth=W*.008;
  // Authored cement interlock, one repeat per metre, no photographic pixels.
  for(let row=-1;row<3;row++)for(let col=-1;col<3;col++){
    const x=(col+(row&1)*.5)*W/2,y=row*W/2,s=W/2;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+s*.38,y);g.lineTo(x+s*.38,y+s*.18);g.lineTo(x+s*.62,y+s*.18);g.lineTo(x+s*.62,y);g.lineTo(x+s,y);g.lineTo(x+s,y+s*.38);g.lineTo(x+s*.82,y+s*.38);g.lineTo(x+s*.82,y+s*.62);g.lineTo(x+s,y+s*.62);g.lineTo(x+s,y+s);g.lineTo(x,y+s);g.closePath();g.stroke();
  }
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
  paving=new THREE.MeshLambertMaterial({map,vertexColors:true});paving.name='lm_nq_paving';return paving;
}
