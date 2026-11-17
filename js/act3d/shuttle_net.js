import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {on,addPose} from '../gamehooks.js';
import {makeHumanoid} from '../character.js';
import {createShuttleMesh,hideNpcLabels} from './shuttle.js';
import {shuttleClip} from './shuttle_anim.js';
import {SHUTTLE_COURT} from '../shared/shuttle_court.js';
import {NET_CELLS,NET_COURT} from '../shared/shuttle_net.js';
export function createNetWorld(ctx,{court=SHUTTLE_COURT,tier=ctx.tier??1,level=9,skin=null}={}) {
 const labels=hideNpcLabels(ctx);
 const group=new THREE.Group();group.name='shuttle_temporary_net';group.userData.dyn=true;group.position.set(court.x,ctx.world.groundHeightNoDeck(court.x,court.z)+.04,court.z);group.rotation.y=court.yaw*Math.PI/180;ctx.scene.add(group);
 const ground=group.position.y;let a=group.rotation.y,co=Math.cos(a),si=Math.sin(a);const world=(x,z)=>({x:court.x+co*x+si*z,z:court.z-si*x+co*z}),local=(x,z)=>({x:co*(x-court.x)-si*(z-court.z),z:si*(x-court.x)+co*(z-court.z)});
 const linePoints=[];for(const [x1,z1,x2,z2]of [[-5,-2.5,5,-2.5],[5,-2.5,5,2.5],[5,2.5,-5,2.5],[-5,2.5,-5,-2.5],[-5,0,5,0],[-5,-1.25,5,-1.25],[-5,1.25,5,1.25]])linePoints.push(x1,.012,z1,x2,.012,z2);
 const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(linePoints,3)),new THREE.LineBasicMaterial({color:0xf2f6e5}));group.add(lines);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=tier===1?128:256;const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.strokeStyle='rgba(229,239,224,.85)';c.lineWidth=1.5;for(let p=0;p<=canvas.width;p+=8){c.beginPath();c.moveTo(p,0);c.lineTo(p,canvas.height);c.moveTo(0,p);c.lineTo(canvas.width,p);c.stroke();}c.fillStyle='#f2f6e5';c.fillRect(0,0,canvas.width,3);c.fillRect(0,canvas.height-1,canvas.width,1);
 // Alpha-test mip averages erased the fine net at the portrait distance.
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
 const netGeo=tier===1?new THREE.BoxGeometry(10,1.5,.025):new THREE.PlaneGeometry(10,1.5,1,1);netGeo.translate(0,.75,0);
 const postGeos=[-5.15,5.15].map(x=>{const g=new THREE.BoxGeometry(.075,1.65,.075);g.translate(x,.825,0);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,.01,.99);return g;});
 const mesh=new THREE.Mesh(mergeGeometries([netGeo,...postGeos]),new THREE.MeshBasicMaterial({map:texture,alphaTest:.04,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));group.add(mesh);netGeo.dispose();postGeos.forEach(g=>g.dispose());
 const targetGeo=new THREE.PlaneGeometry(3.25,1.16).rotateX(-Math.PI/2),targets=new THREE.InstancedMesh(targetGeo,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}),6),dummy=new THREE.Object3D(),colour=new THREE.Color();targets.frustumCulled=false;group.add(targets);
 const ringGeo=new THREE.RingGeometry(.33,.38,tier===1?24:40).rotateX(-Math.PI/2),rings=new THREE.InstancedMesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,depthTest:false}),2);rings.frustumCulled=false;rings.renderOrder=8;group.add(rings);
 const shuttle=createShuttleMesh(tier,skin);group.add(shuttle.root);
 const specs=Number(level)===10?[{x:0,z:-1.75,shirt:0x3dd6c6},{x:-3,z:1.6,shirt:0xffb347},{x:3,z:-1.75,shirt:0xb084cc}]:[{x:0,z:-1.75,shirt:0x3dd6c6}];
 const people=specs.map(s=>{const rig=makeHumanoid({shirt:s.shirt,shorts:0x1c3548,hair:0x302832,backpack:0});rig.group.position.set(s.x,0,s.z);rig.group.rotation.y=s.z<0?0:Math.PI;group.add(rig.group);rig.playClip(shuttleClip('stance',tier));return {rig,...s};});
 let dead=false,simTime=0,lastSeq=-1,aiming=false,position=local(ctx.pState.pos.x,ctx.pState.pos.z),projection={landing:{x:0,y:0},head:{x:0,y:0},receivers:[]},current=null;
 const origin=performance.now(),startPos=ctx.camera.position.clone(),startQ=ctx.camera.quaternion.clone(),startFov=ctx.camera.fov,look=new THREE.Vector3(),q=new THREE.Quaternion();
 const offPose=addPose(()=>{if(dead)return null;const p=world(position.x,position.z);return {...p,y:ground,yaw:a+Math.PI,sit:false};});
 // Portrait starts from the design's 66-degree horizontal field, then fits the
 // 10m net and both posts inside a 4% edge gutter. THREE expects vertical FOV.
 const postDepth=(6.5*6.5+2.5*(4-1.65))/Math.hypot(6.5,2.5),portraitTan=Math.max(Math.tan(66*Math.PI/360),5.25/(postDepth*.92));
 const offCamera=on('camera',(camera,mounted)=>{if(dead||mounted)return;const blend=Math.min(1,(performance.now()-origin)/600),p=world(0,6.5),fov=camera.aspect<1?2*Math.atan(portraitTan/camera.aspect)*180/Math.PI:50;camera.position.lerpVectors(startPos,new THREE.Vector3(p.x,ground+4,p.z),blend);look.set(court.x,ground+1.5,court.z);camera.lookAt(look);q.copy(camera.quaternion);camera.quaternion.slerpQuaternions(startQ,q,blend);camera.fov=startFov+(fov-startFov)*blend;camera.updateProjectionMatrix();camera.updateMatrixWorld();});
 const project=(x,y,z)=>{const p=world(x,z),v=new THREE.Vector3(p.x,ground+y,p.z).project(ctx.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-.5*v.y+.5)*innerHeight};};
 function update(f,result,t,aim=1,reduced=false) {
  if(dead)return projection;labels.update();const dt=Math.max(0,Math.min(.1,(t-simTime)/1000));simTime=t;current=f;
  if(f){const receiving=f.receiving!==false;shuttle.root.visible=true;rings.visible=receiving;const to={x:f.landing.xMm/1000,z:f.landing.zMm/1000},dx=to.x-position.x,dz=to.z-position.z,d=Math.sqrt(dx*dx+dz*dz),step=receiving?Math.min(d,NET_COURT.speed/1000*dt):0;if(d>.001&&step){position.x+=dx*step/d;position.z+=dz*step/d;ctx.player.animate?.(dt,step/Math.max(dt,.001),t/1000,0);}
   const u=Math.max(0,Math.min(1,(t-f.at)/f.T)),y=f.raised?1.8:Math.max(.25,.55+2.8*4*u*(1-u));
   if(receiving)shuttle.root.position.set(to.x*u,y,-1.6+(to.z+1.6)*u);else shuttle.root.position.set(position.x+(to.x-position.x)*u,y,position.z+(-to.z-position.z)*u);shuttle.root.rotation.z=(reduced?0:t*.003);
   if(lastSeq!==f.seq){lastSeq=f.seq;people[0].rig.playClip(shuttleClip(f.ai?.smash?'smash':'inside',tier));}
   dummy.position.set(to.x,.024,to.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(Math.max(.3,Math.min(2,1+2*(1-u))));dummy.updateMatrix();rings.setMatrixAt(0,dummy.matrix);rings.setColorAt(0,colour.setHex(f.far?0xef6a70:0xffb347));
   dummy.position.set(position.x,1.8,position.z);dummy.scale.setScalar(f.raised?.8:0);dummy.updateMatrix();rings.setMatrixAt(1,dummy.matrix);rings.setColorAt(1,colour.setHex(0xef536a));
   projection.landing=project(to.x,.05,to.z);projection.head=project(position.x,1.9,position.z);
  }else{shuttle.root.visible=false;rings.visible=false;}
  for(let i=0;i<6;i++){const cell=NET_CELLS[i];dummy.position.set(cell[0]/1000,.018,-cell[1]/1000);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();targets.setMatrixAt(i,dummy.matrix);targets.setColorAt(i,colour.setHex(i===aim?0xffb347:0x8dd8cb));}targets.visible=aiming;targets.instanceMatrix.needsUpdate=true;targets.instanceColor.needsUpdate=true;rings.instanceMatrix.needsUpdate=true;if(rings.instanceColor)rings.instanceColor.needsUpdate=true;
  for(const p of people){p.rig.animate(dt,0,t/1000,0);p.rig.tickEmote(dt);if(p.rig.emoteId()===0)p.rig.playClip(shuttleClip('stance',tier));}
  projection.receivers=NET_CELLS.map(c=>project(c[0]/1000,.05,-c[1]/1000));return projection;
 }
 function kick(kind){ctx.player.stopEmote?.();ctx.player.playClip?.(shuttleClip(kind,tier));}
 function destroy(){if(dead)return;const p=world(position.x,position.z);dead=true;offCamera();offPose();labels.restore();group.removeFromParent();ctx.pState.pos.x=p.x;ctx.pState.pos.z=p.z;ctx.pState.yaw=a+Math.PI;ctx.player.stopEmote?.();ctx.camera.fov=startFov;ctx.camera.updateProjectionMatrix();for(const p of people){p.rig.mesh.geometry.dispose();p.rig.mesh.skeleton?.dispose();p.rig.blob.geometry.dispose();p.rig.blob.material.dispose();}shuttle.dispose();for(const o of [lines,mesh,targets,rings]){o.geometry.dispose();o.material.dispose();}texture.dispose();}
 return {group,people,projection,shuttle,update,kick,destroy,setAiming:v=>{aiming=v;},setSide(side){const p=world(position.x,position.z);a=court.yaw*Math.PI/180+(side===1?Math.PI:0);co=Math.cos(a);si=Math.sin(a);group.rotation.y=a;position=local(p.x,p.z);},get current(){return current;},stats:{tier,extraDrawCalls:6,npcs:people.length,shuttleTriangles:shuttle.triangles}};
}
