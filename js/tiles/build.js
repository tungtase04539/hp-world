import { ShapeUtils, Vector2 } from '../../lib/three.module.js';
import { selectExpFacades } from '../exp_facade.js';
import { EXP_MALL, EXP_TOWER_39, EXP_TOWER_45 } from '../lm/exp_data.js';
import { clipTriangle, subtractConvex } from './clip.js';

// CPU-only geometry construction shared by Worker and Node verification.
export function buildTile(tile, groundHeight=()=>2, {tier=1, landmarks=false}={}) {
  const retainedBytes=new TextEncoder().encode(JSON.stringify(tile)).byteLength;
  const layers=tile.layers||tile;
  const groups = new Map();
  const bucket = key => { if (!groups.has(key)) groups.set(key, []); return groups.get(key); };
  const tri = (out, a, b, c) => {if(tile.bbox)out.push(...clipTriangle([a,b,c],tile.bbox));else out.push(...a,...b,...c);};
  const quad = (out, a, b, c, d) => { tri(out, a, b, c); tri(out, a, c, d); };
  const collisions = [];
  const inside=(p,ring)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++)if((ring[i][1]>p[1])!==(ring[j][1]>p[1])&&p[0]<(ring[j][0]-ring[i][0])*(p[1]-ring[i][1])/(ring[j][1]-ring[i][1])+ring[i][0])yes=!yes;return yes;};
  const distance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t);};
  const buildings=(layers.buildings||[]).filter(b=>{const p=b.footprint||b.p,c=p.reduce((a,v)=>[a[0]+v[0]/p.length,a[1]+v[1]/p.length],[0,0]);return !landmarks||![['expmall',EXP_MALL],['exptowers',EXP_TOWER_39],['exptowers',EXP_TOWER_45]].some(([name,r])=>(landmarks===true||landmarks.includes(name))&&inside(c,r));}).map((b,index)=>{
    b={...b,id:b.id??index};
    if(Number.isInteger(b.frontEdge))return b;
    const p=b.footprint||b.p;let best=Infinity,frontEdge=0,street='';
    for(let i=0;i<p.length;i++){const c=p[(i+1)%p.length],mid=[(p[i][0]+c[0])/2,(p[i][1]+c[1])/2];for(const r of layers.roads||[]){const pts=r.pts||r.points;for(let j=1;j<pts.length;j++){const d=distance(mid,pts[j-1],pts[j]);if(d<best){best=d;frontEdge=i;street=r.name||'';}}}}
    return {...b,frontEdge,street};
  });
  // Position-only variants remain identical when a neighbour arrives/leaves a seam.
  const definitions=new Map(selectExpFacades(buildings,{tier:Math.max(1,tier),stable:true}).map(d=>[d.id,d]));
  const facadePositions=[],facadeUV=[],facadeModules=[];
  const facadeTri=(a,b,c,module)=>{const points=tile.bbox?clipTriangle([a,b,c],tile.bbox):[...a,...b,...c];for(let i=0;i<points.length;i+=5){facadePositions.push(...points.slice(i,i+3));facadeUV.push(...points.slice(i+3,i+5));facadeModules.push(module);}};
  const facadeQuad=(a,b,c,d,module)=>{facadeTri(a,b,c,module);facadeTri(a,c,d,module);};
  for (const b of buildings) {
    const p=b.footprint||b.p;
    if (!Array.isArray(p) || p.length<3 || p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))) throw Error('Invalid footprint');
    const y=b.y ?? groundHeight(p[0][0],p[0][1]), h=b.height ?? 9;
    if (![y,h].every(Number.isFinite) || h<=0) throw Error('Invalid building height');
    const definition=definitions.get(b.id),holes=b.holes||[],rings=[p,...holes];
    const out=bucket('building');
    const splitWalls=definition.quads.length*4+definition.roof.triangles<=definition.budget;
    for(const q of definition.quads){const a=q.from,c=q.to,w=Math.hypot(c[0]-a[0],c[1]-a[1])/q.bayWidth,split=Math.min(h,h/definition.floors);
      const wall=(lo,hi,module)=>facadeQuad([a[0],y+lo,a[1],0,lo/split],[a[0],y+hi,a[1],0,hi/split],[c[0],y+hi,c[1],w,hi/split],[c[0],y+lo,c[1],w,lo/split],module);
      if(splitWalls){wall(0,split,q.ground);if(split<h)wall(split,h,q.upper);}else wall(0,h,q.upper);
    }
    const all=rings.flat();
    const roofs=b.roofTriangles || ShapeUtils.triangulateShape(p.map(v=>new Vector2(...v)),holes.map(r=>r.map(v=>new Vector2(...v))));
    for(const t of roofs) {
      if(t.length!==3||t.some(i=>!Number.isInteger(i)||!all[i])) throw Error('Invalid roof triangle');
      const [a,c,d]=t.map(i=>all[i]);
      const ordered=(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0])>0?[a,d,c]:[a,c,d];
      tri(out,...ordered.map(v=>[v[0],y+h,v[1]]));
    }
    // Recessed balcony slabs stay within the footprint and cannot intrude on asphalt.
    let detailBudget=definition.budget-roofs.length-definition.quads.length*(splitWalls?4:2);
    for(const detail of definition.details){
      if(detailBudget<12)break;
      const a=detail.from,c=detail.to,dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz)||1;
      const signed=p.reduce((sum,v,i)=>{const w=p[(i+1)%p.length];return sum+v[0]*w[1]-w[0]*v[1];},0),sign=signed>0?1:-1;
      const nx=-dz/len*detail.depth*sign,nz=dx/len*detail.depth*sign;
      const ring=[a,c,[c[0]+nx,c[1]+nz],[a[0]+nx,a[1]+nz]];
      if(ring.slice(2).some(v=>!inside(v,p)||holes.some(hole=>inside(v,hole))))continue;
      detailBudget-=12;
      const low=ring.map(v=>[v[0],y+detail.y0,v[1]]),high=ring.map(v=>[v[0],y+detail.y1,v[1]]);
      quad(out,...high);quad(out,...low.slice().reverse());for(let i=0;i<4;i++){const j=(i+1)%4;quad(out,low[i],low[j],high[j],high[i]);}
    }
    collisions.push({ id:b.id,footprint:p, holes,y, height:h });
  }
  const roadMasks=[];
  for(const road of layers.roads||[]){
    if(road.bridge||road.layer>0||road.layer<0)continue;
    const pts=road.pts||road.points,hw=(road.w||road.width)/2;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;
      const nx=-dz/len*hw,nz=dx/len*hw;
      const p=[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]];
      roadMasks.push({id:road.id,p,bbox:[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))]});
    }
  }
  const sidewalkQuad=(id,a,b,c,d)=>{
    let pieces=[[a,b,c],[a,c,d]];
    const minX=Math.min(a[0],b[0],c[0],d[0]),maxX=Math.max(a[0],b[0],c[0],d[0]),minZ=Math.min(a[2],b[2],c[2],d[2]),maxZ=Math.max(a[2],b[2],c[2],d[2]);
    for(const m of roadMasks){
      if(m.id===id||m.bbox[0]>maxX||m.bbox[2]<minX||m.bbox[1]>maxZ||m.bbox[3]<minZ)continue;
      pieces=pieces.flatMap(p=>subtractConvex(p,m.p));
    }
    for(const p of pieces)for(let i=1;i<p.length-1;i++)tri(bucket('sidewalk'),p[0],p[i],p[i+1]);
  };
  for(const side of layers.sidewalks||[]) {
    const road=(layers.roads||[]).find(r=>r.id===side.roadId);
    if(road?.bridge||road?.layer>0)continue;
    if(!side.pts?.length||![side.inner,side.outer,side.rise].every(Number.isFinite))throw Error('Invalid sidewalk');
    for(let i=1;i<side.pts.length;i++) {
      const a=side.pts[i-1],b=side.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;
      const point=(p,offset,dy)=>[p[0]-dz/len*offset*side.side,groundHeight(...p)+.11+dy,p[1]+dx/len*offset*side.side];
      sidewalkQuad(side.roadId,point(a,side.inner,side.rise),point(b,side.inner,side.rise),point(b,side.outer,side.rise),point(a,side.outer,side.rise));
      sidewalkQuad(side.roadId,point(a,side.inner,0),point(b,side.inner,0),point(b,side.inner,side.rise),point(a,side.inner,side.rise));
    }
  }
  for(const road of layers.roads || []) {
    const r={...road,points:road.points||road.pts,width:road.width||road.w};
    if(r.bridge||r.layer>0)continue;
    if(!Array.isArray(r.points)||!Number.isFinite(r.width)||r.width<=0) throw Error('Invalid road');
    for(let i=1;i<r.points.length;i++) {
      const a=r.points[i-1],b=r.points[i];
      if(!a.every(Number.isFinite)||!b.every(Number.isFinite)) throw Error('Invalid road coordinate');
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz); if(!len)continue;
      const nx=-dz/len*r.width/2,nz=dx/len*r.width/2;
      const point=(p,s)=>[p[0]+nx*s,r.y??groundHeight(p[0],p[1])+.11,p[1]+nz*s];
      quad(bucket('road'),point(a,1),point(b,1),point(b,-1),point(a,-1));
    }
  }
  const instances=[];
  for(const kind of ['trees','props']) {
    const matrices=[];
    for(const p of layers[kind] || []) {
      const x=p.x??p.at?.[0],z=p.z??p.at?.[1],y=p.y??groundHeight(x,z),scale=p.scale??1;
      if(tile.bbox&&(x<tile.bbox[0]||x>=tile.bbox[2]||z<tile.bbox[1]||z>=tile.bbox[3]))continue;
      if(![x,y,z,scale].every(Number.isFinite)||scale<=0)throw Error('Invalid seed');
      if((layers.roads||[]).some(r=>{if(r.bridge||r.layer>0)return false;const pts=r.pts||r.points;return pts.slice(1).some((b,i)=>distance([x,z],pts[i],b)<(r.w||r.width)/2+(p.radius||0));}))continue;
      matrices.push(scale,0,0,0,0,scale,0,0,0,0,scale,0,x,y,z,1);
    }
    if(matrices.length) instances.push({kind,matrices:new Float32Array(matrices)});
  }
  const meshes=[...groups].map(([material,p])=>{
    const positions=new Float32Array(p),normals=new Float32Array(p.length);
    for(let i=0;i<p.length;i+=9){
      const ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,length=Math.hypot(nx,ny,nz)||1;
      for(let j=0;j<9;j+=3){normals[i+j]=nx/length;normals[i+j+1]=ny/length;normals[i+j+2]=nz/length;}
    }
    return {material,positions,normals};
  });
  if(facadePositions.length){const positions=new Float32Array(facadePositions),normals=new Float32Array(positions.length);for(let i=0;i<positions.length;i+=9){const ux=positions[i+3]-positions[i],uy=positions[i+4]-positions[i+1],uz=positions[i+5]-positions[i+2],vx=positions[i+6]-positions[i],vy=positions[i+7]-positions[i+1],vz=positions[i+8]-positions[i+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz)||1;for(let j=0;j<9;j+=3){normals[i+j]=nx/len;normals[i+j+1]=ny/len;normals[i+j+2]=nz/len;}}meshes.push({material:'facade',positions,normals,uv:new Float32Array(facadeUV),modules:new Float32Array(facadeModules)});}
  let bytes=retainedBytes,triangles=0;
  for(const m of meshes) { bytes+=m.positions.byteLength*2+(m.uv?.byteLength||0)+(m.modules?.byteLength||0); triangles+=m.positions.length/9; } // position + generated normals
  for(const i of instances) { bytes+=i.matrices.byteLength+2048; triangles+=12*i.matrices.length/16; }
  // Retained registration data and structured-clone overhead receive an explicit reserve.
  bytes += retainedBytes * 3;
  return {id:tile.id,bbox:tile.bbox,meshes,instances,collisions,layers,bytes,triangles};
}
