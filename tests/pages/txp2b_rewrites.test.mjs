await import('../net/register.mjs');
const {default: test, after} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {spawnSync} = await import('node:child_process');
const {planBuild, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {classifySourceText} = await import('../../tools/source_text_context.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHIPPED = ['js/net/net.js', 'js/net/session.js', 'js/ui.js', 'js/quests.js',
  'js/nq/board/sync.js', 'js/nq/index.js', 'js/act3d/textures.js'];
const LABELS = 'content/act3d/xiangqi_labels.json';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'txp2b-'));
after(() => fs.rmSync(tmp, {recursive: true, force: true}));
function git(repo, ...args) {
  const r = spawnSync('git', ['-C', repo, ...args], {encoding: 'utf8', timeout: 30000});
  assert.ifError(r.error); assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout.trim();
}
let cached;
function snapshot() {
  if (cached) return cached;
  const repo = path.join(tmp, 'repo');
  git(ROOT, 'clone', '--shared', '--quiet', ROOT, repo);
  // planBuild and its provider must see the same committed bytes, including
  // uncommitted product edits and the new content table during local checks.
  const files = [...SHIPPED, LABELS, 'tools/pages_manifest.json'];
  for (const p of files) if (fs.existsSync(path.join(ROOT, p))) {
    fs.mkdirSync(path.dirname(path.join(repo, p)), {recursive: true});
    fs.copyFileSync(path.join(ROOT, p), path.join(repo, p));
    git(repo, 'add', '--', p);
  }
  if (git(repo, 'diff', '--cached', '--name-only')) {
    git(repo, '-c', 'user.name=TXP2b fixture', '-c', 'user.email=fixture@example.invalid',
      'commit', '--no-gpg-sign', '-qm', 'TXP2b working-source snapshot');
  }
  cached = {repo, plan: planBuild({repo, commit: 'HEAD', date: new Date('2026-11-13T00:00:00Z')})};
  return cached;
}

test('TXP2b net.js has no sign-sink errors at the age-group and toast sites', () => {
  const {plan} = snapshot(), errs = plan.errors;
  assert.deepEqual(errs.filter(e => /^js\/net\/net\.js:/.test(e) && /source-context/.test(e)), [],
    'TXP2b net.js refused: ' + JSON.stringify(errs.slice(0, 8)));
});

test('TXP2bFU textures census has zero source-context errors', () => {
  const {plan} = snapshot();
  const errors = plan.errors.filter(e => /^js\/act3d\/textures\.js:/.test(e) && /source-context/.test(e));
  assert.deepEqual(errors, []);
});

test('TXP2bFUFU both texture assertions reject every source-context finding after RG4c', () => {
  // Replay the actual census and release assertions with isolated inputs.
  const testSource = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8'), ast = parse(testSource);
  const names = new Set(['TXP2bFU textures census has zero source-context errors', 'TXP2b release text: ']);
  const callbacks = [];
  walk(ast, n => {
    if (n.type === 'CallExpression' && n.callee.name === 'test'
      && names.has(n.arguments[0]?.value ?? n.arguments[0]?.left?.value)) callbacks.push(n.arguments[1]);
  });
  assert.equal(callbacks.length, 2, 'exercise both original assertions');
  const oracles = callbacks.map(n => Function('assert', 'snapshot', 'fs', 'path', 'p', 'checkContent',
    'releaseText', 'return (' + testSource.slice(n.start, n.end) + ')();'));
  const p = 'js/act3d/textures.js', source = fs.readFileSync(path.join(ROOT, p), 'utf8');
  const errorsFor = source => {
    const context = classifySourceText({path: p, source});
    return [...context.errors, ...context.signs.filter(s => s.unknown)]
      .map(f => `${p}:${f.line}:${f.column}: source-context: ${f.reason}`);
  };
  const errors = errorsFor(source);
  assert.equal(errors.length, 0, 'RG4c removed all deferred findings');
  const verify = (errors, source, refused = false) => {
    for (const oracle of oracles) {
      const run = () => oracle(assert, () => ({repo: ROOT, plan: {errors, rules: {}}}),
        {readFileSync: () => source}, path, p, () => ({errors}), () => ({check: source}));
      if (refused) assert.throws(run, {code: 'ERR_ASSERTION'});
      else run();
    }
  };
  verify(errors, source);
  // Neither function positions nor diagnostic columns are fixed constants.
  const shifted = '\n\n' + source.split('\n').map(line => '   ' + line).join('\n');
  assert.deepEqual(errorsFor(shifted), []);
  verify([], shifted);
  // Real classifier findings inside both effect-word functions, and outside them.
  for (const changed of [
    source.replace('  const muted =', '  ctx.fillText(extraWord, 0, 0);\n  const muted ='),
    source.replace("    if(style!=='banner')", "    ctx.fillText(extraWord, 0, 0);\n    if(style!=='banner')"),
    source + '\nexport function txp2bUnexpectedWord(ctx, word) { ctx.fillText(word, 0, 0); }\n',
  ]) {
    assert.notEqual(changed, source);
    const findings = errorsFor(changed);
    assert.ok(findings.length > errors.length, 'a new source-context finding must be present');
    verify(findings, changed, true);
    for (const error of findings) {
      for (const extra of [error, error.replace(/source-context:.*/, 'source-context: a different refusal'),
        error.replace(/:([0-9]+): source-context:/, (_, column) => `:${Number(column) + 1}: source-context:`)]) {
        verify([extra], changed, true);
        verify([...findings, extra], changed, true);
      }
    }
    const moved = '\n\n' + changed.split('\n').map(line => '   ' + line).join('\n');
    verify(errorsFor(moved), moved, true);
  }
});

test('TXP2bFU han labels match all fourteen GLYPHS keys', async () => {
  const {GLYPHS} = await import('../../js/shared/xiangqi.js');
  const labels = JSON.parse(fs.readFileSync(path.join(ROOT, LABELS), 'utf8'));
  assert.deepEqual(Object.keys(labels).sort(), Object.keys(GLYPHS).sort());
  assert.deepEqual(Object.fromEntries(Object.entries(labels).map(([key, row]) => [key, row.han])), GLYPHS);
});

for (const p of SHIPPED) test('TXP2b release text: ' + p, () => {
  const {repo, plan} = snapshot(), source = fs.readFileSync(path.join(repo, p), 'utf8');
  const errors = checkContent(p, releaseText(p, source).check, plan.rules, source).errors;
  assert.deepEqual(errors, [], p);
});

test('TXP2b legacy session and HUD names delegate to the canonical APIs', async () => {
  const {createSession} = await import('../../js/net/session.js');
  const session = createSession({http: 'https://fixture.invalid', origin: 'txp2b-alias'});
  const bands = [], result = {ok: true};
  assert.equal(typeof session.setAgeGroup, 'function');
  session.setAgeGroup = async band => { bands.push(band); return result; };
  try {
    assert.equal(await session.setAgeBand('u18'), result);
    assert.deepEqual(bands, ['u18']);
  } finally { session.dispose(); }
  const ui = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  assert.match(ui, /export function notice\(msg, ms = 3400\)/);
  assert.match(ui, /export function banner\(msg, ms = 3400\)\s*\{\s*return notice\(msg, ms\);\s*\}/);
  for (const p of ['js/net/net.js', 'js/quests.js', 'js/nq/board/sync.js']) {
    const s = fs.readFileSync(path.join(ROOT, p), 'utf8');
    assert.doesNotMatch(s, /\.(?:banner|setAgeBand|nqBoard)\s*(?:\?\.)?\s*\(/, p);
  }
});

test('TXP2b labels retain PIECES exactly and faces accept only piece keys', async () => {
  const {PIECES, GLYPHS} = await import('../../js/shared/xiangqi.js');
  const {drawXiangqiFace, FACE_KEYS} = await import('../../js/act3d/textures.js');
  const labelSource = fs.readFileSync(path.join(ROOT, LABELS), 'utf8');
  const labels = JSON.parse(labelSource);
  const localized = Object.entries(labels).filter(([key]) => key === key.toLowerCase());
  assert.deepEqual(Object.fromEntries(localized.map(([key, value]) => [key, value.vi])), PIECES);
  assert.deepEqual(localized.map(([key]) => key), Object.keys(PIECES));
  assert.deepEqual(localized.map(([, row]) => row.en), ['General', 'Advisor', 'Elephant', 'Chariot', 'Cannon', 'Horse', 'Soldier']);
  for (const opts of [undefined, null]) {
    assert.throws(() => drawXiangqiFace({}, 256, opts), {name: 'TypeError', message: 'xiangqi_piece'});
  }
  for (const piece of [undefined, null, '', 'invalid', 'constructor', 0, {}, new String('k')]) {
    assert.throws(() => drawXiangqiFace({}, 256, {piece}), {name: 'TypeError', message: 'xiangqi_piece'});
  }
  for (const piece of FACE_KEYS) for (const label of ['han', 'viet']) for (const night of [false, true]) {
    const calls = [];
    const ctx = new Proxy({createRadialGradient() { return {addColorStop() {}}; }}, {
      get: (o, k) => k in o ? o[k] : (...args) => calls.push({op: k, args}),
    });
    drawXiangqiFace(ctx, 256, {piece, side: piece === piece.toUpperCase() ? 'red' : 'black', label, night});
    const ink = calls.filter(c => c.op === 'strokeText' || c.op === 'fillText');
    assert.deepEqual(ink.map(c => c.op), ['strokeText', 'fillText']);
    for (const call of ink) {
      assert.equal(call.args[0], label === 'han' ? GLYPHS[piece] : PIECES[piece.toLowerCase()]);
      assert.equal(call.args.length, label === 'han' ? 3 : 4);
    }
  }
  const {plan} = snapshot();
  assert.deepEqual(checkContent(LABELS, releaseText(LABELS, labelSource).check, plan.rules, labelSource).errors, []);
  assert.ok(plan.plan.some(entry => entry.path === LABELS), 'new label table must ship');
});

test('TXP2b brand CLI discovers and rejects the registered JSON table', async () => {
  const {BRAND_WATCH} = await import('../../js/brands.js');
  const token = BRAND_WATCH.find(value => /^[A-Z]{4,}$/.test(value));
  assert.ok(token);
  const root = path.join(tmp, 'brand-root'), source = fs.readFileSync(path.join(ROOT, 'js/act3d/textures.js'), 'utf8');
  const labels = JSON.parse(fs.readFileSync(path.join(ROOT, LABELS), 'utf8'));
  fs.mkdirSync(path.join(root, 'js/act3d'), {recursive: true});
  fs.mkdirSync(path.join(root, 'content/act3d'), {recursive: true});
  fs.writeFileSync(path.join(root, 'js/act3d/textures.js'), source);
  const run = () => spawnSync(process.execPath, [path.join(ROOT, 'tools/ci_brand_grep.mjs'), '--root', root, '--json'],
    {encoding: 'utf8', timeout: 60000});
  fs.writeFileSync(path.join(root, LABELS), JSON.stringify(labels));
  const clean = run(); assert.ifError(clean.error); assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  labels.k.vi = token;
  fs.writeFileSync(path.join(root, LABELS), JSON.stringify(labels));
  const bad = run(); assert.ifError(bad.error); assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.ok(bad.stderr.includes(LABELS + '#/k/vi'), 'refusal must come from the changed JSON leaf');
});
