// Hồ An Biên: static merged geometry, metres, no lights, sign text or updates.
import { planHoanbien, HOANBIEN_DIMENSIONS as D } from './hoanbien_site.js';
import { hoanbienMaterials } from './hoanbien_materials.js';

const TAU = Math.PI * 2;
const circle = (x, z, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i * TAU / n), z + r * Math.sin(i * TAU / n)]);
const rect = (a, b, w) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L * w / 2, nz = dx / L * w / 2;
  return [[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]]; };

export function build(k) {
  const plan = planHoanbien(), materials = hoanbienMaterials(k), hi = k.tier >= 2;
  k.frame(k.centroid[0], k.centroid[1], 0, k.LAND_H);
  const B = k.builder({ aliases: { stucco: 'flat' } }), parts = [], roadChecks = [];
  const local = p => k.toLocal(...p), ringLocal = ring => ring.map(local);
  const part = (id, fn) => {
    const before = new Map([...B.bufs].map(([key,b]) => [key,b.i.length])); fn();
    parts.push({ id, ranges: [...B.bufs].filter(([key,b]) => b.i.length > (before.get(key) || 0)).map(([key,b]) => ({ key, from: before.get(key) || 0, to: b.i.length })) });
  };
  const solid = (ring, h) => k.solid(ringLocal(ring), h);
  const face = (ring, y, material = 'flat', tint = 0xffffff) => {
    B.mat(material).color(tint).flatPoly(ringLocal(ring), y);
  };
  B.use('hoanbien_granite', materials.granite, { tile: materials.tileMetres.granite, raw: false });
  B.use('hoanbien_brick', materials.brick, { tile: materials.tileMetres.brick, raw: false });
  B.use('hoanbien_rail', materials.rail);
  B.use('hoanbien_weather', materials.weather, {tile:.45,raw:false});
  B.use('hoanbien_vegetation', materials.vegetation, {tile:materials.tileMetres.vegetation,raw:false});
  const foliage = (x,z,profile,n,tint) => {
    B.mat('hoanbien_vegetation').color(tint);
    const start=B._buf().p.length;
    B.lathe(x,z,profile,n,{smooth:true});
    const b=B._buf(),lo=Math.min(...profile.map(p=>p[1])),hi=Math.max(...profile.map(p=>p[1]));
    for(let i=start;i<b.p.length;i+=3){
      const t=Math.max(0,Math.min(1,(b.p[i+1]-k.LAND_H-lo)/(hi-lo)));
      for(let j=0;j<3;j++)b.c[i+j]=Math.min(1,b.c[i+j]*(.90+.30*t));
    }
  };

  // The surface meets the outer edge of the roadnet sidewalk, without an
  // overlay. Live kerb queries are replayed by the worker API.
  for (const cell of plan.cells) {
    const y = D.pavingY;
    const p = cell.ring.reduce((q,p) => [q[0]+p[0]/4,q[1]+p[1]/4], [0,0]);
    const road = k.roadAt(...p); roadChecks.push({ point: p, surface: road, skipped: road > 0 });
    if (road > 0) continue; // live kerb here: leave the cell to the road net, no paving/terrace
    part(cell.id, () => {
      const shorten = (land, shore) => {const d=Math.hypot(land[0]-shore[0],land[1]-shore[1]);return [land[0]+(shore[0]-land[0])*.08/d,land[1]+(shore[1]-land[1])*.08/d];};
      const innerA=shorten(cell.ring[3],cell.ring[0]),innerB=shorten(cell.ring[2],cell.ring[1]);
      const inset = ring => ring.map(p=>p===cell.ring[3]?innerA:p===cell.ring[2]?innerB:p);
      B.mat(cell.brick ? 'hoanbien_brick' : 'hoanbien_granite').color(0xffffff)
        .flatPoly(ringLocal(inset(cell.walk)),y,{holes:plan.treePits.filter(p=>p.cell===cell.id).map(p=>ringLocal(p.outer))});
      if (cell.lawn) {
        const lawn=inset(cell.lawn);
        // A narrow opaque, interpolated grass edge shares the exact ground
        // plane with the shortened brick face: no alpha overlay/z fighting.
        const [a,b,c,d]=lawn,edge=(p,q)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]);return [p[0]+(q[0]-p[0])*.12/L,p[1]+(q[1]-p[1])*.12/L];};
        const ea=edge(a,d),eb=edge(b,c);
        face([ea,eb,c,d],y,'hoanbien_vegetation',0x8d9f78);
        const buf=B._buf(),from=buf.p.length;
        face([a,b,eb,ea],y,'hoanbien_vegetation',0x8d9f78);
        for(let i=from;i<buf.p.length;i+=3){
          const p=[buf.p[i],buf.p[i+2]],aa=local(a),bb=local(b),dx=bb[0]-aa[0],dz=bb[1]-aa[1],dist=Math.abs(dx*(p[1]-aa[1])-dz*(p[0]-aa[0]))/Math.hypot(dx,dz);
          const t=Math.min(1,dist/.12),brown=[.37,.24,.13];
          for(let j=0;j<3;j++)buf.c[i+j]=brown[j]*(1-t)+buf.c[i+j]*t;
        }
      }
      face([innerA,innerB,cell.ring[2],cell.ring[3]],y,'hoanbien_weather',0xd7d5c7);
    });
    const ring = ringLocal(cell.ring), xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    k.terrace({ id: 'hoanbien_' + cell.id, kind: 'straight', frame: { ox:0,oz:0,th:0 }, ring,
      u0: Math.min(...xs), u1: Math.max(...xs), rows: [{ d0:Math.min(...zs),d1:Math.max(...zs),y }], stairs: [], solidBelow: true });
  }

  for(const pit of plan.treePits)part(pit.id,()=>{
    B.mat('hoanbien_weather').color(0xc6c1af).flatPoly(ringLocal(pit.outer),D.pavingY,{holes:[ringLocal(pit.inner)]});
    face(pit.inner,D.pavingY,'hoanbien_weather',0x73634a);
  });

  part('embankment', () => {
    B.mat('hoanbien_weather').color(0x96948a);
    for (let i = 1; i < plan.shore.length; i++) {
      const a = local(plan.shore[i-1]), b = local(plan.shore[i]);
      // Only the exposed vertical stone face; paving owns the top face.
      B.quad([a[0],-1.9,a[1]],[b[0],-1.9,b[1]],[b[0],D.pavingY,b[1]],[a[0],D.pavingY,a[1]]);
    }
  });
  for (const pier of plan.piers) part(pier.id, () => {
    const [x,z] = local(pier.shore), y = D.pavingY;
    B.mat('hoanbien_weather').color(0xe0cfa2).box(x,y+.51,z,D.pierWidth,1.02,D.pierWidth,{ skip:['top','bottom'] });
    B.color(0xf0e4c6).box(x,y+1.085,z,D.pierCap,.13,D.pierCap,{ skip:['bottom'] });
    if (hi) {
      B.color(0xd3bf90).box(x,y+.06,z,.36,.12,.36,{ skip:['bottom','top'] });
      B.color(0xb7aa84).box(x-.141,y+.45,z,.002,.65,.04,{ skip:['bottom','top','px','nz'] });
    }
    solid(rect([pier.shore[0]-.14,pier.shore[1]],[pier.shore[0]+.14,pier.shore[1]],.28),D.railHeight+D.pavingY);
  });
  part('top_and_lower_rail', () => {
    B.mat('flat').color(0x303b37);
    // Continuous mitered beams avoid per-panel end seams and duplicate caps.
    for (const [height,width] of [[D.railHeight-.035,.06],[.16,.035]]) {
      B.sweep(plan.shore.map(local),[[-width/2,height-width/2],[width/2,height-width/2],[width/2,height+width/2],[-width/2,height+width/2],[-width/2,height-width/2]],{y:D.pavingY});
    }
  });
  for (const bay of plan.bays) part(bay.id, () => {
    B.mat('hoanbien_rail').color(0x2d3734);
    let travelled = 0; const L = bay.path.slice(1).reduce((n,b,i) => n+Math.hypot(b[0]-bay.path[i][0],b[1]-bay.path[i][1]),0);
    for (let i=1;i<bay.path.length;i++) {
      const a=local(bay.path[i-1]),b=local(bay.path[i]),d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      B.quad([a[0],D.pavingY+.03,a[1]],[b[0],D.pavingY+.03,b[1]],[b[0],D.pavingY+1.10,b[1]],[a[0],D.pavingY+1.10,a[1]],
        [[travelled/L,0],[(travelled+d)/L,0],[(travelled+d)/L,1],[travelled/L,1]]);
      solid(rect(bay.path[i-1],bay.path[i],D.railWidth),D.pavingY+D.railHeight); travelled+=d;
    }
  });

  for (const lamp of plan.lamps) part(lamp.id, () => {
    const [x,z] = local(lamp.point), y=D.pavingY, n=hi?12:6;
    B.mat('flat').color(0x343c38).lathe(x,z,[[.16,y],[.16,y+.15],[.11,y+.25],[.08,y+.43],[.055,y+D.poleHeight-.3]],n);
    // Separate narrow ribs give the dark shaft a fluted silhouette at both tiers.
    for(let j=0;j<(hi?8:4);j++) {
      const a=j*TAU/(hi?8:4),dx=Math.cos(a)*.061,dz=Math.sin(a)*.061;
      B.cyl(x+dx,z+dz,y+.5,y+D.poleHeight-.35,.012,.008,3);
    }
    B.color(0x404943).cyl(x,z,y+D.poleHeight-.32,y+D.poleHeight-.21,.075,.10,n);
    const r=D.globeDiameter/2,cy=y+D.poleHeight-r;
    B.color(0xf6f5e9).lathe(x,z,Array.from({length:hi?9:5},(_,j)=>{
      const a=-Math.PI/2+j*Math.PI/(hi?8:4);return [Math.max(.0001,r*Math.cos(a)),cy+r*Math.sin(a)];
    }),n,{smooth:true});
    k.collider(x,z,.16);
  });
  for (const lamp of plan.roadLamps) part(lamp.id, () => {
    const [x,z]=local(lamp.point),y=D.pavingY;
    B.mat('flat').color(0xb7bdba).cyl(x,z,y,y+7.1,.075,.045,hi?10:6);
    B.tube([[x,y+7,z],[x+.35,y+7.55,z],[x+1.45,y+7.8,z]],.045,4);
    B.color(0x68736e).box(x+1.45,y+7.8,z,.65,.07,.18,{skip:['bottom']});k.collider(x,z,.10);
  });

  // Plants use the static weather/vegetation buffers instead of a queued
  // TIER-dependent tree kit. Every triangle is charged to this module.
  for (const plant of plan.plants) part(plant.id, () => {
    const [x,z]=local(plant.point),y=D.pavingY,n=hi?16:8;
    B.mat('hoanbien_weather').color(0x75634a);
    if(plant.kind==='umbrella') {
      B.cyl(x,z,y,y+1.85,.055,.035,n);
      // Keep the clipped flat underside and round the upper silhouette with
      // several latitude rings and interpolated normals at both tiers.
      B.mat('hoanbien_weather').color(0x877657).lathe(x,z,[[0,y+1.75],[plant.radius,y+1.75]],n);
      foliage(x,z,[[plant.radius,y+1.75],[plant.radius*.99,y+1.92],[plant.radius*.91,y+2.18],[plant.radius*.72,y+2.43],[plant.radius*.40,y+2.59],[.0001,y+2.65]],n,0x88a85f);
      k.collider(x,z,.07);
    } else if(plant.kind==='young') {
      B.cyl(x,z,y,y+4.6,.06,.035,n);
      foliage(x,z,[[.0001,y+3.2],[.70,y+3.4],[1.05,y+4.05],[.95,y+4.5],[.55,y+4.95],[.0001,y+5.1]],n,0xa6be85);
      B.mat('hoanbien_weather').color(0x8b7757);
      for(let j=0;j<3;j++){const a=j*TAU/3;B.tube([[x+Math.cos(a)*.65,y,z+Math.sin(a)*.65],[x+Math.cos(a)*.14,y+1.5,z+Math.sin(a)*.14]],.035,3);}
      k.collider(x,z,.09);
    } else if(plant.kind==='shrub') {
      foliage(x,z,[[.0001,y],[.50,y+.08],[.67,y+.28],[.64,y+.50],[.43,y+.72],[.0001,y+.80]],n,0x87a563);
    } else if(plant.kind==='oleander') {
      const stems=hi?12:6;
      // Dense inner foliage supplies the mass; the narrow leaves below keep
      // its species silhouette. Lite adds only 36 triangles per clump.
      foliage(x,z,hi?[[.12,y+.15],[.60,y+.5],[.70,y+1.1],[.54,y+1.7],[.08,y+plant.height]]:[[.12,y+.15],[.70,y+.8],[.54,y+1.55],[.08,y+plant.height]],hi?12:6,0x90ad82);
      for(let j=0;j<stems;j++) {
        const a=j*TAU/stems,dx=Math.cos(a)*.40,dz=Math.sin(a)*.40;
        B.mat('hoanbien_weather').color(0x897b5b).tube([[x,y,z],[x+dx,y+plant.height-.15,z+dz]],.018,3,{cap:false});
        B.mat('hoanbien_vegetation').color(0x7ca573);
        for(let t=0;t<(hi?10:6);t++) {
          const h=.35+t*(plant.height-.55)/(hi?10:6),aa=a+t*2.4,cx=x+dx*h/plant.height,cz=z+dz*h/plant.height,l=.42,w=.04;
          const ex=Math.cos(aa),ez=Math.sin(aa),nx=-ez,nz=ex;
          B.poly([[cx,y+h,cz],[cx+ex*l*.5+nx*w,y+h+.03,cz+ez*l*.5+nz*w],[cx+ex*l,y+h+.10,cz+ez*l],[cx+ex*l*.5-nx*w,y+h+.03,cz+ez*l*.5-nz*w]]);
        }
        B.mat('hoanbien_weather').color(0xe3a5b5);
        for(let t=0;t<5;t++){const aa=t*TAU/5;B.flatPoly(circle(x+dx+Math.cos(aa)*.055,z+dz+Math.sin(aa)*.055,.045,3),y+plant.height-.10+(j%3)*.04);}
      }
    }
  });

  for(const mark of plan.markings) part('paint_'+mark.id,()=>{
    B.mat('flat').color(0xe6e4c9);B.ao=false;
    const roadY=k.roadAt(...mark.point),paintY=(roadY>0?roadY:D.paintRoadY)+.009;
    const origin=local(mark.point),dir=mark.direction,right=[-dir[1],dir[0]],p=(x,z)=>[origin[0]+right[0]*x+dir[0]*z,origin[1]+right[1]*x+dir[1]*z];
    const stroke=(a,b,w=.055)=>B.flatPoly(rect(p(...a),p(...b),w),paintY);
    if(mark.kind==='arrow')B.flatPoly([[-.09,-1.05],[.09,-1.05],[.09,.35],[.4,.35],[0,1.05],[-.4,.35],[-.09,.35]].map(v=>p(...v)),paintY);
    else {
      for(const z of [-.52,.52]){const at=p(0,z);B.flatPoly(circle(...at,.34,hi?16:10),paintY,{holes:[circle(...at,.285,hi?16:10)]});}
      for(const [a,b] of [[[0,-.52],[.32,-.05]],[[.32,-.05],[0,.52]],[[0,.52],[-.15,-.05]],[[-.15,-.05],[0,-.52]],[[-.15,-.05],[.32,-.05]],[[.32,-.05],[.38,-.21]],[[-.15,-.05],[-.25,.30]],[[-.25,.30],[-.35,.4]]])stroke(a,b);
      stroke([.21,-.22],[.42,-.22],.065);
    }
    B.ao=true;
    // Actual road support is queried in both the live and worker paths. The
    // checker has no roadNet; static OSM support is independently tested there.
    roadChecks.push({point:mark.point,surface:roadY,paintY:paintY+k.LAND_H,paint:true});
  });
  return { version:1, lakeId:plan.lakeId, site:plan.site, parts, roadChecks,
    dimensions:D, plants:plan.plants, lamps:plan.lamps, roadLamps:plan.roadLamps, markings:plan.markings,
    inventory:plan.inventory, pavingCells:plan.cells.length, bays:plan.bays.length, piers:plan.piers.length,
    textureBytesWithMips:materials.textureBytesWithMips };
}

export default { build };
