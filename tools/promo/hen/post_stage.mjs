import * as T from 'three';
import {footSurfaceY} from '/js/world.js';
import {castLoader} from '/js/cast/skin.js';
import {loadPlayer} from './meshy.mjs';
import {loadHen} from './hero.mjs';
import {soleSet} from './cast.mjs';
import {sampleYaw} from './yaw.mjs';
import {expression} from './only_lamp_face.mjs';
import {clockDial,edit,smooth} from './post_cut.mjs';
import {marks,shotSetup} from './post_blocking.mjs';
import {tower,dial,television,baguette,festivalSet,fireworks,organiserProps} from './post_props.mjs';
import {extras,shadowMaterial} from './post_extras.mjs';

const h=window.__hp,r=h.renderer,c=h.camera,W=r.domElement.width,H=r.domElement.height;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),pos=o=>o.getWorldPosition(V()),floor=(x,z)=>footSurfaceY(x,z,2);
const stage=new T.Scene(),actors={},shadows={},root=new T.Group(),props={};
const mainLight=new T.DirectionalLight(0xffead0,2.25),rim=new T.DirectionalLight(0xffdbac,1.24);
stage.add(root,mainLight,mainLight.target,rim,rim.target,new T.HemisphereLight(0xffecdb,0xbea08a,1.25));
const plate=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
plate.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);
const copy=new T.ShaderMaterial({uniforms:{image:{value:plate.texture},depth:{value:plate.depthTexture},squareBackdrop:{value:0}},depthFunc:T.AlwaysDepth,depthWrite:true,
  vertexShader:'varying vec2 pp;void main(){pp=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D image,depth;uniform float squareBackdrop;varying vec2 pp;
  void main(){
    vec3 city=texture2D(image,pp).rgb;
    // Some distant static shop details are printed in secondary building
    // textures. Dress saturated red paint into the warm stone palette on the
    // city depth plate, before adding the residents, clock and fireworks.
    float other=max(city.g,city.b);
    float ink=smoothstep(1.4,2.1,city.r/max(other,0.001))*smoothstep(0.018,0.09,sqrt(max(0.,city.r))-sqrt(max(0.,other)));
    float l=dot(city,vec3(.2126,.7152,.0722));
    gl_FragColor=vec4(mix(city,l*vec3(1.06,1.0,.90),squareBackdrop*ink),1.);gl_FragDepth=texture2D(depth,pp).r;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
const back=new T.Mesh(new T.PlaneGeometry(2,2),copy);back.frustumCulled=false;back.renderOrder=-10000;stage.add(back);
const frame=document.createElement('canvas');frame.width=W;frame.height=H;
const ctx=frame.getContext('2d',{alpha:false,willReadFrequently:true});
const colors=document.createElement('canvas');colors.width=2;colors.height=3;
const colorCtx=colors.getContext('2d',{willReadFrequently:true});
const resident={ong:['P9',1.64],so_mi:['P15',1.68],ban_ca:['P11',1.57],cong_nhan:['P14',1.71],be_trai:['P12',1.37],be_gai:['P13',1.41]};
const forbidden=/banner|slogan|arcsign|v1_kedong_board|lake_poster|^mural$|shop_?sign|shopfront_sign|advert|billboard|posterpanel|props_signs|sign_board|^props_flags|^lmp_school_flags|^ngo80_flags/i;
let site,clock,tv,bread,celebration,crowd,shot,settings,events,timeDial,roster,shade,dark;
const banned=new Set(),lightSource=new T.DirectionalLight(0xffc476,0);
// The city also paints fascia lettering directly into its procedural wall
// material. A sidewalk take sees those surfaces even with the sign meshes off.
const plainFascia={value:0},dressed=new WeakSet();
function dressShopfronts(){
  for(const mat of h.world.facadeMats){
    if(mat.name!=='fabric_mat'||dressed.has(mat))continue;
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-hen-post-fascia';
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      const strip='float ss = sW + tW;',paint='vec3 col = (wW * tx.rgb';
      if(!shader.fragmentShader.includes(strip)||!shader.fragmentShader.includes(paint))throw Error('Thiếu mặt biển cửa hàng trong phố');
      shader.uniforms.filmPlainFascia=plainFascia;
      shader.fragmentShader='uniform float filmPlainFascia;\n'+shader.fragmentShader
        .replace(strip,'sc = mix(sc, vec3(0.33, 0.35, 0.32), filmPlainFascia);\n'+strip)
        .replace(paint,'signCol = mix(signCol, vec3(0.33, 0.35, 0.32), filmPlainFascia); textCol = mix(textCol, signCol, filmPlainFascia);\n'+paint);
    };
    dressed.add(mat);mat.needsUpdate=true;
  }
}
function clearRoofCloth(){
  const swatches=[new T.Color(0xd02a22),new T.Color(0xf2d640)],v=V();
  h.scene.traverse(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.geometry.attributes.color||!/nhahat|(?:^|_)flat(?:_|$)/i.test(mesh.name))return;
    const geo=mesh.geometry,pos=geo.attributes.position,col=geo.attributes.color,idx=geo.index,indices=[];
    if(!geo.boundingBox)geo.computeBoundingBox();
    const bounds=geo.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if(bounds.min.x>12||bounds.max.x< -12||bounds.min.z>28||bounds.max.z<15||bounds.max.y<14)return;
    const count=idx?.count??pos.count;
    for(let i=0;i<count;i+=3){
      const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,d=idx?idx.getX(i+2):i+2;
      v.fromBufferAttribute(pos,a).applyMatrix4(mesh.matrixWorld);
      const red=col.getX(a),green=col.getY(a),blue=col.getZ(a);
      const cloth=red>.12&&swatches.some(c=>Math.abs(green/red-c.g/c.r)<.025&&Math.abs(blue/red-c.b/c.r)<.025);
      if(cloth&&Math.abs(v.x)<12&&v.z>15&&v.z<28&&v.y>14)continue;
      indices.push(a,b,d);
    }
    if(indices.length<count){mesh.geometry=geo.clone();mesh.geometry.setIndex(indices);}
  });
}
function cleanCity(){
  h.scene.traverse(o=>{
    if(o.isSprite||o.isSkinnedMesh||forbidden.test(o.name)||[o.material].flat().some(mat=>forbidden.test(mat?.name??''))){
      o.traverse(m=>{if(m.isMesh||m.isSprite){m.layers.disableAll();if(forbidden.test(o.name))banned.add(m);}});
    }
    if(o.name==='npc4_local'||o.name==='player_motorbike')o.visible=false;
    if(/^life_/.test(o.name))for(const child of o.children)if(child.isGroup&&!child.name.startsWith('board3d'))child.visible=false;
  });
  henStage.hideLabels();
}
export async function init(descriptor,timeline){
  await h.world.lmProc.done;
  __promoClock.engage(30);h.traffic.setEnabled(false);h.traffic.setWalkCap(0);h.traffic.setWalkDensity(0);
  clearRoofCloth();cleanCity();site=tower();clock=dial(site);tv=television();bread=baguette();celebration=fireworks();
  Object.assign(props,{clock:clock.group,tv:tv.group,bread:bread.group,lights:festivalSet(),fire:celebration.group,...organiserProps()});
  stage.add(...Object.values(props));h.scene.add(lightSource,lightSource.target);
  const table=h.scene.getObjectByName('life_chess-lake'),board=table?.getObjectByName('board3d_ambient');
  if(!board?.children.some(p=>p.isInstancedMesh&&p.instanceMatrix.count===32))throw Error('Thiếu 32 quân ở Tam Bạc');
  actors.hen=await loadHen(descriptor,soleSet);
  for(const [id,[profile,height]] of Object.entries(resident)){
    const a=await loadPlayer(id,{name:id,height},{url:'/assets/npc4_'+profile+'_l0_f0.glb',animation:'Idle'},castLoader(r));
    // The lower shoe sample is shared with the hero's screen/ground checks.
    a.soles=soleSet(a);actors[id]=a;
  }
  for(const [id,a] of Object.entries(actors)){
    root.add(a.group);const o=new T.Mesh(new T.PlaneGeometry(.63,.37),shadowMaterial());
    o.rotation.x=-Math.PI/2;stage.add(o);shadows[id]=o;
  }
  props.crumbs=new T.InstancedMesh(new T.DodecahedronGeometry(.0065),new T.MeshStandardMaterial({color:0xead09b}),5);
  props.crumbs.frustumCulled=false;stage.add(props.crumbs);
  crowd=await extras(stage);events=edit(timeline).events;timeDial=clockDial(timeline);
  const cpos=site.centre.toArray();
  return {tower:cpos,normal:site.normal.toArray(),table:table.position.toArray(),bases:crowd.bases};
}
function camera(){
  c.clearViewOffset();henStage.pose=settings;
  c.setViewOffset(W,H,0,H*settings.offset,W,H);c.updateMatrixWorld(true);
}
function stillPlate(){
  camera();
  const save=r.getRenderTarget();r.setRenderTarget(plate);r.clear();r.render(h.scene,c);r.setRenderTarget(save);
}
export async function prepare(s){
  shot=s;settings=shotSetup(s,site,floor);henStage.activate(settings.eye,settings.look,settings.hour,settings.fov);
  const night=settings.hour>18;
  h.dayNight.update(0,h.pState.pos,c);henStage.action=null;
  for(let i=0;i<13;i++)henStage.step();
  cleanCity();lightSource.intensity=night?.24:.20;
  const target=V(...settings.look);
  lightSource.target.position.copy(target);lightSource.position.copy(target).add(V(-18,29,32));
  if(night){h.dayNight.hemi.intensity=Math.max(h.dayNight.hemi.intensity,.43);}
  r.toneMappingExposure=night?1.22:1.08;
  plainFascia.value=1;
  copy.uniforms.squareBackdrop.value=settings.zone==='square'||settings.zone==='gag'?1:0;
  dressShopfronts();camera();stillPlate();
  for(const [k,o] of Object.entries(props))o.visible=settings.props.includes(k);
  if(settings.cast.some(k=>k==='hen')&&['children'].includes(s.name))props.bread.visible=true;
  for(const [id,a] of Object.entries(actors)){a.group.visible=settings.cast.includes(id);shadows[id].visible=a.group.visible;a.last=null;}
  const front=V(...settings.eye).sub(target).setY(0).normalize(),side=V(front.z,0,-front.x);
  mainLight.position.copy(target).addScaledVector(front,4).addScaledVector(side,-3).add(V(0,4,0));mainLight.target.position.copy(target);
  mainLight.color.set(night?0xffdfb8:0xffebd3);mainLight.intensity=night?1.72:2.03;
  rim.position.copy(target).addScaledVector(front,-3).addScaledVector(side,2).add(V(0,3.6,0));rim.target.position.copy(target);
  props.tv.position.set(793.5,floor(793.5,-451),-451);
  props.mast.position.set(1,floor(1,58),58);
  roster=crowd.prepare(s,c,settings.focus,settings.zone);
  stage.updateMatrixWorld(true);
  return {roster,cast:settings.cast,zone:settings.zone,site:settings.look,eye:settings.eye,
    tilt:Math.atan2(settings.eye[1]-settings.look[1],Math.hypot(settings.eye[0]-settings.look[0],settings.eye[2]-settings.look[2]))*180/Math.PI,
    blocks:[...banned].filter(o=>o.layers.test(c.layers)).length};
}
function headAxes(a){
  const origin=pos(a.head),up=pos(a.head.getObjectByName('head_end')).sub(origin).normalize();
  const front=pos(a.head.getObjectByName('headfront')).sub(origin).projectOnPlane(up).normalize();
  return {origin,up,front,right:up.clone().cross(front).normalize()};
}
function skinPoint(a,id){
  const {origin,up,front,right}=headAxes(a),view=c.position.clone().sub(origin).normalize(),sign=view.dot(right)>0?1:-1;
  const centre=origin.clone().addScaledVector(up,id==='hen'?.083:.077).addScaledVector(front,id==='hen'?.092:.084).addScaledVector(right,sign*.036);
  const cheek=centre.clone().project(c),edge=centre.clone().addScaledVector(right,.016).project(c);
  return {x:(1+cheek.x)/2,y:(1-cheek.y)/2,r:Math.max(.001,Math.abs(edge.x-cheek.x)/2),facing:view.dot(front)};
}
function shoe(a){
  let low=Infinity;const p=V();for(const [m,i] of a.soles){m.getVertexPosition(i,p);m.localToWorld(p);low=Math.min(low,p.y-floor(p.x,p.z));}return low;
}
function place(id,m,f,voice){
  const a=actors[id],g=a.group,y=floor(m.x,m.z),t=f/30,u=(f-shot.start)/30,clip=m.seat?'Sit':m.clip;
  g.position.set(m.x,y,m.z);g.rotation.set(0,m.yaw,0);g.updateMatrixWorld(true);
  if(id==='hen'){
    if(a.last!==m.clip){a.start(m.clip);a.last=m.clip;}
    const opt={bodyBearing:m.yaw};
    if(m.clip==='walk'){opt.settle=.51;opt.clipTime=(m.phase??u)*(m.pace??1);}
    if(m.clip==='breath')opt.clipTime=.73+.15*Math.sin(t*1.8);
    a.sample(m.clip,m.phase??u,opt);a.setJaw?.(m.bite??0);
  }else{
    const dur=a.select(clip);let ct=clip==='Walk'?((m.phase??u)*(m.pace??1))%dur:clip==='Sit'?.48:.14;
    a.sample(ct);a.blocking.steadyBody(m.yaw);
  }
  a.blocking.face(m.face,m.pitch);
  if(m.seat)a.blocking.sit(m.x,y,m.z,m.cafe?.42:.47);
  g.updateMatrixWorld(true);g.position.y-=shoe(a);g.updateMatrixWorld(true);const gap=Math.abs(shoe(a));
  const local=(x,y,z)=>g.localToWorld(V(x,y,z));
  const axes=headAxes(a);
  if(m.bread){
    const palm=local(.225,1.045,.20),axis=V(-.53,.81,-.24).applyQuaternion(g.quaternion).normalize();
    if(m.bite){
      const mouth=axes.origin.clone().addScaledVector(axes.front,.109).addScaledVector(axes.up,.060);
      palm.lerp(mouth.addScaledVector(axis,-.177),m.bite);
    }
    a.blocking.reach('Left',palm);
    props.bread.position.copy(a.blocking.palm('Left'));props.bread.quaternion.setFromUnitVectors(V(0,1,0),axis);
    bread.bitten(m.bitten===true);
  }
  if(m.scratch){const hand=local(-.23,1.04,.14),temple=axes.origin.clone().addScaledVector(axes.up,.12).addScaledVector(axes.right,-.103);
    a.blocking.reach('Right',hand.lerp(temple,m.scratch));}
  if(m.seat){
    const go=(m.move??0);a.blocking.reach('Right',local(-.18,.70-.06*go,.28+.25*go));
    a.blocking.reach('Left',local(.18,.66,.30));
  }
  if(m.sip){
    const lift=smooth(.5+.5*Math.cos((t-24.12)*1.07+(1-m.sip)*6.2));
    const lips=axes.origin.clone().addScaledVector(axes.front,.143).addScaledVector(axes.up,.018);
    const grip=local(-.17,.76,.27).lerp(lips,lift);
    a.blocking.reach('Right',grip);
    const cup=props[id+'Cup'];cup.visible=true;cup.position.copy(a.blocking.palm('Right'));
    cup.position.addScaledVector(axes.right,.015);cup.position.y+=.021;cup.quaternion.copy(g.quaternion);
  }
  if(m.cheer)for(const [side,sg] of [['Left',1],['Right',-1]])a.blocking.reach(side,local(sg*.30,.83+.99*m.cheer,.18));
  if(m.tease)a.blocking.reach('Right',local(-.28,.88+.35*m.tease,.22));
  if(m.point)a.blocking.reach('Left',local(.24,1.74,.49));
  if(m.mic){a.blocking.reach('Right',local(-.055,1.35,.22));props.mic.position.copy(a.blocking.palm('Right'));props.mic.rotation.set(.5,m.yaw,.16);}
  if(m.watch||shot.name==='lane'||shot.name==='farewell'){
    if(id==='so_mi'){const k=Number(m.watch)||0;
      a.blocking.reach('Left',local(.22-.09*k,.78+.33*k,.16+.22*k));
      const wrist=a.group.getObjectByName('LeftHand');props.watch.position.copy(pos(wrist));props.watch.position.y+=.015;
      props.watch.quaternion.copy(g.quaternion);}
  }
  if(id==='ong')expression(a,id,{smile:m.smile??0,voice},t,[0,.105,.048,.032]);
  shadows[id].position.set(m.x,y+.033,m.z);shadows[id].rotation.z=m.yaw;
  return {gap,face:skinPoint(a,id)};
}
function compose(f){
  let zoom=1.018+.018*smooth((f-shot.start)/Math.max(1,shot.end-shot.start-1)),left=(1-1/zoom)*.5,top=(1-1/zoom)*.39;
  if(shot.name==='stepBite'){
    const t=(f-shot.start)/30,tilt=smooth((t-.28)/1.23),wide=smooth((t-2.62)/1.25);
    zoom=1.85+.10*tilt-.80*wide;left=(1-1/zoom)*.51;top=(1-1/zoom)*((1-tilt)*.99+tilt*(.085+.28*wide));
  }
  ctx.drawImage(r.domElement,left*W,top*H,W/zoom,H/zoom,0,0,W,H);
  const night=settings.hour>18;
  if(!shade){
    colorCtx.drawImage(frame,0,0,2,3);
    const rgb=colorCtx.getImageData(1,2,1,1).data;
    const palette=Array.from(rgb.slice(0,3),v=>Math.round(v*(night?.23:.35)));
    const [red,green,blue]=palette,dest=[Math.round(red*.48+4),Math.round(green*.51+5),Math.round(blue*.59+8)];
    shade=ctx.createLinearGradient(0,H*.63,0,H);
    for(const [a,alpha] of [[0,0],[.10,.13],[.19,1]])shade.addColorStop(a,'rgba('+palette.join(',')+','+alpha+')');
    shade.addColorStop(1,'rgb('+dest.join(',')+')');
    dark=ctx.createRadialGradient(W*.48,H*.35,W*.24,W*.48,H*.39,H*.70);
    dark.addColorStop(0,'rgba(28,19,21,0)');dark.addColorStop(1,'rgba(13,17,23,.23)');
  }
  ctx.fillStyle=dark;ctx.fillRect(0,0,W,H);ctx.fillStyle=shade;ctx.fillRect(0,H*.63,W,H*.37);
  return {zoom,left,top};
}
export function expose(f,voice=0){
  if(f===shot.start||!shade)shade=null;
  const m=marks(shot,f,events),active={},people={};
  for(const id of settings.cast){active[id]=actors[id];people[id]=place(id,m[id],f,voice);}
  const crumbTime=(f-events.bite)/30;
  props.crumbs.visible=shot.name==='stepBite'&&crumbTime>=0&&crumbTime<.46;
  if(props.crumbs.visible){
    const lips=headAxes(actors.hen);lips.origin.addScaledVector(lips.up,.057).addScaledVector(lips.front,.114);
    for(let i=0;i<5;i++){
      const at=lips.origin.clone().addScaledVector(lips.right,Math.sin(i*4.4)*crumbTime*.43)
        .addScaledVector(lips.front,(.17+.055*i)*crumbTime);
      at.y+=crumbTime*(.24+i*.025)-1.65*crumbTime*crumbTime;
      props.crumbs.setMatrixAt(i,new T.Matrix4().makeTranslation(at.x,at.y,at.z));
    }
    props.crumbs.instanceMatrix.needsUpdate=true;
  }
  const d=timeDial(f),angles=clock.update(d);
  if(props.tv.visible)tv.draw(smooth((f-events.stop-95)/12));
  const particles=settings.props.includes('fire')?celebration.update((f-events.burst)/30):0;
  const room=crowd.update(f,events,shot);
  if(shot.name==='together'){
    const t=(f-events.burst)/30,flash=[3.92,5.28,6.60].reduce((a,b)=>a+(t>=b?Math.exp(-(t-b)*2.7):0),0);
    rim.intensity=1.04+2.5*flash;mainLight.intensity=1.60+.85*flash;
    mainLight.color.set(0xffe0bb).lerp(new T.Color(0xffc39a),Math.min(1,flash));
  }
  else rim.intensity=1.20;
  r.setRenderTarget(null);r.render(stage,c);
  const crop=compose(f),project=v=>{const n=v.clone().project(c);return [((n.x+1)/2-crop.left)*crop.zoom,((1-n.y)/2-crop.top)*crop.zoom];};
  for(const p of Object.values(people)){p.face.x=(p.face.x-crop.left)*crop.zoom;p.face.y=(p.face.y-crop.top)*crop.zoom;p.face.r*=crop.zoom;}
  const bearings=sampleYaw(active,root,c);
  const metrics={f,people,actors:bearings,extraGround:room.gap};
  if(props.clock.visible){
    const right=V(site.normal.z,0,-site.normal.x);
    const [left,rightEdge]=[-.973,.973].map(s=>project(site.centre.clone().addScaledVector(right,s)));
    metrics.clock={angles,mode:d.mode,rate:d.rate,civil:d.civil,width:Math.abs(rightEdge[0]-left[0]),center:project(site.centre)};
  }
  if(settings.props.includes('fire'))metrics.sparks=particles;
  if(shot.name==='stepBite')metrics.bite={pose:m.hen.bite,bitten:m.hen.bitten};
  return {metrics,headings:room.headings};
}
export function startTake(){
  shade=null;
  for(const id of ['ong','so_mi']){
    const key=id+'Cup';if(!props[key]){
      const glaze=new T.MeshStandardMaterial({color:0x7caaa1,roughness:.36});
      props[key]=new T.Mesh(new T.CylinderGeometry(.044,.032,.083,20),glaze);stage.add(props[key]);
      const top=new T.Mesh(new T.CircleGeometry(.037,20),new T.MeshBasicMaterial({color:0x4b3324}));top.rotation.x=-Math.PI/2;top.position.y=.042;props[key].add(top);
      const handle=new T.Mesh(new T.TorusGeometry(.023,.006,6,16),glaze);handle.position.set(-.044,0,0);props[key].add(handle);
    }props[key].visible=false;
  }
}
export function still(){return frame.toDataURL('image/png').split(',')[1];}
