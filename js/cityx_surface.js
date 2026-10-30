// Sample the decoded walking meshes once while a tile builds. Bucket only the
// query points, not the triangles: temporary memory scales with lamp count.
// Yield between triangle batches so this remains inside the loader's pump.
export function* cityxWalkingLevels(meshes,points,fallback=2){
  const levels=new Float32Array(points.length).fill(-Infinity),buckets=new Map(),cell=24;
  if(!points.length)return {levels,matched:0};
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],key=`${Math.floor(x/cell)},${Math.floor(z/cell)}`;
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);
  }
  let triangles=0;
  for(const kind of ['ground','roads','roadsBand','sidewalk','sidewalkBand']){
    const mesh=meshes[kind];if(!mesh)continue;
    const p=mesh.position.array,index=mesh.index?.array,count=index?index.length:p.length/3;
    for(let i=0;i+2<count;i+=3){
      if(++triangles%512===0)yield;
      const a=(index?index[i]:i)*3,b=(index?index[i+1]:i+1)*3,c=(index?index[i+2]:i+2)*3;
      const ax=p[a],az=p[a+2],bx=p[b],bz=p[b+2],cx=p[c],cz=p[c+2];
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(det)<1e-8)continue; // vertical kerb faces have no walkable area
      const x0=Math.floor(Math.min(ax,bx,cx)/cell),x1=Math.floor(Math.max(ax,bx,cx)/cell);
      const z0=Math.floor(Math.min(az,bz,cz)/cell),z1=Math.floor(Math.max(az,bz,cz)/cell);
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        for(const q of buckets.get(`${x},${z}`)||[]){
          const [px,pz]=points[q],u=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/det;
          const v=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/det,w=1-u-v;
          if(u>=-1e-5&&v>=-1e-5&&w>=-1e-5)levels[q]=Math.max(levels[q],u*p[a+1]+v*p[b+1]+w*p[c+1]);
        }
      }
    }
  }
  let matched=0;
  for(let i=0;i<levels.length;i++){if(Number.isFinite(levels[i]))matched++;else levels[i]=fallback;}
  return {levels,matched};
}
