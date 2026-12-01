await import('../net/register.mjs');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {default: path} = await import('node:path');
const {default: os} = await import('node:os');
const {createHash} = await import('node:crypto');
const {spawn, execFileSync} = await import('node:child_process');
const {fileURLToPath, pathToFileURL} = await import('node:url');
const {createPlan, consumeAttempt, assessMatrix} = await import('../../tools/qa/v2r5_capture_runner.mjs');

const self = fileURLToPath(import.meta.url);
const runner = fileURLToPath(new URL('../../tools/qa/v2r5_capture_runner.mjs', import.meta.url));
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const put = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const hash = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const validityHash = 'c3610a520dffcf16e6b7420b09982ca3f23f226cc9e1be542583a19f2f900be4';

// Reconstruct the exact archived JSON for CI checkouts without the Mac attachment.
function r4Validity() {
  const boots = createPlan().matrix.map(({name, tier, repeat, variant, tree}) => {
    let exit = 0, viewCount = 6;
    if (tier === 1 && tree === 'H' && variant === 'default' && repeat !== 2) exit = 124;
    if (tier === 3) {
      viewCount = tree === 'H' && variant === 'default' && repeat < 3 ? 5 : 0;
      exit = viewCount && repeat === 2 ? 1 : null;
    }
    return {name, exit, completed: viewCount === 6, viewCount, viewCoverage: viewCount === 6,
      tierGpuObserved: viewCount > 0, settledTraceCoverage: viewCount === 6, valid: exit === 0 && viewCount === 6};
  });
  return {allBootsValid: false, G1: false, G2: false, tiers: {
    0: {G1: true, G2: true, cost: true}, 1: {G1: false, G2: true, cost: false}, 3: {G1: false, G2: false, cost: false},
  }, boots, policy: 'A completed view file never waives a missing/nonzero/timeout child exit. No failed boot/control is accepted into a gate.'};
}

// This explicit child adapter opens a real loopback handle. Only the page, clock
// and renderer are simulated. measureView/settleView/forceGcHeap run in the worker.
export async function openMatrix(input, {defer}) {
  const {createServer} = await import('node:http');
  const {job, provenance: {settings}, dir, attempt} = input;
  const r4 = settings.replay ? read(settings.replay).boots.find(b => b.name === job.name) : null;
  const fault = settings.faults?.[job.name];
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  await defer('fixture server', () => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())));
  await defer('fixture browser', async () => {});
  await defer('fixture context', async () => { if (fault === 'bad-close') throw Error('context close failed'); });
  const enabled = job.tree === 'H' ? job.variant === 'on' : job.variant === 'default';
  const gpu = fault === 'gpu' ? 'unobserved' : 'SwiftShader fixture';
  const entryPath = input.plan.entry + '?' + input.plan.query.replace('{tier}', job.tier) + job.query;
  const boot = {url: 'http://127.0.0.1:' + server.address().port + entryPath,
    tier: fault === 'tier' ? undefined : job.tier, gpu, state: {gameCtxV2: enabled, getV2Enabled: enabled,
    features: enabled ? ['jobs'] : [], phoneAppIds: ['maps']}, gameplayVisible: {blocking: false},
    errors: [], consoleErrors: [], bootMs: 30, responseBodyBytes: 10, transferBytes: 20, v2ContentBytes: 0,
    network: [{method: 'GET', path: entryPath, kind: 'document', view: 'entry'}]};
  if (r4 && !r4.tierGpuObserved) { delete boot.gpu; delete boot.tier; }
  const programs = ['main', 'post'], passes = {main: ['main'], shadow: [], post: ['post']};
  const signature = {horizon: {state: 'ready', enabled: true, ready: true, pending: 0, resident: 2},
    landmarks: null, assetsBusy: false, lod: {pairs: [], liteLoading: false}, visible: [['tree', 'lite', true]],
    usedProgramKeys: programs, cachedProgramKeys: programs, rawPassSets: passes};
  if (fault === 'signature') delete signature.visible;
  const trace = {draws: 100, usedProgramKeys: programs, cachedProgramKeys: programs, cachedPrograms: 2, rawPassSets: passes, attribution: []};
  let clock = 0, viewIndex = -1;
  const pg = {
    context: () => ({newCDPSession: async () => ({
      send: async method => method === 'Runtime.getHeapUsage' ? {usedSize: fault === 'heap' ? null : 1024} : {},
      detach: async () => {},
    })}),
    evaluate: async fn => {
      const src = String(fn);
      if (src.includes('.snapshot()')) return {ready: true, tier: job.tier, gpu, signature, trace};
      if (src.includes('assetLodStats')) {
        const {usedProgramKeys, rawPassSets, ...stable} = signature;
        return stable;
      }
      if (src.includes('domElement')) return {textures: 7, geometries: 8, renderMP: .23};
      if (src.includes('traceSource') || src.includes('?.restore') || src.includes('.tick()') || src.includes('.reset()')) return;
      throw Error('unexpected page call ' + src);
    },
  };
  return {boot, pg, simulation: {
    now: () => clock, wait: async ms => { clock += ms; },
    setupView: async () => {
      if (fault === 'unsettled-twice' || ['unsettled-once', 'unsettled-and-bad-close', 'unsettled-and-timeout'].includes(fault) && attempt === 1) {
        clock += 90001;
        if (fault === 'unsettled-and-bad-close') await defer('broken handle', () => { throw Error('close failed'); });
        if (fault === 'unsettled-and-timeout') process.exitCode = 124;
      }
    },
    measure: async () => {
      let calls = 643;
      if (r4 && job.tier === 1 && viewIndex === 2) {
        if (job.tree === 'H' && job.variant === 'on' && job.repeat === 1) calls = 644;
        if (job.tree === 'FLIP' && job.variant === 'default') calls = 652;
      }
      return {calls, fullPipeline: {calls, triangles: 10000}};
    },
  }, beforeView(view) {
    viewIndex++;
    if (r4 && viewIndex >= r4.viewCount || fault === 'early' && viewIndex === 5) process.exit(r4?.exit ?? 0);
    if (viewIndex === 0) {
      const n = r4 && job.tier === 0 && job.tree === 'H' && job.variant === 'on' ? 3 : 1;
      for (let i = 0; i < n; i++) boot.network.push({method: 'GET', path: '/assets/v2/d2-icons.svg', view: view.id});
    }
  }, async afterView(view) {
    fs.writeFileSync(path.join(dir, view.id + '.png'), 'fixture screenshot');
    return {shot: path.join(dir, view.id + '.png')};
  }, finish() {
    if (r4?.exit) process.exitCode = r4.exit;
    if (fault === 'exit') process.exitCode = 7;
    if (fault === 'delayed' || fault === 'timeout') {
      setTimeout(() => put(path.join(dir, 'loop-finished.json'), {at: Date.now()}), fault === 'delayed' ? 250 : 1800);
    }
    if (fault === 'drift') {
      const source = fs.readFileSync(settings.marker, 'utf8');
      if (source.endsWith('before')) fs.writeFileSync(settings.marker, source.slice(0, -6) + 'after!');
    }
    if (fault === 'gc-proof' || fault === 'post-only') {
      const file = path.join(dir, 'cam_spawn.json'), row = read(file);
      if (fault === 'gc-proof') row.heapGc.acknowledged = false;
      else delete row.heap;
      put(file, row);
    }
  }};
}

export async function runAux({job}) { return {pass: true, name: job.name}; }

function setup(root, scenario, {source, faults, replay = false} = {}) {
  fs.mkdirSync(root, {recursive: true});
  const trees = {};
  for (const tree of ['H', 'FLIP']) {
    const dir = path.join(root, tree);
    fs.mkdirSync(path.join(dir, 'js/v2'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'index.html'), '<title>' + tree + '</title>');
    fs.writeFileSync(path.join(dir, 'js/v2/flag.js'), 'export const V2_DEFAULT = ' + (tree === 'FLIP') + ';\n');
    trees[tree] = {kind: 'artifact', sha: (tree === 'H' ? '1' : '2').repeat(40), files: ['index.html', 'js/v2/flag.js']};
  }
  const marker = path.join(root, 'marker'), validity = path.join(root, 'capture_validity.json');
  fs.writeFileSync(marker, 'before');
  if (source) fs.copyFileSync(source, validity);
  else put(validity, r4Validity());
  assert.equal(hash(validity), validityHash);
  const config = path.join(root, scenario + '.json');
  put(config, {purpose: 'fixture', trees, files: [validity, marker], settings: {marker, faults, replay: replay ? validity : null}});
  return ['--head', path.join(root, 'H'), '--flip', path.join(root, 'FLIP'), '--adapter', self, '--provenance', config];
}

async function cli(args, {suite = 'matrix', out, budget = 10000} = {}) {
  const argv = [runner, suite, ...args, '--out', out, ...(budget ? ['--child-ms', String(budget)] : [])];
  const child = spawn(process.execPath, argv, {stdio: ['ignore', 'pipe', 'pipe']});
  let stdout = '', stderr = '';
  child.stdout.on('data', b => { stdout += b; });
  child.stderr.on('data', b => { stderr += b; });
  const closed = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  const code = await closed;
  const runs = stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  assert.ok(runs.length, stderr);
  return {code, runs, root: runs.at(-1).root, stderr};
}

if (path.resolve(process.argv[1]) === self && process.argv[2] === '--fixture') {
  const [dir, scenario, source] = process.argv.slice(3);
  const args = setup(path.resolve(dir), scenario, {source, replay: scenario === 'r4',
    faults: scenario === 'early' ? {HEAD_T3_default_r1: 'early'} : undefined});
  console.log(JSON.stringify([process.execPath, runner, 'matrix', ...args, '--out', path.resolve(dir, 'runs')]));
} else if (path.resolve(process.argv[1]) === self) {
  const {default: test} = await import('node:test');
  function scratch(t) {
    const p = fs.mkdtempSync(path.join(os.tmpdir(), 'v2r5-'));
    t.after(() => fs.rmSync(p, {recursive: true, force: true}));
    return p;
  }
  const gate = (r, name, tier) => r.gates.find(g => g.gate === name && g.tier === tier);

  test('R4 schedule and the separate server/progress/public schedules', () => {
    const p = createPlan();
    assert.equal(new Set(p.matrix.map(j => j.name)).size, 24);
    assert.equal(p.matrix.length * p.views.length, 144);
    assert.deepEqual(p.views.map(v => v.id), ['cam_spawn', 'pano_001_h270', 'pano_014_h180', 'cam_high_lake', 'cam_street_low', 'game_6']);
    assert.equal(p.seed, 314159);
    assert.deepEqual(p.server.map(j => [j.name, j.tier, j.tree, j.query]), [
      ['solo', 0, 'FLIP', ''], ['online-v2', 0, 'FLIP', ''], ['online-off', 0, 'FLIP', ''], ['unreachable', 0, 'FLIP', ''],
      ['online-off_T3', 3, 'FLIP', ''], ['unreachable_HEAD', 0, 'H', ''],
    ]);
    assert.equal(p.progress[0].steps.length, 4);
    assert.deepEqual(p.public[0].tiers, [1, 0]);
  });

  test('an explicitly selected tier retains six repetitions and both FLIP arms', () => {
    const p = createPlan([2]);
    assert.deepEqual(p.matrix.map(j => j.name), [
      'HEAD_T2_default_r1', 'HEAD_T2_default_r2', 'HEAD_T2_default_r3',
      'HEAD_T2_on_r1', 'HEAD_T2_on_r2', 'HEAD_T2_on_r3', 'FLIP_T2_default', 'FLIP_T2_off',
    ]);
    assert.deepEqual(Object.keys(p.budgets.programsOverBase), ['2']);
    assert.deepEqual(assessMatrix(p, []).gates.map(g => [g.gate, g.tier, g.validCapture]), [
      ['G1', 2, false], ['G2', 2, false], ['COST', 2, false],
    ]);
  });

  test('CLI freezes the actual git HEAD and entry bytes, and dispatches each auxiliary schedule independently', async t => {
    const dir = scratch(t), args = setup(dir, 'plan'), head = path.resolve(path.dirname(runner), '../..');
    args[1] = head;
    const config = read(args[7]);
    config.trees.H = {kind: 'git', sha: execFileSync('git', ['-C', head, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim()};
    put(args[7], config);
    const {root} = await cli(args, {suite: 'plan', out: path.join(dir, 'out')});
    const m = read(path.join(root, 'manifest.json'));
    for (const f of [runner, self]) assert.equal(m.files.find(r => r.file === f).sha256, hash(f));
    assert.equal(m.trees.H.sha, config.trees.H.sha);
    for (const tree of Object.values(m.trees)) {
      const entry = tree.inventory.find(f => f.file === path.join(tree.root, 'index.html'));
      assert.equal(entry.sha256, hash(entry.file));
    }
    for (const [suite, expected] of [['server', 6], ['progress', 1], ['public', 1]]) {
      const run = await cli(args, {suite, out: path.join(dir, 'aux')});
      assert.equal(run.code, 0, run.stderr);
      assert.equal(read(path.join(run.root, 'results.json')).rows.length, expected);
      assert.equal(read(path.join(run.root, 'attempts.json')).length, expected);
    }
  });

  test('R4 archived capture validity drives child exits and partial rows, independently of threshold verdicts', async t => {
    const dir = scratch(t), args = setup(dir, 'r4', {source: process.env.V2R5_R4_VALIDITY, replay: true});
    const witness = read(path.join(dir, 'capture_validity.json'));
    const {code, root, stderr} = await cli(args, {out: path.join(dir, 'runs')});
    assert.equal(code, 1, stderr);
    const r = read(path.join(root, 'results.json'));
    assert.equal(r.validBoots, 14);
    for (const old of witness.boots) {
      const b = r.boots.find(b => b.name === old.name);
      assert.equal(b.valid, old.valid, old.name);
      assert.equal(b.rows.length, old.viewCount);
      if (old.exit !== null) assert.equal(b.exit.exit, old.exit);
    }
    for (const [tier, expected] of Object.entries(witness.tiers)) {
      for (const [k, v] of Object.entries(expected)) assert.equal(gate(r, k.toUpperCase(), +tier).validCapture, v);
    }
    const svg = gate(r, 'G2', 0), pano = gate(r, 'G2', 1).rows[2];
    assert.equal(svg.validCapture, true);
    assert.equal(svg.pass, false);
    assert.deepEqual(svg.network.differences, [{key: 'GET /assets/v2/d2-icons.svg', control: 3, candidate: 1}]);
    assert.equal(pano.view, 'pano_014_h180');
    assert.equal(pano.values.callsMain, 652);
    assert.deepEqual(pano.bounds.callsMain.values, [644, 643, 643]);
    assert.equal(pano.bounds.callsMain.high, 650.43);
    assert.equal(pano.checks.callsMain, false);
    assert.equal(gate(r, 'G1', 0).pass, true);
    assert.equal(gate(r, 'COST', 0).pass, true);
    assert.equal(read(path.join(root, 'attempts.json')).length, 24);
  });

  test('all paired controls required, immutable receipts, witnessed request noise by method/search/view, T0 cost boundary', async t => {
    const dir = scratch(t), args = setup(dir, 'positive'), plan = createPlan();
    const {code, root, stderr} = await cli(args, {out: path.join(dir, 'result')});
    assert.equal(code, 0, stderr);
    const result = read(path.join(root, 'results.json')), list = read(path.join(root, 'attempts.json'));
    assert.equal(result.validBoots, 24);
    assert.ok(result.gates.every(g => g.pass && g.validCapture && g.rows.length === 6));
    assert.equal(list.flatMap(a => a.rows).length, 144);
    const all = list.map(a => ({...a, data: read(a.raw).data}));
    assert.throws(() => assessMatrix(plan, [...all, all[0]]), /duplicate receipt/);
    assert.throws(() => assessMatrix(plan, [...all.slice(1), {...all[0], exit: {...all[0].exit, fingerprint: 'other run'}}]), /RECEIPT_BINDING/);
    const request = read(path.join(all[0].exit.cwd, 'input.json'));
    assert.throws(() => consumeAttempt({...request, fingerprint: 'changed'}), /RECEIPT_BINDING/);
    assert.throws(() => consumeAttempt(request), /EEXIST/);
    const missing = assessMatrix(plan, all.filter(a => a.name !== 'FLIP_T3_off'));
    assert.equal(missing.validCapture, false);
    assert.equal(gate(missing, 'G1', 3).pass, false);
    assert.equal(gate(missing, 'COST', 3).pass, false);
    const on = all.find(a => a.name === 'FLIP_T0_default'), off = all.find(a => a.name === 'FLIP_T0_off');
    const sprite = {method: 'GET', path: '/assets/ui3/icons.svg', view: 'entry'};
    const legacyControls = all.filter(a => a.name.startsWith('HEAD_T0_default_'));
    for (const control of legacyControls) control.data.network.push(sprite);
    off.data.network.push({...sprite, view: 'pano_014_h180'});
    assert.equal(gate(assessMatrix(plan, all), 'G1', 0).pass, true);
    off.data.network.pop();
    const missingSprite = gate(assessMatrix(plan, all), 'G1', 0);
    assert.equal(missingSprite.pass, false);
    assert.deepEqual(missingSprite.network.differences, [{key: 'GET /assets/ui3/icons.svg', control: 1, candidate: 0}]);
    for (const different of [{...sprite, method: 'POST'}, {...sprite, path: sprite.path + '?v=1'}, {...sprite, path: '/assets/v2/d2-icons.svg'}]) {
      for (const control of legacyControls) control.data.network[control.data.network.length - 1] = different;
      off.data.network.push({...different, view: 'pano_014_h180'});
      assert.equal(gate(assessMatrix(plan, all), 'G1', 0).entryNetwork.pass, false);
      off.data.network.pop();
    }
    for (const control of legacyControls) control.data.network.pop();
    on.rows[0].heapGc.postBytes = off.rows[0].heapGc.postBytes + 67108864;
    assert.equal(gate(assessMatrix(plan, all), 'COST', 0).pass, true);
    on.rows[0].heapGc.postBytes++;
    assert.equal(gate(assessMatrix(plan, all), 'COST', 0).pass, false);
    const extra = {method: 'GET', path: '/icons.svg?q=1', view: 'cam_spawn'};
    all[3].data.network.push(extra);
    off.data.network.push(extra);
    let g = gate(assessMatrix(plan, all), 'G1', 0);
    assert.equal(g.pass, true);
    assert.deepEqual(g.rows[0].network.excluded[0].witnesses[0], {pair: [all[3].id, all[4].id], counts: [1, 0]});
    for (const change of [{method: 'POST'}, {path: '/icons.svg?q=2'}, {view: 'game_6'}]) {
      off.data.network[off.data.network.length - 1] = {...extra, ...change};
      assert.equal(gate(assessMatrix(plan, all), 'G1', 0).pass, false);
    }
  });

  test('owned child close precedes the exit receipt even after all six screenshots; nonzero/early exits and invalid reads fail', async t => {
    const dir = scratch(t), faults = {HEAD_T0_default_r1: 'delayed', HEAD_T0_default_r2: 'exit', HEAD_T0_default_r3: 'heap', HEAD_T0_on_r1: 'gc-proof',
      HEAD_T1_on_r1: 'heap', HEAD_T1_on_r2: 'gpu', HEAD_T1_on_r3: 'tier', HEAD_T3_default_r1: 'early',
      HEAD_T3_default_r2: 'bad-close', HEAD_T3_default_r3: 'signature', FLIP_T1_off: 'timeout'};
    const {code, root} = await cli(setup(dir, 'faults', {faults: {...faults, FLIP_T0_off: 'post-only'}}), {out: path.join(dir, 'out'), budget: 1200});
    assert.equal(code, 1);
    const r = read(path.join(root, 'results.json')), boot = name => r.boots.find(b => b.name === name);
    const delayed = boot('HEAD_T0_default_r1');
    assert.equal(delayed.valid, true);
    assert.deepEqual(read(delayed.outcome).cleanup.map(c => c.label), ['fixture context', 'fixture browser', 'fixture server']);
    assert.ok(Date.parse(delayed.exit.closed) >= read(path.join(delayed.exit.cwd, 'loop-finished.json')).at);
    for (const name of Object.keys(faults).slice(1)) assert.equal(boot(name).valid, false, name);
    const timeout = boot('FLIP_T1_off');
    assert.equal(timeout.rows.length, 6);
    assert.equal(timeout.exit.timedOut, true);
    assert.equal(timeout.exit.exit, 124);
    assert.equal(boot('HEAD_T0_default_r2').exit.exit, 7);
    assert.equal(boot('HEAD_T3_default_r1').exit.code, 0);
    assert.equal(boot('HEAD_T3_default_r1').rows.length, 5);
    assert.ok(boot('HEAD_T3_default_r1').issues.includes('CHILD_OUTCOME'));
    assert.ok(boot('HEAD_T1_on_r1').issues.some(s => s.endsWith('HEAP_UNAVAILABLE')));
    assert.ok(boot('HEAD_T3_default_r3').issues.some(s => s.endsWith('SETTLED_SIGNATURE')));
    assert.ok(boot('HEAD_T0_default_r3').issues.includes('VIEW_COVERAGE'));
    assert.equal(boot('FLIP_T0_off').valid, true);
    assert.ok(boot('HEAD_T0_on_r1').issues.includes('cam_spawn T0_GC_UNAVAILABLE'));
    assert.equal(boot('FLIP_T3_off').valid, true);
  });

  test('retry only one UNSETTLED measurement, preserving every error and cleanup failure', async t => {
    const dir = scratch(t), faults = {HEAD_T0_on_r1: 'unsettled-once', HEAD_T1_on_r2: 'unsettled-twice',
      FLIP_T3_off: 'unsettled-and-timeout',
      HEAD_T3_on_r3: 'unsettled-and-bad-close'};
    const {code, root} = await cli(setup(dir, 'retry', {faults}), {out: path.join(dir, 'out')});
    assert.equal(code, 1);
    const all = read(path.join(root, 'attempts.json')), subset = name => all.filter(a => a.name === name);
    assert.deepEqual(subset('HEAD_T0_on_r1').map(a => [a.attempt, a.exit.exit, a.valid, a.retryable]), [[1, 1, false, true], [2, 0, true, false]]);
    assert.deepEqual(subset('HEAD_T1_on_r2').map(a => a.valid), [false, false]);
    assert.deepEqual(subset('HEAD_T3_on_r3').map(a => a.retryable), [false]);
    assert.deepEqual(subset('FLIP_T3_off').map(a => [a.exit.exit, a.retryable]), [[124, false]]);
    assert.equal(all.length, 26);
    const r = read(path.join(root, 'results.json'));
    assert.equal(gate(r, 'G2', 0).validCapture, true);
    assert.equal(gate(r, 'G2', 1).validCapture, false);
    assert.equal(gate(r, 'G2', 3).validCapture, false);
  });

  test('same-size byte drift opens a fresh run ID and repeats all arms, with new receipts in another OUT', async t => {
    const dir = scratch(t), args = setup(dir, 'drift', {faults: {HEAD_T0_default_r2: 'drift'}});
    const adapter = path.join(dir, 'adapter.mjs'), config = read(args[7]);
    fs.writeFileSync(adapter, 'export {openMatrix} from ' + JSON.stringify(pathToFileURL(self).href) + ';\n// before');
    config.settings.marker = adapter;
    config.files.push(self);
    put(args[7], config);
    args[5] = adapter;
    const a = await cli(args, {out: path.join(dir, 'one')});
    assert.equal(a.code, 0, a.stderr);
    assert.equal(a.runs.length, 2);
    const [old, fresh] = a.runs;
    assert.notEqual(old.fingerprint, fresh.fingerprint);
    const stopped = read(path.join(old.root, 'results.json'));
    assert.ok(stopped.superseded && stopped.drift && !stopped.pass);
    assert.equal(read(path.join(old.root, 'attempts.json')).length, 2);
    const b = await cli(args, {out: path.join(dir, 'two')});
    assert.equal(b.code, 0);
    assert.notEqual(a.runs.at(-1).runId, b.runs[0].runId);
    const first = read(path.join(fresh.root, 'attempts.json')), second = read(path.join(b.root, 'attempts.json'));
    assert.equal(new Set([...first, ...second].map(x => x.id)).size, 48);
    assert.ok(first.every(x => fs.existsSync(x.receipt) && x.exit.fingerprint === fresh.fingerprint));
  });
}
