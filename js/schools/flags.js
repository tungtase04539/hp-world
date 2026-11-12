import * as THREE from 'three';

function finite(value) {
  if (!Number.isFinite(value)) throw TypeError('schools.flags:coordinate');
  return value;
}

export function createFlagLayer({tier, table, capacity = 64, createCanvas}) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw TypeError('schools.flags:tier');
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw TypeError('schools.flags:capacity');
  const group = new THREE.Group(); group.name = 'lmp_school_flags';
  const poleGeometry = new THREE.CylinderGeometry(.07, .1, 1, [4, 5, 6, 8][tier]);
  const poleMaterial = new THREE.MeshLambertMaterial({color: 0xd8d8d8});
  const uTime = {value: 0};
  let clothGeometry, clothMaterial, texture;
  if (tier > 0) {
    const canvas = createCanvas ? createCanvas(64, 64) : globalThis.document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = table.flag.field; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = table.flag.star; ctx.beginPath();
    // The square image is stretched over a 3:2 cloth; compensate star radii.
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5, radius = i % 2 ? 7.6 : 20;
      const x = 32 + Math.cos(angle) * radius / 1.5, y = 32 + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const segments = [0, 3, 6, 8][tier];
    clothGeometry = new THREE.PlaneGeometry(1.8, 1.2, segments, segments);
    clothGeometry.translate(.9, 0, 0);
    clothMaterial = new THREE.MeshLambertMaterial({map: texture, side: THREE.DoubleSide});
    clothMaterial.onBeforeCompile = shader => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>',
        '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          float phase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
          transformed.z += 0.18 * uv.x * sin(uTime * 1.7 + phase);
        #endif`);
    };
    clothMaterial.customProgramCacheKey = () => 'lmp_school_flag_wind_1';
  }
  let allocated = capacity, count = 0, disposed = false, pole, cloth;
  function mesh(geometry, material, name) {
    const result = new THREE.InstancedMesh(geometry, material, allocated);
    result.name = name; result.count = 0; result.visible = false; result.frustumCulled = false;
    result.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(result);
    return result;
  }
  function allocate() {
    pole = mesh(poleGeometry, poleMaterial, 'lmp_school_flag_pole');
    if (clothGeometry) cloth = mesh(clothGeometry, clothMaterial, 'lmp_school_flag_cloth');
  }
  allocate();
  const pose = new THREE.Object3D();
  function setInstances(list) {
    if (disposed) return;
    if (!Array.isArray(list)) throw TypeError('schools.flags:list');
    const rows = list.map(row => {
      if (!row || typeof row.id !== 'string') throw TypeError('schools.flags:id');
      const value = {x: finite(row.x), y: finite(row.y ?? 0), z: finite(row.z), th: finite(row.th), h: finite(row.h ?? 9)};
      if (value.h <= 0) throw TypeError('schools.flags:height');
      return value;
    });
    if (rows.length > allocated) {
      while (allocated < rows.length) allocated *= 2;
      for (const old of [pole, cloth]) if (old) {group.remove(old); old.dispose();}
      allocate();
    }
    count = rows.length;
    for (let i = 0; i < count; i++) {
      const row = rows[i];
      pose.position.set(row.x, row.y + row.h / 2, row.z); pose.rotation.set(0, row.th, 0);
      pose.scale.set(1, row.h, 1); pose.updateMatrix(); pole.setMatrixAt(i, pose.matrix);
      if (cloth) {
        pose.position.y = row.y + row.h - .8; pose.scale.set(1, 1, 1); pose.updateMatrix(); cloth.setMatrixAt(i, pose.matrix);
      }
    }
    for (const object of [pole, cloth]) if (object) {
      object.count = count; object.visible = count > 0; object.instanceMatrix.needsUpdate = true;
    }
    group.visible = count > 0;
  }
  function stats() {
    const calls = disposed || count === 0 ? 0 : cloth ? 2 : 1;
    const perFlag = poleGeometry.index.count / 3 + (clothGeometry?.index.count ?? 0) / 3;
    const texBytes = !disposed && texture ? 64 * 64 * 4 : 0;
    return {calls, tris: calls ? perFlag * count : 0, instances: disposed ? 0 : count,
      texBytes, texBytesMip: texBytes * 4 / 3};
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const object of [pole, cloth]) if (object) {object.count = 0; object.visible = false; object.dispose();}
    poleGeometry.dispose(); poleMaterial.dispose(); clothGeometry?.dispose(); clothMaterial?.dispose(); texture?.dispose();
    group.visible = false; group.removeFromParent();
  }
  return {group, setInstances, setTime(t) {if (!disposed) uTime.value = finite(t);}, stats, dispose};
}
