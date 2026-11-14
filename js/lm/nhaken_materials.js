import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawNhakenFloor } from './nhaken_floor.js';

const materials = new Map();
// A private atlas keeps the mosaic and both complete tiled surfaces in one
// call. The untextured trim joins the world's existing flat colour calls.
export function nhakenAtlas(k) {
  const size = k.hi ? 1024 : 512;
  let m = materials.get(size);
  if (!m) {
    const floor = document.createElement('canvas'); floor.width = floor.height = size;
    drawNhakenFloor(floor.getContext('2d'), size, 1411);
    const canvas = document.createElement('canvas'); canvas.width = size * 2; canvas.height = size;
    const g = canvas.getContext('2d'); g.drawImage(floor, 0, 0);
    // Neutral scalloped courses: the vertex paint supplies the terracotta.
    const rows = 32, cols = 32, w = size / cols, h = size / rows;
    g.fillStyle = '#7c7c7c'; g.fillRect(size, 0, size, size);
    for (let row = -1; row <= rows; row++) for (let col = -1; col <= cols; col++) {
      const x = size + (col + (row & 1) * .5) * w, y = row * h;
      if (x < size || x + w > 2 * size) continue;
      const gradient = g.createLinearGradient(0, y, 0, y + h);
      gradient.addColorStop(0, '#c8c8c8'); gradient.addColorStop(.7, '#f7f7f7'); gradient.addColorStop(1, '#9b9b9b');
      g.fillStyle = gradient; g.beginPath(); g.moveTo(x + 1, y);
      g.lineTo(x + w - 1, y); g.lineTo(x + w - 1, y + h * .65);
      g.ellipse(x + w / 2, y + h * .65, w / 2 - 1, h * .32, 0, 0, Math.PI);
      g.closePath(); g.fill();
    }
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = k.hi ? 8 : 4;
    const glow = document.createElement('canvas'); glow.width = size * 2; glow.height = size;
    const e = glow.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, size * 2, size);
    e.fillStyle = '#161616'; e.fillRect(0, 0, size, size);
    const emissiveMap = new THREE.CanvasTexture(glow); emissiveMap.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshLambertMaterial({map, vertexColors:true, emissiveMap, emissive:0xffffff, emissiveIntensity:0});
    m.name = 'nhaken_atlas'; materials.set(size, m);
  }
  if (k.world.facadeMats && !k.world.facadeMats.includes(m)) k.world.facadeMats.push(m);
  return m;
}

let lens;
export function nhakenLens(k) {
  lens ??= new THREE.MeshLambertMaterial({color:0xfff2b8, emissive:0xffdd77, emissiveIntensity:0});
  lens.name = 'nhaken_lens';
  if (k.world.facadeMats && !k.world.facadeMats.includes(lens)) k.world.facadeMats.push(lens);
  return lens;
}

// Worker packets carry only serializable materials. Rebind this module's two
// lenses to the existing city lamp material before the normal static merge.
export function bindNhakenSharedMaterials(meshes, world, scene) {
  if (!world.sharedMats?.lampGlow) return;
  for (const m of meshes) if (m.name === 'lmp_nhaken_nhaken_glow') {
    m.material = world.sharedMats.lampGlow;
    m.geometry.deleteAttribute('color');
    // Existing park globes already use this material. Append only our lenses
    // to their static geometry, preserving that object's local transform.
    const candidates=[];
    scene?.updateMatrixWorld(true);
    scene?.traverse(o=>{if(o!==m&&o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.material===m.material&&o.geometry?.attributes.uv){
      let dynamic=false;for(let p=o;p;p=p.parent)if(p.userData.dyn)dynamic=true;
      if(!dynamic){o.geometry.computeBoundingSphere();const centre=o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
        candidates.push([centre.distanceTo(new THREE.Vector3(475,2,-153)),o]);}
    }});
    candidates.sort((a,b)=>a[0]-b[0]);
    const target=candidates[0]?.[1];
    if(target){
      const a=target.geometry.index?target.geometry.toNonIndexed():target.geometry.clone();
      const b=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
      a.deleteAttribute('color');b.applyMatrix4(target.matrixWorld.clone().invert());
      const combined=mergeGeometries([a,b]);a.dispose();b.dispose();
      if(combined){combined.computeBoundingSphere();target.geometry=combined;meshes.splice(meshes.indexOf(m),1);}
    }
  }
}
