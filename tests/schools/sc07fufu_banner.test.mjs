await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('three');
const { initSchools } = await import('../../js/schools/index.js');
const { SCHOOLS } = await import('../../js/schools/data.js');
const { plan } = await import('../../js/schools/plan.js');
const { contentTable } = await import('../../js/shared/ui_text.js');
const { parseCeremonyTable } = await import('../../js/nq/shared/ceremony.js');
const read = file => JSON.parse(readFileSync(new URL('../../' + file, import.meta.url)));
const names = contentTable(read('content/schools/names.json'), 'content/schools/names.json');
const decorTable = contentTable(read('content/schools/decor.json'), 'content/schools/decor.json');
const ceremonyTable = parseCeremonyTable(read('content/nq/ceremony.json'));

function contrast(a, b) {
  const luminance = hex => hex.match(/[\da-f]{2}/gi).map(c => Number.parseInt(c, 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

function documentRecorder() {
  const face = { family: 'Be Vietnam Pro', weight: '700', status: 'loaded', unicodeRange: 'U+0000-FFFF' };
  const fonts = { load: async () => [face], *[Symbol.iterator]() { yield face; }, addEventListener() {}, removeEventListener() {} };
  return { fonts, addEventListener() {}, removeEventListener() {}, createElement() {
    const paints = [];
    const context = new Proxy({ font: '', background: null,
      measureText(s) { const px = Number.parseFloat(this.font.replace(/^700\s+/, '')) || 32;
        return { width: s.length * px * .52, actualBoundingBoxAscent: px * .72, actualBoundingBoxDescent: px * .17 }; },
      fillRect() { this.background = this.fillStyle; },
      fillText(text) { paints.push({ text, foreground: this.fillStyle, background: this.background }); },
    }, { get: (target, key) => key in target ? target[key] : () => {} });
    return { width: 0, height: 0, paints, getContext: () => context };
  } };
}

for (const tier of [0, 1, 2, 3]) test('SC07FUFU banner contrast and unobstructed r14484151 text at T' + tier, async t => {
  const school = SCHOOLS.find(s => s.id === 'r14484151'), gate = plan(school, tier).gate;
  const scene = new THREE.Scene(), doc = documentRecorder();
  const handle = initSchools({ lmMasses: [] }, { scene, tier, schools: [school], names, decorTable, ceremonyTable,
    flagOn: true, viewer: () => gate, groundHeightNoDeck: () => 2, clock: () => 0,
    now: () => Date.parse('2026-11-20T09:00:00+07:00'), doc, addCollider() {}, lmSolid() {},
  });
  try {
    for (let i = 0; i < 8; i++) await Promise.resolve();
    for (let i = 0; i < 60; i++) handle.tick(1 / 60, i / 60);
    scene.updateMatrixWorld(true);
    const banner = scene.getObjectByName('lmp_school_decor_banner'), sign = scene.getObjectByName('lmp_school_signs');
    assert.ok(banner.visible && sign.count === 1, 'publish both real school text surfaces');
    for (const mesh of [banner, sign]) {
      const paints = mesh.material.map.image.paints;
      assert.ok(paints.length > 0, mesh.name + ' must actually draw text');
      for (const paint of paints) {
        const ratio = contrast(paint.foreground, paint.background);
        t.diagnostic(JSON.stringify({ surface: mesh.name, ...paint, ratio }));
        assert.ok(ratio >= 4.5, mesh.name + ' canvas contrast ' + ratio);
      }
      // A textured floor keeps the ink readable after night illumination drops.
      assert.equal(mesh.material.emissiveMap, mesh.material.map);
      assert.ok(mesh.material.emissiveIntensity >= .12 && mesh.material.emissiveIntensity <= .2);
    }
    const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, uniforms: {} };
    sign.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /vEmissiveMapUv\s*=\s*mix\(schoolSignRect\.xy, schoolSignRect\.zw, vEmissiveMapUv\)/);
    const matrix = new THREE.Matrix4(), ray = new THREE.Raycaster();
    const normal = new THREE.Vector3(Math.sin(gate.th), 0, Math.cos(gate.th));
    const along = new THREE.Vector3(Math.cos(gate.th), 0, -Math.sin(gate.th));
    for (const mesh of [banner, sign]) {
      mesh.getMatrixAt(0, matrix); matrix.premultiply(mesh.matrixWorld);
      const z = mesh.geometry.attributes.position.getZ(0);
      for (const angle of [0, .35]) for (const x of [-.4, 0, .4]) for (const y of [-.4, 0, .4]) {
        const point = new THREE.Vector3(x, y, z).applyMatrix4(matrix);
        const direction = normal.clone().addScaledVector(along, angle).normalize();
        ray.set(point.clone().addScaledVector(direction, 3), direction.negate()); ray.far = 3.02;
        const hits = ray.intersectObjects(scene.children, true).filter(hit => hit.object.visible && hit.object.parent?.visible !== false);
        assert.equal(hits[0]?.object.name, mesh.name, `${mesh.name} text area blocked at ${x},${y},${angle}`);
      }
    }
  } finally { handle.dispose(); }
});
