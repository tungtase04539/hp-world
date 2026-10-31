// Self-made bamboo, lacquer float and fish. Allocated only on the first world session.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FishKinematics} from './fish_sim.js';
import {waterLevelAt} from '../terrain.js';
import {FISHING_SPOTS} from '../shared/fish_spots.js';
const opticalOnly=()=>{}; // Ripples/glow have no solid surface for world picking.
function canvasMap(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function bambooTexture(){return canvasMap(64,256,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#725329');g.addColorStop(.28,'#cfb36b');g.addColorStop(.55,'#ead398');g.addColorStop(1,'#9b783d');c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let x=0;x<w;x+=3){c.fillStyle=x%2?'#ffffff18':'#4c401d20';c.fillRect(x,0,1,h);}
 for(let i=1;i<=7;i++){const y=Math.round(i*h/8);c.fillStyle='#695128';c.fillRect(0,y,64,2);c.fillStyle='#e6d39a';c.fillRect(0,y+2,64,2);c.fillStyle='#88733d';c.fillRect(0,y-2,64,1);}
 c.fillStyle='#5d4028';c.fillRect(0,244,w,12);for(let y=244;y<256;y+=2){c.fillStyle='#d8b578';c.fillRect(0,y,w,1);}
 });}
function floatTexture(){return canvasMap(32,128,(c,w,h)=>{c.fillStyle='#fff8ee';c.fillRect(0,0,w,h);c.fillStyle='#cf2b1b';for(let y=0;y<h;y+=32)c.fillRect(0,y,w,16);c.fillStyle='#ffd27a';c.fillRect(0,0,w,6);});}
function floatGeometry(tier){const profile=[new THREE.Vector2(.003,0),new THREE.Vector2(.013,.012),new THREE.Vector2(.018,.03),new THREE.Vector2(.012,.05),new THREE.Vector2(.003,.06)];
 const body=new THREE.LatheGeometry(profile,tier<=1?6:8),antenna=new THREE.CylinderGeometry(.002,.003,.12,tier<=1?4:6,1,true);antenna.translate(0,.12,0);
 const merged=mergeGeometries([body,antenna]);body.dispose();antenna.dispose();return merged;}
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
 const bamboo=bambooTexture(),floatMap=floatTexture(),fishMap=canvasMap(128,64,(c,w,h)=>{c.fillStyle='#e0d4ad';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){c.strokeStyle='#56766c88';c.beginPath();c.arc(x+(y%16?4:0),y,5,0,Math.PI);c.stroke();}c.fillStyle='#162d2e';c.beginPath();c.arc(112,27,3,0,7);c.fill();c.fillStyle='#fff8ee';c.fillRect(112,25,1,1);});
 const rodGeo=new THREE.CylinderGeometry(.0025,.011,3.6,tier<=1?6:8,tier<=1?8:12,true);rodGeo.translate(0,1.8,0);
 const rest=rodGeo.attributes.position.array.slice(),rodMat=new THREE.MeshStandardMaterial({map:bamboo,roughness:.73});
 const rod=new THREE.Mesh(rodGeo,rodMat);rod.name='hobby_fish_rod';rod.userData.hobbyFish=true;rod.frustumCulled=false;
 const floatMat=new THREE.MeshStandardMaterial({map:floatMap,roughness:.36,metalness:.08,emissive:0xffb347,emissiveIntensity:0});
 const floatGeo=floatGeometry(tier),bobber=new THREE.Mesh(floatGeo,floatMat);bobber.name='hobby_fish_float';root.add(bobber);
 const lineArray=new Float32Array(24*3),lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(lineArray,3).setUsage(THREE.DynamicDrawUsage));
 const line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0xe6dbc2,transparent:true,opacity:.8}));line.frustumCulled=false;root.add(line);
 // TIER0 merges the luminous antenna dot and ripple into one Basic draw, using vertex alpha.
 const ringGeo=new THREE.RingGeometry(.85,1,24);ringGeo.rotateX(-Math.PI/2);const ringCount=ringGeo.attributes.position.count;
 const lightSphere=new THREE.SphereGeometry(.005,6,4),lightCount=lightSphere.attributes.position.count,halo=tier<=1?new THREE.CircleGeometry(.07,12):null;
 const lightGeo=halo?mergeGeometries([lightSphere,halo]):lightSphere;if(halo){lightSphere.dispose();halo.dispose();}
 const tinyGeo=tier===0?lightGeo:null,fxGeo=tinyGeo?mergeGeometries([ringGeo,tinyGeo]):ringGeo;
 const fxRest=tinyGeo?fxGeo.attributes.position.array.slice():null;
 if(tinyGeo){const colors=new Float32Array(fxGeo.attributes.position.count*4);for(let i=0;i<colors.length/4;i++){colors[i*4]=i<ringCount?1:2.7;colors[i*4+1]=i<ringCount?.95:1.4;colors[i*4+2]=i<ringCount?.83:.35;}fxGeo.setAttribute('color',new THREE.BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage));ringGeo.dispose();tinyGeo.dispose();}
 const ripple=new THREE.Mesh(fxGeo,new THREE.MeshBasicMaterial({color:0xfff5de,vertexColors:!!tinyGeo,transparent:true,opacity:tinyGeo?1:0,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false}));ripple.frustumCulled=false;ripple.raycast=opticalOnly;root.add(ripple);
 const dot=tier>=1?new THREE.Mesh(lightGeo,new THREE.MeshBasicMaterial({color:0xffd27a,toneMapped:false,vertexColors:tier===1,transparent:tier===1,depthWrite:tier!==1})):null;
 const lightRest=tier===1?lightGeo.attributes.position.array.slice():null;
 if(tier===1){const colors=new Float32Array(lightGeo.attributes.position.count*4);for(let i=0;i<colors.length/4;i++){colors[i*4]=colors[i*4+1]=colors[i*4+2]=1;colors[i*4+3]=i<lightCount?1:i===lightCount?.28:0;}lightGeo.setAttribute('color',new THREE.BufferAttribute(colors,4));}
 if(dot){dot.visible=false;dot.name='hobby_fish_light';dot.raycast=opticalOnly;bobber.add(dot);dot.position.y=.18;dot.material.color.setRGB(2.7,1.4,.35);}
 const fish=new THREE.Mesh(fishGeometry(),new THREE.MeshStandardMaterial({map:fishMap,roughness:.5,metalness:.18}));fish.name='hobby_fish_catch';root.add(fish);fish.visible=false;
 const tip=new THREE.Vector3(),launch=new THREE.Vector3(),retrieval=new THREE.Vector3(),palm=new THREE.Vector3(),tmp=new THREE.Vector3(),rodUp=new THREE.Vector3(0,1,0);
 let spot=null,spotWaterY=0,rippleAge=2,lastTension=-1,night=false,stow=0,stowTimer=0,reduced=false;const waterPlane=game.scene.getObjectByName('water');
 const hidden=()=>{clearTimeout(stowTimer);stowTimer=0;rod.removeFromParent();root.removeFromParent();rod.visible=false;root.visible=false;game.player.setHold?.(null);};
 function start(s){clearTimeout(stowTimer);stowTimer=0;reduced=game.cam?.reduceMotion===true||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true||document.documentElement?.dataset?.motion==='reduced';spot=s;spotWaterY=waterLevelAt(s.cx,s.cz);stow=0;kin.step('ready',0,0);rod.visible=true;root.visible=true;game.scene.add(root);game.player.group.add(rod);game.player.setHold?.(kin);rippleAge=2;fish.visible=false;bobber.visible=false;line.visible=false;}
 function stop(){clearTimeout(stowTimer);game.player.setHold?.(null);bobber.visible=false;line.visible=false;ripple.visible=false;fish.visible=false;stow=reduced?0:.4;root.removeFromParent();if(reduced)hidden();else stowTimer=setTimeout(hidden,400);}
 function burst(){rippleAge=0;}
 function release(){kin.step('casting',.55,0);poseRod(0);launch.copy(tip);}
 function retrieve(){retrieval.copy(bobber.position);}
 function catchFish(id){fish.material.color.set(id==='fish_ca_doi'?0xc0d8d2:id==='fish_ca_bong'?0x9b8060:id==='fish_ca_chep'?0xe1b26c:0x91b2a8);}
 // @frame
 function poseRod(tension){
  rod.position.set(kin.buttX,kin.buttY,kin.buttZ);rod.quaternion.setFromUnitVectors(rodUp,tmp.fromArray(kin.direction));
  if(tier>=1&&Math.abs(tension-lastTension)>.015){
   lastTension=tension;const a=rodGeo.attributes.position;
   for(let i=0;i<a.count;i++){const j=i*3,u=rest[j+1]/3.6;a.array[j+2]=rest[j+2]+.28*tension*u*u;}
   a.needsUpdate=true;
  }
  rod.updateMatrixWorld(true);tip.set(0,3.6,tier>=1?.28*Math.max(0,lastTension):0);rod.localToWorld(tip);
 }
 // @endframe
 // @frame
 function update(session,dt,time,isNight){
  if(stow>0){stow-=dt;rod.scale.y=Math.max(.01,stow/.4);rod.rotation.x+=dt*1.4;if(stow<=0)hidden();return;}
  if(!session.active||!spot)return;
  const phase=session.phase==='unsynced'?session.pausedPhase:session.phase;
  rod.scale.y=1;if(session.phase!=='unsynced')kin.step(reduced?'ready':phase,session.elapsed,session.tension,reduced?0:dt);poseRod(session.tension);game.player.setHold?.(kin);
  if(night!==isNight){night=isNight;if(dot)dot.visible=night;}
  const view=game.camera?.matrixWorld.elements;
  if(tier===1&&night){const a=lightGeo.attributes.position;for(let i=lightCount;i<a.count;i++){const j=i*3,x=lightRest[j],y=lightRest[j+1];a.array[j]=x*(view?view[0]:1)+y*(view?view[4]:0);a.array[j+1]=x*(view?view[1]:0)+y*(view?view[5]:1);a.array[j+2]=x*(view?view[2]:0)+y*(view?view[6]:0);}a.needsUpdate=true;}
  const t=session.elapsed,surface=spotWaterY+(waterPlane?.position.y||0);
  bobber.visible=phase!=='ready'&&phase!=='result'&&!(phase==='casting'&&t<.55);line.visible=bobber.visible;
  bobber.position.set(spot.cx,surface+.01+Math.sin(time*2.4)*.015,spot.cz);
  if(phase==='casting'&&t>=.55){const u=reduced?1:Math.min(1,(t-.55)/.9);bobber.position.lerpVectors(launch,bobber.position,u);bobber.position.y+=.5*9.8*.9*.9*u*(1-u);}
  else if(phase==='nibble')bobber.position.y-=.03;
  else if(phase==='bite')bobber.position.y-=.1;
  else if(phase==='reeling'||phase==='hooked'||phase==='settling'){
   bobber.position.lerp(tip,session.progress*.9);bobber.position.y-=.06*(1-session.progress);
  }else if(phase==='returning')bobber.position.lerpVectors(retrieval,tip,Math.min(1,t/.6));
  if(line.visible){const a=lineArray,sag=(1-session.tension)*.35;for(let i=0;i<24;i++){const u=i/23,j=i*3;a[j]=tip.x+(bobber.position.x-tip.x)*u;a[j+1]=tip.y+(bobber.position.y-tip.y)*u-4*sag*u*(1-u);a[j+2]=tip.z+(bobber.position.z-tip.z)*u;}lineGeo.attributes.position.needsUpdate=true;}
  rippleAge+=dt;ripple.visible=rippleAge<1.2||tier===0&&night&&bobber.visible;
  if(ripple.visible){const u=Math.min(1,rippleAge/1.2),size=reduced?.45:.1+.7*u;
   if(tier===0){const a=fxGeo.attributes.position,c=fxGeo.attributes.color;
    for(let i=0;i<a.count;i++){const j=i*3,k=i*4;if(i<ringCount){a.array[j]=spot.cx+fxRest[j]*size;a.array[j+1]=surface+.016;a.array[j+2]=spot.cz+fxRest[j+2]*size;c.array[k+3]=.55*(1-u);}else if(i<ringCount+lightCount){a.array[j]=bobber.position.x+fxRest[j];a.array[j+1]=bobber.position.y+.18+fxRest[j+1];a.array[j+2]=bobber.position.z+fxRest[j+2];c.array[k+3]=night&&bobber.visible?1:0;}else{const x=fxRest[j],y=fxRest[j+1];a.array[j]=bobber.position.x+x*(view?view[0]:1)+y*(view?view[4]:0);a.array[j+1]=bobber.position.y+.18+x*(view?view[1]:0)+y*(view?view[5]:1);a.array[j+2]=bobber.position.z+x*(view?view[2]:0)+y*(view?view[6]:0);c.array[k+3]=night&&bobber.visible&&i===ringCount+lightCount?.28:0;}}
    a.needsUpdate=true;c.needsUpdate=true;
   }else{ripple.position.set(spot.cx,surface+.016,spot.cz);ripple.scale.setScalar(size);ripple.material.opacity=.55*(1-u);}
  }
  fish.visible=phase==='result'&&session.caught;if(fish.visible){
   game.player.palmWorld('R',palm);const u=reduced?1:Math.min(1,t/1.2),e=1-(1-u)*(1-u);
   fish.position.set(spot.cx,surface+.04,spot.cz).lerp(palm,e);fish.position.y+=Math.sin(u*Math.PI)*.7;fish.rotation.set(.2*Math.sin(u*16),spot.yaw+Math.PI/2,Math.sin(u*10)*.25);
  }
 }
 // @endframe
 const cap=[2,4,6,8][Math.min(3,tier)],remoteGroup=new THREE.Group();remoteGroup.name='hobby_fish_remote';
 const remoteRodGeo=rodGeo.clone(),remoteRods=new THREE.InstancedMesh(remoteRodGeo,rodMat,cap),remoteFloats=new THREE.InstancedMesh(floatGeo,floatMat,cap),remoteData=new Float64Array(cap*9),remoteLines=new Float32Array(cap*6);
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(remoteLines,3).setUsage(THREE.DynamicDrawUsage));const remoteLine=new THREE.LineSegments(rg,line.material);remoteLine.frustumCulled=false;
 remoteRods.frustumCulled=false;remoteFloats.frustumCulled=false;remoteGroup.add(remoteRods,remoteFloats,remoteLine);remoteGroup.visible=false;game.scene.add(remoteGroup);
 const dummy=new THREE.Object3D(),qYaw=new THREE.Quaternion(),qPitch=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI/2-.35),up=new THREE.Vector3(0,1,0);let remoteCount=0;
 function setRemote(list){remoteCount=0;dummy.scale.setScalar(1);const seen=new Set();for(const row of list){if(remoteCount>=cap)break;const s=FISHING_SPOTS.find(s=>s.id===row.spot_id);if(!s||s.zone==='far'||s.zone==='cityx'&&!game.world.cityx||seen.has(s.id))continue;seen.add(s.id);const i=remoteCount++,j=i*9,y=game.surfaceY(s.x,s.z);remoteData.set([s.x,y,s.z,s.yaw,s.cx,s.cz,waterLevelAt(s.cx,s.cz),Date.parse(row.expires_at),Date.parse(row.bite_at)],j);qYaw.setFromAxisAngle(up,s.yaw);dummy.position.set(s.x,y+1.02,s.z);dummy.quaternion.copy(qYaw).multiply(qPitch);dummy.updateMatrix();remoteRods.setMatrixAt(i,dummy.matrix);tmp.set(0,3.6,0).applyMatrix4(dummy.matrix);remoteLines.set([tmp.x,tmp.y,tmp.z,s.cx,s.waterY+.01,s.cz],i*6);}
 remoteRods.count=remoteFloats.count=remoteCount;remoteRods.instanceMatrix.needsUpdate=true;rg.setDrawRange(0,remoteCount*2);rg.attributes.position.needsUpdate=true;remoteGroup.visible=remoteCount>0;}
 // @frame
 function updateRemote(time,now){
  for(let i=0;i<remoteCount;i++){const j=i*9;const till=remoteData[j+8]-now,dip=till<=0&&now<=remoteData[j+7]?.1:till>=1000&&till<=1200||till>=400&&till<=600?.03:0;dummy.position.set(remoteData[j+4],remoteData[j+6]+(waterPlane?.position.y||0)+.01+Math.sin(time*2.4+i)*.015-dip,remoteData[j+5]);remoteLines[i*6+4]=dummy.position.y;dummy.quaternion.identity();dummy.scale.setScalar(now>remoteData[j+7]?0:1);dummy.updateMatrix();remoteFloats.setMatrixAt(i,dummy.matrix);}
  if(remoteCount){remoteFloats.instanceMatrix.needsUpdate=true;rg.attributes.position.needsUpdate=true;for(let i=0;i<remoteCount;i++){const j=i*9;if(now<=remoteData[j+7])continue;remoteRods.getMatrixAt(i,dummy.matrix);dummy.matrix.makeScale(0,0,0);remoteRods.setMatrixAt(i,dummy.matrix);for(let k=0;k<6;k++)remoteLines[i*6+k]=0;remoteRods.instanceMatrix.needsUpdate=true;rg.attributes.position.needsUpdate=true;}}
 }
 // @endframe
 function destroy(){hidden();remoteGroup.removeFromParent();for(const g of [rodGeo,remoteRodGeo,floatGeo,lineGeo,ripple.geometry,fish.geometry,dot?.geometry,rg])g?.dispose();for(const m of [rodMat,floatMat,line.material,ripple.material,fish.material,dot?.material])m?.dispose();bamboo.dispose();floatMap.dispose();fishMap.dispose();}
 return {root,rod,bobber,line,ripple,fish,kin,tip,launch,start,stop,release,burst,retrieve,catchFish,update,setRemote,updateRemote,destroy,cap};
}
