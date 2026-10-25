import * as THREE from 'three';

// Existing far bridges/port cranes share an untextured Lambert model. Bake their
// material colors and world transforms into one draw without changing geometry.
export function mergeHorizonSilhouettes(objects) {
  const position=[],normal=[],color=[],remainder=[];
  const v=new THREE.Vector3(),n=new THREE.Vector3(),nm=new THREE.Matrix3();
  let count=0;
  for(const o of objects){
    const m=o.material,g=o.geometry;
    if(!o.isMesh||Array.isArray(m)||!m?.isMeshLambertMaterial||m.map||m.transparent){remainder.push(o);continue;}
    o.updateMatrixWorld(true);nm.getNormalMatrix(o.matrixWorld);
    if(!g.attributes.normal)g.computeVertexNormals();
    const p=g.attributes.position,no=g.attributes.normal,ix=g.index;
    for(let j=0;j<(ix?.count??p.count);j++){
      const i=ix?ix.getX(j):j;v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);n.fromBufferAttribute(no,i).applyMatrix3(nm).normalize();
      position.push(v.x,v.y,v.z);normal.push(n.x,n.y,n.z);color.push(m.color.r,m.color.g,m.color.b);
    }
    count++;
  }
  if(!count)return {mesh:null,remainder,count};
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,3));geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true}));mesh.name='horizon_bridges_ports';mesh.updateMatrixWorld(true);
  return {mesh,remainder,count};
}
