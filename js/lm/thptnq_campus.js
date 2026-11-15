// Walkable inward replacement for the existing THPT Ngô Quyền compound.
// Metres; plain plans survive worker/IDB/fallback, with no frame callbacks.
import { clockFace, pediment, hipRoof, HI } from './kit.js';
import { CAMPUS_UV, CAMPUS_COLOURS, campusColourUV } from './thptnq_campus_materials.js';

export function campusPlan() {
  return {
    version: 3, units: 'm',
    yard: { u0: 19.75, u1: 52.25, v0: 14.5, v1: 53, y: .08, motifs: 2,
      court: { width: 15, length: 28, lineWidth: .05, u0: 34.9, v0: 24.5 } },
    beds: [
      { id: 'row_a', u0: 27.0, u1: 29.2, v0: 33, v1: 38.5, h: .4, trees: [33.8, 35.6, 37.4] },
      { id: 'row_b', u0: 31.5, u1: 33.7, v0: 42, v1: 47.5, h: .4, trees: [42.6, 44.4, 46.2] },
    ],
    corner: { id: 'corner_tree_bed', u0: 53.7, u1: 56.3, v0: 18, v1: 20.6, h: .4, treeHeight: 7 },
    clock: { u: 40.25, v: 13.34, y: 8.9, r: .55, floors: 2, eave: 7.7, gableRise: 2.65, gableWidth: 4.6 },
    clockRoof: { u0: 20.8, u1: 64, v0: .8, v1: 13.3, eave: 7.7, pitch: .35, over: .55, colour: 0xd29f91, storeys: 2 },
    pole: { x: -241.235, z: 246.688, h: 11, r: .4 },
    stairs: { u0: 56, u1: 57.6, returnU0: 58.1, returnU1: 59.7,
      v0: 13.5, v1: 19.1, steps: 12, rise: 2 / 12, tread: 5.6 / 12, y: .48 },
    drum: { u: 57.4, v: 12.6, diameter: .85, depth: .6, standHeight: .8 },
    rear: { u0: 67, u1: 78, v0: 24, v1: 49, routeWidth: 1.8,
      wall: { u: 75.8, v0: 24, v1: 49, h: 2.4 },
      shed: { u0: 67, u1: 74.3, v0: 44.5, v1: 47, h: 2.6, corrugations: 16 },
      tree: { u: 74, v: 41, h: 9, r: 1.7 } },
    classroom: { u0: 43, u1: 50, v0: 3, v1: 10.8, places: 4 },
    routes: {
      centre_steps: [[36, 33.75], [36, 24], [40.6, 16], [42.4, 16], [42.4, 12.1]],
      // Pass the existing optional photo frame on its yard side, then use the
      // same veranda steps with NQ activities enabled or disabled.
      centre_veranda_e: [[36, 33.75], [25, 23], [25.5, 14.8], [22.6, 14.8], [22.6, 12.1]],
      centre_veranda_w: [[36, 33.75], [53, 25], [62.2, 23], [62.2, 12.1]],
      centre_side_gate: [[36, 33.75], [25, 23], [18, 21], [18, .85], [18, -1]],
      side_rear: [[18, 1.5], [18, 21], [25, 23], [53, 25], [67, 24], [68.5, 30], [68.5, 44]],
      veranda_stair: [[54, 11.72], [62.2, 11.72], [62.2, 16], [61, 21], [56.8, 21], [56.8, 19], [56.8, 13.4], [58.9, 13.4], [58.9, 19.2], [61.2, 19.9], [61.2, 12.1]],
    },
  };
}

export function campusFeature(B, id, kind, draw, measurements = {}) {
  const before = new Map([...B.bufs].map(([key, b]) => [key, b.i.length]));
  const vertices = new Map([...B.bufs].map(([key, b]) => [key, b.p.length / 3]));
  // Campus render uses flat colour islands in the existing atlas. The shared
  // kit stucco's fine grain aliases at N041's oblique angle; do not mutate its
  // texture, which also belongs to the protected street and other landmarks.
  const emit = B._emitFlat;
  B._emitFlat = function (points, normal, uvs) {
    // Only the courtyard eave gets the tile-red fascia. The opposite eave
    // and hip ends overlap the protected street envelope and keep their data.
    if (kind === 'wing-roof' && this.mk === 'flat' && normal[0]*this.M[2]+normal[2]*this.M[10] > .99) {
      const colour=this.c;this.c=renderSwatches.find(s=>s.name==='fascia').rgb;
      try { return emit.call(this,points,normal,uvs); } finally { this.c=colour; }
    }
    if (this.mk !== 'stucco') return emit.call(this, points, normal, uvs);
    const mk = this.mk, colour = this.c;
    const swatch = renderSwatches.reduce((a, b) => distance(colour, a.rgb) < distance(colour, b.rgb) ? a : b);
    this.mk = 'sign_thptnq'; this.c = [1, 1, 1];
    try { return emit.call(this, points, normal, points.map(() => campusColourUV(swatch.name))); }
    finally { this.mk = mk; this.c = colour; }
  };
  try { draw(); } finally { B._emitFlat = emit; }
  const ranges = [];
  for (const [key, b] of B.bufs) { const start = before.get(key) || 0; if (b.i.length > start) ranges.push({ key, start, count: b.i.length - start, vertexStart: vertices.get(key) || 0, vertexCount: b.p.length / 3 - (vertices.get(key) || 0) }); }
  const feature = { id, kind, ranges, ...measurements };
  (B.nqCampusFeatures ||= []).push(feature); return feature;
}

const distance = (a, b) => a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0);
const renderSwatches = Object.entries(CAMPUS_COLOURS).map(([name, hex]) => ({ name,
  rgb: [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }),
}));

function patch(B, colour, points) {
  const uv = campusColourUV(colour);
  B.mat('sign_thptnq').color(0xffffff);
  B.poly(points, points.map(() => uv));
}
function panel(B, colour, x0, y0, x1, y1, z) {
  patch(B, colour, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);
}
function panelRender(B,x0,y0,x1,y1,z){B.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]);}
function archPatch(B, points, x0, span, ceiling) {
  B.mat('sign_thptnq').color(0xffffff);
  B.poly(points,points.map(([x,y])=>{
    const t=(x-x0)/span,up=Math.abs(y-ceiling)<1e-6?.985:.05+.45*4*t*(1-t);
    return [.445+.55*t,(1-(.015+(HI?.42:.105)*(1-up)))/3];
  }));
}
function floor(B, x0, x1, z0, z1, y, uv = CAMPUS_UV.corridor) {
  B.mat('sign_thptnq').color(0xffffff);
  B.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], uv);
}

// Replaces the old capped recess. Piers/lintels are separate from the empty
// openings; the rear classroom wall is behind a genuinely traversable veranda.
export function inwardFacade(B, L, { id, floors, top, pitch = 3.8, depth = 2.2 }) {
  if (id === 'north') return clockElevation(B,L,{id,floors,top,pitch,depth});
  const nb = Math.max(2, Math.round(L / pitch)), bw = L / nb, pier = .34;
  campusFeature(B, id, 'inward', () => {
    for (let f = 0; f < floors.length; f++) {
      const y = floors[f], ceiling = floors[f + 1] ?? top, spring = Math.min(y + 3.15, ceiling - .8), span = bw - pier;
      const doors=[];
      for (let i = 0; i < nb; i++) {
        const x0 = i * bw + pier / 2, x1 = (i + 1) * bw - pier / 2, rise = span * .18;
        const n = HI ? 4 : 2;
        const arc = Array.from({ length: n + 1 }, (_, j) => {
          const t = j / n; return [x0 + span * t, spring + rise * 4 * t * (1 - t), 0];
        });
        // Triangulate the strip above a segmental opening without a back cap.
        if(HI){
          const mid=n/2,left=[x0,ceiling,0],right=[x1,ceiling,0];
          for(let j=0;j<mid;j++)archPatch(B,[arc[j],arc[j+1],left],x0,span,ceiling);
          archPatch(B,[left,arc[mid],right],x0,span,ceiling);
          for(let j=mid;j<n;j++)archPatch(B,[arc[j],arc[j+1],right],x0,span,ceiling);
          // N124's cream return rises from the arch into the room ceiling.
          // Close the full depth instead of exposing a dark roof half moon.
          // Separate triangles retain correct normals on this sloped return.
          for(let j=0;j<n;j++){
            const a=arc[j],b=arc[j+1];
            const aa=[a[0],ceiling-.22,-depth],bb=[b[0],ceiling-.22,-depth];
            patch(B,'soffit',[a,aa,bb]);
            patch(B,'soffit',[a,bb,b]);
          }
        } else {
          // Original alpha artwork carries the opening and white pier at T0/1.
          // Its transparent opening is backed by the same separate colliders.
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([i*bw,y,.025],[(i+1)*bw,y,.025],[(i+1)*bw,ceiling,.025],[i*bw,ceiling,.025],[[.445,.188333],[.995,.188333],[.995,.328333],[.445,.328333]]);
        }
        if (f && HI) {
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([x0,y+.08,-.015],[x1,y+.08,-.015],[x1,y+.95,-.015],[x0,y+.95,-.015],CAMPUS_UV.rail);
        }
        const cx = (x0 + x1) / 2, door = !f && (i === 0 || i === Math.floor(nb / 2) || (id === 'north' && i === 4));
        const wy = y + (door ? .05 : (id==='north'&&f?.4:.9)), wh = door ? 2.9 : (id==='north'&&f?2.4:2.0), ww = door ? 1.4 : (id==='north'?1.9:1.3);
        B.mat('sign_thptnq').color(0xffffff);
        if (id==='north' && i*bw<8.5 && (i+1)*bw>4) {
          if(i*bw<4)panel(B,'ochre',i*bw,y,4,ceiling,-depth);
          if((i+1)*bw>8.5)panel(B,'ochre',8.5,y,(i+1)*bw,ceiling,-depth);
          continue;
        }
        if (door) {
          doors.push({x0:cx-.7,x1:cx+.7,head:wy+wh+.48});
          // Open leaves fold into the room, leaving a 1.4 m door aperture.
          for (const s of [-1, 1]) {
            B.push().translate(cx + s * ww / 2, wy, -depth-.10).rotateY(s * 1.42);
            const xa = s < 0 ? 0 : -.67, xb = s < 0 ? .67 : 0;
            B.quad([xa, 0, 0], [xb, 0, 0], [xb, wh, 0], [xa, wh, 0], CAMPUS_UV.door); B.pop();
          }
          B.quad([cx - .7, wy + wh, -depth], [cx + .7, wy + wh, -depth], [cx + .7, wy + wh + .48, -depth], [cx - .7, wy + wh + .48, -depth], CAMPUS_UV.door);
        } else B.quad([cx - ww / 2, wy, -depth + (id==='north'?-.10:.015)], [cx + ww / 2, wy, -depth + (id==='north'?-.10:.015)], [cx + ww / 2, wy + wh, -depth + (id==='north'?-.10:.015)], [cx - ww / 2, wy + wh, -depth + (id==='north'?-.10:.015)], CAMPUS_UV.door);
        // Rear wall pieces stop at each real door, rather than closing it.
        if (!HI) { /* Draw contiguous rear wall strips once per floor below. */ }
        else if (door) {
          panel(B, 'ochre', i * bw, y, cx - .7, ceiling, -depth);
          panel(B, 'ochre', cx + .7, y, (i + 1) * bw, ceiling, -depth);
          panel(B, 'ochre', cx - .7, wy + wh + .48, cx + .7, ceiling, -depth);
        } else if (id !== 'north') panel(B,f?'shadedOchre':'ochre',i*bw,y,(i+1)*bw,ceiling,-depth-.015);
        else {
          panel(B, 'ochre', i*bw, y, cx-ww/2, ceiling, -depth);
          panel(B, 'ochre', cx+ww/2, y, (i+1)*bw, ceiling, -depth);
          panel(B, 'ochre', cx-ww/2, y, cx+ww/2, wy, -depth);
          panel(B, 'ochre', cx-ww/2, wy+wh, cx+ww/2, ceiling, -depth);
        }
        // Recessed jambs stop sky slits without sealing traversable doors.
        if (id === 'north') for (const edge of [cx-ww/2,cx+ww/2]) {
          patch(B,'cream',[[edge,wy,-depth],[edge,wy,-depth-.1],[edge,wy+wh,-depth-.1],[edge,wy+wh,-depth]]);
          panel(B,'trim',edge-.035,wy-.04,edge+.035,wy+wh+.04,-depth+.008);
        }
        if (id === 'north') patch(B,'cream',[[cx-ww/2,wy+wh,-depth],[cx+ww/2,wy+wh,-depth],[cx+ww/2,wy+wh,-depth-.1],[cx-ww/2,wy+wh,-depth-.1]]);
      }
      if(!HI){
        if(f){
          panel(B,'shadedOchre',0,y,L,ceiling,-depth-.015);
          B.mat('sign_thptnq').color(0xffffff);
          for(const [a,b]of [[0,L/2],[L/2,L]])B.quad([a,y+.08,-.015],[b,y+.08,-.015],[b,y+.95,-.015],[a,y+.95,-.015],CAMPUS_UV.rail);
        }else{
          let x=0;for(const d of doors){panel(B,'ochre',x,y,d.x0,ceiling,-depth);panel(B,'ochre',d.x0,d.head,d.x1,ceiling,-depth);x=d.x1;}panel(B,'ochre',x,y,L,ceiling,-depth);
        }
      }
      for (let i = 0; i <= nb; i++) {
        const x = Math.min(L - pier / 2, Math.max(pier / 2, i * bw));
        if(HI){B.mat('stucco').color(0xf4eedf);panelRender(B,x-pier/2,y,x+pier/2,ceiling,.025);}
        // Retained end walls own the end returns; emitting those faces again
        // puts the new pier side on the same plane as the original shell.
        if (HI && i > 0 && i < nb) patch(B, 'trim', [[x + pier / 2, y, .025], [x + pier / 2, y, -.27], [x + pier / 2, ceiling, -.27], [x + pier / 2, ceiling, .025]]);
      }
      if (id !== 'north') floor(B, 0, L, -depth, -.28, y + .48);
      if (f) panel(B, 'trim', 0, y - .12, L, y + .04, .04);
      // A cream soffit and shaded ochre back wall keep the upper arcade open and
      // readable. Bay positions, floor/deck support and collision stay shared.
      // Stay below the retained roof's .20 m underside: the old -.10 plane
      // sat inside that roof, leaving its dark soffit visible through the arch.
      if (f) patch(B,'soffit',[[0,ceiling-.22,0],[0,ceiling-.22,-depth],[L,ceiling-.22,-depth],[L,ceiling-.22,0]]);
    }
    panel(B, 'trim', 0, top - .35, L, top - .12, .05);
    B.mat('stucco').color(0xf3eee0);
    B.quad([0,3.95,0],[L,3.95,0],[L,3.95,-depth],[0,3.95,-depth]);
  }, { floors: floors.length, bays: nb, span: bw - pier, riseSpan: .18, verandaWidth: depth - .27, doorWidth: 1.4, top });
  if(id==='eastN')campusFeature(B,'eastN_roof','wing-roof',()=>{
    hipRoof(B,0,-10.5,L,0,top,{pitch:.35,over:.7,color:0xd29f91,fascia:.15,fasciaColor:0xf3eee0,soffitColor:0xe4d7b7});
  },{storeys:2,eave:top,photo:'N124.jpg'});
  campusFeature(B,id+'_braces','wing-braces',()=>{
    for(const x of [L/3,2*L/3]){
      patch(B,'iron',[[x-.06,top-.75,.02],[x+.06,top-.75,.02],[x+.06,top-.15,.02],[x-.06,top-.15,.02]]);
      patch(B,'iron',[[x-.06,top-.75,.02],[x-.06,top-.15,.50],[x+.06,top-.15,.50],[x+.06,top-.75,.02]]);
    }
  },{brackets:2,eave:top});
}

// A two-floor courtyard elevation, rather than a short arcade underneath a
// setback third wall. The connected street bar keeps its independent 3 floors.
function clockElevation(B,L,{id,floors,top,pitch,depth}) {
  const nb=Math.round(L/pitch),bw=L/nb;
  const wallPanel=(colour,x0,y0,x1,y1,z)=>{
    if(x1<=4||x0>=8.5)panel(B,colour,x0,y0,x1,y1,z);
    else{if(x0<4)panel(B,colour,x0,y0,4,y1,z);if(x1>8.5)panel(B,colour,8.5,y0,x1,y1,z);}
  };
  campusFeature(B,id,'inward',()=>{
    for(let f=0;f<floors.length;f++){
      const y=floors[f],ceiling=floors[f+1]??top;
      for(let i=0;i<nb;i++){
        const cx=(i+.5)*bw,portal=(i===0||i===nb-1)||(!f&&(i===1||i===Math.floor(nb/2)));
        const w=portal&&i===Math.floor(nb/2)?4.2:2.4;
        const bottom=y+(portal?.48:.75),spring=y+2.95,span=w,rise=.18*w;
        const x0=cx-w/2,x1=cx+w/2,n=HI?6:2;
        wallPanel('ochre',i*bw,y,x0,ceiling,0);
        wallPanel('ochre',x1,y,(i+1)*bw,ceiling,0);
        if(x0>=4&&x1<=8.5)continue; // open stair well, including its mid landing
        if(!portal)panel(B,'ochre',x0,y,x1,bottom,0);
        const arc=Array.from({length:n+1},(_,j)=>{const t=j/n;return [x0+w*t,spring+rise*4*t*(1-t),0];});
        for(let j=0;j<n;j++)archPatch(B,[arc[j],arc[j+1],[arc[j+1][0],ceiling,0],[arc[j][0],ceiling,0]],x0,span,ceiling);
        // A recessed green timber window and its fanlight; portals are empty.
        if(!portal){
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([x0,bottom,-.09],[x1,bottom,-.09],[x1,spring+rise,-.09],[x0,spring+rise,-.09],CAMPUS_UV.door);
          if(HI)for(const x of [x0,x1])patch(B,'cream',[[x,bottom,0],[x,bottom,-.1],[x,spring,-.1],[x,spring,0]]);
          panel(B,'trim',x0-.05,bottom-.08,x1+.05,bottom-.015,.025);
        } else if(f) {
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([x0,y+.08,.015],[x1,y+.08,.015],[x1,y+.95,.015],[x0,y+.95,.015],CAMPUS_UV.rail);
        }
      }
      // The corridor's room wall has real door apertures. Joinery uses the
      // existing timber/fanlight island, rather than per-bay materials.
      const doors=[];
      for(let i=0;i<nb;i++){
        const cx=(i+.5)*bw;
        if(i===1)continue; // staircase opening owns this section
        const door=!f&&(i===0||i===3||i===Math.floor(nb/2));
        if(door){
          doors.push({a:cx-.7,b:cx+.7});
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([cx-.7,y+2.95,-depth+.02],[cx+.7,y+2.95,-depth+.02],[cx+.7,y+3.43,-depth+.02],[cx-.7,y+3.43,-depth+.02],CAMPUS_UV.door);
        }else{
          B.mat('sign_thptnq').color(0xffffff);
          B.quad([cx-.7,y+.85,-depth+.02],[cx+.7,y+.85,-depth+.02],[cx+.7,y+2.85,-depth+.02],[cx-.7,y+2.85,-depth+.02],CAMPUS_UV.door);
        }
      }
      let cursor=0;
      for(const d of doors){
        // Keep the stair section clear on both sides of its mid landing.
        if(cursor<4&&d.a>4){panel(B,'ochre',cursor,y,4,ceiling,-depth);cursor=8.5;}
        panel(B,'ochre',cursor,y,d.a,ceiling,-depth);
        panel(B,'ochre',d.a,y+3.43,d.b,ceiling,-depth);cursor=d.b;
      }
      if(cursor<4){panel(B,'ochre',cursor,y,4,ceiling,-depth);cursor=8.5;}
      panel(B,'ochre',cursor,y,L,ceiling,-depth);
      wallPanel('trim',0,ceiling-.18,L,ceiling-.04,.035);
    }
    for(let i=0;i<=nb;i++){
      const x=Math.max(.14,Math.min(L-.14,i*bw));
      if(x>4&&x<8.5)continue;
      panel(B,'trim',x-.14,.05,x+.14,top-.18,.045);
      if(HI)for(const y of [4.2,top-.3])panel(B,'trim',x-.23,y-.11,x+.23,y+.04,.06);
    }
    B.mat('stucco').color(0xf3eee0);
    B.quad([0,3.95,0],[L,3.95,0],[L,3.95,-depth],[0,3.95,-depth]);
  },{floors:2,bays:nb,span:2.4,riseSpan:.18,verandaWidth:depth-.27,doorWidth:2.4,top});
  const r=campusPlan().clockRoof;
  campusFeature(B,'clock_roof','clock-roof',()=>{
    hipRoof(B,0,-12.5,L,0,r.eave,{pitch:r.pitch,over:r.over,color:r.colour,fascia:.15,fasciaColor:0xf1e6cb,soffitColor:0xbfa77d});
  },{...r,ridge:r.eave+(12.5+2*r.over)/2*Math.tan(r.pitch),slopes:2,hipEnds:2});
}

// Clip only the owned inward half of the old north returns/cornices/roof.
// Unchanged street triangles retain their original attributes and indices.
export function retainNorthStreet(B,start,D,eave) {
  const M=B.M,local=p=>{const x=p[0]-M[3],z=p[2]-M[11];return [x*M[0]+z*M[8],p[1]-M[7],x*M[2]+z*M[10]];};
  const clip=(poly,distance)=>{
    const out=[];for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a.p),db=distance(b.p);
      if(da>=-1e-8)out.push(a);
      if((da>1e-8&&db< -1e-8)||(da< -1e-8&&db>1e-8)){
        const t=da/(da-db),v={};for(const f of Object.keys(a))v[f]=a[f].map((q,j)=>q+(b[f][j]-q)*t);out.push(v);
      }
    }return out;
  };
  let removed=0,added=0;
  for(const [key,b]of B.bufs){
    const first=start.get(key)||0,old=b.i.slice(first),out=b.i.slice(0,first);
    for(let j=0;j<old.length;j+=3){
      const ids=old.slice(j,j+3),p=ids.map(i=>b.p.slice(i*3,i*3+3)),q=p.map(local);
      // Roof hip ends are part of the protected street roof silhouette.
      // Retain their complete original triangles, including the far vertex.
      if(key.startsWith('tileFR|')){
        const nx=b.n[ids[0]*3]*M[0]+b.n[ids[0]*3+2]*M[8],nz=b.n[ids[0]*3]*M[2]+b.n[ids[0]*3+2]*M[10];
        if(Math.abs(nx)>.01&&Math.abs(nz)<1e-6){out.push(...ids);continue;}
      }
      const underside=q.every(v=>v[1]>eave)&&ids.every(i=>b.n[i*3+1]<-.9);
      if(underside){
        // Its back-facing soffit was exposed through the removed courtyard
        // mass. The upward street roof slopes remain at their original poses.
        removed++;
        continue;
      }
      if(q.every(v=>v[1]<=eave+1e-8)||q.every(v=>v[2]>=-D/2-1e-8)){out.push(...ids);continue;}
      removed++;
      const attrs=ids.map(i=>({p:b.p.slice(i*3,i*3+3),n:b.n.slice(i*3,i*3+3),c:b.c.slice(i*3,i*3+3),u:b.u.slice(i*2,i*2+2)}));
      const pieces=[clip(attrs,p=>eave-local(p)[1]),clip(clip(attrs,p=>local(p)[1]-eave),p=>local(p)[2]+D/2)];
      for(const poly of pieces){
        if(poly.length<3)continue;
        for(let k=1;k<poly.length-1;k++){
          const tri=[poly[0],poly[k],poly[k+1]],a=tri[1].p.map((v,i)=>v-tri[0].p[i]),c=tri[2].p.map((v,i)=>v-tri[0].p[i]);
          if(Math.hypot(a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0])<1e-9)continue;
          for(const v of tri){out.push(b.p.length/3);for(const f of ['p','n','c','u'])b[f].push(...v[f]);}added++;
        }
      }
    }
    b.i=out;
  }
  B.tris+=added-removed;
  B.nqNorthReplacement={removed,added,eave,streetStoreys:3,courtyardStoreys:2};
}

export function inwardTerraces(k, B, L, { id, floors, depth = 2.2 }) {
  if (id === 'north') return; // The full-width clock corridor owns these floors.
  const M = B.M, at = (x,z) => k.toLocal(...[B._tp([x,0,z])[0], B._tp([x,0,z])[2]]);
  const a = k.toLocal(M[3],M[11]), th = Math.atan2(M[2],M[10])-k.F.th;
  for(const y of floors) k.terrace({ id:'nq_veranda_'+id+'_'+y,kind:'straight',
    frame:{ox:a[0],oz:a[1],th,y0:M[7]-k.F.y0},
    ring:[at(0,-depth),at(L,-depth),at(L,-.28),at(0,-.28)],
    u0:0,u1:L,rows:[{d0:-depth,d1:-.28,y:y+.48}],stairs:[],solidBelow:false });
}

// Thin wall strips, door jambs and arcade piers replace the old whole-block
// collision. All inputs are in the pre-existing side's local metre frame.
export function inwardSolids(k, side, u0, u1, v0, v1, h, { pitch = 3.8, stair = false } = {}) {
  const ring = (a, b, c, d) => [side.at(a, c), side.at(b, c), side.at(b, d), side.at(a, d)];
  const wall = (a, b, c, d, height=h) => { if (b - a > .001 && d - c > .001) k.solid(ring(a, b, c, d), height); };
  const courtyardWall=(a,b)=>{
    if(b<=55.5||a>=60)wall(a,b,v1-.12,v1+.04,7.7);
    else{if(a<55.5)wall(a,55.5,v1-.12,v1+.04,7.7);if(b>60)wall(60,b,v1-.12,v1+.04,7.7);}
  };
  // Exterior wall and end walls retain the protected street envelope.
  wall(u0, u1, v0 - .16, v0 + .16);
  wall(u0, u0 + .22, v0, v1); wall(u1 - .22, u1, v0, v1);
  const nb = Math.max(2, Math.round((u1 - u0) / pitch)), bw = (u1 - u0) / nb;
  const veranda = v1, roomWall = v1 - 2.2;
  if(stair)for(let i=0;i<nb;i++){
    const a=u0+i*bw,b=a+bw,c=(a+b)/2,portal=i===0||i===nb-1||i===nb-2||i===Math.floor(nb/2),w=i===Math.floor(nb/2)?4.2:2.4;
    if(portal){courtyardWall(a,c-w/2);courtyardWall(c+w/2,b);}
    else courtyardWall(a,b);
  }
  for (let i = 0; i <= nb; i++) {
    const u = Math.min(u1 - .17, Math.max(u0 + .17, u0 + i * bw));
    if (stair && u > 55.5 && u < 60.0) continue;
    wall(u - .17, u + .17, veranda - .27, veranda + .04);
  }
  for (let i = 0; i < nb; i++) {
    const a = u0 + i * bw, b = a + bw, c = (a + b) / 2;
    if (stair && b > 55.5 && a < 60) {
      wall(a,Math.min(b,55.5),roomWall-.12,roomWall+.12);
      wall(Math.max(a,60),b,roomWall-.12,roomWall+.12);continue;
    }
    if (i === nb - 1 || i === nb - 1 - Math.floor(nb / 2) || (stair && i === nb - 4)) { wall(a, c - .7, roomWall - .12, roomWall + .12); wall(c + .7, b, roomWall - .12, roomWall + .12); }
    else wall(a, b, roomWall - .12, roomWall + .12);
  }
}

function nFrame(k, N) {
  const a = k.toWorld(...N.at(0, 0)), b = k.toWorld(...N.at(0, 1));
  const nx = b[0] - a[0], nz = b[1] - a[1];
  return { a, nx, nz, th: Math.atan2(nx, nz) };
}
function terrace(k, N, id, u0, u1, v0, v1, rows) {
  const f = nFrame(k, N), a = N.at(0, 0);
  return k.terrace({ id, kind: 'straight', frame: { ox: a[0], oz: a[1], th: f.th - k.F.th, y0: 0 },
    ring: [N.at(u0, v0), N.at(u1, v0), N.at(u1, v1), N.at(u0, v1)],
    u0: -u1, u1: -u0, rows, stairs: [], solidBelow: false });
}

export function buildCampus(k, B, N) {
  const p = campusPlan(), f = nFrame(k, N);
  B.push(); B.M = [f.nz, 0, f.nx, f.a[0], 0, 1, 0, k.F.y0, -f.nx, 0, f.nz, f.a[1]];
  const solid = (u0, u1, v0, v1, h) => k.solid([N.at(u0, v0), N.at(u1, v0), N.at(u1, v1), N.at(u0, v1)], h);
  const bed = (spec, kind = 'bed') => campusFeature(B, spec.id, kind, () => {
    const { u0, u1, v0, v1, h } = spec, x0 = -u1, x1 = -u0, t = .13;
    B.mat('stucco').color(parseInt(CAMPUS_COLOURS.curb.slice(1), 16));
    if (HI) for (const [x, z, w, d] of [[(x0 + x1) / 2, v0 + t / 2, x1 - x0, t], [(x0 + x1) / 2, v1 - t / 2, x1 - x0, t], [x0 + t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t], [x1 - t / 2, (v0 + v1) / 2, t, v1 - v0 - 2 * t]]) B.box(x, h / 2, z, w, h, d, { skip: ['bottom'] });
    else {
      const ring = [[x0,v0],[x1,v0],[x1,v1],[x0,v1]], inner = [[x0+t,v0+t],[x1-t,v0+t],[x1-t,v1-t],[x0+t,v1-t]];
      for (let i=0;i<4;i++) { const j=(i+1)%4,a=ring[i],b=ring[j],c=inner[i],d=inner[j];
        B.quad([a[0],0,a[1]],[a[0],h,a[1]],[b[0],h,b[1]],[b[0],0,b[1]]);
        B.quad([a[0],h,a[1]],[c[0],h,c[1]],[d[0],h,d[1]],[b[0],h,b[1]]);
      }
    }
    patch(B, 'soil', [[x1 - t, h - .06, v0 + t], [x0 + t, h - .06, v0 + t], [x0 + t, h - .06, v1 - t], [x1 - t, h - .06, v1 - t]]);
    if(kind==='front-planter'){
      B.mat('sign_thptnq').color(0xffffff);
      B.quad([x0+.08,.12,v1+.006],[x1-.08,.12,v1+.006],[x1-.08,h-.10,v1+.006],[x0+.08,h-.10,v1+.006],CAMPUS_UV.rail);
    }
    solid(u0, u1, v0, v1, h);
  }, { bounds: [spec.u0, spec.u1, spec.v0, spec.v1], height: spec.h });
  campusFeature(B, 'yard', 'yard', () => floor(B, -p.yard.u1, -p.yard.u0, p.yard.v0, p.yard.v1, p.yard.y, CAMPUS_UV.yard), p.yard);
  terrace(k, N, 'nq_yard', p.yard.u0, p.yard.u1, p.yard.v0, p.yard.v1, [{ d0: p.yard.v0, d1: p.yard.v1, y: p.yard.y }]);
  for (const spec of p.beds) {
    bed(spec);
    for (const v of spec.trees) { const q = N.at((spec.u0 + spec.u1) / 2, v); k.plant(HI ? 'non' : 'topi', q[0], q[1], { h: 4.5, r: 1.3, big: 1, variant: HI ? 0 : 1, exact: 1, pit: 0 }); }
  }
  bed(p.corner, 'corner-bed');
  for (const [u, v, h, r] of [[55, 19.3, 7, 2.4], [p.rear.tree.u, p.rear.tree.v, p.rear.tree.h, p.rear.tree.r]]) { const q = N.at(u, v); k.plant(HI ? 'bang' : 'topi', q[0], q[1], { h, r, big: 1, variant: HI ? 0 : 1, exact: 1, pit: 0 }); }
  campusFeature(B, 'clock', 'clock', () => {
    B.push().translate(-p.clock.u, 0, p.clock.v);
    const box=B.box;
    B.box=function(x,y,z,w,h,d,opt={}){return box.call(this,x,y,z,w,h,d,{...opt,skip:['bottom','top','nz','px','nx']});};
    pediment(B, -p.clock.gableWidth/2, p.clock.gableWidth/2, p.clock.eave, 0, { rise: p.clock.gableRise, depth: .24, cornice: .13, color: 0xf3eee0, tympanum: parseInt(CAMPUS_COLOURS.ochre.slice(1),16) });
    const lathe=B.lathe;
    if(!HI)B.lathe=function(x,z,profile,n,opt){return lathe.call(this,x,z,[profile[1],profile[2]],n,opt);};
    clockFace(B, 0, p.clock.y, p.clock.r, { z0: .28, h: 10, m: 10, roman: false });
    B.lathe=lathe;
    B.mat('flat').color(0x653d34);
    campusFeature(B,'clock_braces','eave-braces',()=>{
    for (const s of [-1, 1]) {
      B.box(s*1.95,p.clock.eave-.5,.25,.16,.8,.2);
      B.push().translate(s*1.8,p.clock.eave-.46,.28).rotateZ(s*.62);
      B.box(0,0,0,.13,.65,.16);B.pop();
    }
    },{eave:p.clock.eave});
    B.box=box;
    B.pop();
  }, p.clock);
  campusFeature(B, 'main_steps', 'steps', () => {
    B.mat('stucco').color(0xc9bca2);
    const rows = [];
    for (let i = 0; i < 3; i++) { const z0 = 13.3 + i * .32, z1 = z0 + .32, y = .48 - i * .16; B.quad([-46, y, z0], [-46, y, z1], [-38.8, y, z1], [-38.8, y, z0]); B.quad([-46, y - .16, z1], [-38.8, y - .16, z1], [-38.8, y, z1], [-46, y, z1]); rows.push({ d0: z0, d1: z1, y }); }
    terrace(k, N, 'nq_main_steps', 38.8, 46, 13.3, 14.26, rows);
  }, { width: 7.2, count: 3, rise: .16 });
  for(const [id,u]of [['e',22.6],['w',62.2]])campusFeature(B,'veranda_steps_'+id,'steps',()=>{
    const rows=[];B.mat('stucco').color(0xc9bca2);
    for(let i=0;i<3;i++){const z0=13.3+i*.32,z1=z0+.32,y=.48-i*.16;
      B.quad([-u-.8,y,z0],[-u-.8,y,z1],[-u+.8,y,z1],[-u+.8,y,z0]);
      B.quad([-u-.8,y-.16,z1],[-u+.8,y-.16,z1],[-u+.8,y,z1],[-u-.8,y,z1]);rows.push({d0:z0,d1:z1,y});
    }terrace(k,N,'nq_veranda_steps_'+id,u-.8,u+.8,13.3,14.26,rows);
  },{width:1.6,count:3,rise:.16});
  for (const [i, u] of [36.5, 48.3].entries()) bed({ id: 'front_planter_' + i, u0: u - 1.6, u1: u + 1.6, v0: 13.6, v1: 14.35, h: .55 }, 'front-planter');
  // One continuous cream corridor behind the clock elevation, including the
  // stair landings. Openings above ground use the same independent deck API.
  for (const y of [.48, 4.48]) {
    const pieces=y<1?[[20.8,64,11.1,13.3]]:[[20.8,56,11.1,13.3],[59.7,64,11.1,13.3],[56,59.7,13.2,14.8]];
    campusFeature(B, 'corridor_' + y, 'corridor', () => {
      for(const [a,b,c,d]of pieces)floor(B,-b,-a,c,d,y);
    }, { width: 2.2, y });
    for(const [i,[a,b,c,d]]of pieces.entries())terrace(k,N,'nq_corridor_'+y+'_'+i,a,b,c,d,[{d0:c,d1:d,y}]);
  }
  const st = p.stairs;
  campusFeature(B, 'stair', 'stair', () => {
    B.mat('flat').color(0x722e29);
    for (const ret of [false, true]) {
      const a = ret ? st.returnU0 : st.u0, b = ret ? st.returnU1 : st.u1, rows = [];
      for (let i = 0; i < st.steps; i++) {
        const z0 = st.v0 + i * st.tread, z1 = z0 + st.tread;
        const y = st.y + (ret ? st.steps + i + 1 : st.steps - i) * st.rise;
        B.quad([-b, y, z0], [-b, y, z1], [-a, y, z1], [-a, y, z0]);
        const zz = ret ? z0 : z1;
        B.quad([-b, y - st.rise, zz], [-a, y - st.rise, zz], [-a, y, zz], [-b, y, zz]);
        rows.push({ d0: z0, d1: z1, y });
      }
      terrace(k, N, 'nq_flight_' + Number(ret), a, b, st.v0, st.v1, rows);
    }
    floor(B, -59.7, -56, 11.9, 13.5, 2.48);
    terrace(k, N, 'nq_mid_landing', 56, 59.7, 11.9, 13.5, [{ d0: 11.9, d1: 13.5, y: 2.48 }]);
    // Four iron rectangular motifs per flight, with sloping ochre handrails.
    for (const ret of [false, true]) {
      const u = ret ? 59.7 : 56;
      const motifs=HI?4:2;
      for (let j = 0; j < motifs; j++) {
        const v = st.v0 + .7 + j * (HI?1.35:2.7), yy = st.y + (ret ? st.steps + (v - st.v0) / st.tread : st.steps - (v - st.v0) / st.tread) * st.rise;
        B.mat('flat').color(0x283b35);
        panel(B, 'iron', -u - .015, yy, -u + .015, yy + 1, v);
        // Rail geometry lies in the flight's v/y plane.
        for (const z of [v - .2, v + .2]) patch(B,'iron',[[-u, yy + .2, z], [-u + .025, yy + .2, z], [-u + .025, yy + .85, z], [-u, yy + .85, z]]);
        for (const h of [.2, .85]) patch(B,'iron',[[-u, yy + h, v - .2], [-u, yy + h, v + .2], [-u + .025, yy + h + .025, v + .2], [-u + .025, yy + h + .025, v - .2]]);
      }
      const y0 = 3.5, y1 = ret ? 5.5 : 1.5;
      patch(B, 'ochre', [[-u, y0, st.v0], [-u, y1, st.v1], [-u + .09, y1 + .08, st.v1], [-u + .09, y0 + .08, st.v0]]);
    }
  }, { flights: 2, treads: 2*st.steps, motifs: HI?8:4, width: 1.6, rise: st.rise });
  campusFeature(B,'stair_shell','stair-shell',()=>{
    B.mat('stucco').color(parseInt(CAMPUS_COLOURS.ochre.slice(1),16));
    B.quad([-st.u0,st.y,st.v1],[-st.u0,st.y,st.v0],[-st.u0,st.y+st.steps*st.rise,st.v0],[-st.u0,st.y+st.rise,st.v1]);
    // The far stair wall continues to the ceiling. A sloping stringer alone
    // left the street framing visible through the entire upper flight.
    B.quad([-st.returnU1,st.y,st.v0],[-st.returnU1,st.y,st.v1],[-st.returnU1,st.y+2*st.steps*st.rise,st.v1],[-st.returnU1,st.y+st.steps*st.rise,st.v0]);
    const wallEnd=st.v1-.6,wallY=st.y+st.steps*st.rise+(wallEnd-st.v0)/st.tread*st.rise;
    // Stop before the upper landing turn, retaining capsule clearance there.
    B.quad([-st.returnU1,st.y+st.steps*st.rise,st.v0],[-st.returnU1,wallY,wallEnd],[-st.returnU1,7.55,wallEnd],[-st.returnU1,7.55,st.v0]);
    B.quad([-59.7,2.38,11.9],[-56,2.38,11.9],[-56,2.38,13.5],[-59.7,2.38,13.5]);
    // Close the inner stringers and the soffits of both flights. These are
    // rendered faces of the existing stairs, not blockers across the route.
    for (const ret of [false,true]) {
      const a=ret?st.returnU0:st.u0,b=ret?st.returnU1:st.u1;
      const y0=st.y+st.steps*st.rise-.1;
      const y1=st.y+(ret?2*st.steps:1)*st.rise-.1;
      const u=ret?a:b;
      if(ret)patch(B,'cream',[[-u,st.y,st.v0],[-u,st.y,st.v1],[-u,y1,st.v1],[-u,y0,st.v0]]);
      patch(B,'soffit',[[-b,y0,st.v0],[-a,y0,st.v0],[-a,y1,st.v1],[-b,y1,st.v1]]);
    }
    // Drum alcove: a rear wall, side return and a landing fascia. The open
    // front remains wide enough for the existing landing and stair access.
    panel(B,'ochre',-59.7,.48,-56,7.55,11.9);
    patch(B,'cream',[[-59.7,.48,11.9],[-59.7,.48,13.5],[-59.7,7.55,13.5],[-59.7,7.55,11.9]]);
    // The landing enclosure returns to the clock wall above the ground
    // corridor. Keep its two-metre headroom and the open drum alcove below.
    patch(B,'ochre',[[-56,2.48,11.9],[-56,2.48,13.3],[-56,7.55,13.3],[-56,7.55,11.9]]);
    panel(B,'cream',-59.7,2.38,-56,2.48,13.5);
    patch(B,'soffit',[[-62,4.34,13.3],[-60.4,4.34,13.3],[-60.4,4.34,19.1],[-62,4.34,19.1]]);
    panel(B,'cream',-62,4.34,-58.1,4.48,20.7);
    // Close the slab perimeter and the stair ceiling with real faces, while
    // leaving the existing routes and all landing/deck footprints intact.
    patch(B,'soffit',[[-59.7,7.55,11.9],[-56,7.55,11.9],[-56,7.55,19.1],[-59.7,7.55,19.1]]);
    patch(B,'soffit',[[-62,4.34,19.1],[-58.1,4.34,19.1],[-58.1,4.34,20.7],[-62,4.34,20.7]]);
    for(const [u,v0,v1]of [[62,13.3,20.7],[60.4,13.3,19.1],[58.1,19.1,20.7]])
      patch(B,'cream',[[-u,4.34,v0],[-u,4.34,v1],[-u,4.48,v1],[-u,4.48,v0]]);
    panel(B,'cream',-62,4.34,-60.4,4.48,13.3);
    // The short bridge over the mid landing also needs an underside and rim.
    patch(B,'soffit',[[-59.7,4.34,13.2],[-56,4.34,13.2],[-56,4.34,14.8],[-59.7,4.34,14.8]]);
    panel(B,'cream',-59.7,4.34,-56,4.48,14.8);
    solid(st.u0-.10,st.u0,st.v0,st.v1,st.y+st.steps*st.rise);
    solid(st.returnU1,st.returnU1+.10,st.v0,wallEnd,7.55);
    solid(st.returnU1,st.returnU1+.10,wallEnd,st.v1,st.y+2*st.steps*st.rise);
  });
  campusFeature(B,'stair_connections','landing',()=>{
    floor(B,-62,-58.1,19.1,20.7,4.48);
    floor(B,-62,-60.4,13.3,19.1,4.48);
    floor(B,-58.9,-55.8,13.3,15.2,.48);
    // Open rectangular ironwork, 0.95 m above the landing. A solid high
    // sheet here obscures the courtyard and is not a geometric railing.
    for(const u of [60.4,62]){
      for(let i=0;i<=3;i++){
        const v=13.3+(19.1-13.3)*i/3;
        patch(B,'iron',[[-u,4.48,v-.015],[-u,4.48,v+.015],[-u,5.43,v+.015],[-u,5.43,v-.015]]);
      }
      for(const y of [4.63,5.40])patch(B,'iron',[[-u,y,13.3],[-u,y,19.1],[-u,y+.03,19.1],[-u,y+.03,13.3]]);
    }
    patch(B,'cream',[[-59.8,.48,13.3],[-59.8,.48,15.2],[-59.8,2.48,15.2],[-59.8,2.48,13.3]]);
    solid(59.78,59.82,13.3,15.2,2.48);
  });
  for(const [id,a,b,c,d,y]of [['top',58.1,62,19.1,20.7,4.48],['balcony',60.4,62,13.3,19.1,4.48],['drum',55.8,58.9,13.3,15.2,.48]])terrace(k,N,'nq_landing_'+id,a,b,c,d,[{d0:c,d1:d,y}]);
  campusFeature(B,'stair_entry','steps',()=>{
    const rows=[];B.mat('flat').color(0x722e29);
    for(let i=0;i<3;i++){const z0=19.1+i*.32,z1=z0+.32,y=.48-i*.16;B.quad([-57.6,y,z0],[-57.6,y,z1],[-56,y,z1],[-56,y,z0]);B.quad([-57.6,y-.16,z1],[-56,y-.16,z1],[-56,y,z1],[-57.6,y,z1]);rows.push({d0:z0,d1:z1,y});}
    terrace(k,N,'nq_stair_entry',56,57.6,19.1,20.06,rows);
  },{width:1.6,count:3,rise:.16});
  campusFeature(B, 'drum', 'drum', () => {
    const d = p.drum;
    B.push().translate(-d.u, .48 + d.standHeight + d.diameter / 2, d.v).rotateX(Math.PI / 2);
    B.mat('flat').color(0xaf2833); B.lathe(0, 0, HI?[[.37, -.3], [.425, -.24], [.45, 0], [.425, .24], [.37, .3]]:[[.37,-.3],[.45,0],[.37,.3]], HI ? 16 : 6);
    B.color(0x8b6950); B.cyl(0, 0, .30, .325, .37, .37, HI ? 16 : 6, { cap: true });
    B.color(0xede2c7); B.lathe(0, 0, [[.37, .29], [.40, .29], [.40, .32], [.37, .32]], HI ? 16 : 6); B.pop();
    B.mat('flat').color(0xaf2833);
    for (const dx of [-.32, .32]) for (const dz of [-.24, .24]) B.box(-d.u + dx, .48 + .4, d.v + dz, .07, .8, .07, { skip: ['bottom', 'top'] });
    B.box(-d.u, 1.23, d.v, .85, .08, .6, { skip: ['bottom'] });
    solid(d.u - .45, d.u + .45, d.v - .34, d.v + .34, 2.2);
  }, p.drum);
  campusFeature(B, 'rear_wall', 'rear-wall', () => { B.mat('stucco').color(parseInt(CAMPUS_COLOURS.ochre.slice(1),16)); B.box(-p.rear.wall.u, 1.2, 36.5, .2, 2.4, 25, { skip: ['bottom'] }); solid(p.rear.wall.u-.1,p.rear.wall.u+.1,24,49,2.4);
    B.quad([-78,0,49],[-78,2.4,49],[-67,2.4,49],[-67,0,49]);solid(67,78,48.95,49.05,2.4);
    B.mat('stucco').color(0xf4eedf);
    for(const [y,h]of [[0,.30],[1.05,.07]])B.quad([-p.rear.wall.u+.12,y,24],[-p.rear.wall.u+.12,y+h,24],[-p.rear.wall.u+.12,y+h,49],[-p.rear.wall.u+.12,y,49]);
  }, { height: 2.4 });
  campusFeature(B, 'bike_shed', 'shed', () => {
    const s = p.rear.shed; B.mat('flat').color(0x59635b);
    for (const u of [s.u0, (s.u0 + s.u1) / 2, s.u1]) for (const v of [s.v0, s.v1]) { const postH=s.h+(v===s.v1?.18:0);B.box(-u,postH/2,v,.14,postH,.14, { skip: ['top', 'bottom'] }); B.box(-u,.09,v,.30,.18,.30,{skip:HI?['bottom']:['bottom','nz','nx','px']});
      solid(u-.15,u+.15,v-.15,v+.15,postH); }
    // Both roof edges and footings clear the emitted west arcade (u>=76.56).
    B.mat('stucco').color(0x8c795d);
    B.box(-(s.u0+s.u1)/2,.30,s.v1,(s.u1-s.u0),.6,.14,{skip:['bottom']});
    B.mat('flat').color(0x59635b);
    B.box(-(s.u0+s.u1)/2,1.1,s.v1,s.u1-s.u0,.10,.10,{skip:['bottom']});
    const corrugations=HI?s.corrugations:4;
    for (let i = 0; i < corrugations; i++) {
      const u0=s.u0+(s.u1-s.u0)*i/corrugations,u1=u0+(s.u1-s.u0)/corrugations,m=(u0+u1)/2;
      B.color(i % 2 ? 0x77605b : 0x6b5651); B.poly([[-u0,s.h,s.v0],[-u0,s.h+.18,s.v1],[-m,s.h+.23,s.v1],[-m,s.h+.05,s.v0]].reverse());
      B.poly([[-m,s.h+.05,s.v0],[-m,s.h+.23,s.v1],[-u1,s.h+.18,s.v1],[-u1,s.h,s.v0]].reverse());
    }
    // An underside closes the corrugations for the below-eave rear camera.
    B.color(0x83716b);
    B.quad([-s.u1,s.h-.02,s.v0],[-s.u0,s.h-.02,s.v0],[-s.u0,s.h+.16,s.v1],[-s.u1,s.h+.16,s.v1]);
  }, p.rear.shed);
  campusFeature(B, 'rear_route', 'rear-route', () => floor(B,-73.5,-68,24,49,.08,CAMPUS_UV.paving), { width: 1.8 });
  terrace(k, N, 'nq_rear', 68, 73.5, 24, 49, [{ d0: 24, d1: 49, y: .08 }]);
  campusFeature(B,'classroom_shell','room-shell',()=>{
    panel(B,'cream',-50.08,.48,-42.92,4.01,3.05);
    for(const u of [-50.08,-42.92])patch(B,'cream',[[u,.48,3.05],[u,.48,10.8],[u,4.01,10.8],[u,4.01,3.05]]);
    B.mat('stucco').color(0xf3eee0);B.quad([-50.08,3.95,3.05],[-42.92,3.95,3.05],[-42.92,3.95,10.8],[-50.08,3.95,10.8]);
  });
  campusFeature(B, 'room_floor', 'room-floor', () => floor(B, -50, -43, 3, 10.8, .48), { y: .48 });
  terrace(k, N, 'nq_classroom', 43, 50, 3, 10.8, [{ d0: 3, d1: 10.8, y: .48 }]);
  // The optional room is counted independently, so the caller can defer only
  // this feature if its actual emitted triangle budget does not fit.
  const before = new Map([...B.bufs].map(([key, b]) => [key, { i: b.i.length, p: b.p.length, n: b.n.length, c: b.c.length, u: b.u.length }]));
  const featureStart = (B.nqCampusFeatures || []).length;
  const room = campusFeature(B, 'classroom', 'classroom', () => {
    const roomBox=B.box;
    if(!HI) B.box=function(x,y,z,w,h,d,opt={}) {
      return roomBox.call(this,x,y,z,w,h,d,{...opt,skip:['bottom','nz','nx','px',...(h>.2?['top']:[])]});
    };
    B.mat('flat').color(0x38251d);
    for (const u of [44.3, 47.8]) for (const v of [5.0, 7.5]) {
      B.box(-u, 1.23, v, 2.1, .08, .55, { skip: ['bottom'] });
      B.box(-u, .94, v + .85, 2.1, .08, .32, { skip: ['bottom'] });
      for (const dx of [-.85, .85]) { B.box(-u + dx, .84, v, .07, .75, .45, { skip: ['top', 'bottom'] }); B.box(-u + dx, .70, v + .85, .07, .40, .28, { skip: ['top', 'bottom'] }); }
    }
    B.color(0x24543b); B.box(-46.5, 2.1, 3.2, 4.8, 1.6, .04, { skip: ['bottom', 'top', 'nz', 'px', 'nx'] });
    B.color(0xe9ddbb); B.box(-46.5, 3.6, 6.7, .05, .75, .05, { skip: ['top', 'bottom'] });
    for (let i = 0; i < 3; i++) { B.push().translate(-46.5, 3.24, 6.7).rotateY(i * Math.PI * 2 / 3); B.box(.48, 0, 0, .95, .035, .18, { skip: ['bottom'] }); B.quad([0,-.018,-.09],[.95,-.018,-.09],[.95,-.018,.09],[0,-.018,.09]); B.pop(); }
      B.box=roomBox;
  }, { places: 4, boards: 1, fans: 1 });
  const roomTris = room.ranges.reduce((n, r) => n + r.count / 3, 0), total = [...B.bufs.values()].reduce((n, b) => n + b.i.length / 3, 0);
  if (roomTris > (HI ? 800 : 300) || total > (HI ? 25000 : 9000)) {
    for (const [key, b] of B.bufs) { const sizes = before.get(key); if (!sizes) B.bufs.delete(key); else for (const field of ['p', 'n', 'c', 'u', 'i']) b[field].length = sizes[field]; }
    B.nqCampusFeatures.length = featureStart;
    B.tris-=roomTris;
    p.classroom.deferred = { triangles: roomTris, totalWithRoom: total, limit: HI ? 25000 : 9000, reason: 'measured geometry budget' };
  } else {
    p.classroom.triangles = roomTris;
  }
  B.pop();
  return { ...p, features: B.nqCampusFeatures, installedPlants: 8 };
}
