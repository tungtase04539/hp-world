// The lane has two distinct practicals. Keep all spill, glass, pool and actor
// bounce on the one addressed circuit, including its two completely dark gaps.
import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {clearSightline,foregroundLamp,shopPower} from './retake_b.mjs';
import {gridEvidence} from './film_grid.mjs';
import {expression} from './only_lamp_face.mjs';
import {motherGrip} from './expression.mjs';
import {ramp} from './edition_b.mjs';

const h=window.__hp,rig=new T.Group(),spot=new T.SpotLight(),target=new T.Object3D();
const surface= p=>footSurfaceY(p.x,p.z,2);
const moon=new T.Color(0x9fbfe2);
const faceBounce=new T.PointLight(0xa7c7f1,0,1.1,2),neighbours=new T.Group();
h.scene.add(faceBounce,neighbours);
let bulbMaterial,marketHalo;
const pool=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
  uniforms:{colour:{value:new T.Color()},level:{value:0}},
  vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 uv0; uniform vec3 colour; uniform float level;
    void main(){float r=length(uv0*2.-1.);float a=(1.-smoothstep(.20,1.,r))*.74;
    gl_FragColor=vec4(colour,a*level);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
}));
pool.rotation.x=-Math.PI/2;pool.renderOrder=5;spot.target=target;
rig.add(spot,target,pool);h.scene.add(rig);rig.visible=false;
let original,hidden=[],grip;
const faceMaterials=new WeakMap();
const nativeLights=/^(?:traffic_signal_lamps|cb_garden_night_bulbs|night_parks_|hvtturn2_lamp_|lechan_spot_|opera_fountain_water|fountain_water)/;
function materialList(actor){
  if(!faceMaterials.has(actor)){
    const list=[];
    actor.group.traverse(o=>{if(o.isSkinnedMesh)for(const m of [o.material].flat())if(m.emissiveMap)list.push(m);});
    faceMaterials.set(actor,list);
  }
  return faceMaterials.get(actor);
}
export function reset(){
  rig.visible=false;neighbours.visible=false;faceBounce.intensity=0;
  if(marketHalo)marketHalo.visible=false;
  for(const entry of hidden){entry.o.visible=entry.visible;entry.o.layers.mask=entry.mask;}
  hidden=[];
  if(original){
    h.renderer.toneMappingExposure=original.exposure;h.scene.environmentIntensity=original.environment;
    h.dayNight.hemi.intensity=original.hemi;
    h.dayNight.hemi.color.copy(original.sky);h.dayNight.hemi.groundColor.copy(original.ground);
    for(const [mat,intensity] of original.materials){mat.emissiveIntensity=intensity;mat.emissive.setRGB(1,1,1);}
    original=null;
  }
}
export function prepare(){
  original={exposure:h.renderer.toneMappingExposure,environment:h.scene.environmentIntensity,
    hemi:h.dayNight.hemi.intensity,sky:h.dayNight.hemi.color.clone(),ground:h.dayNight.hemi.groundColor.clone(),materials:new Map()};
  h.scene.traverse(o=>{if(nativeLights.test(o.name)||o.name==='night_place_bulbs')hidden.push({o,visible:o.visible,mask:o.layers.mask});});
}
function glassGlow(){
  if(bulbMaterial)return bulbMaterial;
  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const g=tile.getContext('2d'),glow=g.createRadialGradient(32,32,0,32,32,32);
  for(const [at,colour] of [[0,'#fff9d9'],[.14,'#ffe3a2'],[.34,'rgba(255,188,103,.46)'],[1,'rgba(255,155,75,0)']])glow.addColorStop(at,colour);
  g.fillStyle=glow;g.fillRect(0,0,64,64);
  const tex=new T.CanvasTexture(tile);tex.colorSpace=T.SRGBColorSpace;
  bulbMaterial=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
  return bulbMaterial;
}
function poweredStreet(p){
  if(neighbours.children.length)return;
  const material=glassGlow();
  const lamps=__hpProps.lists.cobraI.map(a=>[a.x+2.05*a.rx,a.y+9.4,a.z+2.05*a.rz]);
  for(const a of h.world.weatherLampHeads)lamps.push([a.x,a.y,a.z]);
  for(const [x,y,z] of lamps){
    const d=Math.hypot(x-p.x,z-p.z);
    if(d<8||d>150||neighbours.children.some(o=>Math.hypot(x-o.position.x,z-o.position.z)<.5))continue;
    const bulb=new T.Sprite(material);bulb.position.set(x,y,z);bulb.scale.setScalar(1.02);
    neighbours.add(bulb);
  }
}
export function illuminate(s,state,positions,actors){
  const {key}=s,source=state.lamps[0],dark=!state.W,colour=new T.Color(...source.color);
  const centre=key==='4'?positions.be_gai:source;
  const warm=source.k;
  neighbours.visible=['5','15','15b','16'].includes(key);
  if(neighbours.visible)poweredStreet(source);
  if(key==='4'){
    if(!marketHalo){marketHalo=new T.Sprite(glassGlow().clone());h.scene.add(marketHalo);}
    marketHalo.visible=true;marketHalo.position.set(source.x,source.y,source.z);
    marketHalo.scale.setScalar(1.12+1.72*(warm-1.12));marketHalo.material.opacity=.37+.51*(warm-1.12);
  }
  clearSightline(centre.x,centre.z,key==='11'?38:key==='8'||key==='9'?0:13);
  shopPower(state.W);
  for(const {o,visible,mask} of hidden){
    if(o.name==='night_place_bulbs')o.layers.mask=dark?0:mask;
    else o.visible=visible&&!dark;
  }
  h.scene.environmentIntensity=dark?.14:.72;
  h.dayNight.hemi.intensity=dark?.21:.77;
  if(dark){h.dayNight.hemi.color.copy(moon);h.dayNight.hemi.groundColor.setHex(0x3f4859);}
  h.renderer.toneMappingExposure=dark?1.43:3.10;
  const radius=key==='4'?3.3:3.9;
  rig.visible=warm>0;
  pool.visible=warm>0;
  pool.position.set(centre.x,surface(centre)+.027,centre.z);
  pool.scale.set(radius, radius*.79,1);pool.material.uniforms.colour.value.copy(colour);
  pool.material.uniforms.level.value=Math.min(1,warm)*(dark?.60:.46);
  spot.color.copy(colour);spot.intensity=warm*(dark?260:key==='4'?83:120);spot.position.set(source.x,source.y-.17,source.z);
  target.position.set(centre.x,surface(centre)+.06,centre.z);
  spot.distance=24;spot.angle=Math.atan2(radius*1.25,spot.position.y-target.position.y);spot.penumbra=.74;spot.decay=2;
  rig.updateMatrixWorld(true);
  faceBounce.intensity=0;
  if(key==='10'||key==='10b'){
    const a=actors.hen,head=a.head.getWorldPosition(new T.Vector3()),yaw=positions.hen.yaw;
    faceBounce.position.copy(head).add(new T.Vector3(.54*Math.sin(yaw+.35),.017,.54*Math.cos(yaw+.35)));
    faceBounce.color.copy(moon).lerp(colour,Math.min(1,warm));faceBounce.intensity=.29+.21*warm;
  }
  // The printed faces need a little reflected moon or lamp, especially under
  // Hến's peaked cap. Tint the actors themselves; this cannot light another street.
  for(const [id,a] of Object.entries(actors)){
    const p=positions[id],falloff=Math.max(0,1-Math.hypot(p.x-centre.x,p.z-centre.z)/4.1);
    for(const m of materialList(a)){
      if(!original.materials.has(m))original.materials.set(m,m.emissiveIntensity);
      m.emissive.copy(dark?moon:new T.Color(0xffead6)).lerp(colour,Math.min(1,.61*falloff*warm));
      m.emissiveIntensity=(dark?(['10','10b'].includes(key)?.23:.105):.073)+warm*.16*falloff;
    }
  }
  // Split-focus coverage of the actual game cobra in the dialogue setups.
  // The high wide and the runners always photograph the lamp at world scale.
  if(['5','10b','12','15','15b','16'].includes(key)){
    foregroundLamp({home:source},{x:.66,y:.83,size:.19,circuit:source});
  }
}
const v=()=>new T.Vector3();
function world(j){return j.getWorldPosition(v());}
export function pose(a,m){
  if(m.slump||m.sob){
    const joint=a.bones?.get('spine02'),weight=m.slump??(.29*m.sob);
    if(joint){
      const axis=new T.Vector3(Math.cos(m.yaw),0,-Math.sin(m.yaw));
      const parent=joint.parent.getWorldQuaternion(new T.Quaternion());
      const turn=new T.Quaternion().setFromAxisAngle(axis,weight*.38);
      joint.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));joint.updateMatrixWorld(true);
    }
    if(m.slump)for(const [side,sign] of [['left',1],['right',-1]]){
      const shoulder=a.bones.get(side+'shoulder');if(!shoulder)continue;
      const axis=new T.Vector3(Math.sin(m.yaw),0,Math.cos(m.yaw));
      const parent=shoulder.parent.getWorldQuaternion(new T.Quaternion());
      const roll=new T.Quaternion().setFromAxisAngle(axis,-sign*.20*m.slump);
      shoulder.quaternion.premultiply(parent.clone().invert().multiply(roll).multiply(parent));shoulder.updateMatrixWorld(true);
    }
  }
}
export function gesture(a,id,m,t){
  const local=(x,y,z)=>a.group.localToWorld(new T.Vector3(x,y,z));
  if(m.hem){
    grip??=motherGrip(a.group);
    const tremor=.009*Math.sin(t*15.8);
    a.blocking.reach('Right',local(-.13,.84+tremor,.105));
    a.blocking.reach('Left',local(.075,.88-tremor,.12));
  }
  if(id==='hen')grip?.(m.hem?1:0);
  expression(a,id,m,t);
  if(m.plant&&!m.sob)a.blocking.restHand('Left');
  if(m.wipe>0){
    const origin=world(a.head),up=world(a.head.getObjectByName('head_end')).sub(origin).normalize();
    const front=world(a.head.getObjectByName('headfront')).sub(origin).projectOnPlane(up).normalize();
    const side=up.clone().cross(front).normalize();
    const cheek=origin.clone().addScaledVector(front,.109).addScaledVector(side,-.050)
      .addScaledVector(up,.064+.009*Math.sin(t*2.3));
    a.blocking.reach('Right',local(-.19,.83,.15).lerp(cheek,m.wipe));
  }else if(m.slump||m.smile||m.plant){a.blocking.restHand('Right');}
  if(m.tell)a.blocking.reach('Right',local(-.17,.82+.20*m.tell,.15+.14*m.tell));
  if(m.gesture==='callOne')a.blocking.mouth('whistle',.90);
}
export function evidence(source,A){
  const camera=h.camera,tilt=Math.asin(-camera.getWorldDirection(v()).y)*180/Math.PI;
  const lamp=new T.Vector3(source.x,source.y,source.z).project(camera);
  const actors={};
  for(const [id,a] of Object.entries(A)){
    const origin=world(a.head),crown=world(a.head.getObjectByName('head_end'));
    const up=crown.clone().sub(origin).normalize(),face=world(a.head.getObjectByName('headfront')).sub(origin).projectOnPlane(up).normalize();
    crown.project(camera);actors[id]={pitch:Math.asin(face.y),crownY:(1-crown.y)/2};
  }
  const lights=gridEvidence.lights().filter(l=>l.on);
  const otherHeads=neighbours.visible?neighbours.children.map(o=>o.position.clone().project(camera))
    .filter(q=>Math.abs(q.x)<.97&&q.y>-.4&&q.y<.97&&Math.abs(q.z)<1).map(q=>[(q.x+1)/2,(1-q.y)/2]):[];
  return {tilt,actors,otherHeads,litGrid:lights.length,litElsewhere:lights.filter(l=>Math.hypot(l.x-source.x,l.z-source.z)>=2.4).length,
    window:h.world.sharedMats.window.emissiveIntensity,k:source.k,heat:source.heat,lampXY:[(1+lamp.x)/2,(1-lamp.y)/2]};
}

// A graduated night exposure preserves the silhouette of the quarter while
// holding down the city's day-painted distant paving. The protected region is
// projected from the real pool, never drawn into the image.
let gradeCanvas,poolPlate;
const nightLUT=Float32Array.from({length:256},(_,y)=>y<=16?1:(16+16*(1-Math.exp(-(y-16)/25)))/y);
function plate(existing,source){
  const c=existing??document.createElement('canvas');
  if(c.width!==source.width||c.height!==source.height){c.width=source.width;c.height=source.height;}
  return c;
}
export function grade(image,s,t,P){
  if(!['4','5','8','10b','11','11c','12','14','15','15b','16'].includes(s.key))return image;
  gradeCanvas=plate(gradeCanvas,image);const g=gradeCanvas.getContext('2d'),w=image.width,hh=image.height;
  g.drawImage(image,0,0);
  if(s.key==='11'){
    const pixels=g.getImageData(0,0,w,hh),rgb=pixels.data;
    for(let i=0;i<rgb.length;i+=4){
      const y=(54*rgb[i]+183*rgb[i+1]+19*rgb[i+2])>>8,k=nightLUT[y];
      rgb[i]*=.86*k;rgb[i+1]*=.97*k;rgb[i+2]*=1.10*k;
    }
    g.putImageData(pixels,0,0);
    const centre=new T.Vector3(P.fish.x,surface(P.fish)+.42,P.fish.z),right=new T.Vector3(1,0,0).applyQuaternion(h.camera.quaternion);
    const side=centre.clone().addScaledVector(right,6.9).project(h.camera);centre.project(h.camera);
    const x=(1+centre.x)*w/2,y=(1-centre.y)*hh/2,rx=Math.abs(side.x-centre.x)*w/2;
    poolPlate=plate(poolPlate,image);const p=poolPlate.getContext('2d');p.drawImage(image,0,0);
    p.save();p.globalCompositeOperation='destination-in';p.translate(x,y);p.scale(rx,rx*.77);
    const mask=p.createRadialGradient(0,0,0,0,0,1);mask.addColorStop(0,'white');mask.addColorStop(.60,'white');mask.addColorStop(1,'transparent');
    p.fillStyle=mask;p.fillRect(-w/rx,-hh/rx,2*w/rx,3*hh/rx);p.restore();
    g.drawImage(poolPlate,0,0);
  }
  const nd=g.createLinearGradient(0,hh*.64,0,hh);
  const portrait=s.key==='14'||s.key==='10b'||s.key==='4'&&t-s.time>=2.65&&t-s.time<6.2;
  nd.addColorStop(0,'rgba(4,9,17,0)');nd.addColorStop(1,'rgba(4,9,17,'+(portrait?'.82':'.38')+')');
  g.fillStyle=nd;g.fillRect(0,hh*.64,w,hh*.36);
  if(s.key==='8'&&t>=65.39){
    g.fillStyle='rgba(2,4,8,'+ramp(t,65.39,66.03)+')';g.fillRect(0,0,w,hh);
  }
  return gradeCanvas;
}
