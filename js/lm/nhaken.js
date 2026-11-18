// Nhà Kèn, vườn hoa Nguyễn Du. Metre estimates frozen against the owner's five
// originals on 2026-11-14; see NHAKEN2_REPORT. No photograph is shipped or loaded.
import { nhakenAtlas, nhakenLens, bindNhakenSharedMaterials, NHAKEN_SWATCH } from './nhaken_materials.js';
export { bindNhakenSharedMaterials } from './nhaken_materials.js';

export const DIMENSIONS = Object.freeze({
  deckRadius: 5.2, deckY: .54, riser: .18, tread: .35, approachWidth: 3.2,
  columnRadius: 4.8, shaftRadius: .255, capitalY: 4.35,
  lowerRadius: 6.3, lowerEave: 4.85, lowerTop: 6.45,
  drumRadius: 3.35, drumTop: 7.30,
  upperRadius: 4.41, upperEave: 7.46, upperPeak: 10.50,
  finialTop: 10.86, railHeight: .65,
});
export const PALETTE = Object.freeze({ shaft: 0xc49a66, cream: 0xe9dfc9, tile: 0xca7c68, frame: 0x482822, step: 0xa18e80 });
const TAU = Math.PI * 2, A0 = Math.PI / 8;
const octagon = (r) => Array.from({ length: 8 }, (_, i) => [r * Math.cos(A0 + i * TAU / 8), r * Math.sin(A0 + i * TAU / 8)]);

function atlasSurface(B, role, draw) {
  B.mat('nhaken_floor');
  const buffer = B._buf(), start = buffer.u.length, [u,v] = NHAKEN_SWATCH[role];
  draw();
  for (let i=start;i<buffer.u.length;i+=2) { buffer.u[i]=u; buffer.u[i+1]=v; }
}

// Raised, stepped knee brackets at the eight hips of both eaves. The profile
// has actual depth; the two small returns remain legible at the low tiers.
function brackets(B, radius, eaveRadius, y) {
  B.mat('stucco').color(PALETTE.cream);
  for (let i=0;i<8;i++) {
    const a=A0+i*TAU/8, length=eaveRadius-radius-.16;
    B.push().rotateY(-a).translate(radius,y-.46,0);
    const p=[[0,0],[.17,0],[length,.36],[length,.46],[0,.46]];
    B.poly(p.map(([x,y])=>[x,y,.12]));
    B.poly(p.slice().reverse().map(([x,y])=>[x,y,-.12]));
    for(let j=0;j<p.length;j++) { const q=p[j],r=p[(j+1)%p.length];
      B.quad([q[0],q[1],-.12],[r[0],r[1],-.12],[r[0],r[1],.12],[q[0],q[1],.12]);
    }
    B.pop();
  }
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
    B.mat('nhaken_floor').color(PALETTE.tile);
    // Raw atlas UVs are aligned along each eave, covering the whole slope.
    if (topRadius) B.poly([q, p, u, v],[[.998,.002],[.502,.002],[.626,.998],[.874,.998]]);
    else B.poly([q, p, [0, topY, 0]],[[.998,.002],[.502,.002],[.75,.998]]);
    B.mat('stucco').color(PALETTE.cream);
    // The photographed soffit is horizontal, not a second sloped roof all the
    // way to the peak. Keep the full tiled slope above the thin eave fascia.
    const down = r => [r[0], y - .13, r[2]];
    atlasSurface(B,'soffit',()=>{
      if (topRadius) B.poly([down(p), down(q), down(v), down(u)]);
      else B.poly([down(p), down(q), [0, y - .13, 0]]);
    });
    B.mat('stucco');
    B.poly([p, q, down(q), down(p)]);
    ridge(B, p, topRadius ? u : [0, topY, 0]);
  }
}

export function build(k) {
  const D = DIMENSIONS;
  k.frameFace(k.face, k.lm);
  const B = k.builder({ aliases: { stucco: 'flat' } });
  const deck = octagon(D.deckRadius), columns = octagon(D.columnRadius);
  const apothem = D.deckRadius * Math.cos(A0);
  B.mat('stucco').color(PALETTE.step).prism(deck, .15, D.deckY, { top: false });
  // One continuous octagonal floor, one material and one world-scale UV field.
  B.use('nhaken_floor', nhakenAtlas(k), { raw: true }).color(0xffffff);
  B.poly(deck.slice().reverse().map(([x,z]) => [x,D.deckY,z]),
    deck.slice().reverse().map(([x,z]) => [(x / (D.deckRadius * 2) + .5) / 2, z / (D.deckRadius * 2) + .5]));

  // Paved apron within the existing 12m fabric clearance. The raised planter
  // edging follows the six closed bays; both axial approaches remain open.
  B.mat('stucco').color(0xaaa9a1);
  const apron=octagon(11);
  for(let i=0;i<8;i++) {const j=(i+1)%8,a=apron[i],b=apron[j],c=deck[i],d=deck[j];
    B.poly([[b[0],.166,b[1]],[a[0],.166,a[1]],[c[0],.166,c[1]],[d[0],.166,d[1]]]);
    if(i===1||i===5)continue;
    const inner=octagon(5.42),outer=octagon(6.35),p=inner[i],q=inner[j],r=outer[i],s=outer[j];
    B.color(0x99877c).poly([[q[0],.35,q[1]],[p[0],.35,p[1]],[r[0],.35,r[1]],[s[0],.35,s[1]]]);
    B.poly([[r[0],.166,r[1]],[s[0],.166,s[1]],[s[0],.35,s[1]],[r[0],.35,r[1]]]);
    B.color(0x607d37).poly([[q[0],.37,q[1]],[p[0],.37,p[1]],[r[0],.37,r[1]],[s[0],.37,s[1]]]);
    // Six low clipped foliage tufts per bed, using the existing atlas call.
    // The axial openings have no bed, foliage or new collision obstacle.
    for(let j=0;j<6;j++) {
      const t=(j+.5)/6,x=(p[0]+r[0])/2*(1-t)+(q[0]+s[0])/2*t,z=(p[1]+r[1])/2*(1-t)+(q[1]+s[1])/2*t;
      const h=.72+(j%2)*.06,radius=.30,ux=(q[0]-p[0])/Math.hypot(q[0]-p[0],q[1]-p[1]),uz=(q[1]-p[1])/Math.hypot(q[0]-p[0],q[1]-p[1]);
      B.color(j%2?0x6e8436:0x4c6c32);
      const face=[[x-ux*radius,.34,z-uz*radius],[x+ux*radius,.34,z+uz*radius],[x+ux*radius,h,z+uz*radius],[x-ux*radius,h,z-uz*radius]],uv=[[.4375,0],[.5,0],[.5,.125],[.4375,.125]];
      B.mat('nhaken_floor').poly(face,uv).poly(face.slice().reverse(),uv.slice().reverse());
      B.mat('stucco');
    }
    B.color(0xaaa9a1);
  }
  // Finite joints in the apron, clipped to the octagon rather than extending
  // a grid through the neighbouring lawn. Same colour bucket and cull cell.
  B.color(0x999b96);
  const limit=11*Math.cos(A0),planes=Array.from({length:8},(_,i)=>[Math.cos((i+1)*TAU/8),Math.sin((i+1)*TAU/8)]);
  for(let line=-9;line<=9;line+=1.5)for(const axis of [0,1]) {
    let lo=-11,hi=11;
    for(const [nx,nz] of planes) {const fixed=(axis===0?nx:nz)*line,coefficient=axis===0?nz:nx;
      if(Math.abs(coefficient)<1e-9)continue;
      const edge=(limit-fixed)/coefficient;if(coefficient>0)hi=Math.min(hi,edge);else lo=Math.max(lo,edge);
    }
    if(lo>=hi)continue;
    const p=axis===0?[[line-.008,.171,lo],[line-.008,.171,hi],[line+.008,.171,hi],[line+.008,.171,lo]]:
      [[lo,.171,line-.008],[lo,.171,line+.008],[hi,.171,line+.008],[hi,.171,line-.008]];
    B.poly(p);
  }

  // N010 looks along a paved forecourt, rather than a narrow path across lawn.
  // This surface joins the apron to the park approach without a new obstacle,
  // vegetation removal, material bucket, or change to the city road network.
  B.color(0xaaa9a1).poly([[-9,.166,9],[-9,.166,23],[9,.166,23],[9,.166,9]]);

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
    const n = k.hi ? 12 : 8;
    atlasSurface(B,'shaft',()=>{
      B.cyl(x,z,D.deckY,D.deckY+.15,.33,.29,n);
      B.cyl(x,z,D.deckY+.15,D.capitalY-.15,D.shaftRadius,.22,n);
    });
    B.mat('stucco').color(PALETTE.cream).cyl(x,z,D.capitalY-.15,D.capitalY,.22,.36,n);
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
  B.color(PALETTE.cream);
  atlasSurface(B,'soffit',()=>B.poly(octagon(D.drumRadius).map(([x,z])=>[x,D.lowerEave-.13,z])));
  brackets(B,D.columnRadius,D.lowerRadius,D.lowerEave-.13);
  // The lower roof ends exactly at the drum, with no hidden full cone.
  const drum = octagon(D.drumRadius);
  for (let i=0;i<8;i++) {
    const a=drum[(i+1)%8], b=drum[i];
    B.push(); const L=B.onWall(a,b);
    const count=3, width=.46, pitch=.67, holes=[];
    for(let j=0;j<count;j++){const mid=L/2+(j-(count-1)/2)*pitch;holes.push({u0:mid-width/2,u1:mid+width/2,v0:D.lowerTop+.17,v1:D.drumTop-.21,depth:.065});}
    B.mat('stucco').color(PALETTE.cream).wall(L,D.lowerTop,D.drumTop,holes,{capColor:0x343934});
    for(const h of holes) {
      // The raised X bars remain geometry. A recessed authored grille panel
      // adds the inner diamond and square reveal at the same tier and call.
      B.mat('nhaken_floor').color(PALETTE.cream).poly([[h.u0,h.v0,-.035],[h.u1,h.v0,-.035],[h.u1,h.v1,-.035],[h.u0,h.v1,-.035]],[[.4375,.875],[.5,.875],[.5,1],[.4375,1]]);
      B.mat('stucco');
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
  brackets(B,D.drumRadius,D.upperRadius,D.upperEave-.13);
  // One finial, ending in non-degenerate triangular faces.
  B.mat('stucco').color(PALETTE.cream).cyl(0,0,D.upperPeak+.025,D.upperPeak+.14,.10,.12,8);
  const tip = octagon(.12);
  for(let i=0;i<8;i++){const a=tip[i],b=tip[(i+1)%8];B.poly([[b[0],D.upperPeak+.14,b[1]],[a[0],D.upperPeak+.14,a[1]],[0,D.finialTop,0]]);}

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
    atlasSurface(B,'trim',()=>{
      for(const y of [.25,.40,.55]) {
        B.quad([.12,y-.025,.015],[L-.12,y-.025,.015],[L-.12,y+.025,.015],[.12,y+.025,.015]);
        B.quad([L-.12,y-.025,-.015],[.12,y-.025,-.015],[.12,y+.025,-.015],[L-.12,y+.025,-.015]);
      }
    });
    B.mat('stucco');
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
    B.use('nhaken_glow',nhakenLens(k)).color(0xffffff).cyl(x,z,3.45,3.9,.10,.38,4);
    B.mat('stucco').color(0x303735);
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
  // Same discovery-board position and world-facing shape, published before
  // freezeStatic. The late host retains its label and discovery interaction.
  B.push().translate(-6.8,0,9).rotateY(-k.F.th);
  B.mat('stucco').color(0x7a5230).cyl(0,0,0,2.2,.15,.12,6);
  B.color(0x2e6fa1).box(0,2.4,0,2.4,1.2,.16);
  B.color(0xffffff);
  atlasSurface(B,'white',()=>{
    for(let i=0;i<12;i++) {const a=i*TAU/12,b=(i+1)*TAU/12;
      B.poly([[0,2.4,.09],[.34*Math.cos(a),2.4+.34*Math.sin(a),.09],[.34*Math.cos(b),2.4+.34*Math.sin(b),.09]]);
    }
  });
  B.pop();
  return { entrance: { point: k.toWorld(0, 6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: main pavilion approach */ survey: 'NHAKEN2H-2026-11-15-soffit-brackets', deckY:D.deckY, roofLevels:2, plantsAdded:4, lampsAdded:2, surfaces:3, signGeometry:1,
    signMove:{nhaken:k.toWorld(-6.8,9)} };
}

export default { build, bindNhakenSharedMaterials };
