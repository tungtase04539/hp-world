// ROADCLEAR2: independent audit of rendered ground triangles. No GPU required.
export const STEP = .15;
// Classification of every emitted ground surface that can lie on a carriageway (kerb to kerb).
// ZERO: paving/sidewalk/plaza/apron/quay producers that are clipped at the kerb — must be 0.
export const ZERO_GROUPS = [
  ['roadnet and strip sidewalks', /^(sidewalk_|centralstrip_paving)/],
  ['stone park plazas', /^garden_lawn$/],
  ['lake promenade', /^lake_promenade$/],
  ['registered authored aprons', /^general_.*_(yard|joint|patch|drive)$/],
  ['quay coping', /^riverbank_cap$/],
  ['parterre flower dots', /^parterre_r4_/],
];
// LEGIT: real street equipment that belongs between the kerbs (not paving).
export const LEGIT_GROUPS = [
  ['railway rails (level crossings and the street-running port line)', /^rails$/],
  ['median blocks from the MEDIANS map data', /^median_block$/],
  ['designed dual-carriageway median (kerb + hedge)', /^lqd_median_(curb|hedge)$/],
  ['spiral-junction island hedge', /^hvt_island_hedge$/],
];
// OPEN: known, counted, NOT fixed here; [name, pattern, max patches, max m²] may only shrink.
export const OPEN_GROUPS = [
  ['landmark aprons built by the async landmark worker (item A remainder)', /^lmp_(svd_lachtray|hoanbien)_/, 8, 20.1],
  ['building bases and objects standing on a carriageway (item B: footprint/collider trimming)', /^general_.*_(plinth|bed)$|^fab_main_|^centralstrip_stucco$|^riverbank_plinth$/, 15, 65.55], // ROADCLEAR3 A: new asphalt covers 0.135 m² of an unchanged riverbank plinth; exact geometry provenance in roadclear3_surfaces.
];
export function classify(name) {
  for (const [kind, groups] of [['zero', ZERO_GROUPS], ['legit', LEGIT_GROUPS], ['open', OPEN_GROUPS]])
    for (const g of groups) if (g[1].test(name)) return { kind, group: g[0] };
  return { kind: 'unclassified', group: 'unclassified' };
}
const CELL = 16;
const key = (x, z) => `${x},${z}`;
const cross = (a, b, p) => (b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
const area = p => Math.abs(p.reduce((s,a,i) => {const b=p[(i+1)%p.length];return s+a[0]*b[2]-a[2]*b[0];},0))/2;
function intersection(subject, triangle) {
  let out=subject;
  const sign=Math.sign(cross(triangle[0],triangle[1],triangle[2]));
  for(let i=0;i<3&&out.length;i++){
    const a=triangle[i],b=triangle[(i+1)%3],input=out;out=[];
    for(let j=0;j<input.length;j++){
      const p=input[j],q=input[(j+1)%input.length],dp=sign*cross(a,b,p),dq=sign*cross(a,b,q);
      if(dp>=0)out.push(p);
      if((dp<0)!==(dq<0)){const t=dp/(dp-dq);out.push(p.map((v,k)=>v+(q[k]-v)*t));}
    }
  }
  return out;
}
function bounds(t){return [Math.min(...t.map(p=>p[0])),Math.min(...t.map(p=>p[2])),Math.max(...t.map(p=>p[0])),Math.max(...t.map(p=>p[2]))];}
function triangles(T,mesh,cb){
  const g=mesh.geometry,p=g.attributes.position,idx=g.index,v=new T.Vector3();
  for(let i=0;i<(idx?.count??p.count);i+=3){
    const ids=[0,1,2].map(k=>idx?idx.getX(i+k):i+k);
    const t=ids.map(id=>v.fromBufferAttribute(p,id).applyMatrix4(mesh.matrixWorld).toArray());
    // Positive Y normal is negative signed XZ area.
    if(cross(t[0],t[1],t[2])>=-1e-6)continue;
    cb(t,ids,i/3);
  }
}
function owner(name,landmarks=[]){
  if(/^sidewalk_|^roads_/.test(name))return 'js/roadnet.js';
  if(/lake_promenade|lake_street_corner/.test(name))return 'js/paving.js';
  if(/^riverbank_|river.*pav|river.*walk|rb_.*pav/.test(name))return 'js/riverbank.js';
  if(/^general_/.test(name))return 'js/lm/general_compound.js';
  if(/^lmp_/.test(name)){const id=landmarks.find(k=>name.startsWith('lmp_'+k+'_'));return id?'js/lm/'+id+'.js':'landmark material batch (attribution pending)';}
  if(/^centralstrip_/.test(name))return 'js/lm/centralstrip.js';
  if(/^(garden_lawn|median_block|lqd_median_curb|lqd_median_hedge|hvt_island_hedge|rails)$|^parterre_r4_/.test(name))return 'js/world.js';
  if(/^fab_main_/.test(name))return 'js/citygen.js';
  return 'authored producer (attribution pending)';
}
function raster(poly,cells){
  const [x0,z0,x1,z1]=bounds(poly);
  const lo=Math.ceil(z0/STEP-.5),hi=Math.floor(z1/STEP-.5);
  for(let iz=lo;iz<=hi;iz++){
    const z=(iz+.5)*STEP,xs=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      if((a[2]<=z&&z<b[2])||(b[2]<=z&&z<a[2]))xs.push(a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2]));
    }
    xs.sort((a,b)=>a-b);
    for(let j=0;j+1<xs.length;j+=2)for(let ix=Math.ceil(xs[j]/STEP-.5);ix<=Math.floor(xs[j+1]/STEP-.5);ix++)cells.add(key(ix,iz));
  }
}
function components(cells,mesh,source){
  const out=[];
  while(cells.size){
    const start=cells.values().next().value,queue=[start];cells.delete(start);let sx=0,sz=0,x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(let i=0;i<queue.length;i++){
      const [x,z]=queue[i].split(',').map(Number);sx+=x+.5;sz+=z+.5;x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);
      for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const k=key(x+dx,z+dz);if(cells.delete(k))queue.push(k);}
    }
    if(queue.length*STEP*STEP>.05)out.push({mesh,owner:source,x:sx/queue.length*STEP,z:sz/queue.length*STEP,area:queue.length*STEP*STEP,bounds:[x0*STEP,z0*STEP,(x1+1)*STEP,(z1+1)*STEP],cells:queue.length});
  }
  return out;
}
export function auditSurfaces({T,scene,world}, {groundHeight=()=>2,onIntersection=null,includeTriangle=null}={}){
  scene.updateMatrixWorld(true);
  const grid=new Map(),roadTriangles=[],inventory=[],offenders=[];
  const landmarks=Object.keys(world?.lmProc?.built||{}).sort((a,b)=>b.length-a.length);
  scene.traverse(mesh=>{
    if(!mesh.isMesh||!/^roads_/.test(mesh.name)||!mesh.geometry?.attributes.position)return;
    triangles(T,mesh,(t,ids)=>{
      const s=mesh.geometry.attributes.aSurf;
      if(s&&s.getX(ids[0])>1)return; // Paved pedestrian ways are not carriageways.
      const x=t.reduce((s,p)=>s+p[0],0)/3,z=t.reduce((s,p)=>s+p[2],0)/3;
      if(Math.max(...t.map(p=>p[1]))>Math.max(2,groundHeight(x,z))+.25)return;
      const b=bounds(t),id=roadTriangles.length;roadTriangles.push({t,b});
      for(let ix=Math.floor(b[0]/CELL);ix<=Math.floor(b[2]/CELL);ix++)for(let iz=Math.floor(b[1]/CELL);iz<=Math.floor(b[3]/CELL);iz++){
        const k=key(ix,iz);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(id);
      }
    });
  });
  scene.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.geometry?.attributes.position||/^roads_|^terrain|^ground|^water|^sea|^sky|^night_|^tree|^props_|^grass|^mark|^bridge/.test(mesh.name))return;
    const cells=new Set();let tested=0,intersections=0,groundTriangles=0,maxIntersectionArea=0;
    triangles(T,mesh,(t,ids,triangle)=>{
      if(includeTriangle&&!includeTriangle(mesh,triangle,t))return; // ROADCLEAR3: independently attributed real road paint.
      const x=t.reduce((s,p)=>s+p[0],0)/3,z=t.reduce((s,p)=>s+p[2],0)/3,y=t.reduce((s,p)=>s+p[1],0)/3;
      const h=Math.max(2,groundHeight(x,z));
      if(y<h-.02||y>h+.6||Math.max(...t.map(p=>p[1]))-Math.min(...t.map(p=>p[1]))>.5)return;
      groundTriangles++;
      const b=bounds(t),near=new Set();
      for(let ix=Math.floor(b[0]/CELL);ix<=Math.floor(b[2]/CELL);ix++)for(let iz=Math.floor(b[1]/CELL);iz<=Math.floor(b[3]/CELL);iz++)for(const id of grid.get(key(ix,iz))||[])near.add(id);
      for(const id of near){
        const r=roadTriangles[id];if(r.b[0]>=b[2]||r.b[2]<=b[0]||r.b[1]>=b[3]||r.b[3]<=b[1])continue;
        if(y<Math.min(...r.t.map(p=>p[1]))-.002)continue; // Buried faces do not make visible patches.
        tested++;const p=intersection(t,r.t),a=p.length<3?0:area(p);maxIntersectionArea=Math.max(maxIntersectionArea,a);if(a<.00001)continue;
        intersections++;raster(p,cells);onIntersection?.(mesh,triangle,a,p); // ROADCLEAR3: preserve exact face witnesses.
      }
    });
    if(groundTriangles)inventory.push({mesh:mesh.name,owner:owner(mesh.name,landmarks),groundTriangles,tested,intersections,maxIntersectionArea,overlapArea:cells.size*STEP*STEP,materials:(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(m=>({name:m.name,type:m.type,color:m.color?.getHexString(),transparent:m.transparent}))});
    offenders.push(...components(cells,mesh.name,owner(mesh.name,landmarks)));
  });
  offenders.sort((a,b)=>b.area-a.area);
  return {step:STEP,scope:'all emitted upward ground mesh faces; unclassified faces are candidates, not certified paving; no invisible/instance surfaces',roadTriangles:roadTriangles.length,inventory,offenders,totalArea:offenders.reduce((s,r)=>s+r.area,0)};
}
export function mapSvg(result,roads){
 const xml=s=>s.replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const paths=roads.map(r=>'<polyline points="'+r.pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="#adbac7" stroke-width="3"/>').join('');
 const dots=result.offenders.map((r,i)=>`<circle cx="${r.x}" cy="${r.z}" r="${Math.max(3,Math.sqrt(r.area/Math.PI))}" fill="#c73835" fill-opacity=".7"><title>${xml(`${i+1}: ${r.mesh}; ${r.owner}; ${r.x.toFixed(2)},${r.z.toFixed(2)}; ${r.area.toFixed(3)} m²`)}</title></circle>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2500 -2500 5000 5000"><rect x="-2500" y="-2500" width="5000" height="5000" fill="#f5f7fa"/>${paths}${dots}<text x="-2400" y="-2350" font-family="sans-serif" font-size="36">ROADCLEAR2 — ground-surface screening; ${result.offenders.length} patches; ${result.totalArea.toFixed(2)} m²; 0.15 m grid</text></svg>`;
}
