await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {spawnSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {fileURLToPath} = await import('node:url');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');

// Replay the actual gate without rebuilding its unrelated shipped-source census.
const root = new URL('../../', import.meta.url);
const oracleURL = new URL('./rgclean3h_slice.test.mjs', import.meta.url);
const source = readFileSync(oracleURL, 'utf8'), ast = parse(source);
const read = file => readFileSync(new URL(file, root), 'utf8');
const value = name => {
  const declaration = ast.body.find(node => node.type === 'VariableDeclaration'
    && node.declarations.some(d => d.id.name === name));
  assert.ok(declaration, name);
  const initializer = declaration.declarations.find(d => d.id.name === name).init;
  return Function('return ' + source.slice(initializer.start, initializer.end))();
};
const reconstruct = ast.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'legacySchoolSource');
assert.ok(reconstruct);
const legacySchoolSource = Function('assert', 'createHash', 'REGISTERED_IMPORTS', 'REGISTERED_CALL', 'LEGACY_CALL',
  source.slice(reconstruct.start, reconstruct.end) + '; return legacySchoolSource;')(
  assert, createHash, value('REGISTERED_IMPORTS'), value('REGISTERED_CALL'), value('LEGACY_CALL'));
const title = 'RGCLEAN3hF T1/T3 x VI/EN real paint, buffers, geometry, cache and RNG match independent BASE';
const registration = ast.body.find(node => node.expression?.callee?.name === 'test'
  && node.expression.arguments[0]?.value === title);
assert.ok(registration, 'original paint/buffer/cache/RNG gate');
const callback = registration.expression.arguments[1];
const program = value('CAPTURE_PROGRAM'), caller = value('LEGACY_THCSNQ_SOURCE');
const compare = Function('assert', 'execFileSync', 'process', 'CAPTURE_PROGRAM', 'fileURLToPath', 'root',
  'legacySchoolSource', 'read', 'FILE', 'LEGACY_THCSNQ_SOURCE',
  'return (' + source.slice(callback.start, callback.end).replaceAll('import.meta.url', JSON.stringify(oracleURL.href)) + ')();');
const args = (tier, version, prefix = '') => [
  '--input-type=module', '--eval', prefix + program, fileURLToPath(root).replace(/\/$/, ''),
  version, legacySchoolSource(read('js/lm/school_kit.js')), caller,
];
function capture(tier, version, prefix = '') {
  const env = {...process.env, HP_TIER: tier};
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, args(tier, version, prefix), {
    cwd: root, env, encoding: 'utf8', timeout: 45000, maxBuffer: 2 * 1024 * 1024,
  });
}
let receipts;
function observations() {
  if (!receipts) {
    receipts = new Map();
    for (const tier of ['1', '3']) for (const version of ['base', 'candidate']) {
      const result = capture(tier, version);
      assert.equal(result.error, undefined, result.error?.message);
      assert.equal(result.status, 0, result.stderr);
      const row = JSON.parse(result.stdout.trim().split('\n').at(-1));
      assert.equal(row.cases, 12, 'keep both dispatch campuses, both languages and all subtitle modes');
      assert.equal(row.typed, version === 'candidate', 'independent raw/UiText material API observations');
      receipts.set(tier + ':' + version, row);
    }
  }
  return receipts;
}
function replay(change = (_key, row) => row) {
  const calls = [];
  const execute = (_executable, command, options) => {
    const key = options.env.HP_TIER + ':' + command[4];
    calls.push(key);
    return JSON.stringify(change(key, structuredClone(observations().get(key))));
  };
  return {calls, run: () => compare(assert, execute, process, program, fileURLToPath, root,
    legacySchoolSource, read, 'js/lm/school_kit.js', caller)};
}

test('RGCLEAN2bFUFU replays all twelve real campus cases per tier through the original parity gate', () => {
  const gate = replay();
  gate.run();
  assert.deepEqual(gate.calls, ['1:base', '1:candidate', '3:base', '3:candidate']);
  for (const [key, row] of observations()) console.log(key, JSON.stringify(row));
});

test('RGCLEAN2bFUFU rejects a typed legacy control before capturing that tier candidate', () => {
  for (const tier of ['1', '3']) {
    const gate = replay((key, row) => key === tier + ':base' ? {...row, typed: true} : row);
    assert.throws(gate.run, {code: 'ERR_ASSERTION'}, 'raw legacy control at tier ' + tier);
    assert.equal(gate.calls.at(-1), tier + ':base', 'assert the old value first');
  }
});

// Only the filesystem boundary is injected in the capture child. The initial
// options probe receives {}, while the live wrapper receives its actual k.
for (const [name, from, to] of [
  ['title', 'title: signName.vi', "title: k.name === 'thcstp' ? 'UNREVIEWED WRAPPER TITLE' : signName.vi"],
  ['subtitle', 'subtitle: signName.en', "subtitle: k.name === 'thcstp' ? 'UNREVIEWED WRAPPER SUBTITLE' : signName.en"],
  ['wing', 'depth: 9', "depth: k.name === 'thcstp' ? 10 : 9"],
]) {
  test('RGCLEAN2bFUFU live Tran Phu wrapper refuses context-dependent ' + name + ' drift', () => {
    const prefix = `
const replayFs = await import('node:fs');
const replayRead = replayFs.default.readFileSync;
replayFs.default.readFileSync = (file, ...rest) => {
  const text = replayRead(file, ...rest);
  if (String(file).endsWith('/js/lm/thcstp.js') && typeof text === 'string') {
    if (!text.includes(${JSON.stringify(from)})) throw Error('wrapper mutation missed');
    return text.replace(${JSON.stringify(from)}, ${JSON.stringify(to)});
  }
  return text;
};
(await import('node:module')).syncBuiltinESMExports();
`;
    const result = capture('3', 'candidate', prefix);
    assert.equal(result.error, undefined, result.error?.message);
    assert.notEqual(result.status, 0, 'the actual live wrapper options must reach school_kit');
    assert.match(result.stderr, /live wrapper options changed/);
  });
}

test('RGCLEAN2bFUFU original gate still rejects changed paint, buffers, cache, RNG and case receipts', () => {
  for (const tier of ['1', '3']) for (const [field, bad] of [
    ['cases', 11], ['tier', 2], ['randomDraws', -1], ['randomDigest', 'changed RNG'],
    ['paintDigest', 'changed paint'], ['sha256', 'changed buffer/cache payload'], ['typed', false],
  ]) {
    const gate = replay((key, row) => key === tier + ':candidate' ? {...row, [field]: bad} : row);
    assert.throws(gate.run, {code: 'ERR_ASSERTION'}, field + ' at tier ' + tier);
  }
});
