import * as THREE from 'three';
// One unlit marker, shared renderer/camera; no shadow, collider or frame DB work.
export function createWorldCoach(ctx,{registerLayer,unregisterLayer,getMapInfo,getRoute}={}) {
  let target=null,marker=null;
  const position=()=>typeof target==='function'?target():target;
  const material=new THREE.MeshBasicMaterial({color:0xffdc68,transparent:true,opacity:.65,depthWrite:false});
  const beamGeometry=new THREE.CylinderGeometry(.15,.6,9,8,1,true),arrowGeometry=new THREE.ConeGeometry(.7,1.4,8);
  function clear(){if(marker){ctx.scene.remove(marker);marker=null;}target=null;unregisterLayer?.('coach');}
  function point(value){clear();
    // A tracked map route is the single source of truth for the world marker.
    // Lesson targets remain the fallback when no route is being followed.
    const tracked=()=>getMapInfo?.().destination|| (typeof value==='function'?value():value);
    target=tracked;marker=new THREE.Group();marker.name='coach-world-marker';const beam=new THREE.Mesh(beamGeometry,material),arrow=new THREE.Mesh(arrowGeometry,material);beam.position.y=5;arrow.position.y=2;arrow.rotation.z=Math.PI;marker.add(beam,arrow);ctx.scene.add(marker);
    let cached=null,from=null,goal=null;
    registerLayer?.('coach',{label:'Linh · nhập môn',draw({ctx:o,project}){const p=position();if(!p)return;const player=ctx.pState?.pos,info=getMapInfo?.(),tracked=info?.destination; if(getRoute&&!tracked&&(!from||!goal||Math.hypot(player.x-from.x,player.z-from.z)>12||Math.hypot(p.x-goal.x,p.z-goal.z)>3)){cached=getRoute(p);from={...player};goal={...p};}const route=tracked?info?.route?.points:getRoute?cached?.points:info?.route?.points;if(route?.length){o.beginPath();route.forEach(([x,z],i)=>{const q=project(x,z);i?o.lineTo(...q):o.moveTo(...q);});o.strokeStyle='#ffdc68';o.lineWidth=4;o.stroke();}const q=project(p.x,p.z);o.beginPath();o.arc(...q,7,0,Math.PI*2);o.fillStyle='#ffdc68';o.fill();}});
  }
  const v=new THREE.Vector3(),view=new THREE.Vector3();
  return {point,clear,project(value){const p=getMapInfo?.()?.destination||(typeof value==='function'?value():value);if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return null;const y=Number.isFinite(p.y)?p.y:ctx.surfaceY(p.x,p.z);marker?.position.set(p.x,y,p.z);v.set(p.x,y+3,p.z);view.copy(v).applyMatrix4(ctx.camera.matrixWorldInverse);v.project(ctx.camera);return {x:v.x,y:v.y,z:v.z,behind:view.z>=0};},destroy(){clear();material.dispose();beamGeometry.dispose();arrowGeometry.dispose();}};
}
