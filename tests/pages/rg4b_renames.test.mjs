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
    'js/phone/rep.js', 'js/jobs4/board.js', 'js/lm/_dummy2.js', 'js/lm/quanhoa.js',
  ]) assert.deepEqual(errors(file), [], file);
});

test('RG4b leaves only findings that belong to RG4a and RG2', () => {
  const only = (file, re) => { for (const err of errors(file)) assert.match(err, re, file + ': ' + err); };
  only('js/lm/kit.js', /source-context: Unresolved binding (text|sub|title)$/);
  only('js/lm/bvviettiep.js', /^js\/lm\/bvviettiep\.js:118:\d+: source-context: Unsupported call in text flow$/);
  only('js/lm/school_kit.js', /^js\/lm\/school_kit\.js:175:\d+: source-context: (Unresolved member title|Non-string sign input)$/);
  only('js/lm/thcsnq.js', /'NGO QUYEN SECONDARY SCHOOL'/);
  only('js/lm/thcstp.js', /'TRAN PHU SECONDARY SCHOOL'/);
  for (const file of ['js/lm/thcsnq.js', 'js/lm/thcstp.js']) assert.ok(errors(file).every(e => !e.includes('source-context')), file);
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
