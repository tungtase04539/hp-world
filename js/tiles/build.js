import { ShapeUtils, Vector2 } from '../../lib/three.module.js';
import { clipTriangle } from './clip.js';

// CPU-only geometry construction shared by Worker and Node verification.
export function buildTile(tile, groundHeight=()=>2) {
  const retainedBytes=new TextEncoder().encode(JSON.stringify(tile)).byteLength;
  const layers=tile.layers||tile;
  const groups = new Map();
  const bucket = key => { if (!groups.has(key)) groups.set(key, []); return groups.get(key); };
  const tri = (out, a, b, c) => {if(tile.bbox)out.push(...clipTriangle([a,b,c],tile.bbox));else out.push(...a,...b,...c);};
  const quad = (out, a, b, c, d) => { tri(out, a, b, c); tri(out, a, c, d); };
  const collisions = [];
  for (const b of layers.buildings || []) {
    const p=b.footprint||b.p;
    if (!Array.isArray(p) || p.length<3 || p.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))) throw Error('Invalid footprint');
    const y=b.y ?? groundHeight(p[0][0],p[0][1]), h=b.height ?? 9;
    if (![y,h].every(Number.isFinite) || h<=0) throw Error('Invalid building height');
    const out=bucket('building');
    // Walls and Earcut roofs preserve courtyard holes.
    const holes=b.holes||[],rings=[p,...holes];
    for(const ring of rings)for(let i=0;i<ring.length;i++) { const a=ring[i],c=ring[(i+1)%ring.length]; quad(out,[a[0],y,a[1]],[a[0],y+h,a[1]],[c[0],y+h,c[1]],[c[0],y,c[1]]); }
    const all=rings.flat();
    const roofs=b.roofTriangles || ShapeUtils.triangulateShape(p.map(v=>new Vector2(...v)),holes.map(r=>r.map(v=>new Vector2(...v))));
    for(const t of roofs) {
      if(t.length!==3||t.some(i=>!Number.isInteger(i)||!all[i])) throw Error('Invalid roof triangle');
      const [a,c,d]=t.map(i=>all[i]);
      const ordered=(c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0])>0?[a,d,c]:[a,c,d];
      tri(out,...ordered.map(v=>[v[0],y+h,v[1]]));
    }
    collisions.push({ id:b.id,footprint:p, holes,y, height:h });
  }
  for(const side of layers.sidewalks||[]) {
    const road=(layers.roads||[]).find(r=>r.id===side.roadId);
    if(road?.bridge||road?.layer>0)continue;
    if(!side.pts?.length||![side.inner,side.outer,side.rise].every(Number.isFinite))throw Error('Invalid sidewalk');
    for(let i=1;i<side.pts.length;i++) {
      const a=side.pts[i-1],b=side.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(!len)continue;
      const point=(p,offset,dy)=>[p[0]-dz/len*offset*side.side,groundHeight(...p)+.11+dy,p[1]+dx/len*offset*side.side];
      quad(bucket('sidewalk'),point(a,side.inner,side.rise),point(b,side.inner,side.rise),point(b,side.outer,side.rise),point(a,side.outer,side.rise));
      quad(bucket('sidewalk'),point(a,side.inner,0),point(b,side.inner,0),point(b,side.inner,side.rise),point(a,side.inner,side.rise));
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
  let bytes=retainedBytes,triangles=0;
  for(const m of meshes) { bytes+=m.positions.byteLength*2; triangles+=m.positions.length/9; } // position + generated normals
  for(const i of instances) { bytes+=i.matrices.byteLength+2048; triangles+=12*i.matrices.length/16; }
  // Retained registration data and structured-clone overhead receive an explicit reserve.
  bytes += retainedBytes * 3;
  return {id:tile.id,bbox:tile.bbox,meshes,instances,collisions,layers,bytes,triangles};
}
