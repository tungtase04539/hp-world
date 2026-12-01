import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawNhakenFloor } from './nhaken_floor.js';

const materials = new Map();
// Constant texels in the unused corner outside the octagonal floor footprint.
// Derivatives are zero on these surfaces, so the swatches cannot bleed into
// either the mosaic or the roof courses, including the 512px atlas.
export const NHAKEN_SWATCH = Object.freeze({
  lens: [.008, .984], shaft: [.025, .984], trim: [.042, .984], white: [.059, .984], soffit: [.076, .984],
});

function soffitFill(material) {
  if (material.userData.nhakenSoffit) return;
  // A small baked indirect contribution belongs only to the sheltered cream
  // ceiling. It survives worker hydration and adds neither a Light nor a pass.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (abs(vMapUv.x - 0.076) < 0.006 && abs(vMapUv.y - 0.984) < 0.012)
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.15, 0.14, 0.12);
`);
  };
  material.customProgramCacheKey = () => 'nhaken-soffit-fill-v1';
  material.userData.nhakenSoffit = true;
  material.needsUpdate = true;
}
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
    for (const [key, [u,v]] of Object.entries(NHAKEN_SWATCH)) {
      const x = (u - .007) * size * 2, y = (1 - v - .014) * size;
      g.fillStyle = key === 'lens' ? '#fff2b8' : '#ffffff';
      g.fillRect(x, y, size * .028, size * .028);
      e.fillStyle = { lens: '#ffdd77', shaft: '#80663f', trim: '#c9c1aa', white: '#000000', soffit: '#000000' }[key];
      e.fillRect(x, y, size * .028, size * .028);
    }
    // Two more unused floor corners hold original grille and clipped foliage
    // artwork. Neither corner intersects any of the eight floor triangles.
    const patch=size/8,x=size-patch;
    g.fillStyle='#343934';g.fillRect(x,0,patch,patch);
    g.strokeStyle='#ffffff';g.lineWidth=patch*.055;
    g.strokeRect(x+patch*.045,patch*.045,patch*.91,patch*.91);
    g.beginPath();
    for(const [u,v]of [[.5,.2],[.8,.5],[.5,.8],[.2,.5],[.5,.2]])g.lineTo(x+u*patch,v*patch);
    g.moveTo(x+patch*.08,patch*.08);g.lineTo(x+patch*.92,patch*.92);
    g.moveTo(x+patch*.92,patch*.08);g.lineTo(x+patch*.08,patch*.92);g.stroke();
    g.clearRect(x,x,patch,patch);
    for(let i=0;i<180;i++) {
      const angle=i*2.399963229728653,r=Math.sqrt((i+.5)/180)*patch*.43;
      const px=x+patch*.5+Math.cos(angle)*r,py=x+patch*.52+Math.sin(angle)*r*.9;
      const level=170+(i*37%86);g.fillStyle=`rgb(${level},${level},${level})`;
      g.beginPath();g.ellipse(px,py,patch*.065,patch*.035,angle,0,Math.PI*2);g.fill();
    }
    e.fillStyle='#000000';e.fillRect(x,0,patch,patch);e.fillRect(x,x,patch,patch);
    const emissiveMap = new THREE.CanvasTexture(glow); emissiveMap.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshLambertMaterial({map, vertexColors:true, alphaTest:.45, emissiveMap, emissive:0xffffff, emissiveIntensity:0});
    m.name = 'nhaken_atlas'; materials.set(size, m);
    soffitFill(m);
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

// Worker packets carry serializable materials. Fold the two lens surfaces into
// this pavilion's atlas, never into a remote globe with an unrelated cull bound.
export function bindNhakenSharedMaterials(meshes, world, scene) {
  const target = meshes.find(m => m.name === 'lmp_nhaken_nhaken_floor');
  if (!target) return;
  // MaterialLoader intentionally serializes data only, so install the same
  // ceiling contribution on the hydrated material as on the local fallback.
  // userData is serialized too; the function itself is the authoritative guard.
  if (target.material.customProgramCacheKey() !== 'nhaken-soffit-fill-v1') {
    delete target.material.userData.nhakenSoffit;
    soffitFill(target.material);
  }
  for (const m of meshes) if (m.name === 'lmp_nhaken_nhaken_glow') {
    target.updateWorldMatrix(true, false); m.updateWorldMatrix(true, false);
    const a=target.geometry.index?target.geometry.toNonIndexed():target.geometry.clone();
    const b=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    b.applyMatrix4(target.matrixWorld.clone().invert().multiply(m.matrixWorld));
    const uv = b.attributes.uv, [u,v] = NHAKEN_SWATCH.lens;
    for (let i=0;i<uv.count;i++) uv.setXY(i,u,v);
    const combined=mergeGeometries([a,b]);a.dispose();b.dispose();
    if(combined){
      combined.computeBoundingSphere();target.geometry=combined;
      m.removeFromParent();
      const index=meshes.indexOf(m);if(index>=0)meshes.splice(index,1);
    }
  }
}
