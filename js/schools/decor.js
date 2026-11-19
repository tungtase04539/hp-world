import * as THREE from 'three';
import {contentText, uiUpper, uiPlain, drawUiText} from '../shared/ui_text.js';

function finite(value) {
  if (!Number.isFinite(value)) throw TypeError('schools.decor:coordinate');
  return value;
}

// FontFaceSet.check can succeed through a fallback; inspect the loaded subset.
function vietnameseFace(face) {
  if (face.status !== 'loaded' || String(face.family).replace(/["']/g, '').trim().toLowerCase() !== 'be vietnam pro') return false;
  const weights = String(face.weight).trim().split(/\s+/).map(Number);
  if (face.weight !== 'bold' && !(weights[0] <= 700 && weights[weights.length - 1] >= 700)) return false;
  const ranges = String(face.unicodeRange).split(',').map(part => {
    const m = /^U\+([0-9a-f?]{1,6})(?:-([0-9a-f]{1,6}))?$/i.exec(part.trim());
    return m ? [Number.parseInt(m[1].replace(/\?/g, '0'), 16), Number.parseInt(m[2] ?? m[1].replace(/\?/g, 'f'), 16)] : [0, -1];
  }).sort((a, b) => a[0] - b[0]);
  let next = 0x1ea0;
  for (const [from, to] of ranges) {if (from > next) break; if (to >= next) next = to + 1;}
  return next > 0x1ef9;
}

function buntingGeometry(segments) {
  const positions = [], uv = [], sides = [];
  const height = t => 2.6 - .4 * t - 1.12 * t * (1 - t);
  function vertex(x, y, u, v, side) {positions.push(x * side, y, 0); uv.push(u, v); sides.push(side);}
  for (const side of [-1, 1]) for (let i = 0; i < segments; i++) {
    const a = i / segments, b = (i + 1) / segments, mid = (a + b) / 2, color = i % 4;
    vertex(a * 8, height(a) - .025, color / 4, 1, side);
    vertex(b * 8, height(b) - .025, (color + 1) / 4, 1, side);
    vertex(mid * 8, height(mid) - .32, (color + .5) / 4, 0, side);
    for (const [t, dy] of [[a, -.012], [b, -.012], [a, .012], [a, .012], [b, -.012], [b, .012]])
      vertex(t * 8, height(t) + dy, .01, .995, side);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export function createDecorLayer({tier, table, lang = 'vi', capacity = 64, createCanvas,
  fontSet = globalThis.document?.fonts}) {
  if (!Number.isInteger(tier) || tier < 0 || tier > 3) throw TypeError('schools.decor:tier');
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw TypeError('schools.decor:capacity');
  if (!Array.isArray(table?.bunting?.colors) || table.bunting.colors.length !== 4)
    throw TypeError('schools.decor:table');
  const text = uiUpper(contentText(table, 'banner', lang));
  const vietnameseText = contentText(table, 'banner', 'vi');
  const group = new THREE.Group(); group.name = 'lmp_school_decor';
  const high = tier >= 2, width = high ? 1024 : 512, height = high ? 128 : 64;
  function canvas(w, h) {
    const result = createCanvas ? createCanvas(w, h) : globalThis.document.createElement('canvas');
    result.width = w; result.height = h; return result;
  }
  const captionCanvas = canvas(width, height), ctx = captionCanvas.getContext('2d');
  const captionTexture = new THREE.CanvasTexture(captionCanvas); captionTexture.colorSpace = THREE.SRGBColorSpace;
  function paintCaption() {
    ctx.fillStyle = '#ac2420'; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fff8e7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = high ? 72 : 36;
    ctx.font = `700 ${size}px "Be Vietnam Pro"`;
    const available = width - (high ? 48 : 24), measured = ctx.measureText(uiPlain(text)).width;
    if (measured > available) {size = Math.max(1, Math.floor(size * available / measured)); ctx.font = `700 ${size}px "Be Vietnam Pro"`;}
    drawUiText(ctx, text, width / 2, height / 2); captionTexture.needsUpdate = true;
  }
  paintCaption();
  const tile = canvas(high ? 256 : 128, high ? 32 : 16), tileCtx = tile.getContext('2d');
  tileCtx.clearRect(0, 0, tile.width, tile.height);
  for (let i = 0; i < 4; i++) {
    tileCtx.fillStyle = table.bunting.colors[i]; tileCtx.beginPath();
    tileCtx.moveTo(i * tile.width / 4, 1); tileCtx.lineTo((i + 1) * tile.width / 4, 1);
    tileCtx.lineTo((i + .5) * tile.width / 4, tile.height); tileCtx.closePath(); tileCtx.fill();
  }
  tileCtx.fillStyle = '#fff0cf'; tileCtx.fillRect(0, 0, tile.width, 1);
  const buntingTexture = new THREE.CanvasTexture(tile); buntingTexture.colorSpace = THREE.SRGBColorSpace;
  const captionGeometry = new THREE.BufferGeometry();
  captionGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -.5, .5, 0, .5, .5, 0, -.5, -.5, 0, .5, -.5, 0,
    -.5, .5, 0, .5, .5, 0, -.5, -.5, 0, .5, -.5, 0,
  ], 3));
  // Reversed winding, one material: the back samples only the solid red margin.
  captionGeometry.setAttribute('uv', new THREE.Float32BufferAttribute([
    0, 1, 1, 1, 0, 0, 1, 0,
    .5 / width, .5 / height, .5 / width, .5 / height, .5 / width, .5 / height, .5 / width, .5 / height,
  ], 2));
  captionGeometry.setIndex([0, 2, 1, 2, 3, 1, 4, 5, 6, 6, 5, 7]);
  captionGeometry.computeVertexNormals();
  const bunting = buntingGeometry([6, 10, 18, 18][tier]);
  // Reuse the caption for the light floor so night lift preserves ink contrast.
  const captionMaterial = new THREE.MeshLambertMaterial({map: captionTexture, side: THREE.FrontSide,
    emissive: 0xffffff, emissiveMap: captionTexture, emissiveIntensity: .2});
  const buntingMaterial = new THREE.MeshLambertMaterial({map: buntingTexture, side: THREE.DoubleSide, alphaTest: .1});
  buntingMaterial.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float aSide;').replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed.x = transformed.x / length(instanceMatrix[0].xyz) + aSide * 0.5;
      #endif`);
  };
  buntingMaterial.customProgramCacheKey = () => 'lmp_school_decor_bunting_1';
  let allocated = capacity, count = 0, enabled = true, disposed = false, captionMesh, buntingMesh;
  function mesh(geometry, material, name) {
    const result = new THREE.InstancedMesh(geometry, material, allocated);
    result.name = name; result.count = 0; result.visible = false; result.frustumCulled = false;
    result.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(result); return result;
  }
  function allocate() {
    captionMesh = mesh(captionGeometry, captionMaterial, 'lmp_school_decor_banner');
    buntingMesh = mesh(bunting, buntingMaterial, 'lmp_school_decor_bunting');
  }
  allocate();
  const pose = new THREE.Object3D();
  function show() {
    group.visible = !disposed && enabled && count > 0;
    for (const object of [captionMesh, buntingMesh]) {object.visible = group.visible; object.count = group.visible ? count : 0;}
  }
  function setGates(list) {
    if (disposed) return;
    if (!Array.isArray(list)) throw TypeError('schools.decor:list');
    const unique = new Map();
    for (const row of list) {
      if (!row || typeof row.id !== 'string') throw TypeError('schools.decor:id');
      if (row.id === 'thptnq') continue;
      if (row.id === 'thcsnq') continue; // NQTRIBUTE1: both gates have their own tribute atlas.
      const value = {x: finite(row.x), y: finite(row.y ?? 0), z: finite(row.z), th: finite(row.th),
        w: finite(row.w), h: finite(row.h ?? 3.2)};
      if (value.w <= 0 || value.h <= 0) throw TypeError('schools.decor:dimensions');
      if (!unique.has(row.id)) unique.set(row.id, value);
    }
    const rows = [...unique.values()];
    if (rows.length > allocated) {
      while (allocated < rows.length) allocated *= 2;
      for (const old of [captionMesh, buntingMesh]) {group.remove(old); old.dispose();}
      allocate();
    }
    count = rows.length;
    for (let i = 0; i < count; i++) {
      const row = rows[i];
      const captionHeight = Math.min(1, Math.max(.6, (row.w + .6) / 8));
      // The name sign ends at h + .45; keep the slogan above it and the piers.
      pose.position.set(row.x, row.y + row.h + .5 + captionHeight / 2, row.z); pose.rotation.set(0, row.th, 0);
      pose.scale.set(row.w + .6, captionHeight, 1); pose.updateMatrix(); captionMesh.setMatrixAt(i, pose.matrix);
      // Encode gate width in the matrix; the shader keeps each side run 8 m long.
      pose.position.y = row.y; pose.scale.set(row.w, 1, 1); pose.updateMatrix(); buntingMesh.setMatrixAt(i, pose.matrix);
    }
    captionMesh.instanceMatrix.needsUpdate = true; buntingMesh.instanceMatrix.needsUpdate = true; show();
  }
  function setOn(value) {if (!disposed) {enabled = value === true; show();}}
  const bytes = (width * height + tile.width * tile.height) * 4;
  function stats() {
    const instances = disposed || !enabled ? 0 : count;
    return {calls: instances ? 2 : 0, tris: instances * (captionGeometry.index.count / 3 + bunting.attributes.position.count / 3), instances,
      texBytes: disposed ? 0 : bytes, texBytesMip: disposed ? 0 : bytes * 4 / 3};
  }
  let resolveReady, repainted = false;
  const ready = new Promise(resolve => {resolveReady = resolve;});
  function inspectFont() {
    if (disposed || repainted || !fontSet?.[Symbol.iterator]) return;
    for (const face of fontSet) if (vietnameseFace(face)) {
      repainted = true; paintCaption(); fontSet.removeEventListener?.('loadingdone', inspectFont); resolveReady(true); break;
    }
  }
  fontSet?.addEventListener?.('loadingdone', inspectFont);
  if (fontSet?.load) {
    // Request the supplied Vietnamese label even when the displayed language is English.
    try {Promise.resolve(fontSet.load(`700 ${high ? 72 : 36}px "Be Vietnam Pro"`, uiPlain(vietnameseText))).then(inspectFont, () => {});} catch {}
  }
  inspectFont();
  function dispose() {
    if (disposed) return;
    disposed = true; fontSet?.removeEventListener?.('loadingdone', inspectFont); resolveReady(false); show();
    captionMesh.dispose(); buntingMesh.dispose(); captionGeometry.dispose(); bunting.dispose();
    captionMaterial.dispose(); buntingMaterial.dispose(); captionTexture.dispose(); buntingTexture.dispose(); group.removeFromParent();
  }
  return {group, setGates, setOn, on: () => enabled, ready, stats, dispose};
}
