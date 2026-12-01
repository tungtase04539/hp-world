// Texture-space expressions on the authored faces. The head axes below follow
// the same skinned vertices through a bow. All landmark distances are metres.
import * as T from 'three';
const rigs=new WeakMap();
const landmarks={hen:[.000,.116,.061,.032],me:[-.005,.125,.063,.031],be_gai:[0,.098,.031,.036]};
const declarations=`
varying vec3 facePoint;
uniform vec4 faceMarks;
uniform float speechOpening;
uniform vec4 expression; // closed lids, smile, tears, time
float eyelid() {
  vec2 eye=vec2((abs(facePoint.x-faceMarks.x)-faceMarks.w)/.018,(facePoint.y-faceMarks.y)/.009);
  return (1.-smoothstep(.82,1.17,length(eye)))*smoothstep(.055,.074,facePoint.z)*expression.x;
}
vec2 faceUV(vec2 uv) {
  vec2 p=facePoint.xy-vec2(faceMarks.x,0.);
  float mouth=(1.-smoothstep(.030,.046,abs(p.x)))*(1.-smoothstep(.011,.023,abs(p.y-faceMarks.z)));
  float yShift=mouth*smoothstep(.003,.027,abs(p.x))*(-.006*expression.y+.009*expression.z);
  float front=smoothstep(.045,.065,facePoint.z);
  vec2 dx=dFdx(facePoint.xy),dy=dFdy(facePoint.xy);
  float det=dx.x*dy.y-dy.x*dx.y;
  if(abs(det)<1.e-10)return uv;
  vec2 dv=(dFdy(uv)*dx.x-dFdx(uv)*dy.x)/det;
  return uv+clamp(dv*yShift*front,vec2(-.019),vec2(.019));
}`;
const highlights=`
  vec2 fp=facePoint.xy-vec2(faceMarks.x,0.);
  float frontMask=smoothstep(.045,.072,facePoint.z);
  vec2 lip=vec2(fp.x/.033,(fp.y-faceMarks.z-.003-3.*fp.x*fp.x)/(.001+.008*speechOpening));
  outgoingLight*=1.-.78*frontMask*speechOpening*(1.-smoothstep(.62,1.,length(lip)));
  float ex=abs(fp.x)-faceMarks.w;
  float lid=(1.-smoothstep(.011,.018,abs(ex)))*(1.-smoothstep(.0003,.0014,abs(fp.y-faceMarks.y+.0025-10.*ex*ex)));
  outgoingLight*=1.-.69*lid*eyelid();
  float side=step(0.,fp.x);
  float down=faceMarks.y-.008-fp.y;
  float travel=expression.z*(.020+side*.022+.009*sin(expression.w*1.3+side*2.8));
  float lineX=faceMarks.w+.002+.006*sin(34.*max(0.,down))-max(0.,down)*.06;
  float thin=(1.-smoothstep(.0002,.0014,abs(abs(fp.x)-lineX)))*smoothstep(0.,.006,down)*(1.-smoothstep(travel-.004,travel+.001,down));
  float drop=1.-smoothstep(.0007,.0021,length(vec2(abs(fp.x)-lineX,(down-travel)*.72)));
  outgoingLight+=vec3(.57,.72,.84)*frontMask*expression.z*(.11*thin+.26*drop)*(.55+.45*side);
`;
export function expression(a,id,m,time,points=landmarks[id]){
  if(!points)return;
  if(!rigs.has(a)){
    const uni={value:new T.Vector4()},opening={value:0},marks={value:new T.Vector4(...points)};
    const head=a.head,world=b=>b.getWorldPosition(new T.Vector3()),o=world(head);
    const up=world(head.getObjectByName('head_end')).sub(o).normalize();
    const face=world(head.getObjectByName('headfront')).sub(o).projectOnPlane(up).normalize();
    const right=up.clone().cross(face).normalize(),p=new T.Vector3();
    a.group.traverse(mesh=>{
      if(!mesh.isSkinnedMesh)return;
      const g=mesh.geometry,n=g.attributes.position.count,coords=new Float32Array(n*3);
      for(let i=0;i<n;i++){mesh.getVertexPosition(i,p);mesh.localToWorld(p).sub(o);
        coords.set([p.dot(right),p.dot(up),p.dot(face)],3*i);}
      g.setAttribute('filmFace',new T.BufferAttribute(coords,3));
      for(const mat of [mesh.material].flat()){
        if(mat.userData.onlyLampFace)continue;
        mat.userData.onlyLampFace=true;
        const before=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
        mat.customProgramCacheKey=()=>cache+'-only-lamp-expression';
        mat.onBeforeCompile=function(shader,renderer){
          before.call(this,shader,renderer);
          shader.uniforms.expression=uni;shader.uniforms.faceMarks=marks;shader.uniforms.speechOpening=opening;
          shader.vertexShader='attribute vec3 filmFace; varying vec3 facePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacePoint=filmFace;');
          // actorMaterial expands its LOD-clamped texture chunks before this hook.
          shader.fragmentShader=declarations+'\n'+shader.fragmentShader
            .replace(/(actorTextureGrad\(\s*(?:map|emissiveMap),\s*)(vMapUv|vEmissiveMapUv)(\s*\))/g,'$1faceUV($2)$3')
            .replace('#include <alphamap_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.356,.272),eyelid());\n#include <alphamap_fragment>')
            .replace('#include <lights_physical_fragment>','totalEmissiveRadiance=mix(totalEmissiveRadiance,emissive*vec3(.53,.356,.272),eyelid());\n#include <lights_physical_fragment>')
            .replace('#include <opaque_fragment>',highlights+'\n#include <opaque_fragment>');
        };mat.needsUpdate=true;
      }
    });
    rigs.set(a,{uni,opening});
  }
  const {uni,opening}=rigs.get(a);uni.value.set(m.blink??0,m.smile??0,m.sob??0,time);opening.value=m.voice??0;
}
