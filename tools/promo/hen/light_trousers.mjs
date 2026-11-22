// The seated double uses articulated game legs. Hến's photographed jacket covers
// the waist. His shoes and both stool contacts are measured after bending the knees.
import * as T from 'three';
import {castLoader} from '/js/cast/skin.js';
import {loadPlayer} from './meshy.mjs';
import {floor,seatHeight} from './light_set.mjs';
export async function seatedLegs(){
  const file='npc4_P15_l0_f0.glb',height=1.68;
  const a=await loadPlayer('hen-seat',{name:'trang-phuc',height},{file,url:'/assets/'+file,animation:'Idle'},castLoader(window.__hp.renderer));
  const vec=new T.Vector3(),points=[];
  a.group.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const g=mesh.geometry=mesh.geometry.clone(),{position,skinIndex,skinWeight}=g.attributes,attrs=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++){
      mesh.getVertexPosition(i,vec);a.group.worldToLocal(mesh.localToWorld(vec));
      let legs=0;
      for(let j=0;j<4;j++)if(/Hips|Leg|Foot|Toe/i.test(mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name))legs+=skinWeight.getComponent(i,j);
      attrs[2*i]=vec.y;attrs[2*i+1]=legs;
    }
    g.setAttribute('filmTrousers',new T.BufferAttribute(attrs,2));
    const mat=mesh.material,prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.onBeforeCompile=function(s,r){
      prior.call(this,s,r);
      s.vertexShader='attribute vec2 filmTrousers; varying vec2 trouserPoint;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntrouserPoint=filmTrousers;');
      s.fragmentShader='varying vec2 trouserPoint;\n'+s.fragmentShader
        .replace('#include <alphamap_fragment>',`
          if(trouserPoint.x>.91 || trouserPoint.y<.48)discard;
          vec3 cotton=vec3(.031,.026,.025)*(.72+dot(diffuseColor.rgb,vec3(.24,.67,.09)));
          vec3 canvas=vec3(.58,.53,.42)*(.62+2.2*dot(diffuseColor.rgb,vec3(.24,.67,.09)));
          diffuseColor.rgb=mix(canvas,cotton,smoothstep(.11,.15,trouserPoint.x));
          #include <alphamap_fragment>`);
    };
    mat.customProgramCacheKey=()=>key+'-hen-seat-trousers';mat.needsUpdate=true;
  });
  a.group.userData.lightCast=true;
  return {group:a.group,foot:points,pose(x,z,yaw,sit){
    const g=a.group,y=floor(x,z);g.position.set(x,y,z);g.rotation.y=yaw;g.updateMatrixWorld(true);
    a.select('Sit');a.sample(.14);a.blocking.steadyBody(yaw);
    const contact=a.blocking.sit(x,y,z,seatHeight+(1-sit)*.43);
    points.length=0;let gap=Infinity;
    for(const [m,i] of a.soles){m.getVertexPosition(i,vec);m.localToWorld(vec);
      gap=Math.min(gap,vec.y-floor(vec.x,vec.z));points.push(vec.clone());}
    g.position.y-=gap;g.updateMatrixWorld(true);for(const p of points)p.y-=gap;
    return {error:Math.abs(Math.min(...points.map(p=>p.y-floor(p.x,p.z)))),hips:a.hips.getWorldPosition(new T.Vector3()),contact};
  }};
}
