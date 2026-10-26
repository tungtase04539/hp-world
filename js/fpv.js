import * as THREE from 'three';
import { FPV_KEY, preferences, clampPitch, damp, headWeight, rayTarget } from './fpv_math.js';

// Local render adaptation only. Shared geometry/materials and network state stay intact.
export function createFPV({camera, canvas, player, state, cam, footprint, blocked}) {
  let stored; try { stored=JSON.parse(localStorage.getItem(FPV_KEY)); } catch {}
  const settings=preferences(stored && typeof stored==='object' ? stored : {},matchMedia('(pointer:coarse)').matches);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const eye=new THREE.Vector3(), target=new THREE.Vector3(), direction=new THREE.Vector3();
  const eyePosition=new THREE.Vector3(),eyeQ=new THREE.Quaternion();
  const from=new THREE.Vector3(), fromQ=new THREE.Quaternion(), desiredQ=new THREE.Quaternion();
  const thirdFov=camera.fov;let fromFov=camera.fov;let cleanupAt=0;
  const patched=new Map(), uniform={value:0};
  const previousPosition=camera.position.clone(),previousQ=camera.quaternion.clone();
  let lastMount=null,lastSit=false,lastCarrierYaw=null;
  let active=false, elapsed=1, pitch=0, lookPitch=0, lookYaw=cam.yaw, intro=false, pointer=null, lastY=NaN;
  const hud=document.createElement('div');hud.className='fpv-tools pc-kit';hud.dataset.hud='fpv';
  hud.innerHTML='<button type="button" class="pc-btn" data-fpv-toggle>1 / 3 · V</button><details><summary>Góc nhìn / View</summary><div class="pc-panel"></div></details>';
  document.body.append(hud);
  const dot=document.createElement('span');dot.className='fpv-crosshair';dot.setAttribute('aria-hidden','true');document.body.append(dot);
  const panel=hud.querySelector('.pc-panel'), toggle=hud.querySelector('button');
  toggle.setAttribute('aria-pressed',String(settings.first));
  toggle.setAttribute('aria-label','Đổi góc nhìn / Switch view');
  function save(){try{localStorage.setItem(FPV_KEY,JSON.stringify(settings));}catch{}}
  for(const [key,label,min,max,step] of [['fov','FOV',55,95,1],['sensitivity','Độ nhạy / Sensitivity',.2,3,.1],['invert','Đảo trục Y / Invert Y'],['bob','Rung bước chân / Head bob'],['crosshair','Tâm ngắm / Crosshair'],['reduced','Giảm chuyển động / Reduced motion']]){
    const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type=min===undefined?'checkbox':'range';
    if(min!==undefined){input.min=min;input.max=max;input.step=step;input.value=settings[key];}else input.checked=settings[key];
    input.oninput=()=>{settings[key]=input.type==='checkbox'?input.checked:Number(input.value);save();};l.append(input);panel.append(l);
  }
  function setFirst(value){settings.first=!!value;toggle.setAttribute('aria-pressed',String(settings.first));save();if(!value)dot.hidden=true;if(!value&&document.pointerLockElement===canvas)document.exitPointerLock();}
  toggle.onclick=()=>setFirst(!settings.first);
  window.addEventListener('keydown',e=>{if(e.code!=='KeyV'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.closest?.('input,textarea,select,[contenteditable]')||(blocked()&&!document.body.classList.contains('interiorInside')))return;e.preventDefault();e.stopImmediatePropagation();setFirst(!settings.first);},true);
  window.addEventListener('hp3d:landmark-intro',()=>{intro=true;dot.hidden=true;if(document.pointerLockElement===canvas)document.exitPointerLock();});
  window.addEventListener('hp3d:landmark-intro-done',()=>{intro=false;});
  const canLook=()=>settings.first&&!intro&&!state.phoneOpen&&(!blocked()||document.body.classList.contains('interiorInside'))&&!hud.querySelector('details').open;
  function look(dx,dy){cam.yaw-=dx*.0022*settings.sensitivity;pitch=clampPitch(pitch+dy*.0022*settings.sensitivity*(settings.invert?-1:1));cam.lastDrag=performance.now();}
  canvas.addEventListener('click',()=>{if(canLook()&&!pointer&&matchMedia('(pointer:fine)').matches&&document.pointerLockElement!==canvas){try{canvas.requestPointerLock()?.catch?.(()=>{});}catch{}}});
  canvas.addEventListener('pointerdown',e=>{if(!canLook()||e.pointerType!=='touch'||e.clientX<innerWidth/2||pointer)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};});
  window.addEventListener('pointermove',e=>{
    if(!canLook())return;
    if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);
    else if(pointer?.id===e.pointerId){look(e.clientX-pointer.x,e.clientY-pointer.y);pointer.x=e.clientX;pointer.y=e.clientY;}
  });
  const release=e=>{if(pointer?.id===e.pointerId)pointer=null;};window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
  window.addEventListener('blur',()=>{pointer=null;});
  document.addEventListener('hp3d:phone-open',()=>{pointer=null;dot.hidden=true;if(document.pointerLockElement===canvas)document.exitPointerLock();});
  function adapt(mesh){
    if(patched.has(mesh)||!mesh.isMesh)return;
    let headAttachment=false;for(let parent=mesh.parent;parent&&parent!==player.group;parent=parent.parent)if(parent.isBone&&/^(head|hair|hat)/i.test(parent.name))headAttachment=true;
    if(!mesh.isSkinnedMesh&&!headAttachment)return;
    const geo=mesh.geometry.clone(),indices=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;if(mesh.isSkinnedMesh&&(!indices||!weights)){geo.dispose();return;}
    const mask=new Float32Array(geo.attributes.position.count);for(let i=0;i<mask.length;i++)mask[i]=headAttachment?1:headWeight(mesh.skeleton,indices.array,weights.array,i*4);
    geo.setAttribute('fpvHead',new THREE.BufferAttribute(mask,1));
    const original=mesh.material;
    const clone=m=>{const result=m.clone(),before=m.onBeforeCompile,cache=m.customProgramCacheKey.bind(m);result.onBeforeCompile=s=>{
      before.call(result,s);s.uniforms.fpvLocal=uniform;
      s.vertexShader='attribute float fpvHead; varying float vFpvHead;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFpvHead=fpvHead;');
      s.fragmentShader='uniform float fpvLocal; varying float vFpvHead;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(fpvLocal>.5 && vFpvHead>.35) discard;');
    };result.customProgramCacheKey=()=>cache()+'|fpv-head-v1';return result;};
    mesh.geometry=geo;mesh.material=Array.isArray(original)?original.map(clone):clone(original);patched.set(mesh,{geo,material:mesh.material});
    // customDepthMaterial remains unchanged, so the complete head casts shadows.
  }
  function update(dt, enabled=true){
    if(settings.first&&((state.mounted&&state.mounted!==lastMount)||(state.sit&&!lastSit))){cam.yaw=(state.mounted?.heading??state.yaw)+Math.PI;pitch=0;}
    const carrierYaw=state.mounted?.heading ?? (state.sit?state.yaw:null);
    if(settings.first&&carrierYaw!==null&&lastCarrierYaw!==null&&state.mounted===lastMount&&state.sit===lastSit)cam.yaw+=Math.atan2(Math.sin(carrierYaw-lastCarrierYaw),Math.cos(carrierYaw-lastCarrierYaw));
    lastCarrierYaw=carrierYaw;lastMount=state.mounted;lastSit=state.sit;
    const next=settings.first&&enabled&&!intro&&!blocked();
    camera.userData.fpv=next;

    if(next!==active){from.copy(previousPosition);fromQ.copy(previousQ);fromFov=camera.fov;elapsed=0;active=next;lookYaw=cam.yaw;lookPitch=pitch;lastY=NaN;}
    const hideReticle=!(active&&settings.crosshair);if(dot.hidden!==hideReticle)dot.hidden=hideReticle;uniform.value=active||elapsed<.18?1:0;
    if(!active){if(document.pointerLockElement===canvas)document.exitPointerLock();elapsed+=dt;const t=settings.reduced||reduced.matches?1:Math.min(1,elapsed/.18);const exitFov=fromFov+(thirdFov-fromFov)*t*t*(3-2*t);if(Math.abs(camera.fov-exitFov)>.001){camera.fov=exitFov;camera.updateProjectionMatrix();}camera.position.lerpVectors(from,camera.position,t*t*(3-2*t));camera.quaternion.slerpQuaternions(fromQ,camera.quaternion,t*t*(3-2*t));previousPosition.copy(camera.position);previousQ.copy(camera.quaternion);return false;}
    if(!state.mounted&&!state.sit){state.yaw=cam.yaw+Math.PI;player.group.rotation.y=state.yaw;}
    player.group.updateMatrixWorld(true);player.group.traverse(adapt);
    if(performance.now()>cleanupAt){cleanupAt=performance.now()+1000;for(const [mesh,entry] of patched){let attached=false;for(let parent=mesh;parent;parent=parent.parent)if(parent===player.group)attached=true;if(!attached){entry.geo.dispose();for(const m of Array.isArray(entry.material)?entry.material:[entry.material])m.dispose();patched.delete(mesh);}}}
    let head=null;player.group.traverse(o=>{if(o.isBone&&/^(Head|head)$/.test(o.name)){let visible=true;for(let parent=o;parent;parent=parent.parent)if(!parent.visible)visible=false;if(visible)head=o;}});
    eye.copy(state.pos);eye.y+=1.60;
    if(head){head.getWorldPosition(eye);eye.y+=.09;}
    // Suppress walking sway. A seated/riding head has a real forward offset:
    // retain it, otherwise the eye would remain behind the bent torso.
    if(!state.mounted&&!state.sit){eye.x=state.pos.x;eye.z=state.pos.z;}
    if(Number.isFinite(lastY))eye.y=lastY+(eye.y-lastY)*damp(dt,.10);lastY=eye.y;
    const eyeYaw=state.mounted||state.sit?state.yaw+Math.PI:cam.yaw;
    eye.x-=Math.sin(eyeYaw)*.12;eye.z-=Math.cos(eyeYaw)*.12;
    if(settings.bob&&!settings.reduced&&!reduced.matches&&!state.sit&&!state.mounted&&(state.onGround)&&(state.localSpeed>.1))eye.y+=Math.sin(performance.now()*.012)*.008;
    const a=settings.reduced||reduced.matches?1:damp(dt,.035);
    let delta=Math.atan2(Math.sin(cam.yaw-lookYaw),Math.cos(cam.yaw-lookYaw));lookYaw+=delta*a;lookPitch+=(pitch-lookPitch)*a;
    direction.set(-Math.sin(lookYaw)*Math.cos(lookPitch),-Math.sin(lookPitch),-Math.cos(lookYaw)*Math.cos(lookPitch));
    // Short eye offset is clipped against the same physical footprints as third person.
    const ux=eye.x-state.pos.x,uz=eye.z-state.pos.z,len=Math.hypot(ux,uz);
    if(footprint&&len){const allow=footprint.boom(state.pos.x,eye.y,state.pos.z,ux/len,0,uz/len,len,0,.025);if(allow<len){eye.x=state.pos.x+ux*allow/len;eye.z=state.pos.z+uz*allow/len;}}
    camera.position.copy(eye);target.copy(eye).add(direction);camera.lookAt(target);desiredQ.copy(camera.quaternion);
    elapsed+=dt;const t=settings.reduced||reduced.matches?1:Math.min(1,elapsed/.18),smooth=t*t*(3-2*t);
    camera.position.lerpVectors(from,eye,smooth);
    if(footprint && smooth<1){target.copy(camera.position).sub(eye);const distance=target.length();if(distance>.01){target.divideScalar(distance);const allow=footprint.boom(eye.x,eye.y,eye.z,target.x,target.y,target.z,distance,0,.05);if(allow<distance)camera.position.copy(eye).addScaledVector(target,allow);}}
    camera.quaternion.slerpQuaternions(fromQ,desiredQ,smooth);
    const fov=fromFov+(settings.fov-fromFov)*smooth;
    if(camera.near!==.06||Math.abs(camera.fov-fov)>.001){camera.near=.06;camera.fov=fov;camera.updateProjectionMatrix();}
    previousPosition.copy(camera.position);previousQ.copy(camera.quaternion);eyePosition.copy(camera.position);eyeQ.copy(camera.quaternion);
    return true;
  }
  return {settings,setFirst,update,get active(){return settings.first&&!state.phoneOpen&&!intro&&(active||document.body.classList.contains('interiorInside'));},get roomEnabled(){return settings.first&&!state.phoneOpen&&!intro;},get selected(){return settings.first;},get suspended(){return intro;},
    copyEyeCamera(output){output.copy(camera);output.position.copy(eyePosition);output.quaternion.copy(eyeQ);output.fov=settings.fov;output.near=.06;output.updateProjectionMatrix();},
    applyRoomCamera(roomCamera,me,floor=0){
      if(!settings.first||intro||!me||state.phoneOpen)return false;
      if(dot.hidden===settings.crosshair)dot.hidden=!settings.crosshair;roomCamera.near=.06;roomCamera.fov=settings.fov;roomCamera.position.set(Math.max(.25,me.x),floor+(me.seat?1.35:1.62),Math.max(.25,me.z));
      direction.set(-Math.sin(cam.yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(cam.yaw)*Math.cos(pitch));target.copy(roomCamera.position).add(direction);roomCamera.lookAt(target);roomCamera.updateProjectionMatrix();return true;
    },
    accepts(point,radius,reach){camera.getWorldDirection(direction);if(!rayTarget(camera.position,direction,point,radius,reach))return false;const distance=camera.position.distanceTo(point);return !footprint||footprint.boom(camera.position.x,camera.position.y,camera.position.z,direction.x,direction.y,direction.z,distance,0,.1)>=distance-(radius||.65);}};
}
