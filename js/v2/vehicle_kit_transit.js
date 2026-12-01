// Shared opt-in transit geometry. No boot registration, scene ownership or import-time I/O.
import * as THREE from 'three';
import { Kit, box, loft, kitMaterial, KIT_U, CH, triCount } from '../models_kit.js';
import { VEHICLE_KIT_DATA as DATA } from './vehicle_kit_data.js';
import transitGeo from '../../content/v2/transit_geo.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiUpper, uiPlain } from '../shared/ui_text.js';

const ROUTES = contentTable(transitGeo, 'content/v2/transit_geo.json');

const G = DATA.defaults.geometry;
const BUS = DATA.vehicles.city_bus, FERRY = DATA.vehicles.do_ben_binh;
const profiles = Object.keys(BUS.budgets.tris);
const templates = new Map();
const EYE_URL = new URL('../../assets/v2/d7/ferry_bow_eye.svg', import.meta.url).href;
// Rendering defaults only. Dimensions, colours, lamps and sockets come from generated D7.
const RENDER = Object.freeze({ atlasFrontPx: 384, atlasNumberPx: 128, atlasRowPx: 64,
  atlasSlotsPerRoute: 4, maxDestinationChars: 64, eyeTimeoutMs: 30000,
  hullChineRatio: .9, hullBottomRatio: .65, bowTipRatio: .05, ringTubeRatio: .2 });
const frozen = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(frozen); Object.freeze(value);
  }
  return value;
};
// D7 references l.warm but G5b has no colour for that token; retain a D7 warm-white lamp fallback.
const token = value => DATA.colourTokens[value] || (value==='l.warm' ? DATA.colourTokens['v.lamp_head'] : value);
const hex = value => typeof value === 'string' ? Number.parseInt(token(value).replace('#', ''), 16) : value;
const lowProfile = p => p === 'T1' || p === 'T0';
function profileOf(profile) {
  if (!profiles.includes(profile)) throw new RangeError('Explicit D7 profile required');
  return profile;
}
function routeOf(route) {
  if (typeof route !== 'string' || !Object.hasOwn(DATA.liveries.bus.routeBand, route)) throw new RangeError('Unknown D7 bus route');
  return route;
}
const firstRoute = Object.keys(DATA.liveries.bus.routeBand)[0];
const partOf = (row, id) => row.parts.find(p => p.id === id);
function quad(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g;
}
function state() { return { kit: new Kit(), parts: [], vertices: 0, triangles: 0 }; }
function add(s, id, geometry, options = {}) {
  geometry.deleteAttribute('color');
  const count = geometry.attributes.position.count, triangles = triCount(geometry);
  s.parts.push({ id, start: s.vertices, count, triangles });
  s.vertices += count; s.triangles += triangles;
  s.kit.add(geometry, { ...options, c: hex(options.c ?? 'v.black') });
}
function attrs(part, kind) {
  const route = part.c === 'route';
  return { c: route ? 0xffffff : token(part.c), ch: route ? CH.PAINT : kind === 'do_ben_binh' && part.ch === 'PAINT' ? CH.PAINT : CH.FIX,
    r: part.m === 'veh.glass' ? G.glassRoughness : part.m === 'veh.paint' ? G.paintRoughness : G.steelRoughness,
    m: /^metal\./.test(part.m || '') && !/painted/.test(part.m) ? 1 : 0 };
}
function rawPart(s, p, profile, kind, overrides = {}) {
  const size = overrides.size || p.s, pos = overrides.pos || p.p;
  let g;
  if (p.t === 'c') {
    const segments = Math.min(p.seg, G.wheelSegments[profile] || p.seg);
    g = new THREE.CylinderGeometry(size[0], size[1], size[2], segments, 1);
    if (p.ax === 'x') g.rotateZ(Math.PI / 2); else if (p.ax === 'z') g.rotateX(Math.PI / 2);
    g.translate(...pos);
  } else g = box(...size, ...pos, (p.rx || 0) * Math.PI / 180, (p.ry || 0) * Math.PI / 180, (p.rz || 0) * Math.PI / 180);
  add(s, p.id, g, attrs(p, kind));
}
function lamp(s, p, profile, allRound = false) {
  const head = p.lamp === 1, tail = p.lamp === 2;
  if (!head && !tail) {
    if (profile === 'far') {
      const [x, y, z] = p.p, [w, h] = p.s;
      add(s, p.id, quad([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]]),
        { c: token(p.c), ch: CH.AMBER, r: G.lensRoughness });
    } else add(s, p.id, box(...p.s, ...p.p), { c: token(p.c), ch: CH.AMBER, r: G.lensRoughness });
    return;
  }
  const layers = [
    [1, 0, head ? CH.HEAD : CH.TAIL, head ? G.headReflector : G.tailReflector],
    [G.lampRimScale, G.lampLensDepthM, head ? CH.HEAD_LENS : CH.TAIL_LENS, head ? G.headLens : G.tailLens],
    [G.lampCoreScale, G.lampLensDepthM + G.sideLampOffsetM, head ? CH.HEAD_CORE : CH.TAIL_CORE, head ? G.headReflector : G.tailReflector],
  ];
  const [x,y,z] = p.p, [w,h,d] = p.s, sign = head ? 1 : -1;
  for (const [scale, depth, ch, c] of layers) {
    if (allRound) {
      const xx=w*scale/2, yy=h*scale/2, sideOptions={ch,c,r:G.lensRoughness};
      const face=[[x-xx,y-yy,z+d/2+depth],[x+xx,y-yy,z+d/2+depth],[x+xx,y+yy,z+d/2+depth],[x-xx,y+yy,z+d/2+depth]];
      add(s,p.id,quad(face),sideOptions);
      add(s,p.id,quad(face.toReversed().map(v=>[v[0],v[1],z-d/2-depth])),sideOptions);
      for(const side of [-1,1]) add(s,p.id,quad(sidePoints(side,x+side*(w/2+depth),y-yy,y+yy,z-d*scale/2,z+d*scale/2)),sideOptions);
      continue;
    }
    if (profile !== 'far') {
      add(s, p.id, box(w*scale,h*scale,d/4,x,y,z+(allRound ? 0 : sign*depth)), { ch,c,r:G.lensRoughness });
    } else {
      const xx=w*scale/2, yy=h*scale/2, zz=z+sign*depth;
      const points = [[x-xx,y-yy,zz],[x+xx,y-yy,zz],[x+xx,y+yy,zz],[x-xx,y+yy,zz]];
      add(s,p.id,quad(sign > 0 ? points : points.toReversed()),{ch,c,r:G.lensRoughness});
      if (allRound) {
        add(s,p.id,quad(points.toReversed().map(v=>[v[0],v[1],z-d/2])),{ch,c,r:G.lensRoughness});
        for (const side of [-1,1]) add(s,p.id,quad(sidePoints(side,x+side*w/2,y-yy,y+yy,z-d/2,z+d/2)),{ch,c,r:G.lensRoughness});
      }
    }
  }
}
function sidePoints(side,x,y0,y1,z0,z1) {
  return side > 0 ? [[x,y0,z1],[x,y0,z0],[x,y1,z0],[x,y1,z1]] : [[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]];
}
function subtract(rect, holes) {
  let list = [rect];
  for (const h of holes) list = list.flatMap(r => {
    const z0=Math.max(r[0],h[0]), y0=Math.max(r[1],h[1]), z1=Math.min(r[2],h[2]), y1=Math.min(r[3],h[3]);
    if (z1<=z0 || y1<=y0) return [r];
    return [[r[0],r[1],z0,r[3]],[z1,r[1],r[2],r[3]],[z0,r[1],z1,y0],[z0,y1,z1,r[3]]].filter(q=>q[2]>q[0] && q[3]>q[1]);
  });
  return list;
}
function sidePanel(s,id,side,x,t,rect,holes,options,profile) {
  for (const [z0,y0,z1,y1] of subtract(rect,holes)) {
    if (lowProfile(profile)) {
      add(s,id,quad(sidePoints(side,x,y0,y1,z0,z1)),options);
      add(s,id,quad(sidePoints(-side,x-side*t,y0,y1,z0,z1)),options);
    } else add(s,id,box(t,y1-y0,z1-z0,x-side*t/2,(y0+y1)/2,(z0+z1)/2),options);
  }
}
function busWheels(s,profile) {
  for (const p of BUS.parts.filter(p=>p.t === 'c')) {
    if (/_rim$/.test(p.id) && (lowProfile(profile) || profile === 'far')) continue;
    if (profile === 'far') {
      const [x,y,z]=p.p,r=p.s[0],xx=x+Math.sign(x)*p.s[2]/2;
      const points=[[xx,y-r,z],[xx,y,z+r],[xx,y+r,z],[xx,y,z-r]];
      add(s,p.id,quad(x>0?points.toReversed():points),attrs(p,'city_bus'));
    } else rawPart(s,p,profile,'city_bus');
  }
}
function busFar(s,profile) {
  for (const id of ['skirt','body_lower','window_band','upper','roof','ac_pod','bumper_f','bumper_r']) rawPart(s,partOf(BUS,id),profile,'city_bus');
  for (const id of ['belt_l','belt_r','door_front','door_mid']) {
    const p=partOf(BUS,id),[x,y,z]=p.p,[,h,d]=p.s;
    add(s,id,quad(sidePoints(Math.sign(x),x,y-h/2,y+h/2,z-d/2,z+d/2)),attrs(p,'city_bus'));
  }
  busWheels(s,profile);
  for (const p of BUS.parts.filter(p=>p.lamp && p.lamp!==3)) lamp(s,p,profile);
}
function busInterior(s,profile,t) {
  const start=s.triangles, floor=BUS.dims.floorAtDoor, seatSize=BUS.doors.front.clearW/2;
  const chair=(id,p) => {
    add(s,id,box(seatSize,t,seatSize,p[0],p[1]-t/2,p[2]),{c:'v.seat'});
    add(s,id+'_back',box(seatSize,p[1]-floor,t,p[0],p[1]+(p[1]-floor)/2,p[2]-seatSize/2),{c:'v.seat'});
    add(s,id+'_base',box(t,p[1]-floor-t,t,p[0],floor+(p[1]-floor-t)/2,p[2]),{c:'v.chassis'});
  };
  chair('driver_seat',BUS.sockets.driver.seat);
  for (const seat of BUS.sockets.playerSeats) chair(seat.id,seat.p);
  const driver=BUS.sockets.driver.seat, head=partOf(BUS,'windshield');
  add(s,'dashboard',box(BUS.dims.W/2,t*2,seatSize,driver[0],driver[1],head.p[2]-seatSize/2),{c:'v.chassis'});
  const wheel=new THREE.TorusGeometry(seatSize/3,t/2,4,lowProfile(profile)?8:12);
  wheel.rotateX(-Math.PI/4); wheel.translate(driver[0],driver[1]+seatSize/2,driver[2]+seatSize/2);
  add(s,'steering',wheel,{c:'v.black'});
  const window=partOf(BUS,'window_band'),railY=window.p[1]+window.s[1]/2;
  for (let i=0;i<BUS.sockets.standing.length;i++) {
    const p=BUS.sockets.standing[i];
    add(s,'standing_rail_'+i,box(t,railY-floor,t,seatSize/2,floor+(railY-floor)/2,p[2]),{c:'boat.gunwale',m:0});
  }
  return { triangles:s.triangles-start, seats:BUS.sockets.playerSeats.length };
}
function busNear(s,profile,interior,doorsOpen) {
  const t=partOf(BUS,'windshield').s[2], d=BUS.dims, half=d.W/2;
  const doorCuts=Object.entries(BUS.doors).filter(([id])=>id==='front'||id==='mid').map(([id,q])=>{
    const p=partOf(BUS,'door_'+id);return [q.z[0],0,q.z[1],p.p[1]+p.s[1]/2];
  });
  const wheelCuts=BUS.parts.filter(p=>/^wheel_/.test(p.id)&&!/_rim$/.test(p.id)).map(p=>[p.p[2]-p.s[0]-t,0,p.p[2]+p.s[0]+t,p.p[1]+p.s[0]+t]);
  for (const id of ['skirt','body_lower','upper']) {
    const p=partOf(BUS,id),rect=[-p.s[2]/2,p.p[1]-p.s[1]/2,p.s[2]/2,p.p[1]+p.s[1]/2];
    for (const side of [-1,1]) sidePanel(s,id,side,side*half,t,rect,[...wheelCuts,...(side<0?doorCuts:[])],attrs(p,'city_bus'),profile);
  }
  for (const id of ['belt_l','belt_r']) {
    const p=partOf(BUS,id),[x,y,z]=p.p,[w,h,l]=p.s,side=Math.sign(x);
    sidePanel(s,id,side,x+side*w/2,w,[z-l/2,y-h/2,z+l/2,y+h/2],side<0?doorCuts:[],attrs(p,'city_bus'),profile);
  }
  const window=partOf(BUS,'window_band'),[,,wl]=window.s,wy0=window.p[1]-window.s[1]/2,wy1=window.p[1]+window.s[1]/2;
  const pillar=Number(window.note.match(/([.\d]+) m black strips/)[1]),spacing=Math.abs(BUS.sockets.playerSeats[0].p[2]-BUS.sockets.playerSeats[2].p[2]);
  for (const side of [-1,1]) {
    const holes=side<0?doorCuts:[];
    for (const yy of [wy0,wy1-pillar]) sidePanel(s,'window_frame',side,side*half,t,[-wl/2,yy,wl/2,yy+pillar],holes,attrs(window,'city_bus'),profile);
    const pillars=[-wl/2,wl/2-pillar];
    for(let z=BUS.sockets.playerSeats[0].p[2]+spacing/2;z>-wl/2;z-=spacing) pillars.push(z);
    for(const z of pillars) sidePanel(s,'window_pillar',side,side*half,t,[z,wy0,z+pillar,wy1],holes,attrs(window,'city_bus'),profile);
  }
  // Open windshield/rear apertures, with a thin front/rear sill and header.
  const wind=partOf(BUS,'windshield'),body=partOf(BUS,'body_lower'),upper=partOf(BUS,'upper');
  for (const side of [-1,1]) {
    const z=side*body.s[2]/2;
    add(s,'end_lower',box(d.W,wind.p[1]-wind.s[1]/2-(partOf(BUS,'skirt').p[1]-partOf(BUS,'skirt').s[1]/2),t,0,
      (wind.p[1]-wind.s[1]/2+partOf(BUS,'skirt').p[1]-partOf(BUS,'skirt').s[1]/2)/2,z),{c:'bus.cream',r:G.paintRoughness});
    const top=upper.p[1]+upper.s[1]/2,lo=wind.p[1]+wind.s[1]/2;
    add(s,'end_upper',box(d.W,top-lo,t,0,(top+lo)/2,z),{c:'bus.cream',r:G.paintRoughness});
  }
  for (const id of ['roof','ac_pod','bumper_f','bumper_r']) rawPart(s,partOf(BUS,id),profile,'city_bus');
  for (const p of BUS.parts.filter(p=>p.id.startsWith('mirror'))) {
    const pos=[...p.p];pos[0]=Math.sign(pos[0])*Math.min(Math.abs(pos[0]),half-p.s[0]/2);
    rawPart(s,p,profile,'city_bus',{pos});
  }
  const floorRect=[-body.s[2]/2,-half+t,body.s[2]/2,half-t];
  // X is the second coordinate in this horizontal rectangle subtraction.
  const holes=doorCuts.map((q,i)=>[q[0],-half,q[2],-half+BUS.doors[i===0?'front':'mid'].clearW/2]);
  for(const [z0,x0,z1,x1] of subtract(floorRect,holes)) {
    const y=d.floorAtDoor;
    if(lowProfile(profile)) add(s,'floor',quad([[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0]]),{c:'v.grey'});
    else add(s,'floor',box(x1-x0,t,z1-z0,(x0+x1)/2,y-t/2,(z0+z1)/2),{c:'v.grey'});
  }
  for(const id of ['front','mid']) {
    const q=BUS.doors[id],p=partOf(BUS,'door_'+id),stepW=q.clearW/2;
    add(s,'step_'+id,box(stepW,t,q.z[1]-q.z[0],-half+stepW/2,d.floorAtDoor/2-t/2,(q.z[0]+q.z[1])/2),{c:'v.grey'});
    if(!doorsOpen) rawPart(s,p,profile,'city_bus');
    else sidePanel(s,'door_'+id,-1,-half,t,[q.z[0]-t,p.p[1]-p.s[1]/2,q.z[0],p.p[1]+p.s[1]/2],[],{c:'v.black'},profile);
  }
  for(const p of BUS.parts.filter(p=>p.lamp===3)) rawPart(s,p,profile,'city_bus');
  busWheels(s,profile);
  for(const p of BUS.parts.filter(p=>p.lamp && p.lamp!==3)) lamp(s,p,profile);
  return interior ? busInterior(s,profile,t) : {triangles:0,seats:0};
}

function hullSections() {
  const d=FERRY.dims, eye=partOf(FERRY,'eye_l'), bow=partOf(FERRY,'bow'), hull=partOf(FERRY,'hull');
  const postZ=[...new Set(FERRY.parts.filter(p=>p.id.startsWith('post_')).map(p=>p.p[2]))].sort((a,b)=>a-b);
  const rise=Number(hull.note.match(/bow rises to \+([.\d]+)/)[1]), riseLength=Number(hull.note.match(/last ([.\d]+) m/)[1]);
  const lead=eye.p[2]+eye.s[2]/2, lastPost=postZ.at(-1), slope=(eye.p[0]-d.beam/2)/(eye.p[2]-lastPost);
  return [-d.L/2,...postZ,lead,d.L/2].map((z,i,all)=>{
    const width=i===0?partOf(FERRY,'transom').s[0]/2:i===all.length-1?bow.s[0]*RENDER.bowTipRatio:z>lastPost?d.beam/2+slope*(z-lastPost):d.beam/2;
    const f=Math.max(0,Math.min(1,(z-(d.L/2-riseLength))/riseLength));
    return {z,width,top:d.gunwaleY+(rise-d.gunwaleY)*f,bottom:-d.draft*(1-f)};
  });
}
function sectionAt(z) {
  const sections=hullSections();
  for(let i=1;i<sections.length;i++) if(z<=sections[i].z) {
    const a=sections[i-1],b=sections[i],f=(z-a.z)/(b.z-a.z);
    return {z,width:a.width+(b.width-a.width)*f,top:a.top+(b.top-a.top)*f,bottom:a.bottom+(b.bottom-a.bottom)*f};
  }
  return sections.at(-1);
}
function hullWidthAt(z,y) {
  const s=sectionAt(z),f=Math.max(0,Math.min(1,(y-FERRY.dims.waterlineY)/(s.top-FERRY.dims.waterlineY)));
  return s.width*(RENDER.hullChineRatio+(1-RENDER.hullChineRatio)*f);
}
function hullRing(p,open) {
  const t=partOf(FERRY,'deck').s[1],w=p.width,c=w*RENDER.hullChineRatio,b=w*RENDER.hullBottomRatio,z=p.z,y=FERRY.dims.waterlineY;
  const outer=[[-w,p.top,z],[-c,y,z],[-b,p.bottom,z],[b,p.bottom,z],[c,y,z],[w,p.top,z]];
  return open ? [...outer,[w-t,p.top,z],[c-t,y+t,z],[b-t,p.bottom+t,z],[-b+t,p.bottom+t,z],[-c+t,y+t,z],[-w+t,p.top,z]] : outer;
}
function ferryRibbons(s,profile,sections) {
  for(const id of ['strake_l','strake_r','gunwale_l','gunwale_r']) {
    const p=partOf(FERRY,id),side=Math.sign(p.p[0]),gunwale=id.startsWith('gunwale');
    const rings=sections.map(sec=>{
      const y=gunwale?sec.top:p.p[1],w=gunwale?sec.width:hullWidthAt(sec.z,y);
      const inner=Math.max(0,w-p.s[0]);
      return [[side*w,y+p.s[1]/2,sec.z],[side*inner,y+p.s[1]/2,sec.z],
        [side*inner,y-p.s[1]/2,sec.z],[side*w,y-p.s[1]/2,sec.z]];
    });
    if(profile==='far') {
      for(let i=1;i<rings.length;i++) {
        const q=[rings[i-1][0],rings[i-1][3],rings[i][3],rings[i][0]];
        add(s,id,quad(side>0?q:q.toReversed()),attrs(p,'do_ben_binh'));
      }
    } else add(s,id,loft(rings,{flip:side>0}),attrs(p,'do_ben_binh'));
  }
}
function ferryCanopy(s,profile) {
  const p=partOf(FERRY,'canopy'),w=FERRY.dims.beam,h=p.s[1],top=FERRY.dims.canopyH;
  if(profile==='far') {
    add(s,p.id,box(w,h,p.s[2],p.p[0],top-h/2,p.p[2]),attrs(p,'do_ben_binh')); return;
  }
  const segments=lowProfile(profile)?2:4;
  const roof=z=>{
    const a=[];
    for(let i=0;i<=segments;i++){const x=-w/2+i*w/segments;a.push([x,top-h*(2*x/w)**2,z]);}
    return [...a,...a.toReversed().map(v=>[v[0],v[1]-h,v[2]])];
  };
  add(s,p.id,loft([roof(-p.s[2]/2),roof(p.s[2]/2)]),attrs(p,'do_ben_binh'));
  const valance=Number(p.note.match(/valance ([.\d]+)/)[1]),t=partOf(FERRY,'deck').s[1];
  for(const side of [-1,1]) add(s,'canopy_valance',box(t,valance,p.s[2],side*(w/2-t/2),top-h-valance/2,0),attrs(p,'do_ben_binh'));
}
function ferryDeck(s,profile,sections) {
  const p=partOf(FERRY,'deck'),top=p.p[1]+p.s[1]/2,t=p.s[1];
  if(profile==='far') {
    const a=sections[0],b=sections.at(-2),w=Math.min(p.s[0]/2,a.width-t,b.width-t);
    add(s,p.id,quad([[-w,top,b.z],[w,top,b.z],[w,top,a.z],[-w,top,a.z]]),attrs(p,'do_ben_binh'));return;
  }
  const zs=[-p.s[2]/2,...sections.map(q=>q.z).filter(z=>Math.abs(z)<p.s[2]/2),p.s[2]/2];
  const rings=zs.map(z=>{
    const w=Math.min(p.s[0]/2,hullWidthAt(z,top)-t);
    return [[-w,top,z],[w,top,z],[w,top-t,z],[-w,top-t,z]];
  });
  add(s,p.id,loft(rings),attrs(p,'do_ben_binh'));
}
function ringGeometry(p,profile) {
  const r=p.s[0],tube=r*RENDER.ringTubeRatio;
  const g=new THREE.TorusGeometry(r-tube,tube,4,lowProfile(profile)?6:p.seg);
  g.rotateY(Math.PI/2);g.scale(p.s[2]/(2*tube),1,1);g.translate(...p.p);return g;
}
function ferryGeometry(s,profile) {
  const all=hullSections(),far=profile==='far',sections=far?[all[0],all[2],all[4],all[6]]:all;
  add(s,'hull',loft(sections.map(p=>hullRing(p,!far)),{flip:true,capA:far,capB:far}),attrs(partOf(FERRY,'hull'),'do_ben_binh'));
  if(!far) {
    const p=all[0],ring=hullRing(p,false),shape=new THREE.Shape(ring.map(v=>new THREE.Vector2(v[0],v[1])));
    const cap=new THREE.ShapeGeometry(shape);cap.rotateY(Math.PI);cap.translate(0,0,p.z);
    add(s,'transom',cap,attrs(partOf(FERRY,'transom'),'do_ben_binh'));
  }
  ferryDeck(s,profile,sections);ferryRibbons(s,profile,sections);ferryCanopy(s,profile);
  const posts=FERRY.parts.filter(p=>p.id.startsWith('post_')),endPost=Math.max(...posts.map(p=>Math.abs(p.p[2])));
  for(const p of posts) {
    if(far && Math.abs(p.p[2])!==endPost) continue;
    if(far||lowProfile(profile)) {
      const [x,y,z]=p.p,r=p.s[0];
      const points=[[x-r,y-p.s[2]/2,z],[x+r,y-p.s[2]/2,z],[x+r,y+p.s[2]/2,z],[x-r,y+p.s[2]/2,z]];
      add(s,p.id,quad(points),attrs(p,'do_ben_binh'));
      add(s,p.id,quad(points.toReversed()),attrs(p,'do_ben_binh'));
    } else rawPart(s,p,profile,'do_ben_binh');
  }
  for(const id of ['bench_l','bench_r','engine_box','helm']) {
    const p=partOf(FERRY,id);
    if(far && (id.startsWith('bench')||id==='engine_box')) {
      const [x,y,z]=p.p,[w,h,l]=p.s;
      add(s,id,quad([[x-w/2,y+h/2,z+l/2],[x+w/2,y+h/2,z+l/2],[x+w/2,y+h/2,z-l/2],[x-w/2,y+h/2,z-l/2]]),attrs(p,'do_ben_binh'));
    } else if(far && id==='helm') {
      const [x,y,z]=p.p,[w,,l]=p.s;
      add(s,id,quad([[x-w/2,y,z+l/2],[x+w/2,y,z+l/2],[x+w/2,y,z-l/2],[x-w/2,y,z-l/2]]),attrs(p,'do_ben_binh'));
    } else rawPart(s,p,profile,'do_ben_binh');
  }
  for(const id of ['nav_port','nav_starboard']) {
    const p=partOf(FERRY,id),pos=[...p.p];pos[0]=Math.sign(pos[0])*(FERRY.dims.beam/2-p.s[0]/2);
    if(far) {
      const [x,y,z]=pos,[,h,d]=p.s;
      add(s,id,quad(sidePoints(Math.sign(x),x,y-h/2,y+h/2,z-d/2,z+d/2)),attrs(p,'do_ben_binh'));
    } else rawPart(s,p,profile,'do_ben_binh',{pos});
  }
  const bulbs=partOf(FERRY,'bulbs'),bulbCount=far?1:Number(bulbs.note.match(/^(\d+) bulbs/)[1]);
  for(let i=0;i<bulbCount;i++) {
    const [x,y,z]=bulbs.p,[w,h,l]=bulbs.s,zz=bulbCount===1?z:z-l/2+i*l/(bulbCount-1);
    add(s,'bulbs',box(w,h,w,x,y,zz),attrs(bulbs,'do_ben_binh'));
  }
  lamp(s,partOf(FERRY,'mast_light'),profile,true);
  if(!far) for(const p of FERRY.parts.filter(p=>p.id==='ring_l'||p.id==='ring_r')) add(s,p.id,ringGeometry(p,profile),attrs(p,'do_ben_binh'));
  if(!far&&!lowProfile(profile)) {
    const p=partOf(FERRY,'jackets');
    for(const id of ['bench_l','bench_r']) {
      const bench=partOf(FERRY,id),pos=[bench.p[0],p.p[1],p.p[2]],size=[Math.min(p.s[0],bench.s[0]),p.s[1],p.s[2]];
      rawPart(s,p,profile,'do_ben_binh',{pos,size});
    }
  }
  return sections;
}

let ferryMaterial = null;
function materialFor(kind) {
  if(kind==='city_bus') return kitMaterial({name:'g5f_bus'});
  if(!ferryMaterial) {
    const colours=[null,partOf(FERRY,'nav_port').c,partOf(FERRY,'nav_starboard').c,partOf(FERRY,'bulbs').c];
    const pixels=new Uint8Array(colours.flatMap(c=>c?[hex(c)>>16&255,hex(c)>>8&255,hex(c)&255,255]:[0,0,0,255]));
    const map=new THREE.DataTexture(pixels,colours.length,1);
    map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.magFilter=map.minFilter=THREE.NearestFilter;map.needsUpdate=true;
    ferryMaterial=kitMaterial({name:'g5f_ferry'});
    ferryMaterial.emissive.setHex(0xffffff);ferryMaterial.emissiveMap=map;
    ferryMaterial.onBeforeRender=()=>{ferryMaterial.emissiveIntensity=KIT_U.uNight.value;};
    ferryMaterial.onBeforeRender();ferryMaterial.needsUpdate=true;
  }
  return ferryMaterial;
}
function ferryUV(g,parts) {
  const uv=new Float32Array(g.attributes.position.count*2);for(let i=0;i<uv.length;i+=2){uv[i]=1/8;uv[i+1]=1/2;}
  for(const p of parts) {
    const index=p.id==='nav_port'?1:p.id==='nav_starboard'?2:p.id==='bulbs'?3:0;
    if(index) for(let i=p.start;i<p.start+p.count;i++) uv[i*2]=(index+1/2)/4;
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}

let eyeState = null;
function eyeError(cause) {
  const error=new Error('G5f bow-eye load failed: '+(cause?.message||cause||'local SVG decode error'),{cause});
  error.code='bow_eye_load';return error;
}
function beginEye(doc,timeoutMs) {
  const record={status:'pending',refs:0,texture:null,material:null,error:null,promise:null};
  record.promise=new Promise((resolve,reject)=>{
    let image=null,timer=null,finished=false;
    const finish=error=>{
      if(finished)return;finished=true;clearTimeout(timer);
      if(image){image.onload=null;image.onerror=null;}
      if(error){record.material?.dispose();record.texture?.dispose();record.status='failed';record.error=eyeError(error);reject(record.error);}
      else {record.status='ready';resolve(record);}
    };
    try {
      if(!doc || typeof doc.createElement!=='function') throw Error('an injected document is required');
      if(!Number.isFinite(timeoutMs)||timeoutMs<=0) throw Error('positive finite timeoutMs required');
      image=doc.createElement('img');
      image.onload=()=>{
        try {
          const canvas=doc.createElement('canvas'),width=image.naturalWidth,height=image.naturalHeight;
          if(!(width>0&&height>0)) throw Error('empty local SVG image');
          canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');
          if(!ctx)throw Error('2D canvas unavailable');
          ctx.clearRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);
          const texture=new THREE.CanvasTexture(canvas);
          texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;
          texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.name='g5f_bow_eye_shared';
          record.texture=texture;record.bytes=width*height*4;
          record.material=new THREE.MeshStandardMaterial({map:texture,transparent:true,alphaTest:.01,
            depthWrite:false,roughness:G.steelRoughness,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
          record.material.name='g5f_bow_eye_paint';finish();
        }catch(error){finish(error);}
      };
      image.onerror=error=>finish(error);
      timer=setTimeout(()=>finish(Error('local SVG timeout after '+timeoutMs+' ms')),timeoutMs);
      image.src=EYE_URL;
    }catch(error){finish(error);}
  });
  return record;
}
function releaseEye(record) {
  record.refs--;
  if(record.refs===0 && record.status==='ready') {
    record.material.dispose();record.texture.dispose();
    if(eyeState===record)eyeState=null;
  }
}
/** Lazy, shared local-SVG decode. Resolves to a lease, never an owned Texture.
 * First caller supplies doc/timeoutMs. release()/dispose() are idempotent; retry is explicit after failure.
 */
export function loadBowEyeTexture({doc,onError,retry=false,timeoutMs=RENDER.eyeTimeoutMs}={}) {
  if(!eyeState || (retry && eyeState.status==='failed')) eyeState=beginEye(doc,timeoutMs);
  const record=eyeState;
  if(record.status!=='failed')record.refs++;
  const reserved=record.status!=='failed';
  return record.promise.then(()=>{
    let alive=true;
    const release=()=>{if(alive){alive=false;releaseEye(record);}};
    return Object.freeze({texture:record.texture,material:record.material,bytes:record.bytes,url:EYE_URL,
      ownership:'borrowed until this lease is released',release,dispose:release});
  },error=>{
    if(reserved)record.refs--;
    if(typeof onError==='function'){try{onError(error);}catch{/* Preserve the load failure even if a reporter throws. */}}
    throw error;
  });
}
function eyeGeometry() {
  const key='overlay|bowEyes';
  if(templates.has(key))return templates.get(key);
  const positions=[],uv=[],indices=[];
  for(const p of FERRY.parts.filter(p=>/^eye_/.test(p.id))) {
    const side=Math.sign(p.p[0]),[,,z]=p.p,[,height,length]=p.s;
    const points=sidePoints(side,0,p.p[1]-height/2,p.p[1]+height/2,z-length/2,z+length/2);
    const start=positions.length/3;
    for(const v of points)positions.push(side*(hullWidthAt(v[2],v[1])+G.sideLampOffsetM),v[1],v[2]);
    // Right-side motif is mirrored; texture identity remains the same.
    uv.push(...(side>0?[0,0,1,0,1,1,0,1]:[1,0,0,0,0,1,1,1]));
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();templates.set(key,g);return g;
}
async function createBowEyes(profile,options) {
  if(profile==='far')return null;
  const lease=await loadBowEyeTexture(options),geometry=eyeGeometry().clone();let alive=true;
  const dispose=()=>{if(alive){alive=false;geometry.dispose();lease.release();}};
  return Object.freeze({geometry,material:lease.material,texture:lease.texture,textureBytes:lease.bytes,
    triangles:triCount(geometry),calls:1,dispose,release:dispose});
}

const displayAtlases=new WeakMap();
function displayText(routeNumber,destination) {
  const route=routeOf(routeNumber);
  if(typeof destination!=='string')throw new TypeError('destination must be a string');
  const r=ROUTES.routes.findIndex(row=>row.id===route);
  const name=destination.normalize('NFC').trim();
  const d=name===''?-1:ROUTES.routes.findIndex(row=>row.name.vi.normalize('NFC').trim()===name);
  if(name!==''&&d<0)throw new TypeError('Unknown transit destination');
  if(d>=0&&[...uiPlain(uiUpper(contentText(ROUTES,['routes',d,'name'],'vi')))].length>RENDER.maxDestinationChars)throw new RangeError('destination exceeds '+RENDER.maxDestinationChars+' characters');
  return {r,d,key:JSON.stringify([r,d])};
}
function atlasFor(doc) {
  if(!doc||typeof doc.createElement!=='function')throw new TypeError('Display requires an injected document');
  let a=displayAtlases.get(doc);if(a)return a;
  const slots=Object.keys(DATA.liveries.bus.routeBand).length*RENDER.atlasSlotsPerRoute;
  const canvas=doc.createElement('canvas');canvas.width=RENDER.atlasFrontPx+RENDER.atlasNumberPx;canvas.height=slots*RENDER.atlasRowPx;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Display 2D canvas unavailable');
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.anisotropy=4;texture.name='g5f_bus_display_atlas';
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});material.name='g5f_bus_display';
  const colours=DATA.liveries.bus.display.front.match(/#[\da-f]{6}/gi);
  a={doc,canvas,ctx,texture,material,slots:Array(slots).fill(null),entries:new Map(),refs:0,foreground:colours[0],background:colours[1]};
  displayAtlases.set(doc,a);return a;
}
function paintSlot(a,entry) {
  const {ctx}=a,y=entry.slot*RENDER.atlasRowPx,h=RENDER.atlasRowPx,w=a.canvas.width;
  ctx.save();ctx.clearRect(0,y,w,h);ctx.fillStyle=a.background;ctx.fillRect(0,y,w,h);
  ctx.beginPath();ctx.rect(0,y,RENDER.atlasFrontPx,h);ctx.clip();
  ctx.fillStyle=a.foreground;ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.font='700 '+(h*3/4)+'px "Saira Condensed", sans-serif';drawUiText(ctx,contentText(ROUTES,['routes',entry.r,'id']),h/8,y+h/2,h*3/2);
  ctx.font='600 '+(h*7/16)+'px "Be Vietnam Pro", sans-serif';
  if(entry.d>=0)drawUiText(ctx,uiUpper(contentText(ROUTES,['routes',entry.d,'name'],'vi')),h*13/8,y+h/2,RENDER.atlasFrontPx-h*7/4);ctx.restore();
  ctx.save();ctx.fillStyle=a.foreground;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='700 '+(h*3/4)+'px "Saira Condensed", sans-serif';
  drawUiText(ctx,contentText(ROUTES,['routes',entry.r,'id']),RENDER.atlasFrontPx+RENDER.atlasNumberPx/2,y+h/2,RENDER.atlasNumberPx*3/4);
  ctx.restore();a.texture.needsUpdate=true;
}
function reserveSlot(a,text) {
  let e=a.entries.get(text.key);
  if(!e) {
    const slot=a.slots.indexOf(null);if(slot<0)throw new RangeError('Shared bus display atlas is full');
    e={...text,slot,refs:0};a.slots[slot]=e;a.entries.set(text.key,e);paintSlot(a,e);
  }
  e.refs++;a.refs++;return e;
}
function releaseSlot(a,e) {
  e.refs--;a.refs--;
  if(e.refs===0){a.entries.delete(e.key);a.slots[e.slot]=null;}
  if(a.refs===0){a.material.dispose();a.texture.dispose();displayAtlases.delete(a.doc);}
}
function displayParts() { return BUS.parts.filter(p=>p.lamp===3||p.ch==='SIGN'); }
function displayGeometry() {
  const key='overlay|display';if(templates.has(key))return templates.get(key);
  const positions=[],uv=[],indices=[];
  for(const p of displayParts()) {
    const [x,y,z]=p.p,[w,h,d]=p.s,side=p.id==='dest_front'?0:p.id==='dest_rear'?0:Math.sign(x);
    let points;
    if(side)points=sidePoints(side,x+side*(w/2+G.sideLampOffsetM),y-h/2,y+h/2,z-d/2,z+d/2);
    else {
      const sign=z>0?1:-1,zz=z+sign*(d/2+G.sideLampOffsetM);
      points=[[x-w/2,y-h/2,zz],[x+w/2,y-h/2,zz],[x+w/2,y+h/2,zz],[x-w/2,y+h/2,zz]];
      if(sign<0)points=[points[1],points[0],points[3],points[2]];
    }
    const start=positions.length/3;positions.push(...points.flat());uv.push(0,0,1,0,1,1,0,1);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  templates.set(key,g);return g;
}
function applyDisplayUV(g,a,e) {
  const uv=g.attributes.uv,y0=1-(e.slot+1)*RENDER.atlasRowPx/a.canvas.height,y1=1-e.slot*RENDER.atlasRowPx/a.canvas.height;
  displayParts().forEach((p,i)=>{
    const front=p.id==='dest_front',x0=front?0:RENDER.atlasFrontPx/a.canvas.width,x1=front?RENDER.atlasFrontPx/a.canvas.width:1;
    [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].forEach((v,j)=>uv.setXY(i*4+j,...v));
  });uv.needsUpdate=true;
}
function createDisplay(profile,route,{doc,routeNumber=route,destination=''}={}) {
  if(profile==='far')return null;
  const text=displayText(routeNumber,destination),a=atlasFor(doc);
  let entry=reserveSlot(a,text),alive=true;
  const geometry=displayGeometry().clone();applyDisplayUV(geometry,a,entry);
  const update=({routeNumber=ROUTES.routes[entry.r].id,destination=entry.d<0?'':ROUTES.routes[entry.d].name.vi}={})=>{
    if(!alive)throw Error('Display lease was released');
    const next=displayText(routeNumber,destination);
    if(next.key!==entry.key){
      if(!a.entries.has(next.key)&&a.slots.indexOf(null)<0&&entry.refs===1) {
        a.entries.delete(entry.key);Object.assign(entry,next);a.entries.set(entry.key,entry);paintSlot(a,entry);
      } else {const old=entry;entry=reserveSlot(a,next);releaseSlot(a,old);applyDisplayUV(geometry,a,entry);}
    }
    else paintSlot(a,entry);
  };
  const dispose=()=>{if(alive){alive=false;geometry.dispose();releaseSlot(a,entry);}};
  return Object.freeze({geometry,material:a.material,texture:a.texture,textureBytes:a.canvas.width*a.canvas.height*4,
    calls:1,triangles:triCount(geometry),update,dispose,release:dispose});
}

function checkedMatrix(matrix=new THREE.Matrix4()) {
  if(!matrix?.isMatrix4 || !matrix.elements.every(Number.isFinite))throw new TypeError('A finite Matrix4 is required');
  return matrix.clone();
}
function createDisplayBatch(profile,route,{doc,entries}={}) {
  if(profile==='far')return null;
  if(!Array.isArray(entries)||!entries.length)throw new TypeError('Display batch requires nonempty entries');
  const handles=[],matrices=[],g=new THREE.BufferGeometry();
  try {
    for(const entry of entries) {
      matrices.push(checkedMatrix(entry.matrix));handles.push(createDisplay(profile,route,{doc,...entry}));
    }
    const n=handles[0].geometry.attributes.position.count,ix=handles[0].geometry.index;
    const position=new Float32Array(n*3*entries.length),normal=new Float32Array(position.length),uv=new Float32Array(n*2*entries.length);
    const indices=new (n*entries.length>65535?Uint32Array:Uint16Array)(ix.count*entries.length);
    for(let i=0;i<entries.length;i++)for(let j=0;j<ix.count;j++)indices[i*ix.count+j]=ix.getX(j)+i*n;
    g.setIndex(new THREE.BufferAttribute(indices,1));g.setAttribute('position',new THREE.BufferAttribute(position,3));
    g.setAttribute('normal',new THREE.BufferAttribute(normal,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    const v=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();
    const copy=i=>{
      const source=handles[i].geometry,base=i*n;normalMatrix.getNormalMatrix(matrices[i]);
      for(let j=0;j<n;j++){
        v.fromBufferAttribute(source.attributes.position,j).applyMatrix4(matrices[i]);g.attributes.position.setXYZ(base+j,v.x,v.y,v.z);
        v.fromBufferAttribute(source.attributes.normal,j).applyMatrix3(normalMatrix).normalize();g.attributes.normal.setXYZ(base+j,v.x,v.y,v.z);
        g.attributes.uv.setXY(base+j,source.attributes.uv.getX(j),source.attributes.uv.getY(j));
      }
      for(const name of ['position','normal','uv'])g.attributes[name].needsUpdate=true;
    };
    handles.forEach((_,i)=>copy(i));g.computeBoundingBox();g.computeBoundingSphere();let alive=true;
    const update=(index,options={})=>{
      if(!alive)throw Error('Display batch lease was released');
      if(!Number.isInteger(index)||index<0||index>=handles.length)throw new RangeError('Display batch index');
      const matrix=options.matrix===undefined?matrices[index]:checkedMatrix(options.matrix);
      if(options.routeNumber!==undefined||options.destination!==undefined)handles[index].update(options);
      matrices[index]=matrix;copy(index);g.computeBoundingBox();g.computeBoundingSphere();
    };
    const dispose=()=>{if(alive){alive=false;g.dispose();handles.forEach(h=>h.dispose());}};
    return Object.freeze({geometry:g,material:handles[0].material,texture:handles[0].texture,textureBytes:handles[0].textureBytes,
      triangles:triCount(g),calls:1,update,dispose,release:dispose});
  }catch(error){g.dispose();handles.forEach(h=>h.dispose());throw error;}
}
function displayMetadata(profile) {
  return frozen({parts:displayParts(),triangles:profile==='far'?0:displayParts().length*2,calls:profile==='far'?0:1,
    textureBytesPerDocument:(RENDER.atlasFrontPx+RENDER.atlasNumberPx)*RENDER.atlasRowPx*
      Object.keys(DATA.liveries.bus.routeBand).length*RENDER.atlasSlotsPerRoute*4});
}
function bowMetadata(profile) {
  return frozen({parts:FERRY.parts.filter(p=>/^eye_/.test(p.id)),triangles:profile==='far'?0:4,calls:profile==='far'?0:1,url:EYE_URL});
}
function buildTemplate(kind,profile,interior=false,doorsOpen=false) {
  const key=[kind,profile,profile==='far'?false:interior,profile==='far'?false:doorsOpen].join('|');
  if(templates.has(key))return templates.get(key);
  const s=state(),row=kind==='city_bus'?BUS:FERRY;
  let cabin={triangles:0,seats:0},sections=null;
  if(kind==='city_bus') {if(profile==='far')busFar(s,profile);else cabin=busNear(s,profile,interior,doorsOpen);}
  else sections=ferryGeometry(s,profile);
  const g=s.kit.build();if(kind==='do_ben_binh')ferryUV(g,s.parts);
  const triangles=triCount(g),budget=row.budgets.tris[profile];
  if(triangles>budget || cabin.triangles>(row.budgets.interiorWhenRiding?.[profile]??Infinity)) {
    g.dispose();throw new RangeError(kind+'/'+profile+' triangle budget '+triangles+'/'+budget+' (interior '+cabin.triangles+')');
  }
  g.userData={kind,profile,dimensions:row.dims,sockets:row.sockets,parts:frozen(s.parts),
    wheels:frozen(s.parts.filter(p=>/^wheel_/.test(p.id)&&!/_rim$/.test(p.id))),triangles,budget,
    interior:frozen(cabin),geometryOwnership:'caller owns each returned clone; cache owns private templates',
    renderDefaults:RENDER,overlays:kind==='city_bus'?{display:displayMetadata(profile)}:{bowEyes:bowMetadata(profile)}};
  if(kind==='city_bus') {g.userData.doors=row.doors;g.userData.doorsOpen=doorsOpen;}
  else {g.userData.waterlineY=row.dims.waterlineY;g.userData.draft=row.dims.draft;g.userData.hullSections=frozen(sections);g.userData.motion=row.motion;}
  templates.set(key,g);return g;
}
function ownedBody(kind,profile,interior,doorsOpen,route) {
  const template=buildTemplate(kind,profile,interior,doorsOpen),g=template.clone(),row=DATA.vehicles[kind];
  // Three clones userData via JSON; restore the immutable source identities and borrowed ports.
  g.userData={...template.userData,sockets:row.sockets,dimensions:row.dims};
  const resources={material:materialFor(kind),ownership:'body: caller; kit material/templates/palette: application cache; overlays: leases',
    instanceColor:new THREE.Color(kind==='city_bus'?DATA.liveries.bus.routeBand[route].hex:0xffffff),
    materialTextureBytes:kind==='city_bus'?0:16};
  if(kind==='city_bus') {
    g.userData.route=route;
    resources.routeColor=number=>new THREE.Color(DATA.liveries.bus.routeBand[routeOf(number)].hex);
    resources.createDisplay=options=>createDisplay(profile,route,options);
    resources.createDisplayBatch=options=>createDisplayBatch(profile,route,options);
  } else resources.createBowEyes=options=>createBowEyes(profile,options);
  g.userData.resources=Object.freeze(resources);return g;
}

/** Metres, +Z bow/nose, +X left, Y=road contact. All routes share the body topology.
 * Use resources.instanceColor on the InstancedMesh; fixed cream stays CH.FIX, route band uses CH.PAINT.
 * Interior is merged into this ONE geometry only while riding. Caller disposes body and overlay leases.
 */
export function buildBusGeometry({profile,route=firstRoute,interior=false,doorsOpen=false}={}) {
  profileOf(profile);routeOf(route);
  if(typeof interior!=='boolean')throw new TypeError('interior must be boolean');
  if(typeof doorsOpen!=='boolean')throw new TypeError('doorsOpen must be boolean');
  return ownedBody('city_bus',profile,interior,doorsOpen,route);
}

/** Metres, +Z bow, +X port. Origin Y=waterline, keel Y=-draft; host adds its water surface height.
 * The canopy top is canopyH; the D7 mast extends above it. Eye overlays use the shared lease loader.
 */
export function buildFerryGeometry({profile,variant='do_ben_binh'}={}) {
  profileOf(profile);
  if(variant!=='do_ben_binh')throw new RangeError('Unassigned D7 ferry variant: '+variant);
  return ownedBody('do_ben_binh',profile,false,false,null);
}
