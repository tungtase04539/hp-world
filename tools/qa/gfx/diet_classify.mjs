// Reuse X0b's shipped rule table without stamping userData on the measured scene.
import { RULES, SUBSYSTEMS, subsystemOf } from '../../../js/gfx/subsys.js';
export function classifier(hp) {
  const known = new WeakMap(), seen = new WeakSet();
  function gather(v, sys, depth = 0) {
    if (!v || typeof v !== 'object' || seen.has(v) || depth > 4) return;
    seen.add(v);
    if (v.isObject3D) { if (v !== hp.scene) known.set(v, sys); return; }
    if (ArrayBuffer.isView(v)) return;
    for (const [k, x] of Object.entries(v)) if (!['scene','camera','renderer','parent','geometry','material','uniforms','userData'].includes(k)) gather(x, sys, depth + 1);
  }
  for (const [v, s] of [[hp.world?.trees,'veg'],[hp.horizonCity,'cityx'],[hp.traffic,'traffic'],[hp.npc4,'npc'],[hp.player,'actors'],[hp.vehicles,'actors'],[hp.world?.props,'street'],[hp.world?.lmProc,'landmarks'],[hp.world?.fabric?.meshes,'buildings']]) gather(v,s);
  return o => {
    const explicit = subsystemOf(o); if (explicit !== 'other') return explicit;
    for (let p=o;p;p=p.parent) if (known.has(p)) return known.get(p);
    for (let p=o;p;p=p.parent) for (const [sys,re] of RULES) if (re.test(p.name || '')) return sys;
    const materials=[o.material].flat().filter(Boolean);
    if(materials.some(m=>m.name==='roadnet'))return 'street';
    if(materials.some(m=>/^cellAtlas|^cellmat_|^cell_|^facade/.test(m.name||'')))return 'buildings';
    return 'other';
  };
}
export function prefix(name) { return (name || '(unnamed)').replace(/_-?\d+,-?\d+$/, '').replace(/(?:_\d+)+$/, '').slice(0,80); }
export function blocker(o, far) {
  if (o.isInstancedMesh) return 'instanced';
  for (let p=o;p;p=p.parent) if (p.userData?.dyn) return 'dyn';
  if (o.layers.mask !== 1) return 'layers';
  if (o.userData?.noMerge) return 'noMerge';
  if (Array.isArray(o.material)) return 'array material';
  if (!o.material?.isMeshLambertMaterial) return 'non-Lambert';
  if (o.material.transparent) return 'transparent';
  if (far.has(o) || o.userData?.farHide) return 'farHide';
  if (Object.keys(o.geometry?.attributes || {}).some(k=>!['position','normal','color','uv'].includes(k))) return 'attribute set';
  return /^mrg/.test(o.name) ? 'already merged' : 'single-in-bucket';
}
export { SUBSYSTEMS };
