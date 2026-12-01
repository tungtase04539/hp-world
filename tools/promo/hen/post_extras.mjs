import * as T from 'three';
import {castLoader} from '/js/cast/skin.js';
import {actorMaterial} from '/js/actor_material.js';
import {motorbikeGeometry,kitMaterial,BIKE_PAINT,SHIRT} from '/js/models_kit.js';
import {footSurfaceY} from '/js/world.js';
import {loadPlayer} from './meshy.mjs';
import {sampleYaw} from './yaw.mjs';
import {smooth,squarePosition,sampleUnit as random} from './post_cut.mjs';
const tau=Math.PI*2,V=()=>new T.Vector3();
const floor=(x,z)=>footSurfaceY(x,z,2),built=[],p=V(),matrix=new T.Matrix4(),temp=new T.Object3D();
const variants=['P1_l2_f1','P2_l2_f0','P3_l2_f1','P4_l2_f0','P5_l2_f1','P6_l2_f0','P7_l2_f1','P8_l2_f0'];
const nearby=['P9','P10','P11','P12','P13','P14','P15','P11'].map(p=>p+'_l0_f0');
function bake(actor){
  actor.sample(.36);actor.blocking.steadyBody(0);actor.blocking.face(0,.10);
  actor.blocking.plantFeet(()=>0);actor.group.updateMatrixWorld(true);
  const lists=[];let sole=Infinity;
  actor.group.traverse(m=>{
    if(!m.isSkinnedMesh)return;
    const g=m.geometry.clone(),a=g.attributes.position.clone();g.setAttribute('position',a);
    for(let i=0;i<a.count;i++){
      m.getVertexPosition(i,p);m.localToWorld(p);
      a.setXYZ(i,p.x,p.y,p.z);sole=Math.min(sole,p.y);
    }
    g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.computeVertexNormals();
    const mat=actorMaterial(new T.MeshStandardMaterial({map:m.material.map,color:m.material.color,side:m.material.side,roughness:.94}));
    lists.push({g,mat});
  });
  for(const {g} of lists){g.translate(0,-sole,0);g.computeBoundingSphere();}
  const sides=[Infinity,Infinity];
  for(const {g} of lists){
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const side=pos.getX(i)<0?0:1;sides[side]=Math.min(sides[side],pos.getY(i));
    }
  }
  return {parts:lists,sides};
}
export async function extras(scene){
  const group=new T.Group();scene.add(group);
  for(const [n,id] of [...variants,...nearby].entries()){
    const a=await loadPlayer('lod'+n,{name:id,height:1.56+.17*random(n+17)},
      {url:(n<variants.length?'/assets_lite/':'/assets/')+'npc4_'+id+'.glb',animation:id.startsWith('P4_')?'Rest':'Idle'},castLoader(__hp.renderer));
    const {parts,sides}=bake(a);
    const bearings=sampleYaw({source:a},new T.Scene(),__hp.camera).source;
    const meshes=parts.map(({g,mat})=>{
      const attr=new T.InstancedBufferAttribute(new Float32Array(220*2),2);g.setAttribute('filmStep',attr);
      const original=mat.onBeforeCompile,program=mat.customProgramCacheKey();
      mat.onBeforeCompile=function(s,renderer){
        original.call(this,s,renderer);
        s.vertexShader='attribute vec2 filmStep;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float L=1.-smoothstep(.22,.90,position.y);
          float side=smoothstep(-.04,.04,position.x)*2.-1.;
          transformed.z+=side*filmStep.x*L;
          transformed.y+=max(0.,side*filmStep.y)*L;
          transformed.x+=sin(clamp(position.y/1.75,0.,1.)*1.57)*filmStep.x*.10;
        `);
      };mat.customProgramCacheKey=()=>program+'-ep3-resident-gait';
      const mesh=new T.InstancedMesh(g,mat,220);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;
      mesh.frustumCulled=false;group.add(mesh);return {mesh,attr};
    });built.push({meshes,bearings,sides});
  }
  const bikeCount=90,bikes=motorbikeGeometry('scooter',{rider:'ride',det:2});
  const motor=new T.InstancedMesh(bikes,kitMaterial({name:'post_rush',shirts:true}),bikeCount);
  const shirts=new T.InstancedBufferAttribute(new Float32Array(bikeCount*3),3);
  const options=new T.InstancedBufferAttribute(new Float32Array(bikeCount),1);
  for(let i=0;i<bikeCount;i++){
    const cloth=new T.Color(SHIRT[Math.floor(random(i+309)*SHIRT.length)]);
    shirts.setXYZ(i,cloth.r,cloth.g,cloth.b);
    options.setX(i,8192*Math.floor(random(i+812)*256));
    motor.setColorAt(i,new T.Color(BIKE_PAINT[Math.floor(random(i+618)*BIKE_PAINT.length)]));
  }
  bikes.setAttribute('aShirt',shirts);bikes.setAttribute('aShirt2',shirts);bikes.setAttribute('aOpt',options);
  motor.count=0;motor.frustumCulled=false;scene.add(motor);
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(.55,.31),shadowMaterial(),1700);shadows.geometry.rotateX(-Math.PI/2);shadows.frustumCulled=false;shadows.count=0;scene.add(shadows);
  const box=new T.Frustum(),proj=new T.Matrix4(),sphere=new T.Sphere(V(),1.03);
  let rows=[],mode,ref,startF;
  function prepare(s,camera,focus,zone){
    mode=zone;rows=[];ref=focus;startF=s.start;
    const put=(x,z,yaw,i)=>{
      const variant=Math.min(7,Math.floor(random(i+109)*8));
      rows.push({x,z,yaw,y:floor(x,z),variant,i,scale:.90+.19*random(i+83),
        onset:Math.hypot(x+2,z-63)*.097,phase:random(i+159)*tau});
    };
    if(zone==='square'||zone==='gag'){
      for(let i=0;i<33*42;i++){
        const {x,z}=squarePosition(i);
        if(zone==='gag'&&(Math.abs(x+2)<2.0||Math.hypot(x-.64,z-58.25)<.98))continue;
        if(Math.hypot(x+2,z-63)<1.45)continue;
        const yaw=zone==='gag'?Math.atan2(-2-x,1.7):Math.PI+(random(i+44)-.5)*.65;
        put(x,z,yaw,i);
      }
    }else if(zone==='tv'){
      for(let iz=0;iz<6;iz++)for(let ix=0;ix<8;ix++){
        const i=iz*8+ix,x=ref.x+(ix-3.5)*.67+.15*(random(i)-.5),z=ref.z+1.05+.65*iz+.14*random(i+7);
        // A shallow V leaves the CRT and ball visible down the middle.
        if(Math.abs(x-ref.x)<.63+.13*iz)continue;
        put(x,z,Math.atan2(ref.x-x,ref.z-z),i);
      }
    }else if(zone==='rush'||zone==='facade'||zone==='lake'){
      const n=zone==='rush'?40:zone==='lake'?6:16;
      for(let i=0;i<n;i++){
        const direction=i%4===0?-1:1;
        if(zone==='rush')put(776+random(i+1)*52,-450.8+(i%2)*15.8+random(i+10)*1.3,direction*Math.PI/2,i);
        else if(zone==='lake')put(-941+random(i)*13,346.1+.32*(i%2),Math.PI/2,i);
        else put(-52+random(i+4)*29,-688+random(i+8)*2.3,Math.PI/2,i);
      }
    }
    // Fix visibility selections for the entire take. No actor pops mid-turn.
    box.setFromProjectionMatrix(proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const eye=camera.position,aim=V().set(ref.x,ref.y,ref.z),ray=aim.clone().sub(eye);
    const dist=ray.length();ray.normalize();
    rows=rows.filter(r=>{
      sphere.center.set(r.x,r.y+.9,r.z);sphere.radius=zone==='rush'?14:2;
      if(!box.intersectsSphere(sphere))return false;
      const off=sphere.center.clone().sub(eye),d=off.dot(ray);
      return !(focus.clear&&d>-1.1&&d<dist-.20&&off.addScaledVector(ray,-d).length()<focus.clear);
    });
    for(const r of rows)if(Math.hypot(eye.x-r.x,eye.y-r.y-.9,eye.z-r.z)<13){
      r.variant=variants.length+(zone==='lake'?[4,6,2,5,0,3][r.i]:r.variant);
    }
    return rows.map(r=>[r.i,r.variant]);
  }
  function update(f,events,shot){
    const sec=f/30,ns=Array(built.length).fill(0);let sh=0;
    const headings=new Int16Array(rows.length);let gap=0;
    for(const [idx,r] of rows.entries()){
      const extrasTime=sec-92.31,turn=smooth((extrasTime-r.onset)/1.18);
      let yaw=r.yaw,x=r.x,z=r.z,y=r.y,stride=0,up=0;
      if(mode==='square'){
        const target=Math.atan2(-2-r.x,66.62-r.z);
        yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*turn;
        const elapsed=Math.max(0,Math.min(6.53,extrasTime)-r.onset),d=.14*elapsed;
        x+=Math.sin(yaw)*d;z+=Math.cos(yaw)*d+.10*elapsed;
        const phase=r.phase+elapsed*2.7;
        stride=Math.sin(phase)*.103*turn;up=Math.cos(phase)*.041*turn;
        if(f>=events.burst)y+=Math.sin(Math.PI*Math.min(1,(f-events.burst)/(14+r.i%5)))*.12;
      }else if(mode==='tv'&&shot.name==='goal'){
        const u=Math.max(0,Math.min(1,(sec-37.88-(r.i%6)*.018)/.52));y+=.23*Math.sin(Math.PI*u);
      }else if(['rush','facade','lake'].includes(mode)){
        const t=(f-startF)/30,v=mode==='rush'?1.60:mode==='lake'?1.30:.72;
        const rushLook=shot.name==='rush',stop=rushLook?smooth((t-.65-r.phase*.09)/1.15):0;
        x+=Math.sin(yaw)*v*(rushLook?Math.min(t,1.4+r.phase*.09):t);
        if(rushLook){
          const target=Math.atan2(-36-x,-701-z);
          yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*stop;
        }
        stride=.23*Math.sin(t*v*4+r.phase)*(1-stop);up=.089*Math.cos(t*v*4+r.phase)*(1-stop);
      }
      const ground=x===r.x&&z===r.z?r.y:floor(x,z),soles=built[r.variant].sides;
      const support=r.scale*Math.min(soles[0]+Math.max(0,-up),soles[1]+Math.max(0,up));
      const jump=y-r.y;y=ground-support+jump;
      temp.position.set(x,y,z);temp.rotation.set(0,yaw,0);temp.scale.setScalar(r.scale);temp.updateMatrix();
      const b=built[r.variant],index=ns[r.variant]++;
      for(const {mesh,attr} of b.meshes){mesh.setMatrixAt(index,temp.matrix);attr.setXY(index,stride,up);}
      b.meshes[0].mesh.getMatrixAt(index,matrix);
      headings[idx]=Math.round(Math.atan2(matrix.elements[8],matrix.elements[10])*18000/Math.PI);
      gap=Math.max(gap,Math.abs(matrix.elements[13]+support-ground-jump));
      temp.position.set(x,ground+.034,z);temp.scale.set(r.scale,1,r.scale);temp.updateMatrix();shadows.setMatrixAt(sh++,temp.matrix);
    }
    for(const [j,b] of built.entries())for(const {mesh,attr} of b.meshes){mesh.count=ns[j];mesh.instanceMatrix.needsUpdate=true;attr.needsUpdate=true;}
    shadows.count=sh;shadows.instanceMatrix.needsUpdate=true;
    motor.count=mode==='rush'?bikeCount:0;
    for(let i=0;i<motor.count;i++){
      const lane=i%5,dir=lane<3?1:-1,time=(f-startF)/30;
      const x=770+((Math.floor(i/5)*2.90+lane*1.13+random(i)*.33+dir*time*(3.20+.39*lane)+52.2)%52.2);
      const z=-447.7+lane*2.23+random(i+30)*.38;
      temp.position.set(x,floor(x,z)+.02,z);temp.rotation.set(0,dir*Math.PI/2,0);temp.scale.setScalar(1);
      temp.updateMatrix();motor.setMatrixAt(i,temp.matrix);
    }
    motor.instanceMatrix.needsUpdate=true;
    return {headings,visible:sh,gap,placed:mode==='square'||mode==='gag'?33*42:rows.length};
  }
  return {prepare,update,bases:built.map(b=>b.bearings)};
}
export function shadowMaterial(){
  const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(38,29,24,.64)');g.addColorStop(.48,'rgba(34,28,26,.46)');g.addColorStop(1,'rgba(32,27,23,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
}
