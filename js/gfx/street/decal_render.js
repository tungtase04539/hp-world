// Decals own instance buffers/geometry and leases, never the shared XB3 library/materials.
import {Matrix4, Vector3} from 'three';
import {STREET_RULES} from './street_data.js';
import {BUDGET, SHARES} from '../budget.js';
import {registerWarm} from '../warmup.js';

const PROFILES = ['T3','T2','T2M','T1','T0'];
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
let factoryNumber = 0; // Resource registration identity only; never used in a plan or placement.
const parentCollections = ['items','facades','bikes','bikeRows','seats'];
function retainedParents(plan) {
  const parents = new Map(parentCollections.map(key => [key,new Set((plan[key] || []).map(row=>row.id))]));
  parents.set('bays',new Set((plan.input?.bays || []).map(row=>row.id))); return parents;
}
function matrixFor(d) {
  const P = d.surface?.footprint, normal = d.surface?.normal;
  if (!Array.isArray(P) || P.length !== 4 || P.some(p=>p.length !== 3 || !p.every(Number.isFinite)) || !Array.isArray(normal) || normal.length !== 3 || !normal.every(Number.isFinite)) throw Error('Invalid decal surface '+d.id);
  const a = new Vector3(...P[0]), b = new Vector3(...P[1]), c = new Vector3(...P[2]), e = new Vector3(...P[3]);
  // PlaneGeometry +Y maps toward the first footprint edge; +Z points up from the pavement.
  const u = b.clone().sub(a), v = a.clone().sub(e), n = new Vector3().crossVectors(u,v).normalize();
  const center = a.clone().add(c).multiplyScalar(.5), bias = d.depthBias;
  if (!(u.length() > .001 && v.length() > .001) || n.y < .98 || !Number.isFinite(bias) || bias < 0 || bias > .003 || n.dot(new Vector3(...normal)) < .999 || a.clone().add(c).sub(b).sub(e).length() > .001) throw Error('Nonplanar decal surface '+d.id);
  center.y += bias; // Keep X/Z exactly inside the sampled pavement/parent footprint.
  return new Matrix4().makeBasis(u,v,n).setPosition(center);
}
function bytesOf(mesh) {
  const buffers = new Set([mesh.instanceMatrix.array.buffer]);
  if (mesh.geometry.index) buffers.add(mesh.geometry.index.array.buffer);
  for (const attribute of Object.values(mesh.geometry.attributes)) buffers.add(attribute.array.buffer);
  return [...buffers].reduce((sum,b)=>sum+b.byteLength,0);
}

export function buildStreetDecals(plan,options={}) {
  const {library,tokens,renderer} = options, profile = options.profile || plan.profile;
  if (!PROFILES.includes(profile) || profile !== plan.profile) throw Error('Decal profile must match the finished plan');
  if (!library || !tokens || !renderer || typeof library.acquire !== 'function' || typeof library.release !== 'function' || typeof tokens.resolve !== 'function') throw Error('Inject the existing library, tokens and renderer');
  if (library.profile && library.profile !== profile) throw Error('Shared library profile mismatch');
  const meshes = [], batches = [], parents = retainedParents(plan), diagnostics = [], sources = [...(plan.decals || [])].sort((a,b)=>cmp(a.id,b.id));
  const manifest = options.texManifest, published = new Map((manifest?.rows || []).map(r=>[r.uid,r])), files = new Set((manifest?.files || []).map(f=>f.path));
  let disposed = false, lost = false, visible = true, generation = 0, camera = null;
  const counts = {planned:sources.length,rendered:0,policyDisabled:0,orphaned:0,missingArt:0,invalid:0};
  let pools = [], ready;
  const canvas = renderer.domElement;
  const warm = options.registerWarm ?? registerWarm, warmId = 'street-decals/'+(++factoryNumber), mounts = new Map();
  const restoreTextures = new Set();
  let acquiredPools = false, lostBeforePoolCapture = false;
  if (typeof warm !== 'function') throw Error('Invalid warm registration function');
  const streetCalls = Math.floor((BUDGET[profile].callsMain ?? BUDGET[profile].callsTotal)*STREET_RULES.caps.draw_calls_street_share[profile]);
  const allocation = options.allocation;
  if (options.maxPoolsPerCell !== undefined && (!Number.isInteger(options.maxPoolsPerCell) || options.maxPoolsPerCell < 1)) throw Error('Invalid decal pool allocation');
  if (allocation && !['otherStreetCalls','otherStreetTriangles'].every(k=>Number.isFinite(allocation[k]) && allocation[k] >= 0)) throw Error('Invalid measured street allocation');
  if (options.maxPoolsPerCell > 1 && !allocation) throw Error('Pool splits require measured remaining street budget');
  function releaseBatches(owned) {
    for (const b of owned.splice(0)) {
      b.unwarm?.(); b.mesh.removeFromParent(); b.mesh.geometry.dispose(); b.mesh.dispose(); library.release(b.lease);
    }
  }
  function release() {
    releaseBatches(batches);
    meshes.length = 0; counts.rendered = 0;
  }
  function update(nextCamera=camera, view={}) {
    camera = nextCamera; if (typeof view.visible === 'boolean') visible = view.visible;
    const p = camera?.position || camera, radius = STREET_RULES.caps.lod_radius_m[profile][2];
    for (const batch of batches) {
      const [x,z] = batch.cell.split(':').map(Number), dx = p ? Math.max(x*300-p.x,0,p.x-(x+1)*300) : 0, dz = p ? Math.max(z*300-p.z,0,p.z-(z+1)*300) : 0;
      batch.mesh.visible = visible && !disposed && !lost && (!p || camera.isOrthographicCamera || dx*dx+dz*dz <= radius*radius);
    }
  }
  function frameStats() {
    const active = batches.filter(b=>b.mesh.visible), instances = active.reduce((n,b)=>n+b.mesh.count,0), cells = new Set(pools.map(p=>p.cell));
    const streetTriangles = SHARES[profile] ? BUDGET[profile].trisTotal*SHARES[profile].trisTotal.street : null;
    const shared = library.stats?.();
    return {...counts,calls:active.length,triangles:instances*2,submittedTriangles:instances*2,shadowCalls:0,shadowTriangles:0,
      batches:batches.length,poolSplits:pools.length-cells.size,pools:pools.map(p=>({...p})),
      budget:{streetCalls,streetTriangles,combinedChecked:!!allocation,otherStreetCalls:allocation?.otherStreetCalls ?? null,otherStreetTriangles:allocation?.otherStreetTriangles ?? null},
      sharedLibrary:{allocatedBytes:shared?.allocated ?? null,cpuBackingBytes:shared?.cpuRetainedBytes ?? null,fits:shared?.fits ?? null},
      ownedBufferBytes:batches.reduce((n,b)=>n+bytesOf(b.mesh),0),cpuBackingBytes:batches.reduce((n,b)=>n+bytesOf(b.mesh),0),
      ownedTextures:0,ownedCanvases:0,leases:batches.length,warmRegistrations:batches.filter(b=>b.unwarm).length,
      diagnostics:diagnostics.map(d=>({...d})),disposed,contextLost:lost};
  }
  const api = {meshes,get ready(){return ready;},update,frameStats,setVisible(value){visible=!!value;update();},dispose() {
    if (disposed) return; disposed = true; generation++; release(); mounts.clear(); restoreTextures.clear();
    canvas?.removeEventListener?.('webglcontextlost',onLost); canvas?.removeEventListener?.('webglcontextrestored',onRestored);
  }};
  async function build(epoch) {
    await library.ready;
    if (disposed || lost || epoch !== generation) return api;
    diagnostics.length = 0; Object.assign(counts,{rendered:0,policyDisabled:0,orphaned:0,missingArt:0,invalid:0}); pools=[];
    const rows = [], cellCounts = new Map();
    for (const d of sources) {
      if (profile === 'T0' || profile === 'T1') { counts.policyDisabled++; continue; }
      if (!parents.get(d.parentCollection)?.has(d.parentId)) { counts.orphaned++; diagnostics.push({id:d.id,reason:'parent-not-retained'}); continue; }
      let row, matrix;
      try { matrix = matrixFor(d); } catch (error) { counts.invalid++; diagnostics.push({id:d.id,reason:error.message}); continue; }
      try { row = tokens.resolve(d.materialRow); } catch { counts.missingArt++; diagnostics.push({id:d.id,materialRow:d.materialRow,reason:'unknown-art-row'}); continue; }
      if (row.kind !== 'rgba' || row.renderClass !== 'decal' || !row.use?.startsWith('ground')) { counts.invalid++; diagnostics.push({id:d.id,reason:'unsupported-source-row'}); continue; }
      // A published row must have both tier twins in the caller's existing manifest.
      const art = published.get(row.uid);
      if (!art || !['full','lite'].every(tier=>files.has(art.maps?.albedo?.[tier]))) { counts.missingArt++; diagnostics.push({id:d.id,materialRow:row.uid,reason:'unpublished-art'}); continue; }
      const hostId = d.surface.materialRow || options.hostMaterialRow;
      try { try { tokens.token(hostId); } catch { tokens.token(tokens.resolve(hostId).tok); } } catch { counts.invalid++; diagnostics.push({id:d.id,reason:'missing-host-material'}); continue; }
      const n = (cellCounts.get(d.cell) || 0)+1; cellCounts.set(d.cell,n);
      if (n > STREET_RULES.caps.instances[profile].decals) throw Error('Decal cell cap exceeded: '+d.cell);
      rows.push({d,row,matrix,hostId});
    }
    if (!rows.length) return api;
    // XB3 is an opt-in async boundary; the helper still owns every batch's actual geometry.
    const {createDecalBatch} = await import(new URL('../materials/decal.js',import.meta.url).href);
    if (disposed || lost || epoch !== generation) return api;
    // A pending shared upload also needs its owner's restore barrier if context is lost.
    acquiredPools = true;
    const lease = await library.acquire([...new Set(rows.map(r=>r.row.uid))]);
    if (disposed || lost || epoch !== generation) { library.release(lease); return api; }
    const staging = [];
    let attached = false;
    try {
      // Acquire queues the supported XB3 uploads; ready includes completion of that queue.
      if (library.tick) while (library.tick()) { /* finite queue owned by the shared library */ }
      const groups = new Map();
      const fallbackPools = new Set(library.info?.().fallbackPools || []);
      for (const r of rows) {
        const pool = library.place(r.row.uid).poolKey, key = r.d.cell+'|'+pool;
        if (fallbackPools.has(pool)) throw Error('Published decal row resolved to a token fallback pool: '+r.row.uid);
        if (!groups.has(key)) groups.set(key,{cell:r.d.cell,pool,rows:[]}); groups.get(key).rows.push(r);
      }
      pools = [...groups.values()].sort((a,b)=>cmp(a.cell,b.cell)||cmp(a.pool,b.pool)).map(g=>({cell:g.cell,pool:g.pool,instances:g.rows.length,triangles:g.rows.length*2,calls:1}));
      const callsByCell = new Map(); for (const p of pools) callsByCell.set(p.cell,(callsByCell.get(p.cell) || 0)+1);
      for (const [cell,calls] of callsByCell) if (calls > (options.maxPoolsPerCell ?? 1)) throw Error('Decal pool splits need an explicit call allocation: '+cell+'='+calls);
      if (allocation && (pools.length+allocation.otherStreetCalls > streetCalls || rows.length*2+allocation.otherStreetTriangles > BUDGET[profile].trisTotal*SHARES[profile].trisTotal.street)) throw Error('Combined street decal budget exceeded');
      // Allocate each cell/pool its own releasable lease. No second material library is created.
      for (const group of [...groups.values()].sort((a,b)=>cmp(a.cell,b.cell)||cmp(a.pool,b.pool))) {
        const batchLease = await library.acquire([...new Set(group.rows.map(r=>r.row.uid))]);
        if (disposed || lost || epoch !== generation) { library.release(batchLease); return api; }
        let mesh, unwarm;
        try {
          // XB3 seeds the batch material from catalog.decals[0]. Restrict that read to
          // this acquired pool; every method/lease still belongs to the injected library.
          const poolLibrary = Object.assign(Object.create(library),{catalog:{...library.catalog,decals:group.rows.map(r=>r.row)}});
          mesh = createDecalBatch({library:poolLibrary,tokens,kind:'rgba',capacity:group.rows.length,profile});
          if (!mesh) throw Error('XB3 rejected decal batch');
          if (!mesh.material.transparent || mesh.material.depthWrite || !mesh.material.depthTest) throw Error('Unsupported XB3 decal depth policy');
          mesh.castShadow=false; mesh.receiveShadow=false; mesh.renderOrder=1;
          mesh.name='street decals '+group.cell+' '+group.pool;
          mesh.userData={...mesh.userData,gfxSys:'street',gfx2:true,dyn:true,noCull:true,streetCast:false,cell:group.cell,pool:group.pool};
          for (let i=0;i<group.rows.length;i++) { const r=group.rows[i]; mesh.setDecal(i,{id:r.row.uid,matrix:r.matrix,hostId:r.hostId}); }
          unwarm=warm({id:warmId+'/'+profile+'/'+group.cell+'/'+group.pool,object:mesh,targets:['scene'],profiles:[profile]});
          staging.push({mesh,lease:batchLease,unwarm,cell:group.cell,key:group.cell+'|'+group.pool});
        } catch (error) { unwarm?.(); mesh?.geometry.dispose(); mesh?.dispose(); library.release(batchLease); throw error; }
      }
      if (disposed || lost || epoch !== generation) return api;
      batches.push(...staging); meshes.push(...staging.map(b=>b.mesh)); counts.rendered=rows.length; attached=true;
      for (const b of staging) mounts.get(b.key)?.add(b.mesh);
      mounts.clear();
      update(); return api;
    } catch (error) { if (epoch === generation) diagnostics.push({reason:'build-failed',message:error.message}); throw error; }
    finally { if (!attached) releaseBatches(staging); library.release(lease); }
  }
  async function restoreSharedTextures() {
    // XB3 may release the compressed source after a direct GPU upload. Never claim those
    // shared pools survived context loss: their owner must restore them before rebuilding.
    if (options.restoreMaterials) {
      await options.restoreMaterials({library,tokens,renderer});
    } else {
      if (lostBeforePoolCapture) throw Error('Shared decal textures require owner restoration after context loss during readiness');
      for (const texture of restoreTextures) {
        if (texture.isCompressedArrayTexture && (!texture.mipmaps?.length || !texture.mipmaps.every(m=>m.data?.byteLength > 0))) throw Error('Shared decal textures require owner restoration after context loss');
        if (!texture.isCompressedArrayTexture && !texture.image?.data?.byteLength) throw Error('Shared decal texture backing unavailable after context loss');
        texture.needsUpdate=true; renderer.initTexture?.(texture);
      }
    }
    restoreTextures.clear(); lostBeforePoolCapture = false;
  }
  function start(restoring=false) {
    const epoch=++generation;
    ready=(async()=>{if(restoring)await restoreSharedTextures();return build(epoch);})();
    ready.catch(error=>{if(epoch===generation&&!disposed)diagnostics.push({reason:'readiness-failed',message:error.message});});
  }
  function onLost(event) {
    if (disposed || lost) return;
    event.preventDefault?.(); lost=true; generation++;
    if (acquiredPools && !batches.length) lostBeforePoolCapture = true;
    for (const b of batches) {
      if (b.mesh.parent) mounts.set(b.key,b.mesh.parent);
      for(const uniform of Object.values(b.mesh.material.userData.gfx?.uniforms || {})) if(uniform.value?.isTexture)restoreTextures.add(uniform.value);
    }
    release();
  }
  function onRestored() { if (!disposed && lost) { lost=false; start(true); } }
  canvas?.addEventListener?.('webglcontextlost',onLost); canvas?.addEventListener?.('webglcontextrestored',onRestored);
  start(); return api;
}
