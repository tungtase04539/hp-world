// Original small mesh: no downloaded asset and no assumption that vehicles has boats.
export function createBoatMesh(THREE) {
  const boat=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.BoxGeometry(1.65,0.35,3.3),new THREE.MeshLambertMaterial({color:0x245f63}));
  boat.add(hull);
  for(const z of [-0.8,0.2,0.8]) {
    const bench=new THREE.Mesh(new THREE.BoxGeometry(1.45,0.12,0.35),new THREE.MeshLambertMaterial({color:0xcfa76d}));
    bench.position.set(0,0.25,z);boat.add(bench);
  }
  return {object:boat,applyAccepted(state){boat.position.set(state.x,state.y,state.z);boat.rotation.y=state.yaw;},
    destroy(){boat.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});boat.removeFromParent();}};
}
