// NX13 owns this test contract. Reads are injected; importing it does no host IO.
export const E3C1_INPUT_CONTRACT = 'nx13-e3c1/1';

export const canonicalLF = (text) => text.replaceAll('\r\n', '\n').trimEnd() + '\n';

export function e3c1Slice(source, { start, end }) {
  source = source.replaceAll('\r\n', '\n');
  const a = start === null ? 0 : source.indexOf(start);
  if (a < 0) return '';
  const b = end === 'line-end' ? source.indexOf('\n', a) : source.indexOf(end, a);
  if (b < 0) return end === 'line-end' ? canonicalLF(source.slice(a)) : '';
  return canonicalLF(source.slice(a, end === 'line-end' ? b + 1 : b));
}

export function checkE3c1Contracts({ readSource }) {
  const rows = [], cache = new Map();
  const row = (invariant, path, pass, reason) => rows.push({ invariant, path, pass: !!pass, reason });
  const read = (path) => {
    if (!cache.has(path)) {
      try {
        const text = readSource(path);
        if (typeof text !== 'string') throw new TypeError('readSource must return text');
        cache.set(path, text.replaceAll('\r\n', '\n'));
      } catch (error) {
        row('input.read', path, false, String(error.message));
        cache.set(path, '');
      }
    }
    return cache.get(path);
  };
  const json = (path) => {
    try { return JSON.parse(read(path)); }
    catch (error) { row('input.json', path, false, String(error.message)); return {}; }
  };
  const contractPath = 'tests/fixtures/nx13/contracts.json', slicePath = 'tests/fixtures/nx13/slices.json';
  const contracts = json(contractPath), fixtures = json(slicePath);
  row('input.contract-schema', contractPath, contracts.schema === 'nx13-contract-input/1', 'approved E3c1 contract fixture schema');
  row('input.slice-schema', slicePath, fixtures.schema === 'nx13-approved-slices/1', 'approved original slice fixture schema');
  row('input.runtime-mode', contractPath, contracts.runtimeMode === 'regression-only-no-strip-queue', 'historical visual/runtime status is not a current predicate or a visual pass');
  const provides = contracts.regressionProvides || [];
  row('api.provides-list', contractPath, provides.length === 5, 'all five approved current Provides must be checked');
  // historicalOnlyRequires records pre-feature provenance, never current gates.
  for (const { path, regex } of provides) {
    row('api.provides', path, new RegExp(regex, 'm').test(read(path)), regex);
  }
  for (const [path, regex] of [
    ['js/anchorwalls.js', /export function cbWallPieces\(/],
    ['js/buildings_data.js', /export function decodeRB\(/],
    ['js/buildings_real.js', /export const RB_B64\s*=/],
  ]) row('api.current', path, regex.test(read(path)), regex.source);

  const approved = (id) => fixtures.slices?.find((s) => s.id === id);
  const equalSlice = (id, invariant) => {
    const f = approved(id);
    row(invariant, f?.path || slicePath, !!f && e3c1Slice(read(f.path), f) === canonicalLF(f.text), `approved scoped slice: ${id}`);
  };
  const sinkPath = 'js/cellsink.js', sink = read(sinkPath);
  const pinnedAt = sink.indexOf('  // 3d PINNED'), duplicateAt = sink.indexOf('  // 4) trùng lặp');
  const step = pinnedAt < 0 || duplicateAt < pinnedAt ? '' : sink.slice(pinnedAt, duplicateAt);
  row('pinned.order', sinkPath, sink.indexOf("h.it.removed = 'hero'") >= 0 && sink.indexOf("h.it.removed = 'hero'") < pinnedAt && pinnedAt < duplicateAt, 'hero before PINNED before duplicate selection');
  for (const [invariant, regex, reason] of [
    ['pinned.fail-closed', /if \(ownerPins instanceof Map\)/, 'only a complete, unambiguous owner Map enables removal'],
    ['pinned.exclusions', /if \(it\.removed \|\| \(it\.kind !== 'civic' && it\.kind !== 'tower'\)\) continue;/, 'skip removed objects and every kind except civic/tower'],
    ['pinned.padding', /hx: r\.hx \+ 0\.5, hz: r\.hz \+ 0\.5/, '+0.5 metres on both half-extents'],
    ['pinned.threshold', /if \(!shapesContain\(shapes, pin\.cx, pin\.cz\) && frac <= 0\.2\) continue;/, 'centroid containment OR overlap strictly above 0.2'],
    ['pinned.attribution', /it\.removed = 'pinned'; it\.pinnedBy = pin\.way; nPinned\+\+;/, 'removal is attributed to the owner way'],
    ['pinned.rows', /pinned\.push\(\[it\.name, pin\.way, \+frac\.toFixed\(4\)\]\)/, 'report keeps item, way and sampled fraction'],
  ]) row(invariant, sinkPath, regex.test(step), reason);
  row('pinned.report', sinkPath, /pinned: nPinned/.test(sink), 'sink reports the pinned removal count');
  equalSlice('shops-removal-reasons', 'shops.removal-reasons');

  const worldPath = 'js/world.js', world = read(worldPath);
  const wallFixture = approved('world-anchor-wall-run-regression');
  const run = wallFixture ? e3c1Slice(world, wallFixture) : '';
  equalSlice('world-collider-loop', 'walls.collider-loop');
  row('walls.fabric-data', worldPath, /world\.rbData = fabricData\(\); world\.rbGrid = _fab\.grid;/.test(world), 'shared live fabric data/grid assignment remains present');
  const queued = /\b(?:_cbStrips|cbStripSpans)\b/.test(world);
  if (!queued) {
    // Current accepted branch: ONLY the approved wall-run, including strips
    // and colliders. No evidence file can authorize a different implementation.
    equalSlice('world-anchor-wall-run-regression', 'walls.regression-only');
    row('walls.no-queue', worldPath, !queued, 'explicit absence of an unapproved strip queue/helper');
  } else {
    // Conditional SOURCE contract, exercised with SYNTHETIC in-memory text.
    // Passing this branch is not production flush execution or visual evidence.
    const queueAt = run.indexOf("if (FABRIC === 'real')");
    const originalPrefix = wallFixture?.text.split('    // Trụ kết thúc')[0] || '';
    row('walls.queued-strips', worldPath, queueAt > run.indexOf('scene.add(cap)') &&
      run.indexOf('scene.add(plinth)') >= 0 && run.indexOf('scene.add(cap)') >= 0 &&
      canonicalLF(run.slice(0, queueAt)) === canonicalLF(originalPrefix),
    'create and attach plinth/cap unconditionally before queue registration');
    row('walls.queued-source', worldPath,
      /world\._cbStrips\s*(?:\|\|=|=)/.test(run) && /\.push\(plinth, cap\)/.test(run) &&
      /flush\(D, G\)/.test(run) && /mesh\.parent === null/.test(run) && /G\.near\(/.test(run) &&
      /D\.dead\[/.test(run) && /cbStripSpans\(/.test(run),
    'real-fabric queue captures both strips, skips removed meshes and queries live footprints');
    const flush = /world\.rbData = fabricData\(\); world\.rbGrid = _fab\.grid;\s*if \(world\._cbStrips\) \{\s*world\._cbStrips\.flush\(world\.rbData, world\.rbGrid\);\s*delete world\._cbStrips;\s*\}/;
    row('walls.direct-flush-delete', worldPath, flush.test(world) &&
      [...world.matchAll(/world\._cbStrips\.flush\(/g)].length === 1 &&
      [...world.matchAll(/delete world\._cbStrips/g)].length === 1,
    'exactly one synchronous flush then delete immediately after fabric data/grid');
    const directAt = world.indexOf('world.rbData = fabricData(); world.rbGrid = _fab.grid;');
    const lifecycle = run + world.slice(directAt, world.indexOf('delete world._cbStrips', directAt) + 24);
    row('walls.no-observers-timers', worldPath,
      !/defineProperty|\bProxy\b|\b\w*Observer\b|addEventListener|setTimeout|setInterval|requestAnimationFrame|queueMicrotask|\.then\(/.test(lifecycle),
    'no property observers, listeners, timers, frame hooks or deferred flush');
  }
  return { ok: rows.every((r) => r.pass), rows };
}
