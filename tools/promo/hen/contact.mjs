import * as T from 'three';

// Exact posed triangles, including the hand morph. Only triangles reaching into
// the other person's lateral extent can intersect, so the narrow test stays small.
function skin(group,axis){
  const meshes=[];
  group.traverseVisible(m=>{
    if(!m.isSkinnedMesh)return;
    const count=m.geometry.attributes.position.count;
    meshes.push({m,points:Array.from({length:count},()=>new T.Vector3()),dots:new Float64Array(count)});
  });
  if(!meshes.length)throw Error('Missing contact surface');
  return {
    sample(){
      let max=-Infinity;
      for(const {m,points,dots} of meshes){
        for(let i=0;i<points.length;i++){
          m.getVertexPosition(i,points[i]);m.localToWorld(points[i]);
          dots[i]=points[i].dot(axis);max=Math.max(max,dots[i]);
        }
      }
      return max;
    },
    beyond(cut){
      const faces=[];
      for(const {m,points,dots} of meshes){
        const index=m.geometry.index?.array,count=index?.length??points.length;
        for(let i=0;i<count;i+=3){
          const a=index?.[i]??i,b=index?.[i+1]??i+1,c=index?.[i+2]??i+2;
          if(Math.max(dots[a],dots[b],dots[c])<cut)continue;
          const vertices=[points[a],points[b],points[c]];
          faces.push({vertices,box:new T.Box3().setFromPoints(vertices)});
        }
      }
      return faces;
    },
  };
}
const ray=new T.Ray(),hit=new T.Vector3();
function edgeCrosses(vertices,other){
  for(let i=0;i<3;i++){
    ray.origin.copy(vertices[i]);ray.direction.subVectors(vertices[(i+1)%3],ray.origin);
    if(!ray.intersectTriangle(...other,false,hit))continue;
    const distance=hit.sub(ray.origin).dot(ray.direction);
    if(distance>0&&distance<ray.direction.lengthSq())return true;
  }
  return false;
}
// A separated pair can still have thousands of triangles whose lateral
// projections overlap. Partition their posed bounding boxes before testing edges.
function boundsTree(faces){
  const box=new T.Box3();
  for(const f of faces)box.union(f.box);
  if(faces.length<=12)return {box,faces};
  const size=box.getSize(new T.Vector3());
  const axis=size.x>=size.y&&size.x>=size.z?'x':size.y>=size.z?'y':'z';
  faces.sort((a,b)=>(a.box.min[axis]+a.box.max[axis])-(b.box.min[axis]+b.box.max[axis]));
  const mid=faces.length>>1;
  return {box,left:boundsTree(faces.slice(0,mid)),right:boundsTree(faces.slice(mid))};
}
function crossesTree(face,node){
  if(!face.box.intersectsBox(node.box))return false;
  if(node.faces)return node.faces.some(f=>face.box.intersectsBox(f.box)&&
    (edgeCrosses(face.vertices,f.vertices)||edgeCrosses(f.vertices,face.vertices)));
  return crossesTree(face,node.left)||crossesTree(face,node.right);
}
export function bodyIntersection(mother,child,toChild){
  const a=skin(mother,toChild),b=skin(child,toChild.clone().negate());
  return ()=>{
    const left=a.sample(),right=b.sample();
    if(left+right<=0)return false;
    const nearA=a.beyond(-right),nearB=b.beyond(-left);
    const tree=boundsTree(nearB);
    return nearA.some(face=>crossesTree(face,tree));
  };
}

// Measure the closest posed vertex to an opposing hand triangle, in metres.
// The result bounds the skin gap from above, including contact inside a face.
export function handClearance(first,boneA,second,boneB){
  function patch(group,name){
    const verts=[],faces=[];
    group.traverse(m=>{
      if(!m.isSkinnedMesh)return;
      const {position,skinIndex,skinWeight}=m.geometry.attributes,j=m.skeleton.bones.findIndex(b=>b.name===name);
      if(j<0)return;
      const points=new Map();
      for(let i=0;i<position.count;i++){
        let weight=0;for(let k=0;k<4;k++)if(skinIndex.getComponent(i,k)===j)weight+=skinWeight.getComponent(i,k);
        if(weight<.5)continue;
        const p=new T.Vector3();points.set(i,p);verts.push({m,i,p});
      }
      const ix=m.geometry.index;
      for(let t=0;t<(ix?.count??position.count);t+=3){
        const a=points.get(ix?ix.getX(t):t),b=points.get(ix?ix.getX(t+1):t+1),c=points.get(ix?ix.getX(t+2):t+2);
        if(a&&b&&c)faces.push(new T.Triangle(a,b,c));
      }
    });
    if(!faces.length)throw Error('Missing hand triangles for '+name);
    return {verts,faces};
  }
  const a=patch(first,boneA),b=patch(second,boneB),nearest=new T.Vector3();
  function sample({verts}){
    for(const {m,i,p} of verts)m.localToWorld(m.getVertexPosition(i,p));
    verts.sort((l,r)=>l.p.x-r.p.x);
  }
  function distance(verts,faces,best){
    for(const tri of faces){
      const {a,b,c}=tri,minX=Math.min(a.x,b.x,c.x)-best,maxX=Math.max(a.x,b.x,c.x)+best;
      const minY=Math.min(a.y,b.y,c.y)-best,maxY=Math.max(a.y,b.y,c.y)+best;
      const minZ=Math.min(a.z,b.z,c.z)-best,maxZ=Math.max(a.z,b.z,c.z)+best;
      let lo=0,hi=verts.length;
      while(lo<hi){const mid=(lo+hi)>>>1;if(verts[mid].p.x<minX)lo=mid+1;else hi=mid;}
      for(let i=lo;i<verts.length&&verts[i].p.x<=maxX;i++){
        const {p}=verts[i];if(p.y<minY||p.y>maxY||p.z<minZ||p.z>maxZ)continue;
        best=Math.min(best,tri.closestPointToPoint(p,nearest).distanceTo(p));
      }
    }
    return best;
  }
  return ()=>{
    sample(a);sample(b);
    const upper=a.verts[0].p.distanceTo(b.verts[0].p);
    return distance(a.verts,b.faces,distance(b.verts,a.faces,upper));
  };
}
