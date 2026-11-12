import { qaAllowed } from '../../qagate.js';
import { dietOn } from './flag.js';
// Report-only QA rule. Runtime profiles are owned by X0d; never infer one from input.
export function smallCasterRule(ctx) {
  const search=globalThis.location?.search || '';
  const enabled=qaAllowed() && (ctx.qaProfile ?? new URLSearchParams(search).get('qaProfile')) === 'T2M' && ctx.shadowOn;
  const result={on:!!enabled,casters:0,triangles:0};
  if(!enabled)return result;
  ctx.scene.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.castShadow||!o.geometry?.attributes.position)return;
    if(/^ground|^water$|^gfx_|^(act3d|hobby|chess|fish|kite|life_)/i.test(o.name))return;
    for(let p=o;p;p=p.parent)if(p.userData?.dyn||p.userData?.gfx2||p.userData?.gfxSys||/^(act3d|hobby|chess|fish|kite|life_)/i.test(p.name))return;
    const materials=[o.material].flat();if(materials.some(m=>!m||m.transparent))return;
    if(Object.keys(o.geometry.morphAttributes||{}).length)return;
    const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
    if(g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()>=.5)return;
    o.castShadow=false;result.casters++;result.triangles+=(g.index?.count??g.attributes.position.count)/3;
  });
  return result;
}

// Retain ownership before freezeStatic flattens static ancestry. Class A's
// published outputs are admitted separately after its ownership checks.
export function casterCullSources(scene) {
  const sources=new Set();
  scene.traverse(o=>{if(casterCandidate(o))sources.add(o);});
  return sources;
}
function casterCandidate(o) {
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.castShadow||!o.geometry?.attributes.position)return false;
  if(/^ground|^water$|^gfx_|^(act3d|hobby|chess|fish|kite|life_)/i.test(o.name))return false;
  for(let p=o;p;p=p.parent)if(p.userData?.dyn||p.userData?.gfx2||p.userData?.gfxSys||/^(act3d|hobby|chess|fish|kite|life_)/i.test(p.name))return false;
  if([o.material].flat().some(m=>!m||m.transparent))return false;
  return !Object.keys(o.geometry.morphAttributes||{}).length;
}
const culls=new WeakMap();
// Existing XB13 radius, in world metres. No additional distance threshold.
const SMALL_CASTER_RADIUS=.5;
function radiusScale(matrix) {
  // The maximum absolute row sum of M^T M bounds its largest eigenvalue.
  // This retains the usual maximum scale for orthogonal columns and also
  // bounds shear from a rotated child of a nonuniformly scaled ancestor.
  const e=matrix.elements;let scale2=0;
  for(let i=0;i<3;i++){
    let sum=0;
    for(let j=0;j<3;j++)sum+=Math.abs(e[4*i]*e[4*j]+e[4*i+1]*e[4*j+1]+e[4*i+2]*e[4*j+2]);
    scale2=Math.max(scale2,sum);
  }
  return Math.sqrt(scale2);
}
export function casterCull(ctx) {
  const search=globalThis.location?.search || '';
  const profile=ctx.qaProfile ?? new URLSearchParams(search).get('qaProfile');
  const enabled=dietOn(search) && (ctx.TIER===1 || qaAllowed() && profile==='T2M');
  const result={on:!!enabled,casters:0,triangles:0,buildMs:0};
  if(!enabled)return result;
  if(culls.has(ctx.scene))return {...culls.get(ctx.scene)};
  const begin=performance.now(),{THREE,scene}=ctx,cores=[];
  let movable=false;
  const fixed=o=>{
    for(let p=o;p&&p!==scene;p=p.parent)if(p.matrixAutoUpdate || p.userData?.dyn)return false;
    return true;
  };
  scene.updateMatrixWorld(true);
  scene.traverse(light=>{
    if(!light.isLight || !light.castShadow)return;
    const camera=light.shadow?.camera;
    // The game sun follows the player and expands in aerial mode. A one-time
    // decision against that moving core cannot safely persist after travel.
    // Keep those casters; never freeze a rig or add a frame-time repair writer.
    if(!light.isDirectionalLight || !camera?.isOrthographicCamera || !fixed(light) || !fixed(light.target) || camera.view?.enabled){movable=true;return;}
    const {left,right,top,bottom,zoom}=camera;
    if(![left,right,top,bottom,zoom].every(Number.isFinite) || right<=left || top<=bottom || zoom<=0){movable=true;return;}
    light.updateWorldMatrix(true,false);light.target.updateWorldMatrix(true,false);
    const position=new THREE.Vector3().setFromMatrixPosition(light.matrixWorld);
    const target=new THREE.Vector3().setFromMatrixPosition(light.target.matrixWorld);
    if(![...position.toArray(),...target.toArray()].every(Number.isFinite) || position.equals(target)){movable=true;return;}
    const view=new THREE.Matrix4().lookAt(position,target,camera.up).setPosition(position).invert();
    const cx=(left+right)/2,cy=(top+bottom)/2,dx=(right-left)/(2*zoom),dy=(top-bottom)/(2*zoom);
    cores.push({view,left:cx-dx,right:cx+dx,bottom:cy-dy,top:cy+dy});
  });
  if(!movable && cores.length){
    const center=new THREE.Vector3(),projected=new THREE.Vector3();
    scene.traverse(o=>{
      if(ctx.casterSources && !ctx.casterSources.has(o) || !casterCandidate(o))return;
      const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();
      const radius=g.boundingSphere.radius*radiusScale(o.matrixWorld);
      if(!Number.isFinite(radius) || radius<0 || radius>=SMALL_CASTER_RADIUS)return;
      center.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      if(!center.toArray().every(Number.isFinite))return;
      // Extrude the camera's XY core along the light direction: a caster beyond
      // near/far can still project into it. Keep every intersecting sphere and
      // every sphere seen by another shadow light, including boundary contact.
      if(!cores.every(core=>{
        projected.copy(center).applyMatrix4(core.view);
        return projected.x+radius<core.left || projected.x-radius>core.right || projected.y+radius<core.bottom || projected.y-radius>core.top;
      }))return;
      o.castShadow=false;result.casters++;result.triangles+=(g.index?.count??g.attributes.position.count)/3;
    });
  }
  result.buildMs=performance.now()-begin;
  culls.set(scene,Object.freeze({...result}));
  return result;
}
