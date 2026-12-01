// Central garden strip: metre-based, static replacements. No photo assets or tick.
import * as THREE from 'three';
import { Builder, HI, signMaterial } from './kit.js';
import { ROADS_DT, PARKS } from '../mapdata.js';
import { LM_POLY } from '../landmark_polys.js';
import { roadHW, treePitLine } from '../xsection.js';
import { v2Requested } from '../v2/flag.js';
import LANDMARK_CONTENT from '../../content/v2/ui/landmark_labels.json' with { type: 'json' };
import { contentTable, contentText, drawUiText, uiPlain } from '../shared/ui_text.js';
// PARK1: extend the existing strip lifecycle without changing pinned world hooks.
import { trienlamParkPlan, queueTrienlamParkTrees, dropTrienlamParkPlant, parkAccessClear, buildTrienlamPark } from './trienlam_park.js';

const LANDMARK_LABELS = contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json');
const BOUNDS = [-340, -240, 560, 260];
const rectangle = (x0, z0, x1, z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
const circle = (x,z,r,n=32) => Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]);
export function stripInside(x,z,P) {
  let yes=false;
  for(let i=0,j=P.length-1;i<P.length;j=i++) {
    const a=P[j],b=P[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }
  return yes;
}
export function stripContains(plan,x,z) {
  return x>=BOUNDS[0]&&z>=BOUNDS[1]&&x<=BOUNDS[2]&&z<=BOUNDS[3]
    &&plan.parcels.some(P=>stripInside(x,z,P))&&!plan.exclusions.some(P=>stripInside(x,z,P));
}

// Plain data is shared by world installation, worker builders and offline audits.
export function centralstripPlan() {
  const parcels=PARKS.filter(P=>P.some(([x,z])=>x>BOUNDS[0]&&x<BOUNDS[2]&&z>BOUNDS[1]&&z<BOUNDS[3])).map(P=>P.map(p=>[...p]));
  const rows=[];
  for(const ri of [5,536]) {
    const rd=ROADS_DT[ri];
    for(let i=0;i+1<rd.pts.length;i++) {
      const a=rd.pts[i],b=rd.pts[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(L<40||[a,b].some(([x,z])=>x<BOUNDS[0]+12||x>BOUNDS[2]-12||z<BOUNDS[1]+12||z>BOUNDS[3]-12))continue;
      const ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,off=treePitLine(rd);
      const start=ri===5?38:35,end=ri===5?L-30:Math.min(L-20,115);
      // Three paired crowns on each boulevard; trunks stay behind the curb.
      for(let j=0;j<3;j++) {
        const s=start+(end-start)*j/2;
        for(const side of [-1,1])rows.push({kind:'xacu',x:a[0]+ux*s-uz*side*off,z:a[1]+uz*s+ux*side*off,
          o:{h:17,r:8.8,exact:1,big:1,wash:1,full:1,pit:1,src:1411},road:ri,halfRoad:roadHW(rd),offset:off,pair:ri+':'+j});
      }
      const pad=off+3;
      parcels.push([[a[0]-uz*pad,a[1]+ux*pad],[b[0]-uz*pad,b[1]+ux*pad],[b[0]+uz*pad,b[1]-ux*pad],[a[0]+uz*pad,a[1]-ux*pad]]);
    }
  }
  parcels.push(rectangle(207.5,13,233,57));
  parcels.push(rectangle(-36,14,-27,25));
  const exclusions=Object.entries(LM_POLY).filter(([key])=>key!=='quanhoa').map(([,P])=>P.map(p=>[...p]));
  // NHAKEN2 owns the pavilion, all six steps, palms and both approaches.
  exclusions.push(circle(475,-153,28));
  // Metres in the existing exhibition OBB, from LM_POLY.trienlam. The public
  // forecourt is paved; the garden behind the row remains outside this cut.
  const court=rectangle(-29.2,5.001,29.2,33).map(([x,z])=>[-292.6+x*Math.cos(1.7743435520383202)+z*Math.sin(1.7743435520383202),175.5-x*Math.sin(1.7743435520383202)+z*Math.cos(1.7743435520383202)]);
  return {version:1,bounds:[...BOUNDS],parcels,exclusions,trees:rows,park:trienlamParkPlan(), // PARK1
    forecourt:court,
    fuel:{x:220,z:35.1,width:12,length:25,height:4.78,supports:12,pumps:12,driveways:[20.1,50.1],drivewayWidth:4},
    ornamental:[[-210,189],[-182,192],[-265,201],[-291,213]],
    tall:[[345,-60],[369,-92],[401,-116],[-121,152]],
    shelter:{id:'stop.k1.nha_hat_lon.prop',x:-31.74,z:19.58,yaw:-1.52,width:4,depth:1.6},
    paving:{pitch:.45,curb:.16,hedge:.70},protected:{anchor:[475,-153],radius:28}};
}

// Retain the original queue slots/trunk reservations until buildTrees; only the
// final installation drops replaced plants. Its normal dropped-tree path also
// detaches that plant's collider. Exact trees are enqueued before generic slots.
export function stripDropPlant(plan,x,z) {
  if(plan.park&&dropTrienlamParkPlant(plan.park,x,z))return true; // PARK1
  if(!stripContains(plan,x,z))return false;
  if(shelterAccessClear(plan,x,z))return true;
  // Quán Hoa's seven deliberate shade trees remain owned by its builder.
  if(Math.hypot(x+47,z-120)<31)return false;
  if(!plan.trees.some(t=>Math.hypot(t.x-x,t.z-z)<8.8))return false;
  return !plan.trees.some(t=>Math.hypot(t.x-x,t.z-z)<.08);
}
export function stripAccessClear(plan,x,z) {
  if(plan.park&&parkAccessClear(plan.park,x,z))return true; // PARK1 sidewalk connections
  const f=plan.fuel;
  // The existing props avoid hook reserves the entrance before parking is
  // generated. Include a parked car's half-length, not just its centre point.
  if(x>f.x-15&&x<f.x+2.5&&f.driveways.some(centre=>Math.abs(z-centre)<f.drivewayWidth/2+2.5))return true;
  return shelterAccessClear(plan,x,z);
}
function shelterAccessClear(plan,x,z) {
  const s=plan.shelter,dx=x-s.x,dz=z-s.z,c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
  const lx=dx*c-dz*sn,lz=dx*sn+dz*c;
  return Math.abs(lx)<4.3&&lz>.2&&lz<2.5;
}
export function queueStripTrees(plan,veg,addCollider) {
  const accepted=[];
  for(const t of plan.trees) {
    if(!stripContains(plan,t.x,t.z)||veg.trunkNear(t.x,t.z,1.8))continue;
    veg.plant(t.kind,t.x,t.z,t.o);addCollider(t.x,t.z,.55);accepted.push([t.x,t.z]);
  }
  if(plan.park)accepted.push(...queueTrienlamParkTrees(plan.park,veg,addCollider)); // PARK1
  return accepted;
}

let _fuelSign;
function fuelSignMaterial() {
  if(_fuelSign)return _fuelSign;
  // Validate through the shared inscription registry, but paint a private
  // canvas: changing the shared kit would alter every landmark sign.
  const registered=signMaterial(contentText(LANDMARK_LABELS,'fuel','vi'),{w:1536,h:128,bg:'#253c59',fg:'#ffffff',border:'',serif:false});
  const c=document.createElement('canvas');c.width=1536;c.height=128;
  const g=c.getContext('2d'),label=contentText(LANDMARK_LABELS,'fuel','vi');
  g.fillStyle='#253c59';g.fillRect(0,0,c.width,c.height);
  g.font='bold 104px Arial, sans-serif';g.textAlign='center';g.textBaseline='alphabetic';
  const metrics=g.measureText(uiPlain(label));
  // Centre the complete accented ink, including the circumflex/grave on Ầ.
  const baseline=(c.height+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
  g.lineJoin='round';g.lineWidth=1.8;g.strokeStyle='#111e30';
  drawUiText(g,label,768,baseline,undefined,{stroke:true});
  g.fillStyle='#ffffff';drawUiText(g,label,768,baseline);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=HI?8:4;
  // Printed white stays white at the oblique street pose. No additional light
  // or animated material; retain the kit's texture filtering conventions.
  map.minFilter=registered.map.minFilter;
  _fuelSign=new THREE.MeshBasicMaterial({map,toneMapped:false});_fuelSign.name='centralstrip_fuel_sign';
  return _fuelSign;
}

// A static placement correction at publication, before freezeStatic/upload.
// Both already-installed and deferred worker/cache meshes use the same path.
function installFlagLayout(scene,world) {
  const frame=world.lmProc?.planned?.trienlam?.frame,report={adjusted:0,lift:1.65,start:-10,end:26.7034862758};
  if(!frame)return report;
  const seen=new WeakSet(),colours=[0xbc242a,0xf6d65e,0xb7b8ad].map(c=>new THREE.Color(c));
  const adjust=mesh=>{
    if(!mesh.isMesh||!/^lmp_trienlam_/.test(mesh.name)||seen.has(mesh.geometry))return;
    const g=mesh.geometry,P=g.attributes.position,C=g.attributes.color;
    if(!P?.array||!C?.array)return;
    const c=Math.cos(frame.th),s=Math.sin(frame.th),cloth=new Set(),poles=new Set();
    for(let i=0;i<P.count;i++){
      const x=P.getX(i)-frame.ox,z=P.getZ(i)-frame.oz,y=P.getY(i)-frame.y0;
      const lx=x*c-z*s,lz=x*s+z*c;
      if(Math.abs(lx)>28.1||Math.abs(lz-5.100987464)>.18||y<9.1199||y>12.3)continue;
      const at=colours.findIndex(col=>Math.abs(C.getX(i)-col.r)<1e-5&&Math.abs(C.getY(i)-col.g)<1e-5&&Math.abs(C.getZ(i)-col.b)<1e-5);
      if(at<0)continue;
      const id=Math.round((lx+26.7034862758)/53.4069725516*9),old=-26.7034862758+id*53.4069725516/9,dx=report.start+id*(report.end-report.start)/9-old;
      // Retain ten separate poles, mounted on the same front roof edge. A
      // 4.08 m pitch clears more of the near crowns without changing any tree.
      P.setX(i,P.getX(i)+dx*c);P.setZ(i,P.getZ(i)-dx*s);
      if(at===2){P.setY(i,frame.y0+9.12+(y-9.12)*(3.12+report.lift)/3.12);poles.add(id);}
      else {P.setY(i,P.getY(i)+report.lift);cloth.add(id);}
    }
    seen.add(g);
    if(!cloth.size)return;
    P.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
    mesh.userData.centralstripFlags={count:cloth.size,poles:poles.size,lift:report.lift};report.adjusted+=cloth.size;
  };
  scene.traverse(adjust);
  const added=e=>adjust(e.child);
  scene.addEventListener('childadded',added);
  world.lmProc.done?.then(()=>scene.removeEventListener('childadded',added),()=>scene.removeEventListener('childadded',added));
  return report;
}

let _paving;
export function checkerMaterial() {
  if(_paving)return _paving;
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  for(let y=0;y<2;y++)for(let x=0;x<2;x++) {
    g.fillStyle=(x+y)%2?'#a65e4b':'#a8a69d';g.fillRect(x*64,y*64,64,64);
    g.strokeStyle='#74746c';g.lineWidth=1;g.strokeRect(x*64+.5,y*64+.5,63,63);
    for(let i=0;i<160;i++){const v=(i*37+x*17+y*29)%64;g.fillStyle=i%2?'rgba(255,255,255,.13)':'rgba(45,40,34,.12)';g.fillRect(x*64+v,y*64+(i*23)%64,1,1);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=HI?8:4;
  _paving=new THREE.MeshLambertMaterial({map:t});_paving.name='centralstrip_checker';return _paving;
}

// Convex partition, interpolating every source channel at the cut. Pieces are
// disjoint: interiors replace the source triangles, never sit above them.
function side(v,a,b) { return (b[0]-a[0])*(v.position[2]-a[1])-(b[1]-a[1])*(v.position[0]-a[0]); }
function interpolate(a,b,t) {
  const vertex = {};
  for (const name of Object.keys(a)) {
    const av = a[name], bv = b[name], values = new Array(av.length);
    for (let i = 0; i < av.length; i++) values[i] = av[i] + (bv[i] - av[i]) * t;
    vertex[name] = values;
  }
  return vertex;
}
function split(poly,a,b) {
  const pos=[],neg=[];
  for(let i=0;i<poly.length;i++) {
    const p=poly[i],q=poly[(i+1)%poly.length],dp=side(p,a,b),dq=side(q,a,b);
    if(dp>=-1e-8)pos.push(p);if(dp<=1e-8)neg.push(p);
    if(dp*dq<-1e-16){const m=interpolate(p,q,dp/(dp-dq));pos.push(m);neg.push(m);}
  }
  return [pos,neg];
}
function cut(poly,ring) {
  let current=poly;const outside=[];
  for(let i=0;i<ring.length&&current.length>=3;i++) {
    const [inside,out]=split(current,ring[i],ring[(i+1)%ring.length]);
    if(out.length>=3)outside.push(out);current=inside;
  }
  return {inside:current.length>=3?current:[],outside};
}
const area=P=>P.reduce((s,a,i)=>{const b=P[(i+1)%P.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
function convexPieces(P) {
  const Q=area(P)>0?P:[...P].reverse();
  return THREE.ShapeUtils.triangulateShape(Q.map(p=>new THREE.Vector2(...p)),[]).map(t=>t.map(i=>Q[i]));
}
function emit(out,poly,names) {
  for(let i=1;i+1<poly.length;i++) {
    // LOWEND2: the same cross product and threshold as Vector3.cross().lengthSq().
    const a = poly[0], b = poly[i], c = poly[i+1];
    const p = a.position, q = b.position, r = c.position;
    const ax = q[0]-p[0], ay = q[1]-p[1], az = q[2]-p[2];
    const bx = r[0]-p[0], by = r[1]-p[1], bz = r[2]-p[2];
    const x = ay*bz-az*by, y = az*bx-ax*bz, z = ax*by-ay*bx;
    if (x*x+y*y+z*z < 4e-12) continue;
    for (const name of names) out[name].push(...a[name], ...b[name], ...c[name]);
  }
}
function geometry(data,attributes) {
  const g=new THREE.BufferGeometry();
  for(const [name,a]of Object.entries(attributes))g.setAttribute(name,new THREE.Float32BufferAttribute(data[name],a.itemSize));
  if(g.attributes.normal){const N=g.attributes.normal;for(let i=0;i<N.count;i++){const l=Math.hypot(N.getX(i),N.getY(i),N.getZ(i));if(l)N.setXYZ(i,N.getX(i)/l,N.getY(i)/l,N.getZ(i)/l);}}
  g.computeBoundingSphere();return g;
}
export function partitionStripSurface(source,plan) {
  const bounds=plan.bounds||BOUNDS; // PARK1: explicit bounds for the rear parcel only
  const attrs=source.attributes,names=Object.keys(attrs),inside=Object.fromEntries(names.map(k=>[k,[]])),outside=Object.fromEntries(names.map(k=>[k,[]]));
  const regions=plan.parcels.flatMap(convexPieces),holes=[...plan.exclusions,rectangle(-1e6,-1e6,bounds[0],1e6),rectangle(bounds[2],-1e6,1e6,1e6),rectangle(bounds[0],-1e6,bounds[2],bounds[1]),rectangle(bounds[0],bounds[3],bounds[2],1e6)].flatMap(convexPieces);
  const index = source.index?.array, count = index?.length ?? attrs.position.count;
  // All cuts are consumed before reading the next face. Intersections own their
  // channels; the three source corners can be filled repeatedly in place.
  const tri = Array.from({length:3}, () => Object.fromEntries(names.map(k => [k, new Array(attrs[k].itemSize)])));
  let replaced=0;
  for (let i = 0; i < count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const id = index ? index[i+j] : i+j;
      for (const name of names) {
        const attr = attrs[name], values = tri[j][name], offset = id*attr.itemSize;
        for (let n = 0; n < values.length; n++) values[n] = attr.array[offset+n];
      }
    }
    const [a,b,c] = tri, p = a.position, q = b.position, r = c.position;
    if (Math.max(p[0],q[0],r[0]) < bounds[0] || Math.min(p[0],q[0],r[0]) > bounds[2]
      || Math.max(p[2],q[2],r[2]) < bounds[1] || Math.min(p[2],q[2],r[2]) > bounds[3]
      || a.normal && (a.normal[1]<.8 || b.normal[1]<.8 || c.normal[1]<.8)) {
      emit(outside,tri,names); continue;
    }
    let remain=[tri],selected=[];
    for(const ring of regions) {
      const next=[];
      for(const p of remain){const c=cut(p,ring);if(c.inside.length)selected.push(c.inside);next.push(...c.outside);}
      remain=next;if(!remain.length)break;
    }
    for(const ring of holes) {
      const next=[];
      for(const p of selected){const c=cut(p,ring);if(c.inside.length)remain.push(c.inside);next.push(...c.outside);}
      selected=next;if(!selected.length)break;
    }
    for(const p of remain)emit(outside,p,names);
    for(const p of selected){emit(inside,p,names);replaced++;}
  }
  return {inside:geometry(inside,attrs),outside:geometry(outside,attrs),replaced};
}

export function replaceStripSurfaces(scene,plan,{match=/^sidewalk_/,name='centralstrip_paving',material=checkerMaterial()}={}) {
  const bounds=plan.bounds||BOUNDS; // PARK1
  const P=[],N=[],U=[],sources=[];
  scene.updateMatrixWorld(true);
  const candidates=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&match.test(o.name)&&!Array.isArray(o.material))candidates.push(o);});
  for(const m of candidates) {
    m.geometry.computeBoundingBox();const box=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if(box.max.x<bounds[0]||box.min.x>bounds[2]||box.max.z<bounds[1]||box.min.z>bounds[3])continue;
    const world=m.geometry.clone().applyMatrix4(m.matrixWorld),r=partitionStripSurface(world,plan);world.dispose();
    if(!r.replaced){r.inside.dispose();r.outside.dispose();continue;}
    const pos=r.inside.attributes.position,normal=r.inside.attributes.normal;
    for(let i=0;i<pos.count;i++){P.push(pos.getX(i),pos.getY(i),pos.getZ(i));N.push(normal.getX(i),normal.getY(i),normal.getZ(i));U.push(pos.getX(i)/(.45*2),-pos.getZ(i)/(.45*2));}
    const inverse=m.matrixWorld.clone().invert();r.outside.applyMatrix4(inverse);
    m.geometry.dispose();m.geometry=r.outside;r.inside.dispose();sources.push({mesh:m.name,producer:/^ground_(local|lake)$/.test(m.name)?'landuse':'roadnet',replacement:material.name,polygons:r.replaced});
  }
  if(P.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeBoundingSphere();const m=new THREE.Mesh(g,material);m.name=name;m.userData.noMerge=true;m.receiveShadow=true;scene.add(m);}
  return {sources,triangles:P.length/9};
}

let _court;
function courtMaterial() {
  if(_court)return _court;
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let z=0;z<4;z++)for(let x=0;x<4;x++){
    g.fillStyle=['#aaa99f','#b3b1a8','#a5a69d','#b9b6ad'][(x*3+z)%4];g.fillRect(x*32,z*32,32,32);
    g.strokeStyle='#91938a';g.lineWidth=1;g.strokeRect(x*32+.5,z*32+.5,31,31);
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=HI?8:4;
  _court=new THREE.MeshLambertMaterial({map});_court.name='centralstrip_forecourt';return _court;
}

// One structural material and the existing night uniform for the entire strip.
// Parts retain index spans for actual-mesh measurement before/after world merge.
export function buildCentralStrip(scene,{world,groundHeightNoDeck,addCollider,plan=centralstripPlan(),v2=v2Requested()}={}) {
  if(world.centralstrip)throw new Error('central strip installed twice');
  const B=new Builder({ox:0,oz:0,th:0,y0:0},{night:{wash:0,height:12},aliases:{stone:'stucco',flat:'stucco',wood:'stucco'}});
  const parts=[];
  const part=(kind,fn)=>{const before=new Map([...B.bufs].map(([k,b])=>[k,b.i.length]));fn();for(const [key,b]of B.bufs)if(b.i.length>(before.get(key)||0))parts.push({kind,bucket:key,start:before.get(key)||0,count:b.i.length-(before.get(key)||0)});};
  const fuel=plan.fuel,gy=groundHeightNoDeck(fuel.x,fuel.z);
  B.push().translate(fuel.x,gy,fuel.z);
  part('fuel_apron',()=>B.mat('stucco').color(0xb4b6b2).box(1,.04,0,22,.1,42));
  for(const z of [-15,15])part('fuel_driveway',()=>B.mat('stucco').color(0xb4b6b2).box(-10.5,.045,z,4,.08,7));
  // The white soffit is a separate lower slab, rather than a dark fascia box
  // covering its entire underside as in the legacy model.
  part('fuel_canopy',()=>{B.mat('stucco').color(0x253c59).box(0,fuel.height,0,12,.32,25);B.color(0xffffff).box(0,fuel.height-.195,0,11.9,.07,24.9);});
  for(const x of [-5.1,5.1])for(let i=0;i<6;i++) {
    const z=-10.5+i*4.2;
    part('fuel_support',()=>{B.mat('stucco').color(0xf0ede5).box(x,2.28,z,.26,4.55,.26,{skip:['bottom']});B.color(0xf08238).box(x,1.5,z,.27,3,.27,{skip:['bottom']});});
    addCollider(fuel.x+x,fuel.z+z,.20);
    const px=x*.51;
    part('fuel_island',()=>B.mat('stucco').color(0xa09d93).box(px,.14,z,1.25,.22,2.4));
    part('fuel_pump',()=>{
      B.mat('stucco').color(0x6b706f).box(px,.28,z,.88,.10,.94);
      B.color(0xe8e9e4).box(px,1.05,z,.72,1.6,.7);
      B.color(0x283640).box(px,1.55,z,.74,.42,.72);
      // An inset LCD and simple non-price indicators on both working faces.
      for(const side of [-1,1]){
        B.color(0x111e24).box(px+side*.378,1.63,z,.018,.25,.46);
        B.color(0xb9d9cf).box(px+side*.390,1.65,z,.010,.13,.32);
        for(let j=0;j<3;j++)B.color(0x354d4b).box(px+side*.397,1.65,z+(j-1)*.083,.005,.026,.045);
      }
      B.color(0x161d22).box(px+.405,1.35,z+.22,.09,.35,.12);
      B.push().translate(px+.46,1.42,z+.22).rotateZ(-.28);B.box(0,0,0,.065,.24,.07);B.pop();
      B.tube([[px+.46,1.34,z+.22],[px+.55,1.04,z+.22],[px+.53,.66,z+.22],[px+.40,.57,z+.22],[px+.35,.84,z+.22]],.022,HI?6:4);
    });
    addCollider(fuel.x+px,fuel.z+z,.48);
  }
  part('fuel_frontage',()=>{
    // Shorten the north office to z=13.3..16.9 in world space. Its roof and
    // step also stop before the full north driveway at z=18.1..22.1.
    B.mat('stucco').color(0xc9cdca).box(0,2.1,-20,11.7,4.2,3.6,{skip:['bottom']});
    B.color(0x253c59).box(0,4.28,-20,12,.23,3.8);
    B.color(0xee7735).box(-5.97,4.28,-21.55,.08,.24,.6);
    B.color(0x737a77).box(-5.87,1.53,-20.85,.06,2.9,1.3);
    B.color(0x263638).box(-5.88,2.0,-19.05,.065,1.6,1.4);
    for(const z0 of [-19.75,-19.05,-18.35])B.color(0xe4e7de).box(-5.925,2,z0,.035,1.66,.045);
    B.color(0xe4e7de).box(-5.925,2.0,-19.05,.035,.045,1.44);
    B.color(0x9b9f99).box(-6.05,.18,-20,.45,.26,3.8);
  });
  // Continuous wall coverage, including the gaps between the former six
  // interior circles. The perimeter stays east of both driveway approaches.
  for(const [a,b] of [[[ -5.85,-21.8],[5.85,-21.8]],[[5.85,-21.8],[5.85,-18.2]],[[5.85,-18.2],[-5.85,-18.2]],[[-5.85,-18.2],[-5.85,-21.8]]]){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.8);
    for(let i=0;i<n;i++)addCollider(fuel.x+a[0]+(b[0]-a[0])*i/n,fuel.z+a[1]+(b[1]-a[1])*i/n,.3);
  }
  // Broad weathered kerb tops read against the olive lawn at street distance.
  // Leave an extra capsule radius beyond each four-metre driveway opening.
  for(const [a,b] of [[-21,-17.45],[-12.55,12.55],[17.45,21]])part('fuel_verge_edge',()=>{
    for(let z=a;z<b;z+=1.2){const length=Math.min(1.2,b-z);B.mat('stucco').color([0x9da395,0xb1b4a5,0x929b87][Math.abs(Math.round(z*10))%3]).box(-10.1,.065,z+length/2,.65,.13,length);}
  });
  part('fuel_sign',()=>{B.use('strip_sign',fuelSignMaterial());B.push().translate(-6.015,fuel.height+.12,0).rotateY(-Math.PI/2);B.quad([-4.5,-.375,0],[4.5,-.375,0],[4.5,.375,0],[-4.5,.375,0],[[0,0],[1,0],[1,1],[0,1]]);B.pop();});
  B.pop();
  const sphere=(x,y,z,r)=>{
    const g=new THREE.IcosahedronGeometry(r,HI?1:0),p=g.attributes.position;
    for(let i=0;i<p.count;i+=3)B.poly(Array.from({length:3},(_,j)=>[x+p.getX(i+j),y+p.getY(i+j),z+p.getZ(i+j)]));g.dispose();
  };
  for(const [x,z]of plan.ornamental) {
    const y=groundHeightNoDeck(x,z);B.push().translate(x,y,z);
    part('ornamental_post',()=>{B.mat('stucco').color(0x252e2d);B.lathe(0,0,[[.20,0],[.20,.14],[.13,.3],[.075,3.55]],HI?8:6,{capBottom:true});B.box(0,3.45,0,1.34,.07,.07);B.box(0,3.45,0,.07,.07,1.34);});
    for(const [dx,dz,dy]of [[0,0,3.96],[-.64,0,3.62],[.64,0,3.62],[0,-.64,3.62],[0,.64,3.62]])part('white_globe',()=>{B.mat('stucco').color(0xf7f5ed).light(1);sphere(dx,dy,dz,.23);B.light(0);});
    B.pop();addCollider(x,z,.22);
  }
  for(const [x,z]of plan.tall) {
    const y=groundHeightNoDeck(x,z);B.push().translate(x,y,z);
    part('tall_post',()=>{B.mat('stucco').color(0x87928f);B.lathe(0,0,[[.11,0],[.055,9.7]],HI?8:6,{capBottom:true});B.box(.70,9.7,0,1.4,.065,.065);B.color(0x343b3b).box(1.3,9.66,0,.54,.10,.22);B.color(0xf7f5ed).light(1).box(1.3,9.60,0,.44,.025,.16);B.light(0);});
    B.pop();addCollider(x,z,.14);
  }
  const shelter=plan.shelter;
  if(!v2){
    B.push().translate(shelter.x,groundHeightNoDeck(shelter.x,shelter.z),shelter.z).rotateY(shelter.yaw);
    part('shelter_roof',()=>B.mat('stucco').color(0x788c85).box(0,2.5,0,4,.14,1.6));
    for(const x of [-1.75,1.75]){part('shelter_post',()=>B.mat('stucco').color(0x424e50).box(x,1.2,-.55,.09,2.4,.09));const wx=shelter.x+x*Math.cos(shelter.yaw)-.55*Math.sin(shelter.yaw),wz=shelter.z-x*Math.sin(shelter.yaw)-.55*Math.cos(shelter.yaw);addCollider(wx,wz,.09);}
    part('shelter_bench',()=>{B.mat('stucco').color(0x8f8372).box(0,.46,-.37,2.9,.12,.43);B.box(0,.88,-.57,2.9,.56,.07);for(const x of [-1.15,1.15])B.box(x,.23,-.37,.08,.46,.34);});
    for(const x of [-1.1,0,1.1])addCollider(shelter.x+x*Math.cos(shelter.yaw)-.37*Math.sin(shelter.yaw),shelter.z-x*Math.sin(shelter.yaw)-.37*Math.cos(shelter.yaw),.28);
    B.pop();
  }
  const tris=[...B.bufs.values()].reduce((n,b)=>n+b.i.length/3,0),calls=[...B.bufs.values()].filter(b=>b.i.length).length;
  const result=B.flush(scene,'centralstrip');
  for(const m of result.meshes){m.castShadow=false;m.userData.centralstripParts=parts.filter(p=>m.name==='centralstrip_'+p.bucket.split('|')[0]);}
  const surface=replaceStripSurfaces(scene,plan);
  const forecourt=plan.forecourt?replaceStripSurfaces(scene,{...plan,parcels:[plan.forecourt]},{match:/^ground_lake$/,name:'centralstrip_forecourt',material:courtMaterial()}):{sources:[],triangles:0};
  const report={version:plan.version,environment:{triangles:tris,calls},parts,shelter:{producer:v2?'v2':'centralstrip',...shelter},surface,forecourt,flags:installFlagLayout(scene,world),addedUpdaters:0,addedDynamicLights:0};
  world.centralstrip=report;
  // PARK1: before freezeStatic/daynight, after the shared vegetation installation.
  if(plan.park)buildTrienlamPark(scene,{world,groundHeightNoDeck,addCollider,plan:plan.park,replaceSurfaces:replaceStripSurfaces});
  return report;
}
