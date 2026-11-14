// Nhà Kèn, vườn hoa Nguyễn Du. Metre estimates frozen against the owner's five
// originals on 2026-11-14; see NHAKEN2_REPORT. No photograph is shipped or loaded.
import * as THREE from 'three';
import { column } from './kit.js';
import { drawNhakenFloor } from './nhaken_floor.js';

export const DIMENSIONS = Object.freeze({
  deckRadius: 5.2, deckY: .54, riser: .18, tread: .35, approachWidth: 3.2,
  columnRadius: 4.8, shaftRadius: .255, capitalY: 4.35,
  lowerRadius: 6.3, lowerEave: 4.85, lowerTop: 5.85,
  drumRadius: 3.35, drumTop: 6.70,
  upperRadius: 4.41, upperEave: 6.86, upperPeak: 8.28,
  finialTop: 8.64, railHeight: .65,
});
export const PALETTE = Object.freeze({ shaft: 0xc49a66, cream: 0xe9dfc9, tile: 0xffa264, frame: 0x936b60, step: 0xa18e80 });
const TAU = Math.PI * 2, A0 = Math.PI / 8;
const octagon = (r) => Array.from({ length: 8 }, (_, i) => [r * Math.cos(A0 + i * TAU / 8), r * Math.sin(A0 + i * TAU / 8)]);
let floorMaterial;
function mosaic(k) {
  if (floorMaterial) return floorMaterial;
  const cv = document.createElement('canvas');
  cv.width = cv.height = k.tier >= 2 ? 1024 : 512;
  drawNhakenFloor(cv.getContext('2d'), cv.width, 1411);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = k.tier >= 2 ? 8 : 4;
  floorMaterial = new THREE.MeshLambertMaterial({ map });
  return floorMaterial;
}

// Small ridge with an actual raised cross-section. Six triangles per hip,
// merged into the cream stucco bucket at every TIER.
function ridge(B, p, q, width = .065) {
  const dx = q[0] - p[0], dz = q[2] - p[2], len = Math.hypot(dx, dz);
  const nx = -dz / len * width, nz = dx / len * width;
  const a = [p[0] + nx, p[1] + .025, p[2] + nz], b = [p[0] - nx, p[1] + .025, p[2] - nz];
  const c = [q[0] + nx, q[1] + .025, q[2] + nz], d = [q[0] - nx, q[1] + .025, q[2] - nz];
  const e = [p[0], p[1] + .095, p[2]], f = [q[0], q[1] + .095, q[2]];
  B.poly([a, c, f, e]); B.poly([e, f, d, b]);
  B.poly([a, e, b]); B.poly([c, d, f]);
}

function roof(B, radius, y, topRadius, topY) {
  const outer = octagon(radius), inner = octagon(topRadius);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8, a = outer[i], b = outer[j], c = inner[i], d = inner[j];
    const p = [a[0], y, a[1]], q = [b[0], y, b[1]], u = [c[0], topY, c[1]], v = [d[0], topY, d[1]];
    B.mat('tileVN').color(PALETTE.tile);
    if (topRadius) B.poly([q, p, u, v]); else B.poly([q, p, [0, topY, 0]]);
    B.mat('stucco').color(PALETTE.cream);
    const down = r => [r[0], r[1] - .13, r[2]];
    if (topRadius) B.poly([down(p), down(q), down(v), down(u)]);
    else B.poly([down(p), down(q), [0, topY - .13, 0]]);
    B.poly([p, q, down(q), down(p)]);
    ridge(B, p, topRadius ? u : [0, topY, 0]);
  }
}

export function build(k) {
  const D = DIMENSIONS;
  k.frameFace(k.face, k.lm);
  const B = k.builder({ aliases: { flat: 'stucco' } });
  const deck = octagon(D.deckRadius), columns = octagon(D.columnRadius);
  const apothem = D.deckRadius * Math.cos(A0);
  B.mat('stucco').color(PALETTE.step).prism(deck, .15, D.deckY, { top: false });
  // One continuous octagonal floor, one material and one world-scale UV field.
  B.use('nhaken_floor', mosaic(k), { raw: true }).color(0xffffff);
  B.poly(deck.slice().reverse().map(([x,z]) => [x,D.deckY,z]),
    deck.slice().reverse().map(([x,z]) => [x / (D.deckRadius * 2) + .5, z / (D.deckRadius * 2) + .5]));

  // Ground -> three treads -> deck, with an equal opening at the opposite exit.
  // Terrace rows are the production bridge/deck support API, not visual steps.
  k.terrace({ id: 'nhaken_deck', kind: 'straight', frame: { ox: 0, oz: 0, th: 0 },
    ring: deck, u0: -D.deckRadius, u1: D.deckRadius,
    rows: [{ d0: -D.deckRadius, d1: D.deckRadius, y: D.deckY }], stairs: [], solidBelow: true });
  B.mat('stucco').color(PALETTE.step);
  for (const side of [-1, 1]) {
    const rows = [];
    for (let s = 0; s < 3; s++) {
      const lo = apothem + s * D.tread, hi = lo + D.tread, y = (3 - s) * D.riser;
      B.box(0, (.15 + y) / 2, side * (lo + hi) / 2, D.approachWidth, y - .15, D.tread, { skip: ['bottom'] });
      rows.push({ d0: side > 0 ? lo : -hi, d1: side > 0 ? hi : -lo, y });
    }
    rows.sort((a,b) => a.d0 - b.d0);
    const z0 = side > 0 ? apothem : -apothem - 3 * D.tread, z1 = side > 0 ? apothem + 3 * D.tread : -apothem;
    k.terrace({ id: 'nhaken_steps_' + side, kind: 'straight', frame: { ox: 0, oz: 0, th: 0 },
      ring: [[-1.6,z0],[1.6,z0],[1.6,z1],[-1.6,z1]], u0: -1.6, u1: 1.6,
      rows, stairs: [], solidBelow: true });
  }

  for (const [x,z] of columns) {
    B.mat('stucco').color(PALETTE.shaft);
    B.cyl(x,z,D.deckY,D.deckY+.15,.33,.29,k.hi ? 16 : 8);
    if (k.hi) column(B,x,z,D.deckY+.15,D.capitalY-D.deckY-.30,{ r:D.shaftRadius,n:16,base:false,capital:false });
    else B.cyl(x,z,D.deckY+.15,D.capitalY-.15,D.shaftRadius,.22,8);
    B.color(PALETTE.cream).cyl(x,z,D.capitalY-.15,D.capitalY,.22,.36,k.hi ? 16 : 8);
    B.box(x,D.capitalY+.045,z,.72,.09,.72,{skip:['bottom','top']});
    k.solid(octagon(.31).map(([a,b]) => [a+x,b+z]),D.capitalY);
  }
  // Hollow continuous cream entablature; an open pavilion has no solid ceiling
  // cylinder through the interior or an invisible disc through its walkway.
  const beamOuter = octagon(5.04), beamInner = octagon(4.40);
  B.color(PALETTE.cream);
  for (let i = 0; i < 8; i++) {
    const j=(i+1)%8, a=beamOuter[i],b=beamOuter[j],c=beamInner[i],d=beamInner[j];
    B.poly([[a[0],4.35,a[1]],[b[0],4.35,b[1]],[b[0],4.72,b[1]],[a[0],4.72,a[1]]].reverse());
    B.poly([[c[0],4.35,c[1]],[d[0],4.35,d[1]],[d[0],4.72,d[1]],[c[0],4.72,c[1]]]);
    B.poly([[a[0],4.35,a[1]],[b[0],4.35,b[1]],[d[0],4.35,d[1]],[c[0],4.35,c[1]]]);
  }
  roof(B,D.lowerRadius,D.lowerEave,D.drumRadius,D.lowerTop);
  // The lower roof ends exactly at the drum, with no hidden full cone.
  const drum = octagon(D.drumRadius);
  for (let i=0;i<8;i++) {
    const a=drum[(i+1)%8], b=drum[i];
    B.push(); const L=B.onWall(a,b);
    const count=k.hi?3:1, width=.46, pitch=.67, holes=[];
    for(let j=0;j<count;j++){const mid=L/2+(j-(count-1)/2)*pitch;holes.push({u0:mid-width/2,u1:mid+width/2,v0:6.02,v1:6.49,depth:.065});}
    B.mat('stucco').color(PALETTE.cream).wall(L,D.lowerTop,D.drumTop,holes,{capColor:0x343934});
    for(const h of holes) {
      // Two raised diagonal grille bars, with real recess behind the opening.
      const cx=(h.u0+h.u1)/2, cy=(h.v0+h.v1)/2;
      for(const s of [-1,1]) {
        B.push().translate(cx,cy,-.012).rotateZ(s*Math.PI/4);
        B.quad([-.025,-.29,0],[.025,-.29,0],[.025,.29,0],[-.025,.29,0]); B.pop();
      }
    }
    B.pop();
  }
  roof(B,D.upperRadius,D.upperEave,0,D.upperPeak);
  // One finial, ending in non-degenerate triangular faces.
  B.mat('stucco').color(PALETTE.cream).cyl(0,0,D.upperPeak+.025,8.42,.10,.12,8);
  const tip = octagon(.12);
  for(let i=0;i<8;i++){const a=tip[i],b=tip[(i+1)%8];B.poly([[b[0],8.42,b[1]],[a[0],8.42,a[1]],[0,D.finialTop,0]]);}

  // Six closed rail bays, with front/rear bays left open. Reddish frame and
  // cream horizontal bars stay geometry at all TIERs, including T0.
  for(let i=0;i<8;i++) {
    if(i===1||i===5)continue;
    const a=columns[i],b=columns[(i+1)%8];
    B.push(); const L=B.onWall(a,b,D.deckY);
    B.color(PALETTE.frame);
    B.box(L/2,D.railHeight-.045,0,L,.09,.16,{skip:['bottom']});
    B.box(L/2,.065,0,L,.13,.14,{skip:['bottom']});
    for(const x of [L*.25,L*.75])B.box(x,D.railHeight/2,0,.10,D.railHeight,.14,{skip:['bottom','top']});
    B.color(PALETTE.cream);
    for(const y of [.25,.40,.55])B.quad([.12,y-.025,.015],[L-.12,y-.025,.015],[L-.12,y+.025,.015],[.12,y+.025,.015]);
    B.pop();
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*.08,nz=dx/len*.08;
    k.solid([[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],D.deckY+D.railHeight);
  }
  // The installed base setting has no royal palms inside 40 m of this anchor.
  // Four exact placements stay inside the existing 12 m fabric clearance, use
  // the shared cau8 kit, and leave both axial walks clear. No lawn is claimed.
  for(const x of [-8.2,8.2])for(const z of [-5.8,5.8])k.plant('cau',x,z,{h:11,variant:0,exact:1});
  // Two static park lamp posts: white lenses and a dark frame, no light source.
  for(const x of [-6.7,6.7]) {
    const z=6.8;
    B.mat('stucco').color(0x747b78).cyl(x,z,.15,3.45,.055,.045,4);
    B.color(0xdadbc9).cyl(x,z,3.45,3.9,.10,.38,4);
    B.color(0x303735);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2,b=(i+1)*Math.PI/2;
      const p=[x+.44*Math.cos(a),3.92,z+.44*Math.sin(a)],q=[x+.44*Math.cos(b),3.92,z+.44*Math.sin(b)];
      B.poly([q,p,[x,3.99,z]]);
      const nx=-Math.sin(a)*.018,nz=Math.cos(a)*.018;
      B.quad([x+.10*Math.cos(a)+nx,3.45,z+.10*Math.sin(a)+nz],
        [x+.10*Math.cos(a)-nx,3.45,z+.10*Math.sin(a)-nz],
        [x+.38*Math.cos(a)-nx,3.9,z+.38*Math.sin(a)-nz],
        [x+.38*Math.cos(a)+nx,3.9,z+.38*Math.sin(a)+nz]);
    }
    k.collider(x,z,.12);
  }
  // Reposition the existing discovery board off the approach; no new sign.
  return { survey: 'NHAKEN2-2026-11-14-estimates', deckY:D.deckY, roofLevels:2, plantsAdded:4, lampsAdded:2, surfaces:3,
    signMove:{nhaken:k.toWorld(-6.8,9)} };
}

export default { build };
