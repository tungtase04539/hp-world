import * as T from 'three';

// A local jaw pose on the supplied character. The 24-joint body has a baked
// lip line and no facial targets. Coordinates here are in its authored head
// space (centimetres); the face remains on its original skinned mesh and UVs.
export function jawPose(model,head) {
  const parts=[],control={value:0},p=new T.Vector3();
  model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const g=mesh.geometry,position=g.getAttribute('position'),count=position.count;
    const axis=mesh.worldToLocal(head.localToWorld(new T.Vector3(0,-1,.04)))
      .sub(mesh.worldToLocal(head.localToWorld(new T.Vector3())));
    const offsets=new Float32Array(count*3),coords=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      mesh.getVertexPosition(i,p);head.worldToLocal(mesh.localToWorld(p));
      const x=(p.x-1.20)/2.48,y=p.y-(6.06+.22*x*x);
      coords.set([x,y,p.z],i*3);
      if(Math.abs(x)>1.9||y>1||y< -6||p.z<7)continue;
      const w=(1-T.MathUtils.smoothstep(Math.abs(x),.50,1.86))*
        (1-T.MathUtils.smoothstep(y,-.95,.30))*T.MathUtils.smoothstep(y,-5.5,-1.2)*T.MathUtils.smoothstep(p.z,7,10.4);
      if(!w)continue;
      // glTF stores morphs before skinning. This bind includes a unit conversion
      // inside the skin, in addition to the visible mesh and armature transforms.
      const bind=new T.Vector3().fromBufferAttribute(position,i);
      const skinned=mesh.applyBoneTransform(i,bind.clone());
      const column=(x,y,z)=>mesh.applyBoneTransform(i,bind.clone().add(new T.Vector3(x,y,z))).sub(skinned);
      const skin=new T.Matrix4().makeBasis(column(1,0,0),column(0,1,0),column(0,0,1));
      const delta=axis.clone().applyMatrix3(new T.Matrix3().setFromMatrix4(skin).invert()).multiplyScalar(w*1.35);
      const shifted=mesh.localToWorld(mesh.applyBoneTransform(i,bind.clone().add(delta)));
      if(shifted.distanceTo(mesh.localToWorld(skinned))>.015)throw Error('Jaw displacement exceeded 15 mm');
      offsets.set(delta.toArray(),i*3);
    }
    g.setAttribute('henLip',new T.BufferAttribute(coords,3));
    g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(offsets,3)];
    mesh.updateMorphTargets();parts.push(mesh);
    const m=mesh.material,original=m.onBeforeCompile,program=m.customProgramCacheKey();
    m.onBeforeCompile=function(shader,renderer){
      original.call(this,shader,renderer);shader.uniforms.henJaw=control;
      shader.vertexShader='attribute vec3 henLip; varying vec3 lipPoint;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nlipPoint=henLip;');
      shader.fragmentShader='varying vec3 lipPoint; uniform float henJaw;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          float span=sqrt(max(0.,1.-pow(clamp(abs(lipPoint.x)/.93,0.,1.),2.)));
          float top=.06*henJaw*span,base=-.64*henJaw*span;
          float opening=smoothstep(base-.10,base+.025,lipPoint.y)*(1.-smoothstep(top-.035,top+.095,lipPoint.y));
          opening*=span*smoothstep(9.2,10.6,lipPoint.z)*henJaw;
          outgoingLight=mix(outgoingLight,vec3(.012,.0028,.0034)+outgoingLight*vec3(.10,.036,.040),opening);
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>program+'|hen_jaw';m.needsUpdate=true;
  });
  return amount=>{control.value=amount;for(const m of parts)m.morphTargetInfluences[0]=amount;};
}
