// Real library/adapter, unchanged catalogue; only the texture source is authored
// QA RGBA. A Node upload ledger is not a GPU, timing or memory measurement.
import * as THREE from 'three';
import { createMaterialLibrary, poolPlan } from '../../../../js/gfx/materials/library.js';
import { createPortMaterialPort } from '../../../../js/jobs4/port/material_port.js';
import { materialIds } from './inputs.mjs';
export const capacities = 4;
export function syntheticInputs(catalog, profile) {
  const rows = [...new Set(Object.values(materialIds))].map(uid => catalog.materials.find(r => r.uid === uid));
  const plans = new Map(rows.map(r => [r.uid, poolPlan(r, profile, catalog)]));
  const sources = [], loads = [], uploads = [], extraMipSkip = profile === 'T0' ? 0 : 8;
  const residency = { profiles: { [profile]: { desktop: { extraMipSkip }, phone: { extraMipSkip } } } };
  const texManifest = { rows: rows.map(row => ({ uid: row.uid, maps: Object.fromEntries(['albedo', 'nrao'].map(kind =>
    [kind, { lite: `qa/${row.uid}/${kind}-lite`, full: `qa/${row.uid}/${kind}-full` }])) })), files: [] };
  texManifest.files = texManifest.rows.flatMap(r => Object.values(r.maps).flatMap(m => Object.values(m))).map(path => ({ path }));
  const textures = { ready: Promise.resolve(), info: () => ({ caps: {} }), async load(row, kind) {
    const plan = plans.get(row.uid), normal = kind === 'nrao';
    const mipmaps = Array.from({ length: plan.levels }, (_, level) => {
      const width = Math.max(1, plan.w >> level), height = Math.max(1, plan.h >> level), data = new Uint8Array(width * height * 4);
      // Original neutral checker/normal data; no art, downloads or replacement catalogue.
      for (let p = 0; p < data.length; p += 4) {
        const light = (p / 4 + level) % 2 ? 224 : 240;
        data.set(normal ? [128, 128, 180, 255] : [light, light, light, 255], p);
      }
      return { width, height, data };
    });
    const source = new THREE.CompressedTexture(mipmaps, plan.w, plan.h, THREE.RGBAFormat, THREE.UnsignedByteType);
    const record = { uid: row.uid, kind, disposed: 0, width: plan.w, height: plan.h };
    source.addEventListener('dispose', () => record.disposed++); sources.push(record); loads.push({ uid: row.uid, kind });
    return source;
  }, dispose() { throw Error('borrowed QA textures must not be disposed by the library'); } };
  const uploadSink = { capabilities: { getMaxAnisotropy: () => 1 }, initTexture() {},
    copyTextureToTexture(source, destination, _region, position, sourceLevel, destinationLevel) {
      uploads.push({ width: source.image.width, height: source.image.height, layer: position.z, sourceLevel, destinationLevel });
    } };
  return { residency, texManifest, textures, uploadSink, sources, loads, uploads, extraMipSkip };
}
export async function setup(catalog, profile = 'T1', options = {}) {
  const inputs = syntheticInputs(catalog, profile), ledger = { acquisitions: 0, releases: 0, libraryDisposals: 0 };
  const library = createMaterialLibrary({ profile, catalog, capacities, ...inputs, renderer: inputs.uploadSink, ...options });
  await library.ready;
  const acquire = library.acquire, release = library.release, dispose = library.dispose;
  library.acquire = ids => { ledger.acquisitions++; return acquire(ids); };
  library.release = lease => { ledger.releases++; return release(lease); };
  library.dispose = () => { ledger.libraryDisposals++; return dispose(); };
  const port = await createPortMaterialPort({ library, profile, materialIds });
  return { library, port, inputs, ledger };
}
export function drain(library) {
  let slices = 0;
  while (library.stats().pendingUploads) {
    if (++slices > 32) throw Error('QA upload barrier did not drain');
    library.tick(1);
  }
  return slices;
}
