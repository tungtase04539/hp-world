// Hến's filmed walk and face from the approved B master, with a physical seated double.
import * as T from 'three';
import {floor} from './light_set.mjs';
import {seatedLegs} from './light_trousers.mjs';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=T.MathUtils.smoothstep;
function joint(name,parent,x,y,z){
  const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b;
}
export async function plateActor(entries){
  const group=new T.Group(),hips=joint('Hips',group,0,.86,0),chest=joint('Spine02',hips,0,.40,0);
  const head=joint('Head',chest,0,.20,0);joint('head_end',head,0,.20,0);
  joint('headfront',head,0,.086,.13);
  const legs=await seatedLegs();window.__hp.scene.add(legs.group);legs.group.visible=false;
  const loader=new T.TextureLoader(),photos=new Map();
  for(const row of entries){
    const texture=await loader.loadAsync('/__plates/'+row.name+'.png');
    texture.name=row.name;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    photos.set(row.name,{...row,texture});
  }
  const geometry=new T.PlaneGeometry(1,1,56,94);
  const uniform={amount:{value:0},smile:{value:0},close:{value:0},cut:{value:-1}};
  const material=new T.MeshBasicMaterial({map:photos.get('standing').texture,side:T.DoubleSide,transparent:true,alphaTest:.075,toneMapped:false});
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{henSpeech:uniform.amount,henSmile:uniform.smile,henPortrait:uniform.close,henLegCut:uniform.cut});
    s.fragmentShader='uniform float henSpeech,henSmile,henPortrait,henLegCut;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.y<henLegCut)discard; vec2 uv=vMapUv; vec2 lip=(uv-vec2(.315,.534))/vec2(.070,.023);
      float corners=smoothstep(.17,.84,abs(lip.x))*(1.-smoothstep(.80,1.15,abs(lip.x)));
      float area=1.-smoothstep(.25,1.65,abs(lip.y));
      uv.y-=henPortrait*corners*area*.0065*henSmile;
      uv.y+=henPortrait*(1.-smoothstep(.14,1.15,abs(lip.x)))*area*henSpeech*.004;
      vec4 source=texture2D(map,uv);
      float arc=.19*lip.x*lip.x+.04;
      float opening=(1.-smoothstep(.66,1.0,abs(lip.x)))*
          smoothstep(arc-.34*henSpeech-.12,arc-.34*henSpeech,lip.y)*
          (1.-smoothstep(arc,arc+.12,lip.y))*henSpeech*henPortrait;
      source.a=smoothstep(.05,.90,source.a); source.rgb=mix(source.rgb,vec3(.035,.010,.008),opening*.82);diffuseColor*=source;
    `);
  };
  material.customProgramCacheKey=()=>'hen-light-v4-plate';
  const mesh=new T.Mesh(geometry,material);mesh.name='hen-light-performance';mesh.frustumCulled=false;group.add(mesh);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv,point=V(),foot=[],right=V(),front=V(),modelFront=V();
  let photo,seat=0,portrait=false,mirror=1,pitch=0,lean=0,capturedPitch=0,turn=0;
  function deform(u,v,out){
    const y0=portrait?1.06+v*.62:v*1.68;
    const height=portrait?.62:1.68,width=height*photo.crop.width/photo.crop.height;
    const jacket=portrait?1-smooth(v,0,.12):0;
    const dx=(u-.5)*width*mirror*(1+.80*jacket);
    const bodyHalf=y0>1.38?.11:y0>.85?.19:.105;
    const round=Math.sqrt(Math.max(0,1-(dx/(bodyHalf*1.17))**2));
    const forward=(round-.45)*(y0>1.38?.054:.076);
    const knee=1-smooth(y0,.42,.87);
    const ySeat=y0<.42?y0:y0<.87?.42+.037*(y0-.42)/.45:y0-.413;
    const y=y0+(ySeat-y0)*seat;
    out.copy(right).multiplyScalar(dx).addScaledVector(front,forward);
    out.addScaledVector(modelFront,knee*.405*seat+.095*lean*smooth(y0,.88,1.53));
    out.y=y-.51*jacket;
    // A rigid rotation about the neck acts on the photographed head and cap.
    // The source image already contains the recorded bow.
    const headWeight=smooth(y0,1.39,1.56),py=1.46-.413*seat;
    if(headWeight){
      const a=-(pitch-capturedPitch)*headWeight,dy=out.y-py,dz=out.dot(modelFront);
      out.addScaledVector(modelFront,dy*Math.sin(a)+dz*(Math.cos(a)-1));
      out.y=py+dy*Math.cos(a)-dz*Math.sin(a);
    }
    return out;
  }
  const a={id:'hen',group,hips,head,soles:[],photo:true,hide:()=>{legs.group.visible=false;},footPoints:()=>foot,pose(m,t,s){
    const walk=m.clip==='Walk',index=Math.floor(((m.clock??0)*30)%38+38)%38;
    const replacement=s.repair?.[Math.round(t*30)-s.start];
    portrait=s.key==='16b';photo=photos.get(replacement?.name??(portrait?'portrait':walk?'walk'+index:s.key==='17'?'side':'standing'));
    capturedPitch=portrait?-.15:walk?-.41:-.51;
    seat=m.seat??0;pitch=m.pitch;lean=m.lean??0;turn=m.yaw;
    const useLegs=!walk;legs.group.visible=useLegs&&!portrait;
    const native=useLegs?legs.pose(m.x,m.z,m.yaw,seat):null;
    uniform.cut.value=useLegs&&!portrait?.445:-1;
    group.rotation.y=turn;group.position.set(m.x,floor(m.x,m.z),m.z);
    hips.position.y=.86-.413*seat;head.rotation.set(-pitch,0,0,'YXZ');
    group.updateMatrixWorld(true);
    const cam=window.__hp.camera,look=group.worldToLocal(cam.getWorldPosition(V())).setY(0).normalize();
    if(replacement?.viewYaw!=null){
      head.rotation.y=Math.atan2(look.x,look.z)+T.MathUtils.degToRad(replacement.viewYaw);
      head.updateMatrixWorld(true);
    }
    front.copy(look);right.copy(V(0,1,0).cross(front).normalize());modelFront.set(0,0,1);
    mirror=right.z>=0?1:-1;
    // The portrait source faces screen-left and the walking source faces screen-right.
    if(portrait)mirror*=-1;
    material.map=photo.texture;
    material.color.setRGB(1,1,1);
    if(walk&&s.key==='15'){
      const k=s.lamp['15'],warm=smooth(t,k,k+.6);
      material.color.setRGB(.83+.28*warm,.88+.16*warm,.94+.035*warm);
    }
    uniform.close.value=portrait?1:0;uniform.smile.value=m.smile??0;
    uniform.amount.value=portrait?(s.dialogue[Math.round(t*30)-s.start]??0):0;
    for(let i=0;i<uv.count;i++){deform(uv.getX(i),uv.getY(i),point);pos.setXYZ(i,point.x,point.y,point.z);}
    pos.needsUpdate=true;mesh.updateMatrixWorld(true);
    const solePhoto=portrait?photos.get('standing'):photo,actualPhoto=photo,isPortrait=portrait;
    photo=solePhoto;portrait=false;foot.length=0;
    for(const [x,y] of solePhoto.feet)foot.push(group.localToWorld(deform(x,y,V())));
    const gap=Math.min(...foot.map(f=>f.y-floor(f.x,f.z)));
    if(!Number.isFinite(gap))throw Error('Không có đế trong hình gốc '+photo.name);
    if(native){
      // Attach the pictured belt to the physical double. This also follows the
      // last few centimetres of descent as the trousers contact the stool.
      const beltHeight=group.position.y+.86-.413*seat;
      group.position.y+=native.hips.y-beltHeight;
      foot.splice(0,foot.length,...legs.foot);
    }else{group.position.y-=gap;for(const f of foot)f.y-=gap;}
    portrait=isPortrait;photo=actualPhoto;group.updateMatrixWorld(true);
    a.error=Math.abs(Math.min(...foot.map(f=>f.y-floor(f.x,f.z))));
  }};
  return a;
}
