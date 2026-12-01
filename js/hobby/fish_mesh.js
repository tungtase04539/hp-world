// Self-made bamboo, lacquer float and fish. Allocated only on the first world session.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FishKinematics,PHASE_END,floatReadabilityScale,floatGlowScale,floatGlowEnergy,reelFloatPosition} from './fish_sim.js';
import {waterLevelAt} from '../terrain.js';
import {ROD_IDS,rodLookIndex,paintRodLook,rodFittings} from './rod_looks.js';
// GRIP1
import {createGripDriver} from '../nq/shared/grip.js';
const opticalOnly=()=>{}; // Ripples/glow have no solid surface for world picking.
function canvasMap(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
export function bambooTexture(){return canvasMap(64,256,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#725329');g.addColorStop(.28,'#cfb36b');g.addColorStop(.55,'#ead398');g.addColorStop(1,'#9b783d');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let x=0;x<w;x+=3){c.fillStyle=x%2?'#ffffff18':'#4c401d20';c.fillRect(x,0,1,h);}
 for(let i=1;i<=7;i++){const y=Math.round(i*h/8);c.fillStyle='#695128';c.fillRect(0,y,64,2);c.fillStyle='#e6d39a';c.fillRect(0,y+2,64,2);c.fillStyle='#88733d';c.fillRect(0,y-2,64,1);}
 c.fillStyle='#5d4028';c.fillRect(0,244,w,12);for(let y=244;y<256;y+=2){c.fillStyle='#d8b578';c.fillRect(0,y,w,1);}
 });}
export function floatTexture(){return canvasMap(32,128,(c,w,h)=>{c.fillStyle='#fff8ee';c.fillRect(0,0,w,h);c.fillStyle='#D7261E';c.fillRect(0,0,w,h*.55);c.fillStyle='#ffd27a';c.fillRect(0,0,w,6);});}
export function floatGeometry(tier){const profile=[new THREE.Vector2(.003,0),new THREE.Vector2(.013,.012),new THREE.Vector2(.018,.03),new THREE.Vector2(.012,.05),new THREE.Vector2(.003,.06)];
 const body=new THREE.LatheGeometry(profile,tier<=1?6:8),antenna=new THREE.CylinderGeometry(.002,.003,.12,tier<=1?4:6,1,true);antenna.translate(0,.12,0);
 const merged=mergeGeometries([body,antenna]),p=merged.attributes.position,uv=merged.attributes.uv;
 // One vertical texture across both pieces: the cream body must not restart the red cap.
 for(let i=0;i<p.count;i++)uv.setY(i,Math.max(0,Math.min(1,p.getY(i)/.18)));
 body.dispose();antenna.dispose();return merged;}
function fishGeometry(){
 // Authored 25 cm spindle, flattened belly, split caudal fin, dorsal/pectoral fins.
 const p=[],uv=[],idx=[],rings=9,sides=8;
 for(let i=0;i<rings;i++){const t=i/(rings-1),x=(t-.5)*.25,r=.042*Math.sin(Math.PI*t)**.65;
  for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2;p.push(x,Math.cos(a)*r,Math.sin(a)*r*.48);uv.push(t,j/sides);}}
 for(let i=0;i<rings-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides;idx.push(a,b,a+sides,b,b+sides,a+sides);}
 const fin=(a,b,c)=>{const k=p.length/3;p.push(...a,...b,...c);uv.push(.2,.3,.5,.1,.8,.3);idx.push(k,k+1,k+2,k+2,k+1,k);};
 fin([-.1,0,0],[-.16,.055,0],[-.145,0,0]);fin([-.1,0,0],[-.145,0,0],[-.16,-.045,0]);
 fin([-.065,.025,0],[.025,.07,0],[.065,.028,0]);fin([.04,0,.018],[-.01,-.027,.04],[-.035,-.012,.012]);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function createFishMeshes(game){
 const tier=game.tier??0,kin=new FishKinematics(),root=new THREE.Group();root.name='hobby_fish';
 let grip=null;const gripR=new THREE.Vector3(),gripL=new THREE.Vector3(),gripDir=new THREE.Vector3(); // GRIP1
 const hold=()=>{kin.grip=1;game.player.setHold?.(kin);if(!game.player.n1Status?.()?.loaded)return;grip??=createGripDriver(game.player,'R',{radius:.024,otherRadius:.022,alignForearm:false,otherRoll:Math.PI});game.player.group.updateMatrixWorld(true);game.player.group.localToWorld(gripR.fromArray(kin.right));game.player.group.localToWorld(gripL.fromArray(kin.left));gripDir.fromArray(kin.direction).transformDirection(game.player.group.matrixWorld);grip.apply(gripR,gripDir,{other:{palm:gripL,direction:gripDir}});}; // GRIP1
 const bamboo=bambooTexture(),floatMap=floatTexture(),fishMap=canvasMap(128,64,(c,w,h)=>{c.fillStyle='#e0d4ad';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){c.strokeStyle='#56766c88';c.beginPath();c.arc(x+(y%16?4:0),y,5,0,Math.PI);c.stroke();}c.fillStyle='#162d2e';c.beginPath();c.arc(112,27,3,0,7);c.fill();c.fillStyle='#fff8ee';c.fillRect(112,25,1,1);});
 // A 1.2 cm tip and 2.5 cm butt keep the full held rod readable.
 const rodGeo=new THREE.CylinderGeometry(.012,.025,3.6,tier<=1?6:8,tier<=1?8:12,true);rodGeo.translate(0,1.8,0);
 const rest=rodGeo.attributes.position.array.slice(),rodMat=new THREE.MeshStandardMaterial({map:bamboo,roughness:.73});
 const rod=new THREE.Mesh(rodGeo,rodMat);rod.name='hobby_fish_rod';rod.userData.hobbyFish=true;rod.frustumCulled=false;
 const rodCache=new Map([[ROD_IDS[0],{map:bamboo,fittings:null,rest:null}]]);let activeLook=rodCache.get(ROD_IDS[0]);
 const fittingsMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.3});
 function setRod(rodId){
  if(disposed)return;const id=ROD_IDS[rodLookIndex(rodId)];let look=rodCache.get(id);
  if(!look){const map=canvasMap(64,256,(c,w,h)=>paintRodLook(c,w,h,id)),geometry=rodFittings(THREE,mergeGeometries,id,tier);
   // Isotropic mipmaps stretch the tiny pearl flecks along this very thin shaft.
   map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
   const fittings=geometry?new THREE.Mesh(geometry,fittingsMat):null;if(fittings){fittings.name='hobby_fish_fittings';fittings.frustumCulled=false;}
   look={map,fittings,rest:geometry?geometry.attributes.position.array.slice():null};rodCache.set(id,look);
  }
  if(activeLook===look)return;activeLook.fittings?.removeFromParent();activeLook=look;
  rodMat.map=look.map;rodMat.roughness=id==='life2_rod_soi'?.35:.73;
  if(look.fittings)rod.add(look.fittings);lastTension=-1;
 }

 // Body, idle ring, event ripple and HDR core share one draw, including on TIER 0.
 const bodyGeo=floatGeometry(tier),bodyCount=bodyGeo.attributes.position.count;
 const idleGeo=new THREE.RingGeometry(.22,.26,24);idleGeo.rotateX(-Math.PI/2);
 const ringGeo=new THREE.RingGeometry(.85,1,24);ringGeo.rotateX(-Math.PI/2);
 const coreGeo=tier>=2?new THREE.SphereGeometry(.005,6,4):null;if(coreGeo)coreGeo.translate(0,.18,0);
 const pieces=coreGeo?[bodyGeo,idleGeo,ringGeo,coreGeo]:[bodyGeo,idleGeo,ringGeo];
 const floatGeo=mergeGeometries(pieces),idleStart=bodyCount,rippleStart=idleStart+idleGeo.attributes.position.count,coreStart=rippleStart+ringGeo.attributes.position.count;
 const fxRest=floatGeo.attributes.position.array.slice(),fxKind=new Float32Array(floatGeo.attributes.position.count),fxAlpha=new Float32Array(fxKind.length).fill(1);
 for(let i=bodyCount;i<fxKind.length;i++){fxKind[i]=i<coreStart?1:2;fxAlpha[i]=0;}
 floatGeo.setAttribute('fishFx',new THREE.BufferAttribute(fxKind,1));floatGeo.setAttribute('fishAlpha',new THREE.BufferAttribute(fxAlpha,1).setUsage(THREE.DynamicDrawUsage));floatGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
 for(const g of pieces)g.dispose();
 const floatMat=new THREE.MeshStandardMaterial({map:floatMap,roughness:.36,metalness:.08,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
 floatMat.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float fishFx; attribute float fishAlpha; varying float vFishFx; varying float vFishAlpha;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFishFx=fishFx; vFishAlpha=fishAlpha;');
  shader.fragmentShader='varying float vFishFx; varying float vFishAlpha;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','if(vFishFx>0.5){outgoingLight=vFishFx>1.5?vec3(2.7,1.4,0.35):vec3(1.0,0.913,0.73);diffuseColor.a=vFishAlpha;}\n#include <opaque_fragment>');
  shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>','if(vFishFx<1.5){\n#include <tonemapping_fragment>\n}');
 };
 floatMat.customProgramCacheKey=()=> 'fish-fx-v1';
 const bobber=new THREE.Mesh(floatGeo,floatMat);bobber.name='hobby_fish_float';bobber.frustumCulled=false;bobber.userData.idleStart=idleStart;bobber.userData.rippleStart=rippleStart;root.add(bobber);
 // Raycast only the lacquer body; optical geometry must not hide a real obstruction.
 const solidGeo=floatGeometry(tier),solidProxy=new THREE.Mesh(solidGeo,floatMat),solidHits=[];
 bobber.raycast=(ray,hits)=>{solidProxy.matrixWorld.copy(bobber.matrixWorld);solidHits.length=0;solidProxy.raycast(ray,solidHits);for(const hit of solidHits){hit.object=bobber;hits.push(hit);}};
 const lineArray=new Float32Array(24*3),lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(lineArray,3).setUsage(THREE.DynamicDrawUsage));
 const line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0xd9d0ba,transparent:true,opacity:.45}));line.name='hobby_fish_line';line.frustumCulled=false;root.add(line);
 const glowMap=canvasMap(32,32,(c)=>{const g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'#FFD27A');g.addColorStop(.25,'#FFD27A');g.addColorStop(1,'#FFD27A00');c.fillStyle=g;c.fillRect(0,0,32,32);});
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:new THREE.Color().setScalar(floatGlowEnergy(tier)),sizeAttenuation:false,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending}));glow.name='hobby_fish_light';glow.scale.setScalar(.012);glow.position.y=.08;glow.visible=false;glow.raycast=opticalOnly;bobber.add(glow);
 const fish=new THREE.Mesh(fishGeometry(),new THREE.MeshStandardMaterial({map:fishMap,roughness:.5,metalness:.18}));fish.name='hobby_fish_catch';root.add(fish);fish.visible=false;
 const tip=new THREE.Vector3(),launch=new THREE.Vector3(),retrieval=new THREE.Vector3(),palm=new THREE.Vector3(),tmp=new THREE.Vector3(),rodUp=new THREE.Vector3(0,1,0);
 let spot=null,spotWaterY=0,rippleAge=2,lastTension=-1,night=false,nibbleAge=1,stow=0,stowTimer=0,reduced=false;const waterPlane=game.scene.getObjectByName('water');
 const hidden=()=>{clearTimeout(stowTimer);stowTimer=0;rod.removeFromParent();root.removeFromParent();rod.visible=false;root.visible=false;grip?.release();game.player.setHold?.(null);};
 function start(s){clearTimeout(stowTimer);stowTimer=0;reduced=game.cam?.reduceMotion===true||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true||document.documentElement?.dataset?.motion==='reduced';spot=s;spotWaterY=waterLevelAt(s.cx,s.cz);stow=0;kin.step('ready',0,0);rod.visible=true;root.visible=true;game.scene.add(root);game.player.group.add(rod);poseRod(0);hold();rippleAge=2;fish.visible=false;bobber.visible=false;line.visible=false;}
 function stop(){clearTimeout(stowTimer);grip?.release();game.player.setHold?.(null);bobber.visible=false;line.visible=false;fish.visible=false;stow=reduced?0:.4;root.removeFromParent();if(reduced)hidden();else stowTimer=setTimeout(hidden,400);}
 function burst(nibble=false){rippleAge=0;if(nibble)nibbleAge=0;}
 function release(){kin.step('casting',.55,0);poseRod(0);launch.copy(tip);}
 function retrieve(){retrieval.copy(bobber.position);}
 function catchFish(id){fish.material.color.set(id==='fish_ca_doi'?0xc0d8d2:id==='fish_ca_bong'?0x9b8060:id==='fish_ca_chep'?0xe1b26c:0x91b2a8);}
 // @frame
 function poseRod(tension){
  // GRIP1: the old rear butt put the full rig's lower hand inside its torso.
  if(game.player.n1Status?.()?.loaded){kin.buttY=1.08;kin.buttZ=.16;for(let k=0;k<3;k++){const base=k===0?kin.buttX:k===1?kin.buttY:kin.buttZ;kin.right[k]=base+.15*kin.direction[k];kin.left[k]=base+.31*kin.direction[k];}}
  rod.position.set(kin.buttX,kin.buttY,kin.buttZ);rod.quaternion.setFromUnitVectors(rodUp,tmp.fromArray(kin.direction));
  if(tier>=1&&Math.abs(tension-lastTension)>.015){
   lastTension=tension;const a=rodGeo.attributes.position;
   for(let i=0;i<a.count;i++){const j=i*3,u=rest[j+1]/3.6;a.array[j+2]=rest[j+2]+.28*tension*u*u;}
   a.needsUpdate=true;
   // Fittings use the exact quadratic rod bend, including the guides near the tip.
   if(activeLook.fittings){const f=activeLook.fittings.geometry.attributes.position,r=activeLook.rest;
    for(let i=0;i<f.count;i++){const j=i*3,u=r[j+1]/3.6;f.array[j+2]=r[j+2]+.28*tension*u*u;}f.needsUpdate=true;
   }
  }
  rod.updateMatrixWorld(true);tip.set(0,3.6,tier>=1?.28*Math.max(0,lastTension):0);rod.localToWorld(tip);
 }
 // @endframe
 // @frame
 function update(session,dt,time,isNight){
  if(stow>0){stow-=dt;rod.scale.y=Math.max(.01,stow/.4);rod.rotation.x+=dt*1.4;if(stow<=0)hidden();return;}
  if(!session.active||!spot)return;
  const phase=session.phase==='unsynced'?session.pausedPhase:session.phase;
  rod.scale.y=1;if(session.phase!=='unsynced')kin.step(phase,reduced?PHASE_END[phase]||0:session.elapsed,session.tension,reduced?0:dt);poseRod(session.tension);hold();
  if(night!==isNight){night=isNight;glow.visible=night;line.material.color.setHex(night?0x5a6577:0xd9d0ba);line.material.opacity=night?.22:.45;for(let i=coreStart;i<fxAlpha.length;i++)fxAlpha[i]=night?1:0;}
  const t=session.elapsed,surface=spotWaterY+(waterPlane?.position.y||0);
  bobber.visible=phase!=='ready'&&phase!=='result'&&!(phase==='casting'&&t<.55);line.visible=bobber.visible;
  bobber.position.set(spot.cx,surface+.01+Math.sin(time*2.4)*.015,spot.cz);
  if(phase==='casting'&&t>=.55){const u=reduced?1:Math.min(1,(t-.55)/.9);bobber.position.lerpVectors(launch,bobber.position,u);bobber.position.y+=.5*9.8*.9*.9*u*(1-u);}
  else if(phase==='reeling'||phase==='hooked'||phase==='settling'){
   reelFloatPosition(bobber.position,spot,tip,surface,session.progress);
  }else if(phase==='returning')bobber.position.lerpVectors(retrieval,tip,Math.min(1,t/.6));
  const scale=floatReadabilityScale(game.camera?game.camera.position.distanceTo(bobber.position):7);bobber.scale.setScalar(scale);glow.scale.setScalar(floatGlowScale(scale));
  if(phase==='nibble')bobber.position.y-=.03*scale;else if(phase==='bite')bobber.position.y-=.1*scale;
  if(line.visible){const a=lineArray,sag=(1-session.tension)*.35;for(let i=0;i<24;i++){const u=i/23,j=i*3;a[j]=tip.x+(bobber.position.x-tip.x)*u;a[j+1]=tip.y+(bobber.position.y-tip.y)*u-4*sag*u*(1-u);a[j+2]=tip.z+(bobber.position.z-tip.z)*u;}lineGeo.attributes.position.needsUpdate=true;}
  rippleAge+=dt;nibbleAge+=dt;if(session.runLock&&rippleAge>=.6)rippleAge=0;
  const idle=phase==='floating'||phase==='nibble',ringY=(surface+.03-bobber.position.y)/scale,u=Math.min(1,rippleAge/1.2),size=(reduced?.45:.1+.7*u)/scale;
  const a=floatGeo.attributes.position;
  for(let i=idleStart;i<coreStart;i++){const j=i*3,isIdle=i<rippleStart;a.array[j]=fxRest[j]*(isIdle?1:size)+(isIdle?0:(session.runLock?0:(spot.cx-bobber.position.x)/scale));a.array[j+1]=ringY;a.array[j+2]=fxRest[j+2]*(isIdle?1:size)+(isIdle?0:(session.runLock?0:(spot.cz-bobber.position.z)/scale));fxAlpha[i]=isIdle?(idle?.35+.15*Math.max(0,1-nibbleAge/.3):0):.55*(1-u);}
  a.needsUpdate=true;floatGeo.attributes.fishAlpha.needsUpdate=true;
  fish.visible=phase==='result'&&session.caught;if(fish.visible){
   game.player.palmWorld('R',palm);const u=reduced?1:Math.min(1,t/1.2),e=1-(1-u)*(1-u);
   fish.position.set(spot.cx,surface+.04,spot.cz).lerp(palm,e);fish.position.y+=Math.sin(u*Math.PI)*.7;fish.rotation.set(.2*Math.sin(u*16),spot.yaw+Math.PI/2,Math.sin(u*10)*.25);
  }
 }
 // @endframe
 // Compile under the live world's lighting before E, without attaching props or a pose.
 let warmed=null,disposed=false;
 function prewarm(){
  if(warmed||!game.renderer?.compileAsync)return warmed;
  const renderer=game.renderer,warmScene=new THREE.Scene();warmScene.add(root,rod);fish.visible=glow.visible=true;
  // TIER 2/3 draws the world into a linear render target; warm both program variants.
  const target=tier>=2&&renderer.setRenderTarget?new THREE.WebGLRenderTarget(1,1):null,previous=renderer.getRenderTarget?.();
  let compilation;
  try{const direct=renderer.compileAsync(warmScene,game.camera,game.scene);if(target){renderer.setRenderTarget(target);compilation=Promise.all([direct,renderer.compileAsync(warmScene,game.camera,game.scene)]);}else compilation=direct;}
  catch{compilation=Promise.resolve();}
  finally{if(target)renderer.setRenderTarget(previous);}
  warmed=Promise.resolve(compilation).then(()=>{
   if(disposed)return;
   for(const texture of [bamboo,floatMap,fishMap,glowMap])renderer.initTexture?.(texture);
   if(!renderer.render||!renderer.getViewport||root.parent!==warmScene)return;
   // Shader compilation alone does not upload vertex buffers or prime the draw pipeline.
   // Clone lights only now: compileAsync already borrowed the target scene's lights.
   warmScene.fog=game.scene.fog;warmScene.environment=game.scene.environment;
   game.scene.traverseVisible(o=>{if(o.isLight){const light=o.clone();light.matrixAutoUpdate=false;light.matrix.copy(o.matrixWorld);if(o.shadow)light.shadow=o.shadow;warmScene.add(light);}});
   const viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest(),savedTarget=renderer.getRenderTarget(),autoClear=renderer.autoClear;
   const shadow=renderer.shadowMap,autoShadow=shadow?.autoUpdate,updateShadow=shadow?.needsUpdate,fishCull=fish.frustumCulled,glowCull=glow.frustumCulled;
   try{
    renderer.autoClear=false;if(shadow){shadow.autoUpdate=false;shadow.needsUpdate=false;}fish.frustumCulled=glow.frustumCulled=false;
    for(const destination of target?[null,target]:[null]){renderer.setRenderTarget(destination);renderer.setViewport(-2,-2,1,1);renderer.setScissor(-2,-2,1,1);renderer.setScissorTest(true);renderer.render(warmScene,game.camera);}
   }finally{
    renderer.setRenderTarget(savedTarget);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.autoClear=autoClear;
    if(shadow){shadow.autoUpdate=autoShadow;shadow.needsUpdate=updateShadow;}fish.frustumCulled=fishCull;glow.frustumCulled=glowCull;
   }
  }).catch(()=>{}).finally(()=>{if(root.parent===warmScene){root.removeFromParent();fish.visible=glow.visible=false;}if(rod.parent===warmScene)rod.removeFromParent();target?.dispose();});
  return warmed;
 }
 function destroy(){if(disposed)return;disposed=true;hidden();for(const g of [rodGeo,floatGeo,solidGeo,lineGeo,fish.geometry])g?.dispose();for(const m of [rodMat,floatMat,line.material,fish.material,glow.material])m?.dispose();for(const look of rodCache.values()){look.map.dispose();look.fittings?.geometry.dispose();}fittingsMat.dispose();rodCache.clear();floatMap.dispose();fishMap.dispose();glowMap.dispose();}
 return {root,rod,bobber,line,glow,fish,kin,tip,launch,prewarm,setRod,start,stop,release,burst,retrieve,catchFish,update,destroy};
}
