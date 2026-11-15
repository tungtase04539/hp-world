// Original, deterministic artwork. Owner photographs are reference evidence only.
import { HI } from './kit.js';
export const CAMPUS_COLOURS = Object.freeze({
  ochre: '#f5d497', cream: '#d8ccb2', trim: '#f3eee0', green: '#386b70',
  curb: '#dfb044', tread: '#722e29', drum: '#af2833', wood: '#38251d',
  board: '#24543b', soil: '#55633b', iron: '#283b35', white: '#ffffff',
  fascia: '#b66a4d', soffit: '#e4d7b7',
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
});

// The old square occupies the top third without resampling. Its UV transform
// is v'=(2+v)/3; the new yard and detail pages share its existing draw call.
export function paintCampusAtlas(g, W) {
  // One guard row also contains GPU Canvas2D's antialiased clip edge in the
  // main-thread fallback. No paving stroke reaches the street's last texel.
  g.save();g.beginPath();g.rect(0,W+1,W,2*W-1);g.clip();
  g.save();
  g.translate(0, W); g.scale(W / 32.5, W / 38.5);
  g.fillStyle = '#ddc1ac'; g.fillRect(0, 0, 32.5, 38.5);
  // Two cement motifs: inset squares and interlocking quarter-circle ribbons.
  for (let x = 0; x < 32.5; x += .5) for (let y = 0; y < 38.5; y += .5) {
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
  // Leave the planted row and the fixed flagpole outside the playing lines.
  const x = 34.9 - 19.75, y = 24.5 - 14.5;
  g.strokeRect(x, y, 15, 28); g.beginPath();
  g.moveTo(x, y + 14); g.lineTo(x + 15, y + 14); g.stroke();
  g.beginPath(); g.arc(x + 7.5, y + 14, 1.8, 0, Math.PI * 2); g.stroke();
  for (const sy of [y, y + 28 - 5.8]) g.strokeRect(x + 5.05, sy, 4.9, 5.8);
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
  g.fillStyle=CAMPUS_COLOURS.trim;g.fillRect(.45*W,.84*W,.54*W,.04*W);
  g.fillStyle=CAMPUS_COLOURS.ochre;g.fillRect(.47*W,.847*W,.50*W,.026*W);
  names.forEach((name, i) => { g.fillStyle = CAMPUS_COLOURS[name]; g.fillRect(i * W / names.length, .89 * W, W / names.length + 1, .11 * W); });
  g.restore();
  g.restore();
}
