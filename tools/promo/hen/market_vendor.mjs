// Beat 2 uses the product stall, including its stool and skinned-hand contact surface.
import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {FISH_STALLS,STOOL,BASIN,stallPoint} from '/js/lm/fish_stall_site.js';
import {lowest} from './cast.mjs';

const site=FISH_STALLS[0], seat=stallPoint(site,STOOL.x,STOOL.z+.045);
const river={x:-1500,z:400}; // inside the mapped western reach of the Tam Bạc
const lookAtRiver=Math.atan2(river.x-seat.x,river.z-seat.z);
const smooth=T.MathUtils.smoothstep, up=new T.Vector3(0,1,0), down=new T.Vector3(0,-1,0);
const project=p=>{const n=p.clone().project(__hp.camera);return [(1+n.x)/2,(1-n.y)/2];};

function vendorMouth(rig){
  // The city kit has a painted face and no jaw joint. Open the lower lip in
  // bind space so her existing head still carries the whole expression.
  const mat=rig.mesh.material.clone(),original=mat.onBeforeCompile,amount={value:0};
  mat.onBeforeCompile=function(s,renderer){
    original.call(this,s,renderer);s.uniforms.vendorJaw=amount;
    s.vertexShader='uniform float vendorJaw; varying vec3 vendorBind;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vendorBind=position;
      float jaw=(1.-smoothstep(.036,.061,abs(position.x)))*smoothstep(.038,.065,position.z)
        *smoothstep(1.465,1.51,position.y)*(1.-smoothstep(1.529,1.550,position.y));
      transformed.y-=.008*vendorJaw*jaw;`);
    s.fragmentShader='uniform float vendorJaw; varying vec3 vendorBind;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float mouthX=vendorBind.x/.030;
      float span=sqrt(max(0.,1.-mouthX*mouthX));
      float lip=vendorBind.y-1.547+.002*mouthX*mouthX;
      float top=.002+.004*vendorJaw*span, bottom=-.001-.014*vendorJaw*span;
      float aperture=smoothstep(bottom-.0015,bottom+.001,lip)*(1.-smoothstep(top-.001,top+.0015,lip))
        *smoothstep(0.,.28,span)*smoothstep(.05,.068,vendorBind.z);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.014,.013),aperture);`);
  };
  mat.customProgramCacheKey=()=>'hen4_coba_jaw';rig.mesh.material=mat;
  return value=>{amount.value=value;};
}

export function marketPerformance(a){
  const {rig,head,group}=a,paint=__hp.scene.getObjectByName('chosat_fish_flanks');
  if(!paint?.isInstancedMesh)throw Error('Live Chợ Sắt fish batch missing');
  const y=footSurfaceY(seat.x,seat.z,2), jaw=vendorMouth(rig),castRay=new T.Raycaster();
  const rim=Array.from({length:36},(_,i)=>{
    const a=2*Math.PI*i/36,p=stallPoint(site,BASIN.x+BASIN.radius*Math.cos(a),BASIN.z+BASIN.radius*Math.sin(a));
    return new T.Vector3(p.x,y+BASIN.rim,p.z);
  });
  const contactSkin=[],pos=rig.mesh.geometry.attributes.position,skin=rig.mesh.geometry.attributes.skinIndex;
  const rightForearm=rig.mesh.skeleton.bones.indexOf(rig.foreR),unique=new Set();
  for(let i=0;i<pos.count;i++){
    if(skin.getX(i)!==rightForearm||pos.getY(i)>.866)continue;
    const key=[pos.getX(i),pos.getY(i),pos.getZ(i)].join(',');
    if(!unique.has(key)){unique.add(key);contactSkin.push(i);}
  }
  if(!contactSkin.length)throw Error('Cannot measure the vendor’s right hand');
  function surface(x,z){
    castRay.set(new T.Vector3(x,y+1.0,z),down);
    return castRay.intersectObject(paint,false)[0]?.point;
  }
  function handGap(){
    let best;
    for(const index of contactSkin){
      const p=rig.mesh.localToWorld(rig.mesh.getVertexPosition(index,new T.Vector3()));
      const under=surface(p.x,p.z);
      if(under&&(!best||p.y-under.y<best.gap))best={gap:p.y-under.y,point:under};
    }
    return best;
  }
  return t=>{
    const turn=smooth(t,1.14,1.84),lower=smooth(t,2.16,3.16),sweep=smooth(t,3.16,3.92);
    const mouth=smooth(t,.10,.55)*(1-smooth(t,1.92,2.32));
    group.position.set(seat.x,y,seat.z);group.rotation.set(0,-.37-.13*turn,0);group.updateMatrixWorld(true);
    rig.sit('stool',{seatTop:STOOL.top});
    rig.torso.rotation.x=.18+.11*lower;
    group.updateMatrixWorld(true);
    group.position.y+=y-lowest(a);group.updateMatrixWorld(true);
    const faceYaw=.12+(lookAtRiver-.12)*turn;
    const orientation=new T.Quaternion().setFromAxisAngle(up,faceYaw);
    orientation.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.055+.09*lower));
    head.quaternion.copy(head.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(orientation));
    jaw(mouth);group.updateMatrixWorld(true);
    const xz=stallPoint(site,BASIN.x-.036+.091*sweep,BASIN.z-.174);
    const fish=surface(xz.x,xz.z);
    if(!fish)throw Error('No silver fish under the vendor’s hand');
    const raised=group.localToWorld(new T.Vector3(-.085,1.025,.155));
    const socket=raised.lerp(fish.clone().addScaledVector(up,.035),lower);
    const pose=()=>rig.setHold({right:group.worldToLocal(socket.clone()).toArray(),bend:[-.45,-1,-.10]});
    pose();let touching;
    if(lower===1){
      // Correct the grip socket to the bottom of the visible skinned fingers.
      // Each solve measures the actual flank triangles under those vertices.
      for(let i=0;i<6;i++){
        touching=handGap();
        if(!touching)throw Error('Right hand missed the catch');
        if(Math.abs(touching.gap-.0005)<.0007)break;
        socket.y+=.0005-touching.gap;pose();
      }
      touching=handGap();
    }
    const hand=rig.palmWorld('R',new T.Vector3()),headPos=head.getWorldPosition(new T.Vector3());
    a.metrics={base:[seat.x,y,seat.z],sole:lowest(a),seat:STOOL.top,head:headPos.toArray(),screen:project(headPos),
      market:{mouth,turn,lower,basinBottom:Math.max(...rim.map(p=>project(p)[1])),
        catchScreen:project(fish),handScreen:project(touching?.point??hand),
        gap:touching?.gap??null,contact:touching?.point.toArray()??null}};
  };
}
