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
export function bodyIntersection(mother,child,toChild){
  const a=skin(mother,toChild),b=skin(child,toChild.clone().negate());
  return ()=>{
    const left=a.sample(),right=b.sample();
    if(left+right<=0)return false;
    const nearA=a.beyond(-right),nearB=b.beyond(-left);
    return nearA.some(m=>nearB.some(h=>m.box.intersectsBox(h.box)&&
      (edgeCrosses(m.vertices,h.vertices)||edgeCrosses(h.vertices,m.vertices))));
  };
}
