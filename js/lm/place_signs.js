// LMSIGN1: entrance rule + one atlas/instanced mesh + ordinary game interactions.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/jsm/utils/BufferGeometryUtils.js';
import { LM, LM_FACE } from '../mapdata.js';
import { OPERA_DISPLAY_SPEC } from '../opera_banners_data.js';
import { LM_POLY, LM_CENTROID } from '../landmark_polys.js';
import { LM_MODULES } from './registry.js';
import { obbOf } from './index.js';
import { claimAt, claimsAll } from '../claims.js';
import { nearestStreet, onCarriageDisc, clearDisc, clearanceReady, initClearance, releaseClearance } from '../clearance.js';
import { ROADS_DT, BRIDGE_WAYS, ELEVATED_RI, LAKE_POLY } from '../terrain.js';
import { lang, onLangChange } from '../i18n.js';
import * as hooks from '../gamehooks.js';
import COPY from '../../content/places/info.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, uiPlain } from '../shared/ui_text.js';
import { createPlaceCard } from '../ui/place_card.js';
import { drawPlaceSignFace, PLACE_SIGN_GEOMETRY as G } from './place_sign_face.js';
import { reloadFontFaces, retryFontLoad } from '../shared/font_guard.js';
import { smoothRequested } from '../tex_cap.js';

const copy=contentTable(COPY,'content/places/info.json');
const ALIAS={nhahat:'opera',baotang:'museum',buudien:'postoffice',nhatho:'cathedral',ga:'station'};
const KEYS={station:'station_bldg'};
// Surface exceptions, not sign coordinates. These legacy entrance aprons are
// concrete/tile painted by landuse_ground, so roadnet and terrace meshes cannot
// identify them. GPU survey verifies their finish; keep the allowance bounded.
const PAINTED_FORECOURTS=Object.freeze({
  thcsnq:4, // Legacy open school gate: concrete apron on ground_lake, 5 m wide.
  thcstp:4, // Same schoolCompound gate recipe; the street is beyond an alley.
  chuahang:4, // Bell-gate approach: tiled apron beyond the model's stair flight.
});
// These two legacy halls have landscaped entrance forecourts, not a paved
// terrace. Use only the forecourt edge immediately beside their public portal.
// The next street is 90+ m away (across water at the youth palace), so treating
// the whole lawn as a candidate would recreate the owner's distant-sign bug.
const LANDSCAPED_FORECOURT_EDGES=Object.freeze({viettiep:4,cvhkhu:4});
function inEntranceStrip(x,z,anchor,depth){
  if(!depth)return false;
  const dx=x-anchor.entrance[0],dz=z-anchor.entrance[1],[nx,nz]=anchor.normal;
  return dx*nx+dz*nz>=0&&dx*nx+dz*nz<=depth&&Math.abs(dx*nz-dz*nx)<=2.5;
}
export function paintedForecourtAt(x,z,anchor){
  return inEntranceStrip(x,z,anchor,PAINTED_FORECOURTS[anchor.id]);
}
export function landscapedForecourtAt(x,z,anchor){
  return inEntranceStrip(x,z,anchor,LANDSCAPED_FORECOURT_EDGES[anchor.id]);
}
const unit=([x,z])=>{const d=Math.hypot(x,z)||1;return [x/d,z/d];};

// A ray from the footprint centre to its street-facing boundary. Intersections
// (rather than the most distant vertex) keep an irregular site's doorway axis.
export function deriveEntrance(center, normal, ring) {
  const n=unit(normal);let distance=0;
  for(let i=0;i<(ring?.length||0);i++){
    const a=ring[i],b=ring[(i+1)%ring.length],ex=b[0]-a[0],ez=b[1]-a[1],ax=a[0]-center[0],az=a[1]-center[1];
    const det=n[0]*ez-n[1]*ex;if(Math.abs(det)<1e-8)continue;
    const t=(ax*ez-az*ex)/det,u=(ax*n[1]-az*n[0])/det;
    if(t>=0&&u>=0&&u<=1)distance=Math.max(distance,t);
  }
  return {point:[center[0]+n[0]*distance,center[1]+n[1]*distance],normal:n,derived:true};
}

// The legacy school/palace builders choose their public façade by this edge
// score. Reusing that geometric rule also handles the schools' concave plots.
export function entranceOnStreetEdge(ring, face, inset=0) {
  const area=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1];},0),sign=Math.sign(area)||1;
  let best=null;
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(!length)return;
    const n=[sign*dz/length,-sign*dx/length],score=length*Math.max(0,n[0]*face[0]+n[1]*face[1]);
    if(!best||score>best.score)best={point:[(a[0]+b[0])/2-n[0]*inset,(a[1]+b[1])/2-n[1]*inset],normal:n,score};
  });return best;
}

export function placeAnchors(world, signs, radius=1600) {
  const ids=new Set(signs.map(s=>s.lm.id));
  for(const id of Object.keys(LM_MODULES))if(world.lmProc?.planned[id])ids.add(ALIAS[id]||id);
  // CVH2 is optional, but its legacy palace is part of the live city too.
  if(LM.viettiep)ids.add('viettiep');
  const youthClaim=claimsAll().find(c=>c.name==='cvh_thanhnien'&&c.type==='box');
  if(youthClaim)ids.add('cvhkhu');
  const out=[];
  for(const id of ids){
    if(!copy.places[id])continue;
    const module=Object.keys(ALIAS).find(k=>ALIAS[k]===id)||id,key=KEYS[id]||id;
    const plan=world.lmProc?.planned[module],info=plan?.info||(module==='thcsnq'&&world.thcsnqStreet)||{},old=signs.find(s=>s.lm.id===id); // INT-NIGHT: THCSNQ1 publishes the live street gates on world.thcsnqStreet
    let center=LM_CENTROID[key]||LM[key]||info.center||(id==='cvhkhu'&&youthClaim?[youthClaim.cx,youthClaim.cz]:null)||(plan?.frame?[plan.frame.ox,plan.frame.oz]:old?[old.lm.x,old.lm.z]:null);
    if(!center)continue;
    let normal=LM_FACE[key]||[0,1],anchor=info.entrance;
    if(anchor?.point&&anchor?.normal)anchor={...anchor,normal:unit(anchor.normal)};else anchor=null;
    if(!anchor&&info.gates?.some(g=>g.closed===false)){const g=info.gates.find(g=>g.closed===false);anchor={point:g.center,normal:info.face||normal};}
    if(!anchor&&info.gate?.length===2&&info.gate.every(Number.isFinite)&&!info.gates)anchor={point:info.gate,normal:info.face||normal};
    // The civic hall's actual gate is offset from the plot centre. Use its
    // published opening, or the exact legacy OBB entrance rule in world.js.
    if(!anchor&&id==='ubnd'){
      const gate=info.layout?.entrance?.gate;
      if(gate?.length>=2)anchor={point:[(gate[0][0]+gate[1][0])/2,(gate[0][1]+gate[1][1])/2],normal};
      else {const o=obbOf(LM_POLY.ubnd),fv=Math.sign(o.vx*normal[0]+o.vz*normal[1])||1,eu=o.ux>=0?1:-1,u=-10*eu,v=fv*(o.hv-.7);anchor={point:[o.cx+u*o.ux+v*o.vx,o.cz+u*o.uz+v*o.vz],normal:[fv*o.vx,fv*o.vz]};}
    }
    if(!anchor&&info.entrances?.length)anchor={point:info.entrances[0],normal};
    // These are public entrance metadata, never final sign coordinates.
    // NQ's surveyed gate belongs to the protected campus plan, read only.
    if(!anchor&&id==='thptnq'){
      const gate=info.campus?.elements?.G1;
      if(gate?.a&&gate?.b)anchor={point:[(gate.a[0]+gate.b[0])/2,(gate.a[1]+gate.b[1])/2],normal};
      else if(gate?.point)anchor={point:gate.point,normal:[-gate.basis.n[0],-gate.basis.n[1]]};
    }
    if(!anchor&&id==='svd_lachtray'&&info.exterior?.gate){const g=info.exterior.gate;anchor={point:g.centre,normal:[Math.sin(g.rotation),Math.cos(g.rotation)]};}
    if(!anchor&&id==='gear_kiosk'&&info.counter)anchor={point:[info.counter.x,info.counter.z],normal:[0,1]};
    // Chợ Sắt's public approach is its south hoarding gate, not the old market
    // footprint's north face (that faces the river). Reuse the live gate data.
    if(!anchor&&id==='market') {const g=world.lmProc?.planned.gear_kiosk?.info?.gate;if(g)anchor={point:[g.x,g.z],normal:[0,1]};}
    // An open lakeside promenade has no door; its first public paved bay is its
    // approach. Use the actual paving edge, not the OSM lake centre in water.
    if(!anchor&&id==='hoanbien'&&info.site?.length){const p=info.site[0],road=nearestStreet(...p,40);anchor={point:p,normal:road?[-road.nx,-road.nz]:[1,0]};}
    // A lake's approach starts at its promenade bank, never its water centroid.
    if(!anchor&&id==='lake')anchor=deriveEntrance(center,normal,LAKE_POLY);
    // The hospital publishes the main gate independently of its optional model.
    if(!anchor&&id==='bvviettiep'){const g=world.bvviettiep?.gates?.find(g=>g[0]==='main');if(g)anchor={point:[g[1],g[2]],normal:[1,0]};}
    if(!anchor&&['thcsnq','thcstp','viettiep'].includes(id)&&LM_POLY[key])anchor=entranceOnStreetEdge(LM_POLY[key],normal,id==='viettiep'?.3:1.2);
    // CVH2-off still renders a named youth palace. Its legacy semicircular
    // lobby faces local -Z; the published civic claim gives the public edge.
    // Derive this approach from that footprint, without a hardcoded sign point.
    if(!anchor&&id==='cvhkhu'&&youthClaim){const n=[-Math.sin(youthClaim.rot),-Math.cos(youthClaim.rot)];anchor={point:[youthClaim.cx+n[0]*youthClaim.hz,youthClaim.cz+n[1]*youthClaim.hz],normal:n,source:'legacy youth palace public edge from civic claim'};}
    // Hoàng Văn Thụ has ramps, not a building door. Its public pedestrian
    // approach is beside a ground-level ramp end, derived from the bridge way.
    if(!anchor&&id==='bridge'){
      const ends=BRIDGE_WAYS.filter(b=>b.kind==='ramp').flatMap(b=>[[b.pts[0],b.pts[1]],[b.pts.at(-1),b.pts.at(-2)]].filter(([p])=>p[2]<=2.1).map(([p,q])=>({p,q,w:b.w})));
      ends.sort((a,b)=>Math.hypot(a.p[0]-center[0],a.p[1]-center[1])-Math.hypot(b.p[0]-center[0],b.p[1]-center[1]));
      if(ends[0]){const {p,q,w}=ends[0],n=unit([p[0]-q[0],p[1]-q[1]]);anchor={point:[p[0]+n[1]*(w/2+1.3),p[1]-n[0]*(w/2+1.3)],normal:n};}
    }
    // The legacy cathedral tower opens into generated residential lots. Its
    // usable public approach is the adjacent street-facing plot edge. Derive
    // that edge from the nearest street, rather than placing a board in the
    // blocked tower corridor. The architectural portal itself is unchanged.
    if(id==='cathedral'){const road=nearestStreet(...center,80);if(road)anchor={...deriveEntrance(center,[-road.nx,-road.nz],LM_POLY[key]),source:'public street edge; tower approach blocked by legacy lots'};}
    if(!anchor)anchor=deriveEntrance(center,normal,LM_POLY[key]);
    if(Math.hypot(...anchor.point)>radius)continue;
    out.push({id,key,module,old,entrance:anchor.point,normal:unit(anchor.normal),approachClearance:anchor.approachClearance||.8,anchorSource:anchor.source||(anchor.derived?'footprint + LM_FACE':'landmark entrance'),forecourt:!['bridge','port'].includes(id)});
  }
  return out;
}

// One rule for every entrance. No candidate can relax a clearance predicate.
// Prefer the nearest valid point, then the right-hand side of the approach.
export function solveSignPlacement(anchor, probe) {
  const [nx,nz]=unit(anchor.normal),t=[nz,-nx];
  // NQTAIL1: NQ's nearest post, not the board centre, must clear the gate by 1.6 m.
  const sides=anchor.id==='thptnq'?[2.65,-2.65]:[2,-2,2.5,-2.5,1.5,-1.5,1,-1];
  for(let along=anchor.approachClearance||.8;along<=120;along+=.4){let waterBarrier=true;for(const side of sides){
    // LMSIGN2: the wider cornice must leave the entrance's walking axis open.
    if(Math.abs(side)<G.cap.w/2+.6)continue;
    const x=anchor.entrance[0]+nx*along+t[0]*side,z=anchor.entrance[1]+nz*along+t[1]*side;
    const state=probe(x,z,anchor);
    if(!state?.water)waterBarrier=false;
    if(!state||state.road||state.water||state.insideSolid||state.obstructed||state.stairs||state.crossing||state.kerbDistance<.6||!state.walkable||!Number.isFinite(state.y))continue;
    return {...anchor,position:[x,z],y:state.y,normal:[nx,nz],sideOffset:side,approachDistance:along,entranceDistance:Math.hypot(side,along),onSidewalk:state.sidewalk,forecourt:!state.sidewalk,insideSolid:false,facingError:0,kerbDistance:state.kerbDistance,surface:state.surface};
  }if(waterBarrier)return null;}
  return null;
}

// LOWEND1: short-lived views for static sign-placement rays. Three still applies
// the source transform, side, material groups and native triangle intersection.
export function signRayTargets(meshes) {
  const vertex = new THREE.Vector3(), block = 3 * 128;
  return meshes.flatMap(mesh => {
    const g = mesh.geometry, pos = g?.attributes.position;
    if (!(pos?.array ?? pos?.data?.array)?.length || (g.index && !g.index.array?.length)
      || mesh.raycast !== THREE.Mesh.prototype.raycast || g.morphAttributes.position?.length) return mesh;
    const indices = g.index, start = g.drawRange.start;
    const end = Math.min(indices?.count ?? pos.count, start + g.drawRange.count);
    if (end-start < block*4 || start%3 || (end-start)%3 || g.groups.some(group => group.start%3 || group.count%3)) return mesh;
    const targets = [];
    for (let begin = start; begin < end; begin += block) {
      const limit = Math.min(end, begin+block), box = new THREE.Box3();
      for (let i = begin; i < limit; i++) {
        vertex.fromBufferAttribute(pos, indices ? indices.getX(i) : i);
        box.expandByPoint(vertex);
      }
      box.expandByScalar(.00001);
      const geometry = Object.create(g), target = Object.create(mesh);
      geometry.drawRange = {start: begin, count: limit-begin};
      geometry.boundingBox = box;
      geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      target.geometry = geometry;
      targets.push(target);
    }
    return targets;
  });
}

export function worldProbe(world, surfaceY, scene, indexed = false) {
  const ray=new THREE.Raycaster(),meshes=new Map(),grounds=[];
  let groundTargets;
  scene?.traverse(o=>{if(o.isMesh&&/^ground_(local|lake|hosen)$/.test(o.name))grounds.push(o);});
  const groundAt=(x,z,anchor)=>{
    const bare=world.groundHeight(x,z),base=surfaceY?surfaceY(x,z,3):bare+(world.roadNet?.surfaceAt(x,z)||0);
    const forecourtEdge=landscapedForecourtAt(x,z,anchor);
    if(!scene)return {y:base,paved:base>bare+.025,forecourtEdge};
    if(!meshes.has(anchor.module)){const list=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&(o.name.startsWith('lmp_'+anchor.module+'_')||o.name==='lm_'+anchor.key))list.push(o);});meshes.set(anchor.module,indexed?signRayTargets(list):list);}
    ray.set(new THREE.Vector3(x,base+1.6,z),new THREE.Vector3(0,-1,0));ray.far=1.7;
    const top=ray.intersectObjects(meshes.get(anchor.module),false).find(h=>h.face?.normal.y>.9);
    let y=Math.max(base,top?.point.y||base);
    const paved=base>bare+.025||!!(top&&top.point.y>bare+.025)||!!claimAt(x,z,['plaza'])||paintedForecourtAt(x,z,anchor);
    // The large terrain meshes need a ray only for a confirmed forecourt.
    // Never raycast the whole city for rejected grass/road/solid candidates.
    if((paved||forecourtEdge)&&y<bare+.025){groundTargets??=indexed?signRayTargets(grounds):grounds;const land=ray.intersectObjects(groundTargets,false)[0];if(land)y=Math.max(y,land.point.y);}
    return {y,paved,forecourtEdge};
  };
  return (x,z,anchor)=>{
    const surf=world.roadNet?.surfaceAt(x,z)||0,road=onCarriageDisc(x,z,.8),nr=nearestStreet(x,z,50);
    const sidewalk=Math.abs(surf-.25)<.015;
    const insideSolid=!!world.landmarkHit?.(x,z,.85)||!!world.fabric?.hit(x,z,.85);
    const crossing=world.roadNet?.junctions?.some(q=>q.zebra&&Math.hypot(x-q.x,z-q.z)<q.rad+.9)||false;
    const state={surface:surf,sidewalk,road,water:world.groundHeight(x,z)<1.2,insideSolid,obstructed:!world.isFree(x,z,.9)||!clearDisc(x,z,.35,0),stairs:false,crossing,kerbDistance:nr?nr.d-nr.hw:1000,walkable:false,y:surfaceY?surfaceY(x,z,3):world.groundHeight(x,z)+surf};
    if(road||state.water||insideSolid||state.obstructed||crossing||state.kerbDistance<.6)return state;
    // LMSIGN2: test the entire projected board/cornice/post-base envelope.
    // Small overlapping discs cover edges, including the board's backward tilt.
    const [nx,nz]=unit(anchor.normal||[0,1]),half=G.posts.spacing/2+G.base.w/2;
    for(let side=-half;side<=half+.001;side+=half/8)for(const depth of [-.1,0,.1]){
      const sx=x+nz*side+nx*depth,sz=z-nx*side+nz*depth;
      if(onCarriageDisc(sx,sz,.09)||world.groundHeight(sx,sz)<1.2||world.landmarkHit?.(sx,sz,.09)||world.fabric?.hit(sx,sz,.09)||!world.isFree(sx,sz,.09)||!clearDisc(sx,sz,.09,0)){
        state.obstructed=true;return state;
      }
    }
    const ground=groundAt(x,z,anchor);state.y=ground.y;state.paved=ground.paved;state.forecourtEdge=ground.forecourtEdge;
    state.walkable=sidewalk||(anchor.forecourt&&(ground.paved||ground.forecourtEdge)&&surf===0&&ground.y>=1.7&&ground.y<4);
    if(!state.walkable)return state;
    const sample=[[-.65,0],[.65,0],[0,-.4],[0,.4]].map(([dx,dz])=>groundAt(x+dx,z+dz,anchor).y);
    state.stairs=Math.max(...sample)-Math.min(...sample)>.08;
    return state;
  };
}

export function isSignTap(start,end) {
  return !!start&&start.id===end.id&&end.time-start.time<=450&&end.time>=start.time&&Math.hypot(end.x-start.x,end.y-start.y)<=7&&!start.moved&&!start.multi;
}

export function pushFromSignPosts(position,rows,radius=.42) {
  // LMSIGN2: two thin post discs, with the space below the board left open.
  for(const r of rows){if(Math.abs((position.y??r.y)-r.y)>2)continue;const [nx,nz]=unit(r.normal||[0,1]);
    for(const side of [-G.posts.spacing/2,G.posts.spacing/2]){const x=r.position[0]+nz*side,z=r.position[1]-nx*side,dx=position.x-x,dz=position.z-z,d=Math.hypot(dx,dz),min=radius+G.posts.radius;
      if(d<min){position.x=x+(d?dx/d:nx)*min;position.z=z+(d?dz/d:nz)*min;}}
  }
  return position;
}

function oldGeometry(scene, signs) {
  const remove=[];
  for(const o of scene.children){if(!o.isMesh||o.isInstancedMesh||o.name)continue;const p=o.geometry?.parameters;
    const known=(o.geometry.type==='CylinderGeometry'&&p.radiusTop===.12&&p.radiusBottom===.15&&p.height===2.2)||(o.geometry.type==='BoxGeometry'&&p.width===2.4&&p.height===1.2&&p.depth===.16)||(o.geometry.type==='CircleGeometry'&&p.radius===.34);
    if(known&&signs.some(s=>Math.abs(o.position.x-s.lm.x)<.01&&Math.abs(o.position.z-s.lm.z)<.11))remove.push(o);
  }
  return remove;
}

// NHAKEN2 baked its old discovery board into the pavilion's shared buffers.
// Remove only complete triangles inside that board's exact, world-facing box;
// architectural nameplates and every neighbouring pavilion vertex stay intact.
export function trimLegacyBoard(geometry, box, frame=null) {
  const p=geometry.attributes.position,index=geometry.index,keep=[],count=index?.count||p.count;let removed=0;
  const inside=i=>{let x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(frame){const dx=x-frame.ox,dz=z-frame.oz,c=Math.cos(frame.th),s=Math.sin(frame.th);x=dx*c-dz*s;z=dx*s+dz*c;y-=frame.y0;}return x>=box.min[0]&&x<=box.max[0]&&y>=box.min[1]&&y<=box.max[1]&&z>=box.min[2]&&z<=box.max[2];};
  for(let i=0;i<count;i+=3){const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j);if(ids.every(inside))removed++;else keep.push(...ids);}
  if(removed){geometry.setIndex(keep);geometry.computeBoundingSphere();}
  return removed;
}

// A10 replaces the opera's simple discovery board before the deferred sign
// pass, merging it with the square flag. Retire its exact local bounds while
// retaining the flag, banner atlas and all architectural lettering unchanged.
export function retireOperaDiscoveryBoard(scene, world, position) {
  const mesh=scene.getObjectByName('opera_displays');if(!mesh||!position)return 0;
  const [x,z]=position,d=OPERA_DISPLAY_SPEC;
  const th=Math.atan2(LM.opera[0]+LM_FACE.opera[0]*15-x,LM.opera[1]+LM_FACE.opera[1]*15-z);
  return trimLegacyBoard(mesh.geometry,{min:[-d.boardWidth/2-.001,-.001,-d.thickness/2-.001],max:[d.boardWidth/2+.001,d.boardBottom+d.boardHeight+.001,d.thickness/2+.001]},
    {ox:x,oz:z,y0:world.groundHeight(x,z),th});
}

// LMSIGN2: request actual Vietnamese glyphs, not FontFaceSet's Latin-only default.
// INT-NIGHT: a glyph probe for the Vietnamese unicode-range subset, not UI text (no i18n literal).
const VI_GLYPH_PROBE=String.fromCodePoint(0x1EC4,0x20,0x1EDC,0x20,0x111,0x1B0,0x1EDD,0x6E,0x67,0x20,0xE0,0x1EA3,0xF2,0xF4,0x1EC1,0x1EAF); // "Ễ Ờ đường àảòôềắ"
export async function placeSignFontsReady(fonts=globalThis.document?.fonts) {
  const found=typeof fonts?.load==='function'?await Promise.all([
    fonts.load('800 40px "Baloo 2"','Hai Phong '+VI_GLYPH_PROBE),
    fonts.load('600 20px "Be Vietnam Pro"','Hai Phong '+VI_GLYPH_PROBE),
  ]):null;
  if(fonts?.ready)await fonts.ready;
  return found;
}
// FONT2 19/11: a face that failed stays failed in FontFaceSet; retries load fresh faces from the shipped CSS.
// An empty load result means no face was declared (broken fonts.css): treat it as a failure to retry.
export function placeSignFontAttempt({ready=placeSignFontsReady,reload=()=>Promise.all([reloadFontFaces({family:'Baloo 2',weight:800}),reloadFontFaces({family:'Be Vietnam Pro',weight:600})])}={}) {
  return new Promise(resolve=>resolve(ready())).then(found=>{if(found?.some(r=>Array.isArray(r)&&!r.length))throw new Error('place sign fonts not declared');})
    .catch(()=>reload());
}

export function buildPlaceSignMesh(rows,tier) {
  // LMSIGN2: one atlas, including gutters and a white swatch for vertex colours.
  // The full 33-place inventory adds <0.5 MB at TIER 1; no mipmaps or extra map.
  const cw=tier<=1?108:256,ch=cw/2,cols=4,rs=Math.max(1,Math.ceil(rows.length/cols)),tw=cw+4,th=ch+4;
  const canvas=document.createElement('canvas');canvas.width=tw*cols;canvas.height=th*rs+4;const ctx=canvas.getContext('2d');
  const tile=document.createElement('canvas');[tile.width,tile.height]=tier<=1?G.texture.low:G.texture.high;const tc=tile.getContext('2d');
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;
  // daynight writes night * .55. Its existing exposure compensation makes this
  // night * .45 in display light; only the enamel face receives that emission.
  const material=new THREE.MeshLambertMaterial({map:tex,emissiveMap:tex,vertexColors:true,emissive:new THREE.Color().setRGB(.45/.55,.45/.55,.45/.55),emissiveIntensity:0});material.name='place_sign_enamel';
  const parts=[];
  const part=(g,color,face=0)=>{const n=g.attributes.position.count,c=new THREE.Color(color),colors=new Float32Array(n*3);for(let i=0;i<n;i++)c.toArray(colors,i*3);g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setAttribute('placeFace',new THREE.Float32BufferAttribute(new Float32Array(n).fill(face),1));parts.push(g);};
  for(const x of [-G.posts.spacing/2,G.posts.spacing/2]){
    part(new THREE.CylinderGeometry(G.posts.radius,G.posts.radius,G.posts.height,8).translate(x,G.posts.height/2,0),G.colors.post);
    part(new THREE.SphereGeometry(G.finial.radius,8,6).translate(x,G.finial.y,0),G.colors.post);
    part(new THREE.BoxGeometry(G.base.w,G.base.h,G.base.d).translate(x,G.base.h/2,0),G.colors.base);
  }
  const board=g=>g.rotateX(G.boardTilt).translate(0,G.board.centerY,0);
  part(board(new THREE.BoxGeometry(G.board.w,G.board.h,G.board.frameDepth)),G.colors.frame);
  part(board(new THREE.PlaneGeometry(G.board.w-.02,G.board.h-.02).rotateY(Math.PI).translate(0,0,-G.board.frameDepth/2-.001)),G.colors.back);
  part(new THREE.BoxGeometry(G.cap.w,G.cap.h,G.cap.d).translate(0,G.cap.y+G.cap.h/2,Math.sin(G.boardTilt)*G.board.h/2),G.colors.cap);
  part(board(new THREE.PlaneGeometry(G.board.w-.02,G.board.h-.02).translate(0,0,G.board.frameDepth/2+.002)),0xffffff,1);
  const geometry=mergeGeometries(parts);parts.forEach(p=>p.dispose());
  const offsets=new Float32Array(rows.length*2);rows.forEach((_,i)=>{offsets[i*2]=((i%cols)*tw+2)/canvas.width;offsets[i*2+1]=1-(Math.floor(i/cols)*th+2+ch)/canvas.height;});
  geometry.setAttribute('placeCell',new THREE.InstancedBufferAttribute(offsets,2));
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 placeCell;\nattribute float placeFace;\nvarying float vPlaceFace;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>\n vPlaceFace=placeFace;\n vMapUv=mix(vec2(${2/canvas.width},${2/canvas.height}),vMapUv*vec2(${cw/canvas.width},${ch/canvas.height})+placeCell,placeFace);\n vEmissiveMapUv=vMapUv;`);
    shader.fragmentShader='varying float vPlaceFace;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance *= vPlaceFace;');
  };
  material.customProgramCacheKey=()=>`lmsign2-${cw}-${rs}`;
  const mesh=new THREE.InstancedMesh(geometry,material,rows.length);mesh.name='place_signs';mesh.userData.placeSigns=true;mesh.userData.noCull=true;mesh.frustumCulled=false;
  // instcull compresses matrices/colors but not custom UV attributes. This tiny
  // single batch must keep stable instance IDs for atlas cells AND tap picking.
  const obj=new THREE.Object3D();rows.forEach((r,i)=>{obj.position.set(r.position[0],r.y,r.position[1]);obj.rotation.set(0,Math.atan2(r.normal[0],r.normal[1]),0);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);});
  mesh.computeBoundingSphere();
  let loaded=false,disposed=false,night=false;mesh.visible=false;
  const paint=()=>{if(!loaded||disposed)return;ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);rows.forEach((r,i)=>{
    drawPlaceSignFace(tc,{w:tile.width,h:tile.height,title:contentText(copy,['places',r.id,'name'],lang),subtitle:contentText(copy,['places',r.id,'subtitle'],lang),kindIcon:copy.places[r.id].kindIcon,lang,night,tier});
    const x=(i%cols)*tw,y=Math.floor(i/cols)*th;
    ctx.fillStyle='#0A2629';ctx.fillRect(x,y,tw,th);ctx.drawImage(tile,x+2,y+2,cw,ch);
  });tex.needsUpdate=true;};
  // FONT2 19/11: font failure must degrade, not throw or hide the signs forever (NQVERIFY4 H1). Warn once,
  // show the face in place_sign_face's system-ui fallback, keep retrying and repaint once the real faces load.
  let shown;const ready=new Promise(resolve=>{shown=resolve;});
  const show=()=>{if(!disposed){loaded=true;paint();mesh.visible=true;}shown();};
  const fontRetry=retryFontLoad({tag:'place signs',attempt:()=>placeSignFontAttempt(),onFail:show,onReady:show});
  mesh.onBeforeRender=()=>{const next=material.emissiveIntensity>.275;if(next!==night){night=next;paint();}};
  return {mesh,paint,ready,disposePaint(){disposed=true;fontRetry.stop();shown();},budget:{calls:1,triangles:geometry.index.count/3*rows.length,textureBytes:canvas.width*canvas.height*4,atlas:[canvas.width,canvas.height]}};
}

export function installPlaceSigns(game,{radius=1600,onDiscover=()=>{},ground=game.surfaceY}={}) {
  const {world,scene,signs}=game;if(world.placeSigns)return world.placeSigns;
  // Check the finished decorative steps/paving too, after async models publish.
  if(world.lmProc?.pending){if(!world.placeSignsPending){world.placeSignsPending=true;const off=hooks.on('frame',()=>{if(!world.lmProc.pending){off();world.placeSignsPending=false;installPlaceSigns(game,{radius,onDiscover,ground});}});}return null;}
  // The world releases its clearance grid after construction. Rebuild it only
  // for this synchronous placement pass, with the same ground-road filtering.
  const ownedClearance=!clearanceReady(),decks=new Set(BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
  if(ownedClearance)initClearance({ROADS_DT:ROADS_DT.filter((r,i)=>!ELEVATED_RI.has(i)||decks.has(i)),surfaceAt:world.roadNet?.surfaceAt,groundHeight:world.groundHeight});
  const audit=[],unplaced=[];
  try {const anchors=placeAnchors(world,signs,radius),probe=worldProbe(world,ground,scene,smoothRequested(game.tier,'signs'));
    for(const anchor of anchors){const placed=solveSignPlacement(anchor,probe);if(placed)audit.push(placed);else unplaced.push({id:anchor.id,reason:'No clear point on the entrance approach',entrance:anchor.entrance});}
  } finally {if(ownedClearance)releaseClearance();}
  const card=createPlaceCard(game),visual=buildPlaceSignMesh(audit,game.tier),retired=oldGeometry(scene,audit.filter(r=>r.old).map(r=>r.old));
  const oldOpera=audit.find(r=>r.id==='opera')?.old?.lm,legacyOperaPosition=oldOpera?[oldOpera.x,oldOpera.z]:null;
  const retiredOperaTriangles=retireOperaDiscoveryBoard(scene,world,legacyOperaPosition);
  for(const o of retired){scene.remove(o);o.geometry.dispose();o.material.dispose();}
  if(world.farHideList)world.farHideList=world.farHideList.filter(([m])=>!retired.includes(m));
  scene.add(visual.mesh);(world.signMats||(world.signMats=[])).push(visual.mesh.material);
  for(const r of audit){
    if(r.old){r.old.placeSign=true;r.old.lm.x=r.position[0];r.old.lm.z=r.position[1];r.old.sprite.position.set(r.position[0],r.y+3.4,r.position[1]);}
  }
  const open=r=>{if(game.ui.isAnyModalOpen()||game.pState.mounted||game.interior?.active||game.home?.active)return false;const ok=card.open(r.id);if(ok&&r.old){onDiscover(r.old.lm);hooks.emit('questBoard',r.old.lm);}return ok;};
  const offInteraction=hooks.addInteraction(pos=>{
    if(game.ui.isAnyModalOpen()||game.pState.mounted||game.interior?.active||game.home?.active)return [];
    return audit.flatMap(r=>{const d=Math.hypot(pos.x-r.position[0],pos.z-r.position[1]);if(d>6||Math.abs(pos.y-r.y)>3)return [];return [{kind:'place-sign',d,point:{x:r.position[0],z:r.position[1]},label:uiPlain(uiFormat(contentText(copy,'ui.prompt',lang),{name:contentText(copy,['places',r.id,'name'],lang)})),short:uiPlain(contentText(copy,'ui.read',lang)),run:()=>open(r)}];}); // NQTAIL1: publish the target for facing arbitration.
  });
  const offFrame=hooks.on('frame',()=>{if(game.pState.mounted||game.interior?.active||game.home?.active)return;const p=game.pState.pos,x=p.x,z=p.z;pushFromSignPosts(p,audit);if(p.x!==x||p.z!==z)game.player.group.position.copy(p);});
  const canvas=game.renderer.domElement,events=canvas.ownerDocument||document,ray=new THREE.Raycaster();let start=null;
  // Observe at document capture too: the left-hand joystick stops propagation
  // before a canvas listener, but a stationary tap must still read the board.
  const down=e=>{if(start){start.multi=true;return;}if(e.button!==0||e.target!==canvas)return;start={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp};};
  const move=e=>{if(start&&start.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)start.moved=true;};
  const cancel=()=>{start=null;};
  const up=e=>{const was=start;start=null;if(!isSignTap(was,{id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp}))return;
    const box=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2),game.camera);
    const hit=ray.intersectObject(visual.mesh,false)[0];if(!hit)return;const r=audit[hit.instanceId];
    if(Math.hypot(game.pState.pos.x-r.position[0],game.pState.pos.z-r.position[1])>12||Math.abs(game.pState.pos.y-r.y)>3)return;
    // A sign behind a wall/tree cannot receive the tap through that occluder.
    const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible||p===game.player.group)return false;return true;};
    const front=ray.intersectObjects(scene.children,true).find(h=>visible(h.object)&&!h.object.isSprite&&h.object.material?.opacity!==0);
    if(front&&front.distance+.03<hit.distance)return;
    open(r);
  };
  events.addEventListener('pointerdown',down,true);events.addEventListener('pointermove',move,true);events.addEventListener('pointerup',up,true);events.addEventListener('pointercancel',cancel,true);
  const offLang=onLangChange(visual.paint);
  let retiredBaked=retiredOperaTriangles;
  const removeBaked=()=>{const plan=world.lmProc?.planned.nhaken,p=plan?.info?.signMove?.nhaken;if(!p||!audit.some(r=>r.id==='nhaken'))return;
    scene.traverse(o=>{if(!o.isMesh||!o.name.startsWith('lmp_nhaken_')||o.userData.placeBoardRetired)return;o.userData.placeBoardRetired=true;
      retiredBaked+=trimLegacyBoard(o.geometry,{min:[p[0]-1.201,plan.frame.y0-.001,p[1]-.151],max:[p[0]+1.201,plan.frame.y0+3.001,p[1]+.151]});});
  };
  // Lê Chân also has a noninteractive freestanding information board baked
  // into its stone/nameplate buffers. Retire that exact board; keep the plinth
  // inscription. Detach only its two old post colliders from the shared index.
  const lc=world.lmProc?.planned.lechan;
  if(lc&&audit.some(r=>r.id==='lechan')){
    scene.traverse(o=>{if(o.isMesh&&o.name.startsWith('lmp_lechan_'))retiredBaked+=trimLegacyBoard(o.geometry,{min:[-12.126,.099,19.514],max:[-9.874,2.251,19.681]},lc.frame);});
    for(const x of [-12,-10]){const f=lc.frame,c=Math.cos(f.th),s=Math.sin(f.th),wx=f.ox+x*c+19.6*s,wz=f.oz-x*s+19.6*c;
      for(const q of world.colliders||[])if(q.r===.3&&Math.hypot(q.x-wx,q.z-wz)<.001){q.x=1e7;q.z=1e7;}}
  }
  removeBaked();const offBaked=hooks.on('frame',()=>{removeBaked();if(!world.lmProc?.pending)offBaked();});
  world.placeSigns={audit:audit.map(({old,...r})=>r),unplaced,budget:visual.budget,ready:visual.ready,get retiredBakedTriangles(){return retiredBaked;},retiredOperaTriangles,legacyOperaPosition,mesh:visual.mesh,card,open:id=>{const r=audit.find(r=>r.id===id);return r?open(r):false;},dispose(){offInteraction();offFrame();offBaked();offLang?.();visual.disposePaint();card.dispose();for(const [type,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel]])events.removeEventListener(type,fn,true);scene.remove(visual.mesh);visual.mesh.geometry.dispose();visual.mesh.material.map.dispose();visual.mesh.material.dispose();}};
  return world.placeSigns;
}
