// Exclusions shared by all transforms. Conservative ownership is intentional.
const lookupNames = /^(?:ground.*|water|npc4_local|Spine02|Head|Hips|Neck|neck|Left(?:Foot|Arm|ForeArm|Hand|UpLeg|Leg)|Right(?:Foot|Arm|ForeArm|Hand|UpLeg|Leg))$/;
const activity = /^(?:act3d|hobby|chess|fishing|fish_|kite|life_|npc4_local)/i;
// Scene-wide catalogues are data, not owners of every static mesh in the city.
const sceneCatalogues = new Set(['npc4PropsPeople', 'gfx4hSharedWarm', 'foodRoomBudget']);
export function exclusion(o, ctx, { instances = false } = {}) {
  const { THREE, farSet } = ctx;
  if (!o.isMesh || o.isSkinnedMesh || (o.isInstancedMesh && !instances)) return 'object type';
  if(ctx.scene){let root=o;while(root.parent)root=root.parent;if(root!==ctx.scene)return 'detached';}
  for (let p=o;p;p=p.parent) {
    if (p.userData?.dyn) return 'dyn ancestor';
    if (!p.visible) return 'hidden';
    if (activity.test(p.name || '') || /^board[3d_-]/i.test(p.name || '')) return 'activity root';
    if (p.userData?.gfx2 || (p.userData?.gfxSys && p.userData.gfxSys !== 'diet') || /^gfx_/.test(p.name || '')) return 'other GFX2 owner';
    if (/^lm_/.test(p.name || '')) return 'landmark lookup prefix';
    if (farSet?.has(p) || p.userData?.farHide) return 'farHide';
    if (p.userData?.noMerge) return 'noMerge';
    // Unknown metadata may carry a visibility/update handle. Do not transfer it
    // to a replacement mesh, including metadata on a soon-to-be-flattened root.
    if (Object.keys(p.userData || {}).some(key=>!p.isScene || !sceneCatalogues.has(key))) return 'userData owner';
  }
  if (lookupNames.test(o.name) || /^life_/.test(o.name)) return 'lookup name';
  // lm_* and cell lookup removals run before freeze; retain their public identities too.
  if (/^lm_/.test(o.name)) return 'landmark lookup prefix';
  if (farSet?.has(o) || o.userData?.farHide) return 'farHide';
  // main.enableNearView retains these exact object handles, including mrg*.
  // A deferred publisher cannot replace a cell owned by that visibility list.
  if (/_-?\d+,-?\d+$/.test(o.name || '')) return 'cell visibility owner';
  if (o.layers.mask !== 1) return 'layers';
  if (o.renderOrder !== 0) return 'renderOrder';
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.onAfterRender !== THREE.Object3D.prototype.onAfterRender) return 'render callback';
  if (o.customDepthMaterial || o.customDistanceMaterial) return 'custom shadow material';
  const m=o.material,g=o.geometry;
  if (!m || Array.isArray(m)) return 'array material';
  if (m.transparent) return 'transparent';
  if (m.displacementMap || m.alphaHash) return 'object-space material';
  if (m.blending !== THREE.NormalBlending && m.blending !== THREE.NoBlending) return 'custom blending';
  if ((m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && !ctx.materialAllowlist?.has(m)) || m.isShaderMaterial || m.isRawShaderMaterial) return 'onBeforeCompile';
  if (m.onBeforeRender !== THREE.Material.prototype.onBeforeRender) return 'material callback';
  if (o.userData?.noMerge) return 'noMerge';
  if (!g?.attributes.position || Object.keys(g.morphAttributes || {}).length) return 'morph or missing positions';
  if (o.children.length) return 'children';
  const n=g.attributes.position.count,range=g.drawRange;
  if (range.start !== 0 || (Number.isFinite(range.count) && range.count < (g.index?.count ?? n))) return 'drawRange';
  for (const [name,a] of Object.entries(g.attributes)) {
    if (a.isInstancedBufferAttribute || !a.array && !a.data?.array || a.count !== n || a.isGLBufferAttribute || a.isFloat16BufferAttribute) return 'attribute set';
    if (['position','normal','tangent'].includes(name) && (a.normalized || !(a.array instanceof Float32Array || a.data?.array instanceof Float32Array))) return 'transform attribute type';
  }
  if (Math.abs(o.matrixWorld.determinant()) < 1e-12) return 'singular transform';
  return null;
}
export function selectedClasses(search = globalThis.location?.search || '', qa = false) {
  const p=new URLSearchParams(search),only=qa&&p.has('dietOnly')?new Set(p.get('dietOnly').split(',')):null,skip=qa?new Set((p.get('dietSkip')||'').split(',')):new Set();
  // No class has passed the box gates. A remains available for explicit local QA.
  return name => !!only?.has(name) && !skip.has(name);
}
export function attributeSignature(g) {
  return Object.entries(g.attributes).sort(([a],[b])=>a.localeCompare(b)).map(([n,a])=>`${n}:${a.itemSize}:${+a.normalized}:${(a.array||a.data.array).constructor.name}:${a.gpuType??''}`).join('|');
}
export function landmarkKey(o) {
  for (let p=o;p;p=p.parent) { const m=/^lmp_([^_]+)/.exec(p.name || ''); if(m)return m[1]; }
  return '';
}

// Structural call estimates, before camera/frustum/occlusion culling. A single
// material is one draw; material arrays submit their active geometry groups.
// Use the same first exclusion as the builder, never a parallel owner heuristic.
export function blockerCensus(scene, ctx) {
  const rows=new Map();
  const visit=o=>{
    if(!o.isMesh)return;
    const blocker=ctx.ownerReasons?.get(o) || exclusion(o,ctx) || ctx.rejectionReasons?.get(o) || 'eligible';
    const materialType=Array.isArray(o.material)?'ArrayMaterial':o.material?.type || 'missing';
    let visible=blocker!=='detached';for(let p=o;p;p=p.parent)if(!p.visible)visible=false;
    let estimatedCalls=0;
    if(visible && (!o.isInstancedMesh || o.count>0)){
      if(Array.isArray(o.material)){
        const range=o.geometry?.drawRange;
        estimatedCalls=(o.geometry?.groups || []).filter(g=>o.material[g.materialIndex]?.visible!==false &&
          Math.min(g.start+g.count,(range?.start || 0)+(range?.count ?? Infinity))>Math.max(g.start,range?.start || 0)).length;
      }else if(o.material?.visible!==false)estimatedCalls=1;
    }
    const key=`${blocker}|${materialType}`,row=rows.get(key) || {blocker,materialType,meshes:0,estimatedCalls:0};
    row.meshes++;row.estimatedCalls+=estimatedCalls;rows.set(key,row);
  };
  if(ctx.sources)ctx.sources.forEach(visit);else scene.traverse(visit);
  return [...rows.values()].sort((a,b)=>a.blocker.localeCompare(b.blocker)||a.materialType.localeCompare(b.materialType));
}

// The one audited shader exception: roadnet meshes are already world-space with
// identity transforms. Its vertex hook passes uv/aSurf/aZeb through and computes
// modelMatrix * transformed. No shader or uniform is changed by repackaging.
// Resolve the actual instance from the scene; never allow by material name alone.
export function roadMaterialAllowlist(scene, THREE) {
  const allow=new Set(),identity=new THREE.Matrix4();
  scene.traverse(o=>{
    const m=o.material,a=o.geometry?.attributes;
    if(!/^roads_-?\d+,-?\d+$/.test(o.name)||!m?.isMeshPhongMaterial||m.name!=='roadnet'||!o.matrixWorld.equals(identity))return;
    if(!['roadnet-v4-lanes-wet','roadnet-v4-lanes-wet-lite'].includes(m.customProgramCacheKey()))return;
    if(!m.userData?.tex?.isDataArrayTexture||a?.aSurf?.itemSize!==4||a?.aZeb?.itemSize!==2)return;
    allow.add(m);
  });
  // Any non-identity consumer makes the shared shader unsafe to bake.
  scene.traverse(o=>{if(allow.has(o.material)&&!o.matrixWorld.equals(identity))allow.delete(o.material);});
  return allow;
}
