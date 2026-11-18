// PARK1: the existing OSM park behind the exhibition hall has no GARDENS owner.
// Install through centralstrip's early plant and late static-environment hooks.
import * as THREE from 'three';
import { PARKS, ROADS_DT } from '../mapdata.js';
import { roadHW, sidewalkW } from '../xsection.js';
import { Builder, HI } from './kit.js';
import { hedgeGeometry, hedgeMaterial } from '../hedges.js';

export function parkInside(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export function parkPoint(plan, u, v) {
  const { origin: o, east: e, south: s } = plan;
  return [o[0] + e[0] * u + s[0] * v, o[1] + e[1] * u + s[1] * v];
}
const rectangle = (at, x0, z0, x1, z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z]) => at(x,z));
function sidewalkEntry(mid, roadId) {
  const road = ROADS_DT.find(r => r.id === roadId);
  let best;
  for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((mid[0]-a[0])*dx+(mid[1]-a[1])*dz)/(dx*dx+dz*dz)));
    const p = [a[0]+t*dx,a[1]+t*dz], d = Math.hypot(mid[0]-p[0],mid[1]-p[1]);
    if (!best || d < best.d) best = { p, d };
  }
  const offset = roadHW(road) + sidewalkW(road) * .65;
  return { roadId, point: best.p.map((v,i) => v+(mid[i]-v)*offset/best.d) };
}
function corridor(a, b, width) {
  const d = Math.hypot(b[0]-a[0],b[1]-a[1]), x = -(b[1]-a[1])*width/(2*d), z = (b[0]-a[0])*width/(2*d);
  return [[a[0]+x,a[1]+z],[a[0]-x,a[1]-z],[b[0]-x,b[1]-z],[b[0]+x,b[1]+z]];
}

export function trienlamParkPlan() {
  // Select by location, not PARKS array order. All dimensions remain map metres.
  const source = PARKS.find(p => parkInside(-334,185,p));
  if (!source) throw new Error('PARK1 exhibition park polygon missing');
  const ring = source.slice(0,-1).map(p => [...p]), [a,b,,d] = ring;
  const width = Math.hypot(b[0]-a[0],b[1]-a[1]), depth = Math.hypot(d[0]-a[0],d[1]-a[1]);
  const plan = { version:1, ring, origin:a, east:[(b[0]-a[0])/width,(b[1]-a[1])/width],
    south:[(d[0]-a[0])/depth,(d[1]-a[1])/depth], width, depth, bounds:[-395,135,-297,225] };
  const at = (u,v) => parkPoint(plan,u,v), cx = width/2, cz = depth/2;
  const beds = [[6,6,cx-2.8,cz-2.8],[cx+2.8,6,width-6,cz-2.8],
    [6,cz+2.8,cx-2.8,depth-6],[cx+2.8,cz+2.8,width-6,depth-6]];
  plan.lawns = beds.map(b => rectangle(at,...b));
  plan.hedges = beds.map(([x0,z0,x1,z1],i) => {
    // A 2.6 m opening faces the cross path, so every lawn has a clear entrance.
    const z = i < 2 ? z1 : z0, opposite = i < 2 ? z0 : z1, x = (x0+x1)/2;
    return [[x-1.3,z],[x0,z],[x0,opposite],[x1,opposite],[x1,z],[x+1.3,z]].map(([u,v])=>at(u,v));
  });
  plan.shrubs = [[16,17],[40,17],[16,41],[40,43]].map(([u,v])=>[at(u-2,v),at(u+2,v)]);
  plan.entries = [[at(cx,0),37859174],[at(cx,depth),37859884],[at(0,cz),174415360]].map(([p,id])=>sidewalkEntry(p,id));
  plan.paths = [
    { width:5.6, points:[plan.entries[0].point,at(cx,cz),plan.entries[1].point] },
    { width:5.6, points:[plan.entries[2].point,at(cx,cz),at(width,cz)] },
  ];
  plan.connectors = [[at(cx,3),plan.entries[0].point],[at(cx,depth-3),plan.entries[1].point],
    [at(3,cz),plan.entries[2].point]].map(([a,b])=>corridor(a,b,5.6));
  plan.trees = [[11,11],[22,12],[36,11],[45,18],[12,22],[36,23],
    [12,37],[22,45],[35,38],[45,46],[11,48],[43,34]].map(([u,v],i)=>{
    const [x,z] = at(u,v);
    return { kind:i%3===0?'phuong':'xacu', x,z,
      o:{h:15.5+(i%4)*.8,r:7.5+(i%3)*.6,exact:1,big:1,wash:1,full:1,src:1911} };
  });
  plan.lamps = [[3.4,5],[cx+4.5,5],[width-3.4,5],[3.4,cz-4.5],[width-3.4,cz+4.5],
    [3.4,depth-5],[cx-4.5,depth-5],[width-3.4,depth-5],[cx-3.8,cz-3.8],[cx+3.8,cz+3.8]].map(p=>at(...p));
  plan.benches = [[14,3.5,0],[40,3.5,0],[14,depth-3.5,Math.PI],[40,depth-3.5,Math.PI],
    [3.4,17,Math.PI/2],[width-3.4,41,-Math.PI/2]].map(([u,v,yaw])=>({point:at(u,v),yaw:yaw+Math.atan2(-plan.east[1],plan.east[0])}));
  plan.bins = [[cx+3.5,3],[cx-3.5,depth-3],[3.4,cz+4]].map(p=>at(...p));
  // The lake-corner plaza is already paved and lit; only its low blue seat was absent.
  plan.plaza = { point:[-388.6,181.4],yaw:-1.375,length:7.8,depth:.42,height:.7 };
  return plan;
}

export function queueTrienlamParkTrees(plan, veg, addCollider) {
  const accepted = [];
  for (const t of plan.trees) {
    if (veg.trunkNear(t.x,t.z,1.8)) continue;
    veg.plant(t.kind,t.x,t.z,t.o);addCollider(t.x,t.z,.55);accepted.push([t.x,t.z]);
  }
  return accepted;
}
export function dropTrienlamParkPlant(plan, x, z) {
  return parkInside(x,z,plan.ring) && !plan.trees.some(t=>Math.hypot(t.x-x,t.z-z)<.08);
}
export function parkAccessClear(plan, x, z) {
  return plan.connectors.some(p=>parkInside(x,z,p));
}

let materials;
function parkMaterials() {
  if (materials) return materials;
  const make = (name,paint) => {
    const c = document.createElement('canvas');c.width=c.height=128;paint(c.getContext('2d'));
    const map = new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=HI?8:4;
    const m = new THREE.MeshLambertMaterial({map});m.name=name;return m;
  };
  const paving = make('park1_red_cream_brick',g=>{
    g.fillStyle='#898578';g.fillRect(0,0,128,128);
    for(let y=0;y<8;y++)for(let x=-1;x<4;x++){
      const px=x*32+(y%2)*16,cream=(Math.floor((px+16)/64)+Math.floor(y/4))%2===0;
      g.fillStyle=cream?'#c5b89c':'#ab715b';g.fillRect(px+1,y*16+1,30,14);
      g.fillStyle=cream?'#d3c7ad':'#b98169';g.fillRect(px+2,y*16+2,28,1);
    }
    for(let i=0;i<1100;i++){g.fillStyle=i%2?'rgba(255,255,240,.10)':'rgba(55,43,30,.10)';g.fillRect((i*37)%128,(i*61+Math.floor(i/128)*17)%128,1,1);}
  });
  const lawn = make('park1_lawn',g=>{
    g.fillStyle='#71834d';g.fillRect(0,0,128,128);
    for(let i=0;i<5000;i++){g.fillStyle=['#758b50','#637847','#89965b'][i%3];g.fillRect((i*37)%128,(i*61+Math.floor(i/128)*19)%128,1,2);}
  });
  materials = {paving,lawn};return materials;
}

function cleanParkSurfaces(scene, bounds) {
  // Successive polygon cuts can collapse a sliver when stored as Float32.
  // Remove only sub-square-millimetre faces in the edited parcel, after rounding.
  for(const name of ['ground_lake','park1_paths','park1_lawns']){
    const mesh=scene.getObjectByName(name);if(!mesh)continue;
    const g=mesh.geometry,P=g.attributes.position,I=g.index?.array||Array.from({length:P.count},(_,i)=>i),keep=[];
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(let i=0;i<I.length;i+=3){
      a.fromBufferAttribute(P,I[i]);b.fromBufferAttribute(P,I[i+1]);c.fromBufferAttribute(P,I[i+2]);
      const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3;
      if(x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3]||b.sub(a).cross(c.sub(a)).lengthSq()>=4e-12)keep.push(I[i],I[i+1],I[i+2]);
    }
    g.setIndex(keep);
  }
}

export function buildTrienlamPark(scene,{world,groundHeightNoDeck,addCollider,replaceSurfaces,plan=trienlamParkPlan()}={}) {
  if(world.trienlamPark)throw new Error('PARK1 installed twice');
  const {paving,lawn}=parkMaterials(), surfacePlan={bounds:plan.bounds,parcels:[plan.ring,...plan.connectors],exclusions:plan.lawns};
  // Partition the visible terrain producer at its own height: no raised floor,
  // hidden ground layer, road repaint, or new whole-park collision footprint.
  const paths=replaceSurfaces(scene,surfacePlan,{match:/^ground_lake$/,name:'park1_paths',material:paving});
  const lawns=replaceSurfaces(scene,{...surfacePlan,parcels:plan.lawns,exclusions:[]},{match:/^ground_lake$/,name:'park1_lawns',material:lawn});
  cleanParkSurfaces(scene,plan.bounds);
  paths.triangles=scene.getObjectByName('park1_paths')?.geometry.index.count/3||0;
  lawns.triangles=scene.getObjectByName('park1_lawns')?.geometry.index.count/3||0;
  const B = new Builder({ox:0,oz:0,th:0,y0:0}), solids=[];
  const solid=(x,z,r,kind)=>{addCollider(x,z,r);solids.push({x,z,r,kind});};
  const segment=(a,b,width,height,color)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    B.push().translate(x,groundHeightNoDeck(x,z),z).rotateY(Math.atan2(-dz,dx));
    B.mat('stucco').color(color).box(0,height/2,0,length,height,width,{skip:['bottom']});B.pop();
  };
  for(const p of plan.hedges)for(let i=1;i<p.length;i++)segment(p[i-1],p[i],.22,.16,0xbcb9a8);
  for(const {point:[x,z],yaw} of plan.benches){
    B.push().translate(x,groundHeightNoDeck(x,z),z).rotateY(yaw);
    B.mat('stucco').color(0xbab6a6);
    for(const u of [-.72,.72])B.box(u,.24,0,.16,.48,.48,{skip:['bottom']});
    B.color(0x8b7960);
    for(let i=0;i<4;i++)B.box(0,.49,-.22+i*.14,2,.075,.115,{skip:['bottom']});
    for(let i=0;i<3;i++)B.box(0,.72+i*.12,-.27,2,.085,.07);
    B.color(0x35423d);for(const u of [-.78,.78])B.box(u,.68,-.29,.055,.58,.055);
    B.pop();
    for(const u of [-.75,-.25,.25,.75])solid(x+u*Math.cos(yaw),z-u*Math.sin(yaw),.29,'bench');
  }
  for(const [x,z] of plan.bins){
    B.push().translate(x,groundHeightNoDeck(x,z),z);
    B.mat('stucco').color(0x344e43).box(0,.48,0,.48,.9,.45,{skip:['bottom']});
    B.color(0x242d2b).box(0,.96,0,.53,.09,.5);B.box(0,.78,.232,.31,.13,.015);
    B.color(0xa7afa0).box(0,.2,.235,.28,.025,.02);B.pop();solid(x,z,.31,'bin');
  }
  for(const [x,z] of plan.lamps){
    B.push().translate(x,groundHeightNoDeck(x,z),z);
    B.mat('stucco').color(0x293b33).lathe(0,0,[[.24,0],[.24,.13],[.17,.22],[.13,.55],[.075,3.92]],HI?10:6,{capBottom:true});
    for(const side of [-1,1]){
      B.tube([[0,3.48,0],[side*.3,3.51,0],[side*.66,3.77,0]],.045,HI?8:5);
      B.tube([[0,3.48,0],[0,3.51,side*.3],[0,3.77,side*.66]],.045,HI?8:5);
    }
    B.pop();solid(x,z,.24,'lamp');
  }
  const p=plan.plaza,[px,pz]=p.point,py=world.footSurfaceY?.(px,pz,2)??2.27;
  B.push().translate(px,py,pz).rotateY(p.yaw);
  B.mat('stucco').color(0x305c86).box(0,p.height/2,0,p.length,p.height,p.depth,{skip:['bottom']});
  B.color(0x9caec0).box(0,p.height+.035,0,p.length+.08,.07,p.depth+.08,{skip:['bottom']});B.pop();
  for(let u=-p.length/2+.2;u<p.length/2;u+=.4)solid(px+u*Math.cos(p.yaw),pz-u*Math.sin(p.yaw),.24,'plaza-seat');
  B.clean();const furniture=B.flush(scene,'park1');
  for(const m of furniture.meshes)m.userData.noMerge=true;
  const hedge=new THREE.Mesh(hedgeGeometry([...plan.hedges,...plan.shrubs],(x,z)=>groundHeightNoDeck(x,z)+.14,
    {h:.62,w:.65,seg:HI?.75:1.25,rough:.035,top:.035,seed:1911,base:[.38,.51,.23],foot:.7}),hedgeMaterial());
  hedge.name='park1_hedges';hedge.castShadow=true;hedge.receiveShadow=true;hedge.userData.noMerge=true;scene.add(hedge);
  // Keep the exact shared glow material: daynight discovers these non-instanced
  // globe vertices once and registers ground pools, weather heads and halos.
  const G=new Builder({ox:0,oz:0,th:0,y0:0});
  G.use('globes',world.sharedMats?.lampGlow||new THREE.MeshLambertMaterial({color:0xf7f5ed}));
  const sphere=new THREE.SphereGeometry(.235,HI?10:6,HI?7:4).toNonIndexed(),pos=sphere.attributes.position;
  for(const [x,z]of plan.lamps)for(const [dx,dy,dz]of [[0,4.12,0],[-.66,3.82,0],[.66,3.82,0],[0,3.82,-.66],[0,3.82,.66]]){
    const y=groundHeightNoDeck(x,z);
    for(let i=0;i<pos.count;i+=3)G.poly([0,1,2].map(j=>[x+dx+pos.getX(i+j),y+dy+pos.getY(i+j),z+dz+pos.getZ(i+j)]));
  }
  sphere.dispose();const globes=G.flush(scene,'park1');
  for(const m of globes.meshes){m.castShadow=false;m.userData.noMerge=true;}
  const report={version:1,ring:plan.ring,paths:plan.paths,entries:plan.entries,lawns:plan.lawns,trees:plan.trees,
    lamps:plan.lamps,benches:plan.benches.length,bins:plan.bins.length,plaza:plan.plaza,solids,
    surfaces:{paths,lawns},triangles:furniture.tris+globes.tris+hedge.geometry.index.count/3+paths.triangles+lawns.triangles,
    calls:furniture.meshes.length+globes.meshes.length+1+(paths.triangles?1:0)+(lawns.triangles?1:0),
    addedUpdaters:0,addedDynamicLights:0,textureBytes:2*128*128*4*4/3};
  world.trienlamPark=report;return report;
}
