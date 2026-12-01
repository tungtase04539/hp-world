// The city batches plaster, trim and columns into one mesh. Select paint by its
// authored linear RGB ratios, independent of vertex shading and shot exposure.
import * as T from 'three';

const paint={nhahat:0xefd9a0,buudien:0xf4dfa4};
const uniforms={night:{value:0},matte:{value:0}};
const swatches={};
export function prepareLandmarks(scene,clock){
  for(const [id,hex] of Object.entries(paint)){
    const mesh=scene.getObjectByName('lmp_'+id+'_stucco');
    if(!mesh?.geometry.attributes.color)throw Error('Thiếu lớp vữa '+id);
    const geo=mesh.geometry,colors=geo.attributes.color,ref=new T.Color(hex);
    const weights=new Float32Array(colors.count),values=[];
    for(let i=0;i<colors.count;i++){
      const r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
      if(r<=0||Math.abs(g/r-ref.g/ref.r)>.012||Math.abs(b/r-ref.b/ref.r)>.012)continue;
      weights[i]=1;values.push(new T.Color(r,g,b).getHex());
    }
    if(!values.length)throw Error('Thiếu màu vữa gốc '+id);
    swatches[id]={rgb:ref.getHexString(),vertices:values.length,middle:values.sort((a,b)=>a-b)[values.length>>1].toString(16)};
    geo.setAttribute('filmWall',new T.BufferAttribute(weights,1));
    const source=mesh.material,mat=source.clone();
    mat.onBeforeCompile=function(shader,renderer){
      source.onBeforeCompile.call(this,shader,renderer);
      Object.assign(shader.uniforms,{filmNight:uniforms.night,filmMatte:uniforms.matte,filmClock:{value:clock.centre},
        filmAxis:{value:new T.Vector3(clock.normal.z,0,-clock.normal.x)}});
      shader.vertexShader='attribute float filmWall; varying float painted; varying vec3 filmPoint;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npainted=filmWall; filmPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='uniform float filmNight,filmMatte; uniform vec3 filmClock,filmAxis; varying float painted; varying vec3 filmPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(filmNight>.5){
          vec3 normal=normalize(cross(dFdx(filmPoint),dFdy(filmPoint)));
          float key=max(0.,dot(normal,normalize(vec3(-.32,-.25,.91))));
          float side=.5+.5*cos(filmPoint.x*1.23+filmPoint.z*.31);
          float falloff=clamp(1.-(filmPoint.y-2.)/25.,.24,1.);
          float beam=.58+.30*key+.21*falloff*side;
          // Linear-light exposure for the ochre coat and the adjacent limewash.
          // The original bump, texture and architectural recesses stay visible.
          float textureValue=clamp(dot(diffuseColor.rgb,vec3(.24,.62,.14))/.66,.53,1.23);
          vec3 plaster=vec3(.51,.350,.158);
          vec3 trim=vec3(.62,.53,.402);
          outgoingLight=mix(trim,plaster,painted)*beam*textureValue;
          ${id==='buudien'?`
          float height=filmPoint.y-filmClock.y,along=dot(filmPoint-filmClock,filmAxis);
          float width=1.05+.095*max(0.,height+5.);
          float upright=(abs(along)-2.05)/width;
          float uplights=exp(-upright*upright-.011*(height+2.)*(height+2.));
          float dialPool=exp(-.06*(along*along+height*height));
          outgoingLight*=vec3(1.,.87,.64)*(.21+.68*uplights+.14*dialPool);`:''}
        }
        if(filmMatte>.5&&painted>.96)outgoingLight=vec3(filmMatte>1.5?8.:0.);
        #include <opaque_fragment>`);
    };
    // The tower adds its own falloff in the fragment shader. Compiling it first
    // must not put that program on the theatre during a clean-plate replay.
    mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-ep3-landmark-paint-'+id;
    mesh.material=mat;mesh.userData.filmPlaster=true;
  }
  const roof=scene.getObjectByName('lmp_nhahat_slate');
  if(!roof)throw Error('Thiếu mái đá Nhà hát');
  const slate=roof.material,roofMat=slate.clone();
  roofMat.onBeforeCompile=function(shader,renderer){
    slate.onBeforeCompile.call(this,shader,renderer);shader.uniforms.filmNight=uniforms.night;
    shader.fragmentShader='uniform float filmNight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(filmNight>.5)outgoingLight=max(outgoingLight,vec3(.033,.041,.055)*(.72+.38*max(normal.y,0.)));
      #include <opaque_fragment>`);
  };
  roofMat.customProgramCacheKey=()=>slate.customProgramCacheKey()+'-ep3-slate';roof.material=roofMat;
  return swatches;
}
export function landmarkNight(night){uniforms.night.value=Number(night);}
export function landmarkMatte(enabled){uniforms.matte.value=enabled;}
