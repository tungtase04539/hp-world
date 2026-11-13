await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync, readdirSync} = await import('node:fs');
const {compileRules, parseSignBaseline, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces = publicPlacesFromSources({
  landmarkSigns: read('tools/pano_loop/sign_generic.mjs'),
  landmarks: read('js/landmarks.js'),
  soIndex: read('content/v2/so_index.json'),
});
const errors = file => {
  const source = read(file);
  return checkContent(file, releaseText(file, source).check, rules, source).errors;
};

test('RG4b owned files have no source-context errors', () => {
  const errs = ['js/shared/trust.js', 'js/shared/v2/shop_sim.js', 'js/phone/rep.js', 'js/jobs4/board.js'].flatMap(errors);
  assert.deepEqual(errs.filter(e => /source-context/.test(e)), [], 'RG4b refused: ' + JSON.stringify(errs.slice(0, 8)));
});

test('RG4b release rules accept every cleared owner', () => {
  for (const file of [
    'js/shared/safety.js', 'js/shared/trust.js', 'js/shared/v2/shop_sim.js',
    'js/phone/rep.js', 'js/jobs4/board.js', 'js/lm/school_kit.js',
    'js/lm/_dummy2.js', 'js/lm/quanhoa.js', 'js/lm/bvviettiep.js',
  ]) assert.deepEqual(errors(file), [], file);
});

test('RG4b leaves only the designated RG4a and RG2 findings', () => {
  for (const err of errors('js/lm/kit.js')) assert.match(err, /source-context: Unresolved binding (text|sub|title)$/);
  for (const [file, english] of [
    ['js/lm/thcsnq.js', 'NGO QUYEN SECONDARY SCHOOL'],
    ['js/lm/thcstp.js', 'TRAN PHU SECONDARY SCHOOL'],
  ]) {
    const errs = errors(file);
    assert.equal(errs.length, 1, file + ': only the existing English-name finding belongs to RG2');
    assert.ok(errs.every(e => e.includes("'" + english + "'") && !e.includes('source-context')), file + ': ' + JSON.stringify(errs));
  }
});

const jsFiles = (dir = 'js') => readdirSync(new URL('../../' + dir + '/', import.meta.url), {withFileTypes: true})
  .flatMap(entry => entry.isDirectory() ? jsFiles(dir + '/' + entry.name) : entry.name.endsWith('.js') ? [dir + '/' + entry.name] : []);

test('RG4b obsolete client API names have no callers or aliases', () => {
  const legacyAge = [];
  for (const file of jsFiles()) {
    const source = read(file);
    assert.doesNotMatch(source, /\b(?:renderBoard|priceInBand)\b|\btransport\.board\s*\(/, file);
    for (const line of source.split('\n')) {
      assert.doesNotMatch(line.replaceAll('PROFILE.band(', 'PROFILE.moulding('), /\.band\s*\(/, file + ': ' + line);
      if (/\bisAgeBand\b/.test(line)) legacyAge.push([file, line]);
    }
  }
  assert.deepEqual(legacyAge, [['js/shared/safety.js', 'export const isAgeBand = isAgeGroup;']]);
});

test('RG4b the server age alias preserves function identity and age decisions', async () => {
  const S = await import('../../js/shared/safety.js');
  assert.equal(typeof S.isAgeGroup, 'function');
  assert.equal(S.isAgeBand, S.isAgeGroup);
  for (const v of [...S.AGE_BANDS, null, 'x', undefined, 18, {}, ['18+']]) {
    assert.equal(S.isAgeGroup(v), typeof v === 'string' && S.AGE_BANDS.includes(v));
  }
  assert.equal(S.canChangeAgeBand('18+', '16-17'), true);
  assert.equal(S.canChangeAgeBand('16-17', '18+'), false);
});

test('RG4b Builder lodTier preserves buffer groups and the moulding API', async () => {
  const {Builder, PROFILE} = await import('../../js/lm/kit.js');
  assert.equal(typeof Builder.prototype.lodTier, 'function');
  assert.equal('band' in Builder.prototype, false);
  assert.equal(typeof PROFILE.band, 'function');
  const B = new Builder();
  for (const tier of ['near', 'core']) {
    assert.equal(B.lodTier(tier), B);
    assert.equal(B.bk, tier);
    B.box(0, 1, 0, 1, 1, 1);
  }
  assert.deepEqual([...B.bufs.values()].map(b => b.bk), ['near', 'core']);
});

test('RG4b school signs use literal inputs and require a supplied material', async () => {
  const {parse} = await import('../../tools/gfx/patch_audit.mjs');
  const {buildSchool} = await import('../../js/lm/school_kit.js');
  assert.throws(() => buildSchool({}, {}), {name: 'TypeError', message: 'school_sign_material_required'});
  assert.doesNotMatch(read('js/lm/school_kit.js'), /\bk\.sign\s*\(/);
  const walk = node => node && typeof node === 'object' ? [node, ...Object.values(node).flatMap(walk)] : [];
  for (const [file, title, sub] of [
    ['js/lm/thcsnq.js', 'THCS NGÔ QUYỀN', 'NGO QUYEN SECONDARY SCHOOL'],
    ['js/lm/thcstp.js', 'THCS TRẦN PHÚ', 'TRAN PHU SECONDARY SCHOOL'],
  ]) {
    const calls = walk(parse(read(file))).filter(n => n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'k' && n.callee.property.name === 'sign');
    assert.equal(calls.length, 1, file);
    assert.equal(calls[0].arguments[0].type, 'Literal');
    assert.equal(calls[0].arguments[0].value, title);
    const options = calls[0].arguments[1];
    assert.equal(options.type, 'ObjectExpression');
    assert.ok(options.properties.every(p => p.type === 'Property' && !p.computed && p.value.type === 'Literal'));
    assert.deepEqual(Object.fromEntries(options.properties.map(p => [p.key.name, p.value.value])), {
      sub, w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e',
    });
  }
});

test('RG4b the precomputed hospital sign is the same NFC uppercase text', () => {
  const text = read('js/lm/bvviettiep.js').match(/const text='([^']+)';let size=/)?.[1];
  assert.equal(text, 'Bệnh viện Hữu nghị Việt Tiệp'.toUpperCase());
  assert.equal(text, text.normalize('NFC'));
});

test('RG4b reputation transport exposes leaderboard and preserves wire paths and query keys', async () => {
  const {createRepTransport} = await import('../../js/phone/rep.js');
  const calls = [];
  const api = createRepTransport({baseUrl: 'http://fixture.invalid/', authHeaders: async () => ({authorization: 'fixture'}),
    fetch: async (url, options) => { calls.push([new URL(url).pathname + new URL(url).search, options.method]); return {ok: true, json: async () => ({available: true})}; }});
  assert.deepEqual(Object.keys(api).sort(), ['boards', 'goals', 'leaderboard', 'player', 'vote', 'votes']);
  await api.boards();
  await api.leaderboard({board: 'job_skill', scope: 'all', job: 'giao_hang'});
  await api.votes(); await api.vote({target: 'home', reqId: 'request'}); await api.goals(); await api.player();
  assert.deepEqual(calls, [
    ['/v1/rep', 'GET'], ['/v1/rep/board?board=job_skill&scope=all&job=giao_hang', 'GET'],
    ['/v1/rep/votes', 'GET'], ['/v1/rep/vote', 'POST'], ['/v1/goals', 'GET'], ['/v1/rep/player', 'GET'],
  ]);
});
