import * as THREE from 'three';

// Original small props, owned by the story scene and disposed with its UI.
export function createStory2Props(ctx) {
  const root=new THREE.Group();root.name='story2_props';ctx.scene.add(root);
  const materials=[new THREE.MeshStandardMaterial({color:0xf3e8cb,roughness:.85}),new THREE.MeshStandardMaterial({color:0x5c743d,roughness:1}),new THREE.MeshStandardMaterial({color:0xbd526b,roughness:.9})];
  const geometries=[];
  function mesh(g,m,x,y,z){geometries.push(g);const o=new THREE.Mesh(g,materials[m]);o.position.set(x,y,z);root.add(o);return o;}
  let flower=false,plate=null;
  return {
    showFlower(){if(flower)return;flower=true;const x=-13.1,z=107.6,y=ctx.surfaceY(x,z)+.06;const stem=mesh(new THREE.CylinderGeometry(.012,.018,.7,5),1,x,y,z);stem.rotation.z=Math.PI/2;for(let i=0;i<5;i++){const p=mesh(new THREE.SphereGeometry(.065,6,4),2,x+.28+Math.cos(i*1.26)*.08,y+.03,z+Math.sin(i*1.26)*.08);p.scale.y=.3;}},
    coverMeal(){if(plate)return;const x=17.6,z=68.57,y=ctx.surfaceY(x,z)+.62;plate=mesh(new THREE.CylinderGeometry(.17,.12,.035,18),0,x,y,z);},
    uncoverMeal(){if(plate)plate.visible=false;},
    destroy(){ctx.scene.remove(root);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();},
  };
}
