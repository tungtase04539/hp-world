// Run on BASE without copying candidate production into that checkout.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createPortProps } from '../../../../js/jobs4/port/props.js';
import { profiles, populate, meshList, census, canvasFixture } from './fixture.mjs';
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const bytes = a => hash(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
export function snapshot(props) {
  return { stats: props.stats(), census: census(props.root), sockets: props.castingSockets('c40'), slot: props.truckSlot(),
    meshes: meshList(props.root).map(m => { m.geometry.computeBoundingBox(); return {
      name: m.name, type: m.type, count: m.count ?? null,
      attrs: Object.fromEntries(Object.entries(m.geometry.attributes).map(([k, a]) => [k, { type: a.array.constructor.name, size: a.itemSize, normalized: a.normalized, count: a.count, bytes: bytes(a.array) }])),
      index: m.geometry.index ? bytes(m.geometry.index.array) : null,
      matrix: m.instanceMatrix ? bytes(m.instanceMatrix.array) : null, instanceColor: m.instanceColor ? bytes(m.instanceColor.array) : null,
      bounds: m.geometry.boundingBox.toArray?.() ?? { min: m.geometry.boundingBox.min.toArray(), max: m.geometry.boundingBox.max.toArray() },
      material: { color: m.material.color.toArray(), roughness: m.material.roughness, metalness: m.material.metalness, vertexColors: m.material.vertexColors,
        map: m.material.map ? { name: m.material.map.name, w: m.material.map.image.width, h: m.material.map.image.height,
          colorSpace: m.material.map.colorSpace, wrapS: m.material.map.wrapS, commands: hash(JSON.stringify(m.material.map.image.commands)) } : null,
        normal: m.material.normalMap ? { name: m.material.normalMap.name, bytes: bytes(m.material.normalMap.image.data),
          w: m.material.normalMap.image.width, h: m.material.normalMap.image.height, colorSpace: m.material.normalMap.colorSpace } : null },
    }; }) };
}
export function snapshots() { return Object.fromEntries(profiles.map(profile => {
  const props = populate(createPortProps({ profile, canvasFactory: canvasFixture }));
  const value = snapshot(props); props.dispose(); return [profile, value];
})); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(snapshots(), null, 2) + '\n');
