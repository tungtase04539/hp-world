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

// The kit captain has painted vertex colours and no mouth joint. A small expression on
// his existing face follows its bind coordinates through the same eleven-bone skin.
export function captainExpression(rig){
  const material=rig.mesh.material.clone(),amount={value:0};
  const old=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);shader.uniforms.captainSmile=amount;
    shader.vertexShader='varying vec3 captainBind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncaptainBind=position;');
    shader.fragmentShader='varying vec3 captainBind; uniform float captainSmile;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float x=captainBind.x/.027;
      float lip=1.548+.012*captainSmile*x*x;
      float w=(1.-smoothstep(.72,1.,abs(x)))*smoothstep(.054,.073,captainBind.z);
      float crease=1.-smoothstep(.0012,.0035,abs(captainBind.y-lip));
      diffuseColor.rgb*=1.-.71*crease*w;
    `);
  };
  material.customProgramCacheKey=()=>'hen_captain_expression';rig.mesh.material=material;
  return smile=>{amount.value=smile;};
}

// The NPC's twenty-four-joint skeleton ends at the wrist. Apply the live N1
// cylindrical grip to the right fingers only, around Hến's receiving hand.
export function motherGrip(model,palmNormal){
  const parts=[];
  const curl=palmNormal?.clone().setY(0).normalize()??new T.Vector3(0,0,1);
  const knuckle=palmNormal ? .088 : .070,radius=palmNormal ? .034 : .026;
  model.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const g=m.geometry,hand=m.skeleton.bones.findIndex(b=>b.name==='RightHand');
    if(hand<0)return;
    const {position,skinIndex,skinWeight}=g.attributes;
    const into=m.skeleton.boneInverses[hand].clone().multiply(m.bindMatrix),out=into.clone().invert();
    const scale=m.skeleton.bones[hand].getWorldScale(new T.Vector3()).y,delta=new Float32Array(position.count*3);
    const p=new T.Vector3(),local=new T.Vector3();
    for(let i=0;i<position.count;i++){
      let weight=0;
      for(let k=0;k<4;k++)if(skinIndex.getComponent(i,k)===hand)weight+=skinWeight.getComponent(i,k);
      if(weight<.5)continue;
      local.copy(p.fromBufferAttribute(position,i)).applyMatrix4(into);
      const length=local.y*scale;
      if(length<=knuckle)continue;
      const angle=Math.min(3,(length-knuckle)/radius);
      // The Meshy palm is oblique in wrist space. Rotate the finger pad and
      // its back around the knuckle together to preserve the finger thickness.
      const r=radius-(palmNormal?local.dot(curl)*scale:0);
      local.y=(knuckle+r*Math.sin(angle))/scale;
      local.addScaledVector(curl,r*(1-Math.cos(angle))/scale);
      local.applyMatrix4(out).sub(p).multiplyScalar(weight).toArray(delta,i*3);
    }
    if(!delta.some(n=>n!==0))return;
    g.morphTargetsRelative=true;
    const morphs=g.morphAttributes.position??=[];
    const index=morphs.push(new T.Float32BufferAttribute(delta,3))-1;
    m.updateMorphTargets();parts.push([m,index]);
  });
  if(!parts.length)throw Error('Mother has no movable right fingers');
  return amount=>{for(const [m,i] of parts)m.morphTargetInfluences[i]=amount;};
}
