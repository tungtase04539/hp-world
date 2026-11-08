// Project-owned offline AO accelerator. No renderer, clock, random source or dependencies.
const vector = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const freeze = value => {
 if (value && typeof value === 'object') { for (const v of Object.values(value)) freeze(v); Object.freeze(value); }
 return value;
};

/** Stable median centroid splits, X/Y/Z priority on equal extents, input-index ties.
 * Degenerate triangles keep their IDs but never intersect. The returned tree owns
 * its coordinates and is deeply immutable; callers' arrays are never frozen.
 */
export function buildAOBVH(triangles) {
 if (!Array.isArray(triangles) || triangles.length > 65536) throw Error('AO triangle capacity');
 const owned = triangles.map(t => {
  if (!Array.isArray(t) || t.length !== 3 || !t.every(vector)) throw Error('Invalid AO triangle');
  return t.map(p => p.map(x => x === 0 ? 0 : x));
 });
 const boxes = owned.map(t => ({
  min: [0,1,2].map(i => Math.min(t[0][i],t[1][i],t[2][i])),
  max: [0,1,2].map(i => Math.max(t[0][i],t[1][i],t[2][i])),
  centre: [0,1,2].map(i => t[0][i]/3+t[1][i]/3+t[2][i]/3),
 }));
 const nodes = [], indices = [];
 function split(ids) {
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  const lo = [...min], hi = [...max];
  for (const id of ids) for (let k=0;k<3;k++) {
   min[k]=Math.min(min[k],boxes[id].min[k]); max[k]=Math.max(max[k],boxes[id].max[k]);
   lo[k]=Math.min(lo[k],boxes[id].centre[k]); hi[k]=Math.max(hi[k],boxes[id].centre[k]);
  }
  const index=nodes.length, node={min,max}; nodes.push(node);
  if (ids.length<=4) { node.start=indices.length; node.count=ids.length; indices.push(...ids); }
  else {
   let axis=0; for(let k=1;k<3;k++) if(hi[k]-lo[k]>hi[axis]-lo[axis]) axis=k;
   ids.sort((a,b)=>boxes[a].centre[axis]-boxes[b].centre[axis]||a-b);
   const half=Math.floor(ids.length/2); node.left=split(ids.slice(0,half)); node.right=split(ids.slice(half));
  }
  return index;
 }
 const root=owned.length?split(owned.map((_,i)=>i)):-1;
 return freeze({triangles:owned,nodes,indices,root});
}

function slab(node,o,d,epsilon,maxDistance) {
 let near=epsilon, far=maxDistance;
 for(let k=0;k<3;k++) {
  // Includes -0. An origin on a slab is inside; never multiply zero by Infinity.
  if(d[k]===0) { if(o[k]<node.min[k]||o[k]>node.max[k]) return false; continue; }
  let a=(node.min[k]-o[k])/d[k], b=(node.max[k]-o[k])/d[k];
  if(a>b) [a,b]=[b,a]; near=Math.max(near,a); far=Math.min(far,b);
  if(near>far) return false;
 }
 return true;
}

// Dominant-axis shear, with identical arithmetic on shared edges. Both windings
// accept zero edge functions. Coplanar/zero-area triangles have determinant zero.
function triangleHit(t,o,d,kz,kx,ky,epsilon,maxDistance) {
 const sx=d[kx]/d[kz], sy=d[ky]/d[kz], sz=1/d[kz];
 const az=t[0][kz]-o[kz], bz=t[1][kz]-o[kz], cz=t[2][kz]-o[kz];
 const ax=t[0][kx]-o[kx]-sx*az, ay=t[0][ky]-o[ky]-sy*az;
 const bx=t[1][kx]-o[kx]-sx*bz, by=t[1][ky]-o[ky]-sy*bz;
 const cx=t[2][kx]-o[kx]-sx*cz, cy=t[2][ky]-o[ky]-sy*cz;
 const a=bx*cy-by*cx, b=cx*ay-cy*ax, c=ax*by-ay*bx;
 if((a<0||b<0||c<0)&&(a>0||b>0||c>0)) return null;
 const det=a+b+c; if(det===0) return null;
 const distance=(a*(az*sz)+b*(bz*sz)+c*(cz*sz))/det;
 return Number.isFinite(distance)&&distance>=epsilon&&distance<=maxDistance?distance:null;
}

/** Nearest two-sided hit in the CLOSED interval [epsilonM,maxDistanceM].
 * Direction is normalized, so distances are metres. Equal distances choose the
 * smallest original triangle ID. Invalid rays throw rather than produce NaNs.
 */
export function traceAORay(bvh,{origin,direction,maxDistanceM,epsilonM}) {
 if(!vector(origin)||!vector(direction)||!Number.isFinite(maxDistanceM)||
  !Number.isFinite(epsilonM)||epsilonM<=0||maxDistanceM<epsilonM) throw Error('Invalid AO ray');
 const length=Math.sqrt(direction[0]*direction[0]+direction[1]*direction[1]+direction[2]*direction[2]);
 if(!(length>0)||!Number.isFinite(length)) throw Error('Invalid AO direction');
 const d=direction.map(x=>x/length), o=origin;
 let kz=0; for(let k=1;k<3;k++) if(Math.abs(d[k])>Math.abs(d[kz])) kz=k;
 let kx=(kz+1)%3, ky=(kx+1)%3; if(d[kz]<0) [kx,ky]=[ky,kx];
 const stack=bvh.root<0?[]:[bvh.root]; let nearest=maxDistanceM, triangleId=-1;
 while(stack.length) {
  const node=bvh.nodes[stack.pop()]; if(!slab(node,o,d,epsilonM,nearest)) continue;
  if(node.count!==undefined) for(let i=node.start;i<node.start+node.count;i++) {
   const id=bvh.indices[i], distance=triangleHit(bvh.triangles[id],o,d,kz,kx,ky,epsilonM,nearest);
   if(distance!==null&&(triangleId<0||distance<nearest||distance===nearest&&id<triangleId)) {
    nearest=distance; triangleId=id;
   }
  }
  else { stack.push(node.right,node.left); }
 }
 return triangleId<0?null:{distance:nearest,triangleId};
}
