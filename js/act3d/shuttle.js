import * as THREE from 'three';
import {on,addPose} from '../gamehooks.js';
import {nearbyCast} from '../cast/nearby.js';
import {makeHumanoid} from '../character.js';
import {trunkNear} from '../trees.js';
import {kiteCameraYaw} from '../hobby/kite_camera.js';
import {flightAt,flightOrientation} from '../shared/shuttle_flight.js';
import {shuttleClip,shuttleJump} from './shuttle_anim.js';
import {node,copyText} from '../ui3/shuttle-ladder.js';
// Both close court cameras suppress world name ink, keeping NPC bodies and
// interactions intact. Replacements (for example after changing language) join
// the same lifecycle; leaving restores each material's original visibility.
export function hideNpcLabels(ctx) {
 const labels=new Map(),hideLabel=label=>{if(label?.material){if(!labels.has(label.material))labels.set(label.material,label.material.visible);label.material.visible=false;}};
 ctx.scene.traverse(object=>{if(object.userData.worldLabel)hideLabel(object);});
 const update=()=>{for(const npc of ctx.npcs||[])for(const label of [npc.sprite,npc.board])hideLabel(label);};update();
 return {update,restore(){for(const [material,visible]of labels)material.visible=visible;labels.clear();}};
}
// Textless, original feather atlas. One material for all alpha-test cards.
export function createShuttleMesh(tier=1,skin=null,{phone=false,night=false}={}) {
 const root=new THREE.Group(),texSize=tier<=1?256:512,canvas=document.createElement('canvas');canvas.width=canvas.height=texSize;const c=canvas.getContext('2d');
 c.clearRect(0,0,texSize,texSize);c.fillStyle='#F2F6FA';c.beginPath();c.moveTo(texSize*.48,texSize*.94);c.bezierCurveTo(0,texSize*.55,texSize*.14,0,texSize*.5,texSize*.04);c.bezierCurveTo(texSize*.86,0,texSize,texSize*.55,texSize*.52,texSize*.94);c.fill();if(phone){c.strokeStyle=night?'#f2f6fa':'#223a4a';c.lineWidth=texSize/16;c.stroke();}c.strokeStyle='#9FB3C8';c.lineWidth=texSize/100;for(let i=1;i<10;i++){c.beginPath();c.moveTo(texSize*.5,texSize*.94);c.lineTo(texSize*(.2+.06*i),texSize*.1);c.stroke();}
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const baseGeometry=tier<=1?new THREE.OctahedronGeometry(.065):new THREE.SphereGeometry(.065,10,6),featherGeometry=new THREE.BufferGeometry(),positions=[],uv=[];
 const count=tier<=1?5:8;
 for(let i=0;i<count;i++){const a=i/count*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a),px=-dz*.045,pz=dx*.045;const corners=[[dx*.015+px,.02,dz*.015+pz],[dx*.015-px,.02,dz*.015-pz],[dx*.13-px,.29,dz*.13-pz],[dx*.13+px,.29,dz*.13+pz]];for(const [j,u,v] of [[0,0,1],[1,1,1],[2,1,0],[0,0,1],[2,1,0],[3,0,0]]){positions.push(...corners[j]);uv.push(u,v);}}
 featherGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));featherGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));featherGeometry.computeVertexNormals();
 const ownBase=new THREE.MeshStandardMaterial({color:0xe84c3d,roughness:.8}),ownFeathers=new THREE.MeshStandardMaterial({map:texture,alphaTest:.5,side:THREE.DoubleSide,roughness:1});
 const base=new THREE.Mesh(baseGeometry,skin?.materials?.base||ownBase),feathers=new THREE.Mesh(featherGeometry,skin?.materials?.feathers||ownFeathers);root.add(base,feathers);
 const triangles=(baseGeometry.index?.count||baseGeometry.attributes.position.count)/3+positions.length/9;
 return {root,triangles,textureSize:texSize,dispose(){baseGeometry.dispose();featherGeometry.dispose();texture.dispose();ownBase.dispose();ownFeathers.dispose();}};
}
export function createShuttleWorld(ctx,{tier=ctx.tier??1,level,registry,host,lang='vi',now=()=>performance.now(),walkIn=false}={}) {
 let viewSide=0;
 const center={x:-9,z:102},height=(x,z)=>ctx.world.footSurfaceY?.(x,z,ctx.pState.pos.y)??ctx.surfaceY(x,z,ctx.pState.pos.y),ground=height(center.x,center.z),player={x:center.x,y:ground,z:center.z+2.4,yaw:Math.PI};
 if(walkIn){player.x=ctx.pState.pos.x;player.z=ctx.pState.pos.z;}
 const group=new THREE.Group();group.name='shuttle2_court';ctx.scene.add(group);
 // Bác Toàn's 11m nameplate is 14.5m away: the former 8m filter left a
 // giant clipped "àn" at the edge of the close camera. Suppress world labels
 // for this view, preserving each material's state and the interaction API.
 const labels=hideNpcLabels(ctx);
 const phone=!!ctx.isTouch?.()&&Math.min(innerWidth,innerHeight)<=600;
 const skin=registry.skin(tier),shuttle=createShuttleMesh(tier,skin,{phone,night:document.documentElement.dataset.theme==='night'});shuttle.root.scale.setScalar(phone?1.55:1);group.add(shuttle.root);
 const circleGeo=new THREE.RingGeometry(2.37,2.4,48),circleMat=new THREE.MeshBasicMaterial({color:0x3dd6c6,side:THREE.DoubleSide,transparent:true,opacity:.55}),circle=new THREE.Mesh(circleGeo,circleMat);circle.rotation.x=-Math.PI/2;circle.position.set(center.x,ground+.015,center.z);group.add(circle);
 const receiverLabels=node('div',undefined,'shuttle-receivers');(host.querySelector('.shuttle-hud')||host).append(receiverLabels);
 const npcSpecs=Number(level)>=7?[{id:'my',x:center.x,z:center.z-2.4,shirt:0x3dd6c6,hair:0x282322,longHair:true},{id:'tung',x:center.x-2.4,z:center.z,shirt:0xffb347,hair:0x30241c},{id:'na',x:center.x+2.4,z:center.z,shirt:0xe84c3d,hair:0x30241c,longHair:true,scale:.78}]:[{id:'my',x:center.x,z:player.z-3,shirt:0x3dd6c6,hair:0x282322,longHair:true}];
 const people=npcSpecs.map(spec=>{const rig=makeHumanoid({shirt:spec.shirt,shorts:0x223a4a,hair:spec.hair,longHair:!!spec.longHair,backpack:0});rig.group.position.set(spec.x,height(spec.x,spec.z),spec.z);if(spec.scale)rig.group.scale.setScalar(spec.scale);rig.group.rotation.y=Math.atan2(player.x-spec.x,player.z-spec.z);group.add(rig.group);rig.playClip(shuttleClip('stance',tier));const chip=node('button',copyText(spec.id,undefined,lang),'shuttle-kit shuttle-world-name');chip.type='button';chip.dataset.aim=peopleIndex(spec.id);receiverLabels.append(chip);const resident=spec.id==='na'?nearbyCast(rig.group,'P13',tier,{standIn:rig.mesh}):null;if(resident)resident.group.scale.setScalar(1/(spec.scale??1));return {rig,spec,chip,resident,lastClip:0};});
 function peopleIndex(id){return id==='my'?0:id==='tung'?1:2;}
 const footGeo=new THREE.RingGeometry(.38,.43,32),footMat=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}),feet=new THREE.InstancedMesh(footGeo,footMat,people.length),dummy=new THREE.Object3D(),colour=new THREE.Color();feet.frustumCulled=false;group.add(feet);
 // WebGL LineBasicMaterial ignores linewidth. Phone trails use one instanced
 // tube draw so the accent stays several pixels wide on a high-DPR display.
 const trailCount=tier<=1?8:24,trailGeo=phone?new THREE.CylinderGeometry(.022,.022,1,5):new THREE.BufferGeometry(),trailPositions=new Float32Array((trailCount+1)*3);
 if(!phone)trailGeo.setAttribute('position',new THREE.BufferAttribute(trailPositions,3));
 const trailAccent=document.documentElement.dataset.theme==='night'?0xffb347:0xcf2b1b;
 const trailMat=phone?new THREE.MeshBasicMaterial({color:trailAccent,transparent:true,opacity:.9,depthWrite:false}):new THREE.LineBasicMaterial({color:0xffb347,transparent:true,opacity:.35}),trail=phone?new THREE.InstancedMesh(trailGeo,trailMat,trailCount):new THREE.Line(trailGeo,trailMat);trail.frustumCulled=false;group.add(trail);
 const effectGeo=new THREE.PlaneGeometry(.09,.05),effectMat=new THREE.MeshBasicMaterial({color:0xe84c3d,side:THREE.DoubleSide,transparent:true,opacity:.8}),effects=new THREE.InstancedMesh(effectGeo,effectMat,40);effects.frustumCulled=false;effects.count=0;group.add(effects);
 let glow=null;if(skin?.glow){glow=new THREE.Sprite(new THREE.SpriteMaterial({color:0xffd27a,transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false}));glow.scale.set(.35,.35,1);group.add(glow);}
 const unpose=addPose(()=>!dead?{...player,sit:false}:null);ctx.releaseKeys?.();ctx.life?.suppressAmbient.add('shuttle-opera');ctx.player.stopEmote?.();ctx.player.playClip?.(shuttleClip('stance',tier));
 const baseFov=ctx.camera.fov,startP=ctx.camera.position.clone(),startQ=ctx.camera.quaternion.clone(),spring=startP.clone(),velocity=new THREE.Vector3(),goal=new THREE.Vector3(),look=new THREE.Vector3(),error=new THREE.Vector3(),nextError=new THREE.Vector3(),projected=new THREE.Vector3(),baseQ=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),direction=new THREE.Vector3(),orient=new THREE.Quaternion();
 let born=now(),lastFrame=born,dead=false,endingAt=null,endP=null,endQ=null,endFov=baseFov,incoming=null,lastSeq=-1,ballPosition={x:player.x,y:player.y+.5,z:player.z},simTime=0,kickAt=-1000,kickKind='inside',petalAt=-1000,missToss=true,wasNpcContact=-1,viewWidth=innerWidth,viewHeight=innerHeight;
 const projection={landing:{x:0,y:0},head:{x:0,y:0},receivers:people.map(()=>({x:0,y:0}))};
 function project(x,y,z,out){projected.set(x,y,z).project(ctx.camera);out.x=(projected.x*.5+.5)*viewWidth;out.y=(-projected.y*.5+.5)*viewHeight;return out;}
 function arc(f,t) {const target={x:player.x+f.landing.xMm/1000,y:ground+f.landing.yMm/1000,z:player.z+f.landing.zMm/1000},source=f.beat===2?{x:player.x,y:ground+.9,z:player.z}:Number(level)<=5||level==='free'?missToss?{x:people[0].spec.x,y:ground+.9,z:people[0].spec.z}:{x:player.x,y:ground+.5,z:player.z}:{x:people[f.calledReceiver%people.length].spec.x,y:ground+.5,z:people[f.calledReceiver%people.length].spec.z};return {from:source,to:target,T:f.T,wind:{x:f.wind.xMm/1000,z:0}};}
 function update(f,s,t,aim,reducedMotion=false) {
  if(dead)return projection;labels.update();const dt=Math.min(.1,Math.max(0,(t-simTime)/1000));simTime=t;incoming=f;viewWidth=innerWidth;viewHeight=innerHeight;
  if(walkIn){const dx=center.x-player.x,dz=center.z+(viewSide?-2.4:2.4)-player.z,d=Math.hypot(dx,dz),step=Math.min(d,3*dt);if(d>.001){player.x+=dx*step/d;player.z+=dz*step/d;ctx.player.animate?.(dt,step/Math.max(dt,.001),t/1000,0);}}
  if(ctx.player.emoteId?.()===0)ctx.player.playClip?.(shuttleClip('stance',tier));
  const age=t-kickAt;ctx.player.group.position.y=player.y+shuttleJump(kickKind,age,tier);
  for(let i=0;i<people.length;i++){const p=people[i];p.resident?.update(dt);p.rig.animate(dt,0,t/1000,0);p.rig.tickEmote(dt);if(p.rig.emoteId()===0)p.rig.playClip(shuttleClip('stance',tier));dummy.position.copy(p.rig.group.position);dummy.position.y+=.02;dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.setScalar(i===aim?1.15:1);dummy.updateMatrix();feet.setMatrixAt(i,dummy.matrix);colour.setHex(i===aim?0xffb347:0x9fb3c8);feet.setColorAt(i,colour);project(p.spec.x,p.rig.group.position.y+1.95*(p.spec.scale||1),p.spec.z,projection.receivers[i]);p.chip.style.left=projection.receivers[i].x+'px';p.chip.style.top=projection.receivers[i].y+'px';p.chip.classList.toggle('called',i===f?.calledReceiver);p.chip.classList.toggle('selected',i===aim);}
  feet.instanceMatrix.needsUpdate=true;if(feet.instanceColor)feet.instanceColor.needsUpdate=true;
  if(f){if(lastSeq!==f.seq){lastSeq=f.seq;wasNpcContact=-1;}const flight=arc(f,t),p=flightAt(flight,Math.max(0,t-f.at));ballPosition=p;shuttle.root.position.set(p.x,p.y,p.z);const o=flightOrientation(flight,Math.max(0,t-f.at));direction.set(-o.axis.x,-o.axis.y,-o.axis.z).normalize();orient.setFromUnitVectors(up,direction);shuttle.root.quaternion.slerp(orient,reducedMotion?1:Math.min(1,dt/.12));shuttle.root.rotateY(reducedMotion?0:o.spin*.02);
   let previous=null;for(let i=0;i<=trailCount;i++){const q=flightAt(flight,Math.max(0,t-f.at-i*12));if(phone&&previous){direction.set(previous.x-q.x,previous.y-q.y,previous.z-q.z);const length=direction.length();dummy.position.set((previous.x+q.x)/2,(previous.y+q.y)/2,(previous.z+q.z)/2);dummy.quaternion.setFromUnitVectors(up,length?direction.divideScalar(length):up);dummy.scale.set(1,length,1);dummy.updateMatrix();trail.setMatrixAt(i-1,dummy.matrix);}else if(!phone){trailPositions[i*3]=q.x;trailPositions[i*3+1]=q.y;trailPositions[i*3+2]=q.z;}previous=q;}if(phone)trail.instanceMatrix.needsUpdate=true;else trailGeo.attributes.position.needsUpdate=true;trail.visible=!reducedMotion;
   project(flight.to.x,flight.to.y+.02,flight.to.z,projection.landing);if(t>=f.at&&t-f.at<100&&wasNpcContact!==f.seq){const receiver=people[f.calledReceiver%people.length];receiver.rig.playClip(shuttleClip(f.kind,tier));receiver.resident?.play('Kick',true);wasNpcContact=f.seq;}
  }
  project(player.x,player.y+1.8,player.z,projection.head);
  let count=0;const pigeons=f?.pigeonBlocks.length&&t>f.due-800&&t<f.due+250;
  if(pigeons)for(let i=0;i<8;i++){dummy.position.set(player.x-2.5+(t-(f.due-800))*.005+i*.15,ground+1.5+(i%3)*.13,player.z-1.5+(i%2)*.2);dummy.rotation.set(0,t*.01+i,Math.sin(t*.018+i)*.5);dummy.scale.set(3,1,2);dummy.updateMatrix();effects.setMatrixAt(count,dummy.matrix);effects.setColorAt(count++,colour.setHex(0x223a4a));}
  if(tier>=2&&!reducedMotion&&t-petalAt<600&&t>=petalAt)for(let i=0;i<32;i++){const a=i*2.4,r=(t-petalAt)/1000;dummy.position.set(player.x+Math.cos(a)*r,ground+.8+Math.sin(a)*r-r*r,player.z+Math.sin(a)*r);dummy.rotation.set(a+r,a,r);dummy.scale.setScalar(1);dummy.updateMatrix();effects.setMatrixAt(count,dummy.matrix);effects.setColorAt(count++,colour.setHex(0xe84c3d));}
  effects.count=glow?0:count;effects.instanceMatrix.needsUpdate=true;if(effects.instanceColor)effects.instanceColor.needsUpdate=true;if(glow)glow.position.copy(shuttle.root.position);
  return projection;
 }
 const offCamera=on('camera',(camera,mounted,dt)=>{
  const stamp=now();if(endingAt!==null){const u=Math.min(1,(stamp-endingAt)/600);camera.position.lerpVectors(endP,camera.position.clone(),u);baseQ.copy(camera.quaternion);camera.quaternion.slerpQuaternions(endQ,baseQ,u);camera.fov=endFov+(baseFov-endFov)*u;camera.updateProjectionMatrix();camera.updateMatrixWorld();if(u===1)offCamera();return;}
  if(dead||mounted)return;const heel=incoming?.kind==='heel'?-20*Math.PI/180:0,baseYaw=heel+viewSide*Math.PI,boom=4.2,safe=kiteCameraYaw(player.x,player.z,baseYaw,boom,trunkNear,player.x,player.z,player.y+1,player.y+2.3,baseYaw,Math.PI/6),yaw=Number.isFinite(safe)?safe:baseYaw;
  let distance=boom,raise=Number.isFinite(safe)?0:.8;for(let i=0;i<3;i++){const x=player.x+Math.sin(yaw)*distance,z=player.z+Math.cos(yaw)*distance;if(!trunkNear(x,z,1)&&!ctx.world.collide?.(x,z,.25))break;raise+=.35;distance*=.82;}
  goal.set(player.x+Math.sin(yaw)*distance,player.y+2.3+raise,player.z+Math.cos(yaw)*distance);const delta=Math.max(0,Math.min(.1,dt||.016)),omega=1.67834699/.15,decay=Math.exp(-omega*delta);error.copy(spring).sub(goal);nextError.copy(error).multiplyScalar(1+omega*delta).addScaledVector(velocity,delta).multiplyScalar(decay);velocity.multiplyScalar(1-omega*delta).addScaledVector(error,-omega*omega*delta).multiplyScalar(decay);spring.copy(goal).add(nextError);
  const blend=Math.min(1,(stamp-born)/600);camera.position.lerpVectors(startP,spring,blend);look.set(player.x,player.y+1,player.z-.35);if(incoming)look.lerp(goal.set(ballPosition.x,ballPosition.y,ballPosition.z),.25);camera.lookAt(look);baseQ.copy(camera.quaternion);camera.quaternion.slerpQuaternions(startQ,baseQ,blend);camera.fov=baseFov+((camera.aspect<1?68:55)-baseFov)*blend;camera.updateProjectionMatrix();camera.updateMatrixWorld();
 });
 function kick(kind){kickAt=simTime;kickKind=kind;ctx.player.stopEmote?.();ctx.player.playClip?.(shuttleClip(kind,tier));}
 function grade(v,t){missToss=v.grade==='miss';if(v.grade==='perfect')petalAt=t;if(v.grade==='miss')ctx.player.playClip?.(shuttleClip('miss',tier));}
 function destroy(){if(dead)return;dead=true;endingAt=now();endP=ctx.camera.position.clone();endQ=ctx.camera.quaternion.clone();endFov=ctx.camera.fov;unpose();ctx.releaseKeys?.();ctx.player.stopEmote?.();ctx.player.group.position.y=player.y;ctx.life?.suppressAmbient.delete('shuttle-opera');labels.restore();group.removeFromParent();receiverLabels.remove();for(const p of people){p.resident?.dispose();p.chip.remove();p.rig.disposeHelmet?.();p.rig.mesh.geometry.dispose();p.rig.mesh.skeleton?.dispose();p.rig.blob.geometry.dispose();p.rig.blob.material.dispose();}shuttle.dispose();for(const g of [circleGeo,footGeo,trailGeo,effectGeo])g.dispose();for(const m of [circleMat,footMat,trailMat,effectMat,glow?.material])m?.dispose();}
 function setSide(side){viewSide=side===1?1:0;if(!walkIn)player.z=center.z+(viewSide?-2.4:2.4);player.yaw=viewSide?0:Math.PI;const partner=people[0];partner.spec.z=center.z+(viewSide?2.4:-2.4);partner.rig.group.position.z=partner.spec.z;}
 return {update,kick,grade,destroy,projection,people,shuttle,group,setSide,stats:{tier,shuttleTriangles:shuttle.triangles,textureSize:shuttle.textureSize,drawCallsAdded:6,trailSegments:trailCount,npcs:people.length}};
}
