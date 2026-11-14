await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const THREE = await import('three');
const { inventoryRows, inventoryDiff, waitForInventory } = await import('../tools/qa/ltstadfp3/inventory.mjs');
const { admitBaseRuns, CONTROLS } = await import('../tools/qa/ltstadfp3/run.mjs');
const { cssColor, contrastBound } = await import('../tools/qa/ltstadfp3/ui.mjs');
const { readProductionPixels } = await import('../tools/qa/ltstadfp3/readback.mjs');

test('LTSTADFP3F native readback selects the production back buffer, restores GL state, and rejects blank evidence', () => {
  let framebuffer = { composer: true }, pack = { buffer: true }, read = 'attachment', blank = false;
  const old = { framebuffer, pack, read };
  const gl = { drawingBufferWidth: 1, drawingBufferHeight: 1, READ_FRAMEBUFFER_BINDING: 1, PIXEL_PACK_BUFFER_BINDING: 2, READ_BUFFER: 3,
    READ_FRAMEBUFFER: 4, PIXEL_PACK_BUFFER: 5, BACK: 6, FRAMEBUFFER_COMPLETE: 7, RGBA: 8, UNSIGNED_BYTE: 9,
    getParameter: key => key === 1 ? framebuffer : key === 2 ? pack : read,
    bindFramebuffer: (_target, value) => { framebuffer = value; }, bindBuffer: (_target, value) => { pack = value; }, readBuffer: value => { read = value; },
    checkFramebufferStatus: () => 7, readPixels: (_x, _y, _w, _h, _format, _type, data) => {
      assert.equal(framebuffer, null); assert.equal(pack, null); assert.equal(read, 6); data.set(blank ? [0, 0, 0, 255] : [10, 20, 30, 255]);
    } };
  const result = readProductionPixels({ getContext: () => gl }); assert.equal(result.nonblack, 1); assert.equal(result.framebuffer, 'default-back');
  assert.deepEqual({ framebuffer, pack, read }, old);
  blank = true; assert.throws(() => readProductionPixels({ getContext: () => gl }), /blank production/); assert.deepEqual({ framebuffer, pack, read }, old);
});

test('LTSTADFP3F glass contrast parses browser srgb serialization and includes the translucent backdrop', () => {
  assert.deepEqual(cssColor('color(srgb 1 0 0 / 0.82)'), { rgb: [255, 0, 0], alpha: .82 });
  assert.equal(contrastBound('rgb(0, 0, 0)', 'rgb(255, 255, 255)'), 21);
  assert.equal(contrastBound('rgb(0, 0, 0)', 'color(srgb 1 1 1 / 0.82)'), contrastBound('rgb(0, 0, 0)', 'rgb(209.1, 209.1, 209.1)'));
  assert.ok(contrastBound('rgb(42, 27, 23)', 'color(srgb 1 0.972549 0.933333 / 0.82)') >= 4.5);
  assert.equal(contrastBound('rgb(100, 100, 100)', 'rgba(255, 255, 255, 0)'), 1);
});

test('LTSTADFP3F readiness waits for template AND resident identities despite empty queues and equal counts', async () => {
  let time = 0, reads = 0;
  const result = await waitForInventory({ now: () => time, quietMs: 300, timeoutMs: 3000,
    advance: async () => { time += 100; }, busy: s => s.pending.length > 0,
    sample: () => { reads++; return { pending: [], memory: { textures: 8 },
      templates: [time < 300 ? 'old-template' : 'new-template'], residents: [time < 500 ? 'old-resident' : 'new-resident'] }; } });
  assert.equal(time, 800); assert.equal(reads, 8); assert.ok(result.consecutive >= 2);
  assert.deepEqual(result.inventory.templates, ['new-template']); assert.deepEqual(result.inventory.residents, ['new-resident']);
  let ticking = 0;
  await assert.rejects(waitForInventory({ now: () => ticking, timeoutMs: 500, quietMs: 300,
    advance: async () => { ticking += 100; }, busy: () => false,
    sample: () => ({ pending: [], residents: [ticking] }) }), /inventory stability timeout/);
});

test('LTSTADFP3F provenance ignores asynchronous child order while retaining duplicates and real resource changes', () => {
  const scene = new THREE.Scene(), parent = new THREE.Group(); scene.add(parent);
  const material = new THREE.MeshBasicMaterial(), a = new THREE.Mesh(new THREE.BoxGeometry(), material), b = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  a.name = b.name = 'same-name'; parent.add(a, b);
  const before = inventoryRows(scene); parent.remove(a); parent.add(a);
  assert.deepEqual(inventoryRows(scene), before);
  const duplicate = new THREE.Mesh(a.geometry, material); duplicate.name = a.name; parent.add(duplicate);
  const diff = inventoryDiff(before, inventoryRows(scene)); assert.equal(diff.added.length, 1); assert.equal(diff.added[0].count, 1);
  assert.equal(diff.removed.length, 0); assert.equal(inventoryRows(scene).length, 3);
  b.geometry = new THREE.SphereGeometry(1, 8, 4); assert.notDeepEqual(inventoryRows(scene), before);
});

const control = label => ({ label, pre: {}, post: {}, state: {}, nativePixels: { source: 'production-rendered-readPixels' },
  firstReturn: label.endsWith('-first'), returnFrames: label.endsWith('-first') ? 1 : null,
  ...(label === 'aerial' ? { aerial: { orthographic: true, exited: true } } : {}),
  counters: { first: null, passes: [{ calls: 7, triangles: 900 }],
    frames: Array.from({ length: 120 }, (_, i) => ({ index: i + 1, passes: [{ calls: 7, triangles: 900 }], resources: { geometries: 12, textures: 8, programs: 3 } })),
    provenance: [{ path: '/Scene:/Mesh:pitch', vertices: 4 }], residency: { templates: [{ key: 'P1' }], residents: [{ id: 'p1', source: 'P1' }] } } });
const runs = () => ['base', 'base-repeat', 'base-third'].map(phase => ({ phase, ok: true,
  rows: [1, 3].flatMap(tier => ['pc', 'phone'].map(profile => ({ tier, profile, views: CONTROLS.map(control) }))) }));

test('LTSTADFP3F all three BASE boots must match exactly; resident-only and +/-1 drift produce per-row diffs', () => {
  assert.equal(admitBaseRuns(runs()).valid, true);
  for (const delta of [-1, 1]) {
    const r = runs(); r[2].rows[0].views[0].counters.frames[119].resources.textures += delta;
    const result = admitBaseRuns(r); assert.equal(result.valid, false); assert.equal(result.rows.length, 2);
    assert.equal(result.rows[0].key, 'T1-pc-street'); assert.equal(result.rows[0].numeric[0].frame, 120);
  }
  const r = runs(); r[1].rows[0].views[0].counters.residency.residents[0].source = 'P2';
  const result = admitBaseRuns(r); assert.equal(result.valid, false); assert.equal(result.rows[0].residents.added[0].row.source, 'P2');
  const incomplete = runs(); incomplete[1].rows.pop(); assert.equal(admitBaseRuns(incomplete).valid, false);
  assert.throws(() => admitBaseRuns(runs().slice(0, 2)), /three independent/);
});
