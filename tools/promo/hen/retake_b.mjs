// Camera, blocking and practical lighting for the six HENEP2F timeline ranges.
import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {shift,pair} from './blocking_b.mjs';
import {ramp} from './edition_b.mjs';

const h=window.__hp, at=(p,y)=>[p.x,y,p.z];
const floor=p=>footSurfaceY(p.x,p.z,2);
const amber=new T.Color(0xffc070),orange=new T.Color(0xff5a1e);
const practical=new T.Group(),spot=new T.SpotLight(),target=new T.Object3D();
spot.target=target;spot.distance=21;spot.penumbra=.76;spot.decay=2;
practical.add(spot,target);h.scene.add(practical);practical.visible=false;
let pool,insert;
const streetLights=new T.Group();streetLights.visible=false;h.scene.add(streetLights);
const signPower={value:1};
const treeCircle={value:new T.Vector3(0,0,0)},treeMats=new WeakSet();
// Reserve the camera's sightline on the film layer. The live tree culler keeps
// packing instances, so match root coordinates rather than transient draw indices.
export function clearSightline(x,z,radius){
  treeCircle.value.set(x,z,radius);
  for(const o of h.scene.children){
    if(!o.isInstancedMesh||!/^trees_/.test(o.name)||o.name==='trees_far_imp')continue;
    const mat=o.material;if(treeMats.has(mat))continue;
    treeMats.add(mat);
    const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-film-sightline';
    mat.onBeforeCompile=function(shader,renderer){
      prior.call(this,shader,renderer);shader.uniforms.filmTreeCircle=treeCircle;
      shader.vertexShader='uniform vec3 filmTreeCircle;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        if(distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,filmTreeCircle.xy)<filmTreeCircle.z)
          gl_Position=vec4(2.,2.,2.,1.);`);
    };
    mat.needsUpdate=true;
  }
}
let signMaterial,ambience;
const fabricMats=new WeakSet();
function wireFacades(){
  for(const mat of h.world.facadeMats){
    if(mat.name!=='fabric_mat'||fabricMats.has(mat))continue;
    const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-film-facade-circuit';
    mat.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      // citygen falls back to its DAY shop atlas when emissive.r is zero.
      // Switch both electrical contributions off, retaining moonlit reflectance.
      const marker='#include <lights_lambert_fragment>';
      if(!shader.fragmentShader.includes('fabDay')||!shader.fragmentShader.includes(marker))
        throw Error('Missing live shop facade shader');
      shader.uniforms.filmFacadePower=signPower;
      shader.fragmentShader='uniform float filmFacadePower;\n'+shader.fragmentShader.replace(marker,
        'totalEmissiveRadiance *= filmFacadePower;\n'+marker);
    };
    mat.needsUpdate=true;fabricMats.add(mat);
  }
}
function shopCircuit(){
  const mat=h.scene.getObjectByName('real_shop_signs_streamed')?.material;
  if(!mat||mat===signMaterial)return;
  // The streamed sign atlas adds its own emission independently of world.signMats.
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-film-sign-circuit';
  mat.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    if(!shader.uniforms.uSignNight)throw Error('Missing shop-sign night circuit');
    shader.uniforms.uSignNight=signPower;
  };
  mat.needsUpdate=true;signMaterial=mat;
}
function pairMarks(P){
  const yaw=pair(P).yaw,mid=shift(P.home,yaw,-4.85);
  return {yaw,mid,me:shift(mid,yaw,.18,-.13),hen:shift(mid,yaw,-.18,.13)};
}
export function block(s,t,P,A){
  if(s.key==='1'){
    const a=A.cong_nhan;
    a.z=P.worker.z-.55;
    a.pitch=.14-.82*(ramp(t,4.63,5.01)-ramp(t,5.50,5.81));
  }else if(s.key==='20'){
    const d=(t-s.marks['20'][0])*1.02;
    Object.assign(A.hen,{x:P.east.x+3.25+d,z:P.east.z+1.35,pitch:-.61});
    Object.assign(A.cong_nhan,{x:P.east.x+1.05-.80*d,z:P.east.z-.35,pitch:-.55});
  }else if(['18b','19','19b'].includes(s.key)){
    const {me,hen,mid,yaw}=pairMarks(P);
    const arrival=s.key==='18b';
    const approach=arrival?1-ramp(t,116.23,118.75):0;
    // Approach on the outside. The last half-step closes the gap as the walking
    // clip blends onto planted feet, with both hands clear of mother's scarf.
    const outside=arrival?.24*(1-ramp(t,118.12,118.75)):0;
    Object.assign(A.me,me,{pitch:-.79,yaw:yaw-.29});
    Object.assign(A.hen,shift(hen,yaw,-.58*approach,outside+.06*approach),{
      pitch:-.57+.82*ramp(t,...s.marks['18b']),yaw
    });
    if(arrival){
      A.hen.settle=ramp(t,117.86,118.45);
      if(t>=118.45)Object.assign(A.hen,{style:'stand',clip:'breath',gesture:null});
    }
    if(s.key!=='18b'){
      for(const id of s.cast.filter(id=>id!=='hen'&&id!=='me')){
        const a=A[id],p=pair(P).me;
        // Keep the listening neighbours behind the pair and outside the lamp pool.
        a.x+=mid.x-p.x;a.z+=mid.z-p.z;
      }
    }
  }
  return A;
}
export function camera(s,t,P,A){
  if(s.key==='7')return {eye:[782,8.3,-443.5],look:[862,7.1,-452.0],fov:64,leads:[]};
  if(s.key==='1'){
    const p=A.cong_nhan;
    // Ease off the dolly before the bow. The same patch of pavement stays in shot through both switches.
    const follow=1-ramp(t,2.6,4.1),x=P.worker.x+(p.x-P.worker.x)*follow;
    return {eye:[x+3.55,floor(p)+2.60,P.worker.z+4.4],look:[x-.25,floor(p)+1.10,P.worker.z-.55],fov:49,leads:['cong_nhan']};
  }
  if(s.key==='20'){
    const p=A.hen,eye=[p.x+4.25,floor(p)+.84,p.z+2.25];
    return {eye,look:[p.x-.55,floor(p)+2.60,p.z-.65],fov:91,leads:['hen','cong_nhan']};
  }
  const {mid,yaw}=pairMarks(P),back=yaw+Math.PI;
  if(s.key==='18b'){
    const centre={x:(A.hen.x+A.me.x)/2,z:(A.hen.z+A.me.z)/2};
    const aim=shift(centre,yaw,-.08),eye=shift(aim,back+.51,3.70),lookY=floor(mid)+.68;
    return {eye:at(eye,lookY+3.70*Math.tan(Math.PI/6)),look:at(aim,lookY),fov:43,leads:['me','hen']};
  }
  const bearing=back+.82,eye=shift(mid,bearing,2.10),aim=shift(mid,bearing,0,-.15);
  return {eye:at(eye,floor(mid)+.27),look:at(aim,floor(mid)+2.15),fov:103,leads:['me','hen']};
}
export function lowerShoulders(a,yaw){
  const joint=a.bones.get('spine02'),axis=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const parent=joint.parent.getWorldQuaternion(new T.Quaternion());
  const slump=new T.Quaternion().setFromAxisAngle(axis,.30);
  joint.quaternion.premultiply(parent.clone().invert().multiply(slump).multiply(parent));
  joint.updateMatrixWorld(true);
}
function poolMesh(){
  if(!pool){
    const native=h.scene.getObjectByName('props_lamp_pools');
    const mat=native.material.clone();
    pool=new T.Mesh(native.geometry,mat);pool.renderOrder=4;practical.add(pool);
  }
  return pool;
}
// In the high shot the actor camera is below the nine-metre luminaire. Reproject only
// the original cobra and glass, using a close foreground lens on that same fixture.
function lampPart(name,variant){
  const src=h.scene.getObjectByName(name).geometry,attrs=src.attributes,indices=[];
  for(let i=0;i<(src.index?.count??attrs.position.count);i++){
    const j=src.index?src.index.getX(i):i;
    if(attrs.aVar.getX(j)===variant)indices.push(j);
  }
  if(!indices.length)throw Error('Missing live lamp variant '+name);
  const g=new T.BufferGeometry();
  for(const k of ['position','normal','color'])g.setAttribute(k,attrs[k]);
  g.setIndex(indices);return g;
}
export function foregroundLamp(P,{x=-.28,y=.76,size=.235,circuit}={}){
  if(!insert){
    const metal=new T.Mesh(lampPart('props_furniture',3),new T.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.18}));
    const glass=new T.Mesh(lampPart('props_lamp_glow',0),new T.MeshStandardMaterial({roughness:.42}));
    insert=new T.Group();insert.add(metal,glass);h.scene.add(insert);
    insert.userData.native=[metal.material,glass.material];
  }
  // The split-focus fixture sits between the lens and the actors. Isolate its
  // exposure from the close portrait bounce and drive the glass by its circuit.
  const materials=circuit?(insert.userData.plate??=[
    new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),new T.MeshBasicMaterial({toneMapped:false})
  ]):insert.userData.native;
  insert.children.forEach((part,i)=>{part.material=materials[i];});
  if(circuit){
    const k=Math.min(1,circuit.k),tint=new T.Color(...circuit.color);
    materials[0].color.setHex(0x535b64).lerp(new T.Color(0xa99a80),k);
    materials[1].color.setHex(0x242932).lerp(tint.lerp(new T.Color(0xffffff),.47*k),k);
  }
  insert.visible=true;
  const cam=h.camera,depth=1.35,height=2*depth*Math.tan(T.MathUtils.degToRad(cam.fov/2));
  const dir=new T.Vector3(x,y,0).unproject(cam).sub(cam.position);
  dir.multiplyScalar(depth/dir.dot(cam.getWorldDirection(new T.Vector3())));
  const glassCentre=new T.Vector3(2.17,9.32,0);
  const scale=height*size;
  const localHead=new T.Vector3(P.home.x-P.home.base[0],0,P.home.z-P.home.base[2]);
  insert.rotation.y=Math.atan2(-localHead.z,localHead.x);
  insert.scale.setScalar(scale);
  insert.position.copy(cam.position).add(dir).sub(glassCentre.multiplyScalar(scale).applyQuaternion(insert.quaternion));
  insert.updateMatrixWorld(true);
  return insert.children[1].material;
}
export function reset(){
  treeCircle.value.z=0;streetLights.visible=false;practical.visible=false;if(insert)insert.visible=false;
  if(ambience){h.dayNight.hemi.intensity=ambience.hemi;h.scene.environmentIntensity=ambience.env;h.renderer.toneMappingExposure=ambience.exposure;
    if(ambience.signals)ambience.signals.visible=true;ambience=null;}
  signPower.value=h.dayNight.night;
}
export function shopPower(k){
  shopCircuit();wireFacades();signPower.value=h.dayNight.night*k;
}
export function light(s,P,state){
  const k=s.key;
  if(k==='7'){
    clearSightline(806,-451,59);
    shopCircuit();wireFacades();signPower.value=h.dayNight.night*state.W;
    // Keep moonlight and the sky. Remove the diffuse bounce from the electric city.
    if(!streetLights.children.length){
      for(const a of __hpProps.lists.cobraI.filter(a=>a.x>780&&a.x<975&&Math.abs(a.z+449)<18)){
        const bulb=new T.SpotLight(0xffcc88,510,22,.64,.74,2);
        bulb.position.set(a.x+2.05*a.rx,a.y+9.4,a.z+2.05*a.rz);
        bulb.target.position.set(bulb.position.x,a.y,bulb.position.z);
        streetLights.add(bulb,bulb.target);
      }
    }
    streetLights.visible=Boolean(state.L);
    ambience??={hemi:h.dayNight.hemi.intensity,env:h.scene.environmentIntensity,exposure:h.renderer.toneMappingExposure,
      signals:h.scene.getObjectByName('traffic_signal_lamps')};
    if(ambience.signals)ambience.signals.visible=Boolean(state.L);
    h.renderer.toneMappingExposure=ambience.exposure*.40;
    h.dayNight.hemi.intensity=ambience.hemi*(state.L?5.9:.055);
    h.scene.environmentIntensity=ambience.env*(state.L?1:.065);
    return;
  }
  if(k==='20')clearSightline(P.east.x,P.east.z,16);
  if(k.startsWith('19'))clearSightline(P.home.x,P.home.z,11);
  const lamp=k==='1'?P.worker:k==='20'?P.east:P.home;
  const p=state.lamps.find(i=>i.id===lamp.id),warm=k==='18b'?orange.clone().lerp(amber,p.heat):amber;
  const centre=k==='1'?{x:lamp.x,z:lamp.z-.50}:k==='20'?{x:lamp.x+2.7,z:lamp.z+.85}:pairMarks(P).mid;
  practical.visible=true;spot.color.copy(warm);
  spot.position.set(lamp.x,lamp.y-.15,lamp.z);target.position.set(centre.x,floor(centre),centre.z);
  spot.angle=k==='18b'||k.startsWith('19')?.36:.44;spot.intensity=(k==='1'?200:105)*p.k;
  const decal=poolMesh();
  decal.position.set(centre.x,floor(centre)+.033,centre.z);
  const grow=k==='18b'?.48+.52*p.heat:1;
  decal.scale.set(6.2*grow,1,4.8*grow);decal.material.color.copy(warm);
  decal.material.opacity=(k==='1'?.60:.33)*(p.pool??p.k);
  practical.updateMatrixWorld(true);
  if(k==='18b'){
    const glass=foregroundLamp(P);glass.color.setHex(0x87847d);glass.emissive.copy(warm);glass.emissiveIntensity=2.3*p.k;
  }
}
export function measure(s,active,P){
  const c=h.camera,dir=c.getWorldDirection(new T.Vector3()),actors={};
  for(const [id,a] of Object.entries(active)){
    if(!['me','hen','cong_nhan'].includes(id))continue;
    const head=a.head,origin=head.getWorldPosition(new T.Vector3());
    const top=head.getObjectByName('head_end'),front=head.getObjectByName('headfront');
    const up=top.getWorldPosition(new T.Vector3()).sub(origin).normalize();
    const nose=front.getWorldPosition(new T.Vector3()).sub(origin).projectOnPlane(up).normalize();
    const crown=top.getWorldPosition(new T.Vector3()).project(c);
    actors[id]={pitch:Math.asin(nose.y),crown:[(1+crown.x)/2,(1-crown.y)/2]};
  }
  const lamp=s.key==='20'?P.east:s.key==='1'?P.worker:P.home;
  const point=new T.Vector3(lamp.x,lamp.y,lamp.z);
  if(s.key==='18b')insert.localToWorld(point.set(2.17,9.32,0));
  point.project(c);
  const centre=new T.Vector3(0,0,0).unproject(c).sub(c.position).normalize();
  let circuits;
  if(s.key==='7'){
    const bulbs=streetLights.children.filter(o=>o.isSpotLight);
    const inShot=o=>{
      const q=o.position.clone().project(c);
      return Math.abs(q.x)<1&&Math.abs(q.y)<1&&Math.abs(q.z)<1;
    };
    circuits={W:signPower.value,window:h.world.sharedMats.window.emissiveIntensity,
      facade:Math.max(...h.world.facadeMats.map(m=>m.emissiveIntensity)),
      heads:bulbs.filter(inShot).length,pools:bulbs.filter(o=>inShot(o.target)).length};
  }
  return {circuits,tilt:Math.asin(-dir.y)*180/Math.PI,centreTilt:Math.asin(-centre.y)*180/Math.PI,
    lamp:[(point.x+1)/2,(1-point.y)/2],actors};
}
