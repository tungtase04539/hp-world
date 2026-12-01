import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runRouteCensus, compareRouteGaps, classifyRouteProbe } from '../scripts/route_census.mjs';
import * as routeCensus from '../scripts/route_census.mjs';
import { httpError } from '../src/http/router.js';

const fixtures = new URL('./fixtures/nx102/', import.meta.url);
const baselineFile = new URL('gaps.json', fixtures);
const json = async name => JSON.parse(await fs.readFile(new URL(name, fixtures), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const gapKey = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
const evidence = async (name, value) => {
  if (process.env.NX102_EVIDENCE_DIR) await fs.writeFile(path.join(process.env.NX102_EVIDENCE_DIR, name), JSON.stringify(value, null, 2) + '\n');
};
// Each invocation owns its root, including validation-only calls. Evidence
// overrides remain parents; none may point into the reviewed fixture tree.
async function isolatedCensus(options = {}, inspect = async () => {}) {
  const parent = process.env.NX102_EVIDENCE_DIR || os.tmpdir();
  const actualParent = await fs.realpath(parent), fixturePath = await fs.realpath(fixtures);
  assert.ok(actualParent !== fixturePath && !actualParent.startsWith(fixturePath + path.sep), 'census scratch must stay outside reviewed fixtures');
  const tmpRoot = await fs.mkdtemp(path.join(parent, 'nx102-census-'));
  try {
    const result = await runRouteCensus({ ...options, tmpRoot });
    await inspect(tmpRoot);
    return result;
  } finally { await fs.rm(tmpRoot, { recursive: true, force: true }); }
}
let production;
const census = () => production ??= isolatedCensus({}, async tmpRoot => {
  assert.ok(!(await fs.readdir(tmpRoot)).some(name => name.startsWith('tmp-')));
});
const negative = async (name, options, inspect) => {
  const result = await isolatedCensus({ modes: ['on'], ...options }, inspect);
  await evidence(name + '.json', { ok: result.ok, totals: result.totals, errors: result.coverageErrors, newGaps: result.newGaps });
  console.log('NX102_NEGATIVE ' + JSON.stringify({ injected: true, name, ok: result.ok, errors: result.coverageErrors.map(r => r.code) }));
  return result;
};

test('import is inert; CLI rejects invalid inputs before boot', { timeout: 10000 }, async () => {
  const before = await fs.readdir(fixtures);
  const moduleUrl = new URL('../scripts/route_census.mjs', import.meta.url).href;
  const { stdout, stderr } = await promisify(execFile)(process.execPath,
    ['--input-type=module', '-e', 'await import(' + JSON.stringify(moduleUrl) + "); process.stdout.write('inert');"], { timeout: 5000 });
  assert.equal(stdout, 'inert'); assert.equal(stderr, '');
  assert.deepEqual(await fs.readdir(fixtures), before);
  await assert.rejects(isolatedCensus({ seed: -1 }), /seed_must_be_uint32/);
  await assert.rejects(isolatedCensus({ seed: 0x100000000 }), /seed_must_be_uint32/);
  await assert.rejects(isolatedCensus({ writeBaseline: 'false' }), /writeBaseline_must_be_boolean/);
  await assert.rejects(isolatedCensus({ strictEmpty: true, writeBaseline: true }), /strict_empty_cannot_write_baseline/);
  await assert.rejects(isolatedCensus({ gapsPath: new URL('absent.json', fixtures) }), { code: 'ENOENT' });
  await assert.rejects(isolatedCensus({ baseline: { schemaVersion: 2, gaps: [] } }), /malformed_baseline/);
  await assert.rejects(isolatedCensus({ outPath: baselineFile }), /out_cannot_overwrite_baseline/);
  const linkDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nx102-invalid-'));
  try {
    const link = path.join(linkDir, 'baseline-alias.json');
    let linked = true;
    try { await fs.symlink(baselineFile, link); } catch (error) { if (error.code !== 'EPERM') throw error; linked = false; }
    if (linked) await assert.rejects(isolatedCensus({ outPath: link }), /out_cannot_overwrite_baseline/);
    const malformed = path.join(linkDir, 'malformed.json');
    await fs.writeFile(malformed, 'nx102_redaction_sentinel');
    await assert.rejects(promisify(execFile)(process.execPath, [fileURLToPath(moduleUrl), '--gaps', malformed], { timeout: 5000 }), error => {
      assert.equal(error.code, 1); assert.match(error.stderr, /ROUTE_CENSUS_ERROR/);
      assert.doesNotMatch(error.stderr, /nx102_redaction_sentinel/); return true;
    });
  } finally { await fs.rm(linkDir, { recursive: true, force: true }); }
  await assert.rejects(isolatedCensus({ configOverrides: { GAME_HOST: '0.0.0.0' } }), /unsafe_test_config_override/);
});

test('differential oracle rejects ambiguous validation, setup failures and unrelated throttles', () => {
  const control = { status: 200, code: null };
  for (const status of [400, 404, 409]) assert.deepEqual(classifyRouteProbe('u18', { status, code: 'business' }, { status, code: 'business' }),
    { outcome: 'coverage_error', reason: 'ambiguous_business_control' });
  assert.equal(classifyRouteProbe('burst', { status: 400, code: 'business' }, { status: 400, code: 'business' }).reason, 'ambiguous_business_control');
  assert.equal(classifyRouteProbe('deleted', { status: 413, code: 'image_too_large' }, { status: 413, code: 'image_too_large' }).outcome, 'gap');
  for (const response of [{ status: 500, code: 'internal' }, { status: 503, code: 'unavailable' }]) {
    assert.equal(classifyRouteProbe('missing', response, { status: 401, code: 'unauthorized' }).reason, 'failed_positive_control');
    assert.equal(classifyRouteProbe('u18', control, response).outcome, 'coverage_error');
  }
  assert.equal(classifyRouteProbe('u18', control, { status: 429, code: 'rate_limited' }).reason, 'unrelated_429');
  assert.equal(classifyRouteProbe('burst', control, { status: 429, code: 'image_busy' }).reason, 'unrelated_429');
  assert.equal(classifyRouteProbe('u18', { status: 403, code: 'not_eligible' }, { status: 403, code: 'not_eligible' }).reason, 'failed_positive_control');
  assert.equal(classifyRouteProbe('u18', { status: 403, code: 'unknown_permission' }, control).reason, 'failed_positive_control');
  assert.equal(classifyRouteProbe('u18', control, { status: 403, code: 'playtime_over' }).outcome, 'protected');
  assert.equal(classifyRouteProbe('u18', control, { status: 403, code: 'playtime_over', effects: { changed: ['accounts'] } }).reason, 'rejected_with_side_effect');
});

test('exact gap keys reject duplicates, wildcards and status-only allowances; resolutions only warn', async () => {
  const baseline = await json('gaps.json'), strictTags = routeCensus.STRICT_RESOLVED_TAGS;
  const first = structuredClone(baseline.gaps.find(row => !strictTags.includes(row.followUp.tag)));
  const faults = [];
  const rejected = (name, fn, expected) => assert.throws(fn, error => {
    faults.push({ injected: true, name, error: error.message }); return expected.test(error.message);
  });
  rejected('duplicate_gap_key', () => compareRouteGaps([], { schemaVersion: 1, gaps: [first, first] }), /duplicate_gap_key/);
  for (const field of ['mode', 'method', 'template', 'probe']) {
    const invalid = { ...first, [field]: field === 'template' ? '/v1/*' : '*' };
    rejected('wildcard_' + field, () => compareRouteGaps([], { schemaVersion: 1, gaps: [invalid] }), /invalid_gap_key_or_metadata/);
  }
  assert.throws(() => compareRouteGaps([], { schemaVersion: 1, gaps: [{ status: 401 }] }), /invalid_gap_key_or_metadata/);
  assert.throws(() => compareRouteGaps([], { schemaVersion: 1, gaps: [{ ...first, coverageError: 'failed_positive_control' }] }), /invalid_gap_key_or_metadata/);
  const resolved = compareRouteGaps(baseline.gaps.filter(row => gapKey(row) !== gapKey(first)), baseline);
  assert.equal(resolved.ok, true); assert.deepEqual(resolved.resolvedGaps, [first]); assert.equal(resolved.warnings.length, 1);
  const allResolved = compareRouteGaps([], baseline);
  const strictCount = baseline.gaps.filter(row => strictTags.includes(row.followUp.tag)).length;
  assert.equal(allResolved.ok, strictCount === 0); assert.equal(allResolved.warnings.length, baseline.gaps.length);
  assert.equal(allResolved.staleResolvedGaps.length, strictCount);
  const added = { ...first, template: '/v1/nx102/new_gap' };
  const newGap = compareRouteGaps([...baseline.gaps, added], baseline);
  assert.equal(newGap.ok, false); assert.deepEqual(newGap.newGaps, [added]);
  await evidence('baseline-negative-controls.json', { faults, resolvedWarnings: resolved.warnings, newGap: newGap.newGaps });
  console.log('NX102_NEGATIVE ' + JSON.stringify({ injected: true, name: 'baseline_duplicate_wildcard_status_only', rejected: true, resolvedWarnOnly: resolved.ok }));
});

test('production discovery in both flag modes passes the reviewed ratchet without writing it', { timeout: 180000 }, async () => {
  const sharedBefore = new Set(await fs.readdir(fixtures));
  const before = await fs.readFile(baselineFile), result = await census();
  await evidence('test-production-census.json', result);
  assert.deepEqual(result.coverageErrors, []);
  assert.equal(result.ok, true, JSON.stringify(result.newGaps.map(gapKey)));
  assert.equal(result.controls.length, result.totals.playerRoutes);
  assert.equal(result.probes.length, result.controls.length * 6);
  assert.deepEqual(result.configuration.map(r => [r.mode, r.V2_ENABLED, r.trustProxy]), [['off', 'false', 'cloudflare'], ['on', 'true', 'cloudflare']]);
  assert.ok(result.inventory.some(r => r.mode === 'on' && r.template === '/v1/so/album/:id'));
  assert.ok(!result.inventory.some(r => r.mode === 'off' && r.template === '/v1/so/album/:id'));
  for (const classification of ['public', 'admin-only', 'player-authenticated']) assert.ok(result.inventory.some(r => r.classification === classification && r.source && r.reason));
  for (const probe of result.probes.filter(r => r.probe === 'u18')) {
    assert.equal(probe.fixture.ageBand, '16-17');
    assert.equal(probe.fixture.initialUsed, probe.fixture.budgetSeconds);
    assert.equal(probe.fixture.budgetSeededBeforeFirstRead, true);
  }
  const bursts = result.probes.filter(r => r.probe === 'burst' && r.outcome === 'protected');
  assert.ok(bursts.length > 0);
  assert.equal(new Set(bursts.map(r => r.ip)).size, bursts.length);
  for (const burst of bursts) {
    assert.match(burst.ip, /^198\.51\.100\.\d+$/);
    assert.ok(burst.observed.requests <= Math.min(150, burst.policy.burst + 2));
    assert.equal(burst.observed.code, 'rate_limited'); assert.notEqual(burst.control.status, 429);
    if (burst.policy.name) assert.ok(burst.observed.limiterChecks.some(r => r.name === burst.policy.name && r.bucket === burst.policy.bucket && r.rejected));
  }
  for (const exception of result.exceptions) assert.ok(exception.reason && exception.source);
  for (const gap of result.currentGaps.filter(r => r.reason === 'intentional_banned_self_service')) assert.ok(gap.policy.source && gap.policy.reason);
  assert.doesNotMatch(JSON.stringify(result), /eyJ[A-Za-z0-9_-]{20,}|\/Users\/|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i);
  assert.equal(hash(await fs.readFile(baselineFile)), hash(before), 'normal census must never rewrite reviewed gaps');
  assert.deepEqual((await fs.readdir(fixtures)).filter(name => !sharedBefore.has(name)), [], 'census must not add shared fixture entries');
  console.log('NX102_PRODUCTION ' + JSON.stringify(result.totals));
});

test('NXWcF repair work is a guarded V2-only service route in the live census', { timeout: 180000 }, async () => {
  const result = await census(), template = '/v1/services/repair/work';
  const matches = row => row.method === 'POST' && row.template === template;
  assert.deepEqual(result.inventory.filter(matches).map(row => [row.mode, row.listener, row.classification]),
    [['on', 'game', 'player-authenticated']]);
  assert.deepEqual(result.coverageErrors.filter(matches), []);
  assert.deepEqual(result.controls.filter(matches).map(row => [row.mode, row.status, row.code]), [['on', 400, 'bad_request']]);
  const probes = result.probes.filter(matches);
  assert.deepEqual(probes.map(row => row.probe).sort(), ['banned', 'burst', 'deleted', 'missing', 'missing_query', 'u18']);
  for (const probe of probes) {
    assert.equal(probe.mode, 'on'); assert.equal(probe.outcome, 'protected', probe.probe);
    assert.deepEqual(probe.observed.effects.changed, []);
  }
  assert.ok(!result.currentGaps.some(matches));
});

test('strict-empty covers feedback image probes; one retained non-strict resolution only warns', { timeout: 180000 }, async () => {
  const result = await census(), baseline = await json('gaps.json');
  const strict = compareRouteGaps(result.currentGaps, { schemaVersion: 1, gaps: [] });
  assert.equal(strict.ok, result.currentGaps.length === 0);
  const rows = result.probes.filter(r => r.template === '/v1/feedback/image' && ['deleted', 'banned'].includes(r.probe));
  assert.equal(rows.length, 4);
  for (const row of rows) {
    assert.equal(row.control.status, 200); assert.equal(row.control.effects.imageWrites, 1);
    if (row.outcome === 'gap') {
      assert.ok(strict.newGaps.some(g => gapKey(g) === gapKey(row)));
      assert.equal(row.observed.status, 200); assert.equal(row.observed.effects.imageWrites, 1);
    } else {
      assert.equal(row.outcome, 'protected'); assert.equal(row.observed.effects.imageWrites, 0);
      console.log('NX102_RESOLVED feedback_image ' + row.probe);
    }
  }
  // Simulate resolving a retained follow-up row after the feedback allowances were pruned.
  const retained = baseline.gaps.find(r => r.followUp.tag === 'NX102-follow-up');
  assert.ok(retained, 'baseline must retain a non-strict follow-up row');
  assert.ok(result.currentGaps.some(r => gapKey(r) === gapKey(retained)));
  const resolved = compareRouteGaps(result.currentGaps.filter(r => gapKey(r) !== gapKey(retained)), baseline);
  assert.equal(resolved.ok, true); assert.deepEqual(resolved.warnings, ['resolved_gap ' + gapKey(retained)]);
  await evidence('strict-and-resolved.json', { strictOk: strict.ok, feedback: rows, simulatedResolution: resolved.warnings });
  console.log('NX102_STRICT_EMPTY ' + JSON.stringify({ ok: strict.ok, feedback: rows.map(r => ({ mode: r.mode, probe: r.probe, status: r.observed.status, imageWrites: r.observed.effects.imageWrites })) }));
});

test('an injected route without a classification fails coverage before any probes', { timeout: 15000 }, async () => {
  const result = await negative('unclassified-route', { extraFeatures: [['nx102-unadapted', { register(app) { app.http.post('/v1/nx102/unadapted', () => ({ ok: true })); } }]] });
  assert.equal(result.ok, false); assert.equal(result.totals.probes, 0);
  assert.deepEqual(result.coverageErrors.map(r => r.code), ['unclassified_route']);
  assert.equal(result.currentGaps.length, 0, 'coverage errors cannot become gap allowances');
});

test('removing or duplicating an adapter fails for its own coverage reason', { timeout: 30000 }, async () => {
  const { adapters } = await json('adapters.json'), target = adapters.find(r => r.template === '/v1/feedback/image');
  const removed = await negative('removed-adapter', { adapters: adapters.filter(r => r !== target) });
  assert.deepEqual(removed.coverageErrors.map(r => r.code), ['missing_adapter']); assert.equal(removed.ok, false);
  const duplicate = await negative('duplicate-adapter', { adapters: [...adapters, target] });
  assert.deepEqual(duplicate.coverageErrors.map(r => r.code), ['duplicate_adapter']); assert.equal(duplicate.ok, false);
  assert.equal(removed.currentGaps.length + duplicate.currentGaps.length, 0);
});

test('a failed matched adult control is a hard error even with a reviewed baseline', { timeout: 180000 }, async () => {
  const { adapters } = await json('adapters.json');
  const result = await negative('failed-positive-control', { adapters: adapters.map(r => r.template === '/v1/feedback/image' ? { ...r, token: 'query' } : r) });
  assert.equal(result.ok, false);
  assert.deepEqual(result.coverageErrors.map(r => [r.code, r.template]), [['failed_positive_control', '/v1/feedback/image']]);
  assert.ok(!result.currentGaps.some(r => r.template === '/v1/feedback/image'));
});

test('setup failure closes discovered feature resources and removes owned data', { timeout: 15000 }, async () => {
  const sharedBefore = new Set(await fs.readdir(fixtures));
  const result = await negative('boot-setup-failure', { extraFeatures: [['nx102-failed-setup', { register() { throw Error('injected_setup_failure'); } }]] }, async tmpRoot => {
    assert.ok(!(await fs.readdir(tmpRoot)).some(name => name.startsWith('tmp-')));
  });
  assert.equal(result.ok, false);
  assert.ok(result.coverageErrors.some(r => r.code === 'boot_or_harness_failure' && r.detail === 'injected_setup_failure'));
  assert.equal(result.currentGaps.length, 0);
  assert.deepEqual((await fs.readdir(fixtures)).filter(name => !sharedBefore.has(name)), [], 'failed setup must not add shared fixture entries');
});

test('injected auth gaps, real query placement, over-budget limiter and committed/rolled-back writes', { timeout: 180000 }, async () => {
  const { routes } = await json('routes.json'), { adapters } = await json('adapters.json');
  // Injected fixtures below are NEVER included in the production baseline.
  const sourceLine = (await fs.readFile(new URL(import.meta.url), 'utf8')).split('\n').findIndex(line => line.startsWith('  const feature =')) + 1;
  const source = 'server/test/nx102_route_census.test.js:' + sourceLine;
  const paths = ['/v1/nx102/injected', '/v1/nx102/query', '/v1/nx102/committed_write', '/v1/nx102/rolled_back_write', '/v1/nx102/concurrent',
    '/v1/nx102/slow_auth', '/v1/nx102/miskeyed'];
  const feature = ['nx102-injected-security', { register(app) {
    app.http.post(paths[0], () => ({ ok: true }));
    const identity = async req => {
      const token = req.path === paths[1] ? req.queryObj.accessToken : req.headers.authorization?.slice(7);
      const claims = await app.get('auth').verifyAccess(token);
      if (!claims) throw httpError(401, 'unauthorized');
      const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
      if (row?.status !== 'active') throw httpError(401, 'unauthorized');
      return { id: claims.sub, minor: row.age_band === '16-17' };
    };
    app.http.post(paths[1], async req => {
      const limited = app.get('ratelimit').checkHttp('refreshIp', req.ip, { ip: true });
      if (limited) throw httpError(429, 'rate_limited');
      const who = await identity(req);
      if (who.minor) throw httpError(403, 'playtime_over');
      return { ok: true };
    });
    app.http.get(paths[4], async req => {
      const who = await identity(req);
      const limited = app.get('ratelimit').checkHttp('platformRead', who.id);
      if (limited) throw httpError(429, 'rate_limited');
      // Sequential reads would replenish this real bucket while waiting for
      // business work. Concurrent admission must still prove its actual limit.
      await new Promise(resolve => setTimeout(resolve, 25));
      if (who.minor) throw httpError(403, 'playtime_over');
      return { ok: true };
    });
    let authQueue = Promise.resolve();
    app.http.get(paths[5], async req => {
      // Concurrent HTTP can still reach auth serially on a busy CPU. These
      // waits exceed the real bucket's refill interval before admission.
      authQueue = authQueue.then(() => new Promise(resolve => setTimeout(resolve, 30)));
      await authQueue;
      const who = await identity(req);
      if (app.get('ratelimit').checkHttp('platformRead', who.id)) throw httpError(429, 'rate_limited');
      if (who.minor) throw httpError(403, 'playtime_over');
      return { ok: true };
    });
    app.http.get(paths[6], async req => {
      const who = await identity(req);
      // An actual limiter with a fresh key per request is still an auth gap.
      if (app.get('ratelimit').checkHttp('platformRead', req.headers['x-nx102-census-id'])) throw httpError(429, 'rate_limited');
      if (who.minor) throw httpError(403, 'playtime_over');
      return { ok: true };
    });
    for (const rollback of [false, true]) app.http.post(paths[rollback ? 3 : 2], async req => {
      const who = await identity(req);
      await app.db.tx(async q => {
        await q.query('UPDATE accounts SET show_online=false WHERE id=$1', [who.id]);
        if (rollback && who.minor) throw httpError(403, 'playtime_over');
      });
      if (who.minor) throw httpError(403, 'playtime_over');
      return { ok: true };
    });
  } }];
  const injected = paths.map((template, index) => ({ method: index >= 4 ? 'GET' : 'POST', template, modes: ['on'], source }));
  const result = await negative('injected-new-gap-and-query', { extraFeatures: [feature], configOverrides: { PLAYTIME_MINOR_DAILY_S: '3721' },
    inventory: [...routes, ...injected.map(r => ({ ...r, listener: 'game', classification: 'player-authenticated', reason: 'Injected negative control.' }))],
    adapters: [...adapters, ...injected.map(r => ({ ...r, params: {}, token: r.template === paths[1] ? 'query' : 'bearer', body: {}, setup: 'account',
      limiter: r.template === paths[1] ? { kind: 'named', name: 'refreshIp', bucket: 'ip', source } : paths.slice(4).includes(r.template)
        ? { kind: 'named', name: 'platformRead', bucket: 'account', source } : { kind: 'none', source } }))] });
  assert.deepEqual(result.coverageErrors, []); assert.equal(result.ok, false);
  assert.ok(result.newGaps.some(r => r.template === paths[0] && r.probe === 'missing'));
  const over = result.newGaps.find(r => r.template === paths[1] && r.probe === 'burst');
  assert.equal(over.reason, 'burst_over_budget'); assert.equal(over.observed.policy.burst, 200); assert.equal(over.observed.requests, 0);
  for (const probe of ['missing', 'missing_query', 'deleted', 'banned', 'u18']) {
    assert.equal(result.probes.find(r => r.template === paths[1] && r.probe === probe).outcome, 'protected');
  }
  const committed = result.probes.find(r => r.template === paths[2] && r.probe === 'u18');
  assert.equal(committed.reason, 'rejected_with_side_effect'); assert.ok(committed.observed.committedWrites.includes('accounts'));
  const rolledBack = result.probes.find(r => r.template === paths[3] && r.probe === 'u18');
  assert.equal(rolledBack.outcome, 'protected'); assert.deepEqual(rolledBack.observed.committedWrites, []);
  const concurrent = result.probes.find(r => r.template === paths[4] && r.probe === 'burst');
  assert.equal(concurrent.outcome, 'protected'); assert.equal(concurrent.observed.delivery, 'concurrent');
  assert.equal(concurrent.observed.requests, concurrent.policy.burst + 2);
  assert.deepEqual(concurrent.observed.limiterChecks, [{ name: 'platformRead', bucket: 'account', rejected: true }]);
  const slowAuth = result.probes.find(r => r.template === paths[5] && r.probe === 'burst');
  assert.equal(slowAuth.outcome, 'protected', 'slow real auth must not refill a concurrent burst');
  assert.equal(slowAuth.observed.requests, slowAuth.policy.burst + 2);
  assert.deepEqual(slowAuth.observed.limiterChecks, [{ name: 'platformRead', bucket: 'account', rejected: true }]);
  const miskeyed = result.newGaps.find(r => r.template === paths[6] && r.probe === 'burst');
  assert.equal(miskeyed.reason, 'burst_not_limited');
  assert.deepEqual(miskeyed.observed.limiterChecks, [{ name: 'platformRead', bucket: 'other', rejected: false }]);
  assert.ok(result.probes.filter(r => r.probe === 'u18').every(r => r.fixture.budgetSeconds === 3721 && r.fixture.initialUsed === 3721));
  assert.equal(result.configuration[0].minorDailyS, 3721);
});

test('NX211 ratchet: no stale resolved gaps; strict tags fail', { timeout: 180000 }, async t => {
  const result = await census(), baseline = await json('gaps.json');
  const strictTags = ['NX170', 'NX176', 'NX196', 'NX197', 'NX203'];
  await t.test('production has no resolved allowances', () => {
    assert.equal(result.ok, true);
    const warnings = result.warnings.filter(warning => warning.startsWith('resolved_gap '));
    assert.equal(warnings.length, 0, `${warnings.length} resolved warnings; census ok=${result.ok}`);
    assert.equal(result.resolvedGaps.length, 0);
  });
  await t.test('a synthetic strict allowance fails while a legacy allowance only warns', () => {
    const extra = { ...structuredClone(baseline.gaps[0]), template: '/v1/nx211/stale_gap',
      followUp: { ...baseline.gaps[0].followUp, tag: 'NX170' } };
    const document = row => ({ schemaVersion: 1, gaps: [...baseline.gaps, row]
      .sort((a, b) => gapKey(a) < gapKey(b) ? -1 : gapKey(a) > gapKey(b) ? 1 : 0) });
    const strict = compareRouteGaps(baseline.gaps, document(extra));
    assert.equal(strict.ok, false);
    assert.deepEqual(strict.resolvedGaps.map(gapKey), [gapKey(extra)]);
    assert.deepEqual(strict.staleResolvedGaps.map(gapKey), [gapKey(extra)]);
    assert.equal(strict.staleResolvedGaps[0].message, 'stale_resolved_gap ' + gapKey(extra));
    assert.deepEqual(strict.warnings, ['resolved_gap ' + gapKey(extra)]);
    const legacy = compareRouteGaps(baseline.gaps, document({ ...extra, followUp: { ...extra.followUp, tag: 'NX102-follow-up' } }));
    assert.equal(legacy.ok, true);
    assert.deepEqual(legacy.staleResolvedGaps, []);
    assert.deepEqual(legacy.warnings, ['resolved_gap ' + gapKey(extra)]);
  });
  await t.test('strict tags are the frozen reviewed owner list', () => {
    assert.deepEqual(routeCensus.STRICT_RESOLVED_TAGS, strictTags, 'missing or incorrect STRICT_RESOLVED_TAGS export');
    assert.equal(Object.isFrozen(routeCensus.STRICT_RESOLVED_TAGS), true);
  });
  await t.test('intentional rows cite policy and strict sources retain their owner tag', () => {
    const sources = {
      NX170: ['server/src/api/badges.js', 'server/src/api/google.js', 'server/src/api/resident.js', 'server/src/api/tour_stamps.js', 'server/src/api/npc.js'],
      NX176: ['server/src/api/jobs3.js', 'server/src/api/jobs4.js', 'server/src/api/quest3.js', 'server/src/game/jobs4/port.js', 'server/src/game/jobs4/service.js', 'server/src/game/jobs4/service_tour.js'],
      NX196: ['server/src/api/platform.js', 'server/src/api/platform_profile.js', 'server/src/api/platform_party_chat.js', 'server/src/api/platform_push.js'],
      NX197: ['server/src/social/friends.js', 'server/src/social/map_pins.js', 'server/src/social/meet.js'],
      NX203: ['server/src/api/moderation.js', 'server/src/api/demo_feedback.js', 'server/src/api/feedback_image.js'],
    };
    for (const row of baseline.gaps) {
      if (row.reason.startsWith('intentional_')) assert.ok(row.policy?.source && row.policy?.reason, gapKey(row));
      const source = row.source.replace(/:\d+$/, '');
      const owner = strictTags.find(tag => sources[tag].includes(source));
      if (owner) assert.equal(row.followUp.tag, owner, gapKey(row));
    }
  });
});
