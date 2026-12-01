import * as T from 'three';
import {person,restJoints} from '/js/models_kit.js';

// Wardrobe for the temporary Hến double: the live baseball cap and N1 jacket,
// with the character's round frames. All three are attached only to his body.
export function dressDouble(actor) {
  const socket=new T.Group(), cap=new T.Group(), rest=restJoints();
  const fabric=new T.MeshStandardMaterial({color:0xc82422,roughness:.93});
  person({add(geo,style) {
    if(style.gate!==2){geo.dispose();return;}
    geo.translate(-rest.head[0],-rest.head[1],-rest.head[2]);
    cap.add(new T.Mesh(geo,fabric));
  }},rest,{cap:2});
  cap.scale.set(1.33,1.03,1.38);cap.position.set(0,.165,-.013);socket.add(cap);
  const rim=new T.MeshStandardMaterial({color:0x322b29,roughness:.53,metalness:.24});
  const glasses=new T.Group();
  for(const sign of [-1,1]){
    const ring=new T.Mesh(new T.TorusGeometry(.025,.0025,7,28),rim);
    ring.position.x=sign*.031;glasses.add(ring);
    const arm=new T.Mesh(new T.BoxGeometry(.003,.004,.11),rim);
    arm.position.set(sign*.056,.007,-.054);glasses.add(arm);
  }
  const bridge=new T.Mesh(new T.BoxGeometry(.017,.005,.005),rim);
  bridge.position.y=.004;glasses.add(bridge);
  glasses.position.set(0,.121,.102);socket.add(glasses);
  actor.group.traverse(o=>{
    if(!o.isSkinnedMesh||!o.material?.map)return;
    const geometry=o.geometry.clone(), pos=geometry.getAttribute('position');
    const colors=new Float32Array(pos.count*3).fill(1),v=new T.Vector3(),joint=geometry.getAttribute('skinIndex');
    const weight=geometry.getAttribute('skinWeight');
    for(let i=0;i<pos.count;i++){
      o.getVertexPosition(i,v);o.localToWorld(v);actor.group.worldToLocal(v);
      if(v.y<.69||v.y>1.40)continue;
      let covered=1;
      for(let k=0;k<4;k++){
        const bone=o.skeleton.bones[joint.getComponent(i,k)]?.name??'';
        if(/Hand|Head|neck/i.test(bone)||/ForeArm/i.test(bone)&&v.y<1.08)covered-=weight.getComponent(i,k);
      }
      covered=Math.max(0,covered);
      colors[i*3]=1-.945*covered;colors[i*3+1]=1-.866*covered;colors[i*3+2]=1-.728*covered;
    }
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));o.geometry=geometry;
    const material=o.material.clone();material.vertexColors=true;o.material=material;
  });
  actor.group.add(socket);
  const origin=new T.Vector3(),up=new T.Vector3(),front=new T.Vector3(),right=new T.Vector3(),basis=new T.Matrix4();
  const crown=actor.group.getObjectByName('head_end'),face=actor.group.getObjectByName('headfront');
  return ()=>{
    const local=(joint,p)=>actor.group.worldToLocal(joint.getWorldPosition(p));
    local(actor.head,origin);local(crown,up).sub(origin).normalize();local(face,front).sub(origin).normalize();
    front.addScaledVector(up,-front.dot(up)).normalize();right.crossVectors(up,front).normalize();
    socket.position.copy(origin);socket.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,front));
  };
}
