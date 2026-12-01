import { qaAllowed } from '../../qagate.js';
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
