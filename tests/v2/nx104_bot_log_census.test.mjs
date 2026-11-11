import {injection, injectedGuardCount} from './fixtures/nx104/faults.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {coverage, validateGaps, ratchet, authoritativeGap} from './fixtures/nx104/ratchet.mjs';

// Load production only after the explicit mutation hook has been installed.
const [{composition}, {adapters}, {createJobHost}, {scoreLog}, timing, feasibilityTools] = await Promise.all([
  import('./fixtures/nx104/composition.mjs'), import('./fixtures/nx104/adapters.mjs'),
  import('../../js/shared/v2/jobs/host.js'), import('../../js/shared/v2/jobs_api.js'), import('./fixtures/nx104/timing.mjs'),
  import('./fixtures/nx104/feasibility.mjs'),
]);
const {timingFeasibility, provenTimingNA} = feasibilityTools;
const {reactionControl, fastInput, variedInput, uniformInput, combinedInput, timingStats, evaluate} = timing;
const gapsFile = new URL('./fixtures/nx104/gaps.json', import.meta.url);
const allowances = JSON.parse(fs.readFileSync(gapsFile, 'utf8'));
const strictEmpty = process.env.NX104_STRICT_EMPTY === '1';
const c = await composition(), {tables} = c;
const policy = tables.jobs.validation;
let plugins = [...c.plugins], registeredAdapters = [...adapters];
if (injection === 'fake-plugin') plugins.push({...plugins[0], id: 'nx104_fake'});
if (injection === 'removed-adapter') registeredAdapters = registeredAdapters.slice(1);
if (injection === 'duplicate-adapter') registeredAdapters.push(registeredAdapters[0]);
const catalog = coverage(tables, plugins, registeredAdapters);
const rawEvidence = [];
const host = createJobHost({tables, plugins: c.plugins});
const report = {schemaVersion: 1, injection, strictEmpty, policy, catalog,
  humanControls: [], matrix: [], feasibilityErrors: [], feasibilityProofs: [], authorityPaths: [], gaps: null};
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const rawScore = (plugin, f, events) => {
  const scored = plugin.score(events, f.task);
  const validated = plugin.validate?.(events, f.task, f.ctx ?? f.context);
  return {valid: scored.valid === true && (!validated || validated.ok === true),
    flags: [...new Set([...(scored.flags ?? [scored.code ?? 'invalid_score']),
      ...(validated && validated.ok !== true ? [validated.code] : [])])],
    scoreValid: scored.valid === true, validation: validated ? {ok: validated.ok, code: validated.code ?? null} : null};
};
const summary = result => ({valid: result.valid === true, flags: result.flags ?? [result.code]});
const timingFlags = ['reaction', 'zero_jitter'];

function logInvariant(plugin, f, events) {
  assert.equal(events.length, f.events.length, plugin.id + ': event count changed');
  assert.deepEqual(events.map(e => ({kind: e.kind, payload: e.payload})),
    f.events.map(e => ({kind: e.kind, payload: e.payload})), plugin.id + ': action/payload changed');
  const stats = timingStats(events);
  assert.ok(stats.minIntervalMs > 0, plugin.id + ': event_order setup');
  assert.ok(stats.lastAtMs >= plugin.minDurationS(f.task) * 1000, plugin.id + ': too_short setup');
  const maximumMs = tables.jobs.rows.find(row => row.id === plugin.id).shiftMinutes[1] * 60000;
  assert.ok(stats.lastAtMs <= maximumMs, plugin.id + ': shift duration setup');
  assert.ok(events.every(e => Number.isFinite(e.reactionMs) && e.reactionMs >= 0), plugin.id + ': invalid reaction evidence');
  return stats;
}

test('NX104 coverage: real I1 composition, one adapter per ordinary production plugin', () => {
  assert.deepEqual(catalog.errors, [], 'NX104 coverage errors are never gap allowances');
  assert.deepEqual(host.jobIds.slice().sort(), catalog.eligible);
  assert.deepEqual(catalog.seaGated, ['ngu_dan_bien']);
  assert.equal(new Set(plugins.map(p => p.id)).size, catalog.eligible.length);
});

test('NX104 human controls and complete raw/host timing matrix', () => {
  assert.deepEqual(catalog.errors, [], 'NX104 cannot score an incomplete catalog');
  const current = [];
  for (const plugin of [...plugins].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) {
    const f = registeredAdapters.find(a => a.jobId === plugin.id).build(plugin, tables);
    assert.deepEqual(f.task, plugin.makeTask(f.seed, f.rank, f.context), plugin.id + ': task determinism');
    const taskDigest = digest(f.task), payloadDigest = digest(f.events.map(e => [e.kind, e.payload]));
    const feasibility = timingFeasibility(plugin, f, tables);
    if (feasibility) report.feasibilityProofs.push(feasibility);
    const equality = reactionControl(plugin, f, tables);
    assert.equal(equality.events[equality.index].reactionMs, policy.minReactionMs);
    const cases = [
      ['human', f.events, []],
      ['reaction120', equality.events, []],
      ['human_jitter', variedInput(plugin, f, equality, tables), []],
      ['reaction119', fastInput(plugin, f, equality, policy), ['reaction']],
    ];
    if (['zero_jitter', 'combination'].every(name => provenTimingNA(plugin.id, name, feasibility))) {
      for (const name of ['zero_jitter', 'combination']) for (const boundary of ['raw', 'host']) {
        report.matrix.push({jobId: plugin.id, boundary, case: name, outcome: 'n/a',
          reason: 'proven_infeasible_whole_plugin', intervalCount: f.events.length - 1,
          required: policy.minIntervalsForJitter, proof: feasibility});
      }
    } else if (f.events.length - 1 < policy.minIntervalsForJitter) {
      for (const name of ['zero_jitter', 'combination']) for (const boundary of ['raw', 'host']) {
        report.matrix.push({jobId: plugin.id, boundary, case: name, outcome: 'n/a',
          reason: 'interval_count_below_policy', intervalCount: f.events.length - 1,
          required: policy.minIntervalsForJitter});
      }
    } else {
      const uniform = uniformInput(plugin, f, policy);
      assert.equal(timingStats(uniform).stddevMs, 0, plugin.id + ': uniform fixture');
      const combined = combinedInput(plugin, f, uniform, policy);
      assert.ok(timingStats(combined.events).stddevMs < policy.minIntervalStddevMs);
      assert.equal(combined.events[combined.index].reactionMs, policy.minReactionMs - 1);
      cases.push(['zero_jitter', uniform, ['zero_jitter']],
        ['combination', combined.events, ['reaction', 'zero_jitter']]);
    }
    rawEvidence.push({jobId: plugin.id, seed: f.seed, rank: f.rank, context: f.context, trustedContext: f.ctx ?? f.context,
      task: f.task, source: f.source, cases: Object.fromEntries(cases.map(([name, events]) => [name, events]))});
    for (const [name, events, expected] of cases) {
      const stats = logInvariant(plugin, f, events), raw = rawScore(plugin, f, events);
      const auth = evaluate(host, plugin, f, events);
      const controls = expected.length === 0;
      // The two bread/noodle scorers name their own 120 ms input floor
      // food_action_rate. The adjacent 120 ms control above proves its cause.
      const allowedFlags = [...timingFlags, ...(plugin.group === 'food' && expected.includes('reaction') ? ['food_action_rate'] : [])];
      const foreignFlags = [...new Set([...raw.flags, ...auth.flags])].filter(flag => !allowedFlags.includes(flag));
      // A raw setup rejection is not evidence that timing protection worked.
      if (foreignFlags.length) report.feasibilityErrors.push({jobId: plugin.id, case: name, flags: foreignFlags});
      if (controls) {
        assert.equal(raw.valid, true, plugin.id + '/' + name + ': raw human control');
        assert.equal(auth.valid, true, plugin.id + '/' + name + ': authoritative human control');
        if (name !== 'human') assert.ok(stats.stddevMs >= policy.minIntervalStddevMs || stats.intervalCount < policy.minIntervalsForJitter);
        report.humanControls.push({jobId: plugin.id, case: name, raw: true, host: true, stats});
      } else {
        if (raw.valid !== true && !foreignFlags.length) assert.ok(expected.some(flag => raw.flags.includes(flag)) ||
          expected.includes('reaction') && raw.flags.includes('food_action_rate'), plugin.id + ': raw rejection lacks timing reason');
        const gap = foreignFlags.length ? null : authoritativeGap(plugin.id, 'host', name, auth, `matrix:${plugin.id}/host/${name}`);
        if (gap) current.push(gap);
        else {
          // Transport's validate returns reaction before host reaches scoreLog.
          const required = name === 'combination' && raw.validation?.code === 'reaction' ? ['reaction'] : expected;
          for (const flag of required) assert.ok(auth.flags.includes(flag), plugin.id + '/' + name + ': missing ' + flag);
          if (name === 'combination' && raw.validation?.code === 'reaction') {
            const generic = scoreLog(tables.jobs, plugin, events, f.task);
            assert.ok(generic.flags.includes('reaction') && generic.flags.includes('zero_jitter'));
          }
        }
      }
      for (const [boundary, result] of [['raw', raw], ['host', summary(auth)]]) {
        report.matrix.push({jobId: plugin.id, boundary, case: name,
          outcome: foreignFlags.length ? 'setup_error' : controls ? 'accepted' : result.valid ? boundary === 'raw' && !auth.valid ? 'delegated' : 'gap' : 'rejected',
          ...result, stats, evidence: {taskDigest, payloadDigest, eventsDigest: digest(events)}});
      }
    }
    if (f.fullHumanEvents) {
      const raw = rawScore(plugin, f, f.fullHumanEvents), auth = evaluate(host, plugin, f, f.fullHumanEvents);
      assert.equal(raw.valid, true, plugin.id + ': full recipe human control');
      assert.equal(auth.valid, true, plugin.id + ': full recipe authoritative control');
      report.humanControls.push({jobId: plugin.id, case: 'full_recipe', raw: true, host: true,
        stats: timingStats(f.fullHumanEvents)});
    }
    assert.equal(digest(f.task), taskDigest, plugin.id + ': task mutation');
  }
  report.gaps = ratchet(current, allowances, {strictEmpty});
  if (report.gaps.resolved.length) console.warn('NX104 resolved gaps: ' + JSON.stringify(report.gaps.resolved));
  console.log('NX104_CURRENT_GAPS ' + JSON.stringify(report.gaps));
  assert.equal(report.matrix.length, catalog.eligible.length * 2 * 6);
  assert.equal(new Set(report.matrix.map(r => JSON.stringify([r.jobId, r.boundary, r.case]))).size, report.matrix.length);
  assert.deepEqual(JSON.parse(fs.readFileSync(gapsFile, 'utf8')), allowances, 'NX104 allowances must never be rewritten');
  assert.deepEqual(report.gaps.new, [], 'NX104 new authoritative gaps');
  assert.deepEqual(report.feasibilityErrors, [], 'NX104 case coverage errors cannot be excused by gap allowances');
});

test('NX104 timing guard detects an injected authoritative gap on a valid input', () => {
  assert.equal(injectedGuardCount(), injection === 'timing' ? 1 : 0);
  const plugin = c.plugins.find(p => p.id === 'ban_hang_cho');
  const f = adapters.find(a => a.jobId === plugin.id).build(plugin, tables);
  const equality = reactionControl(plugin, f, tables);
  assert.equal(evaluate(host, plugin, f, equality.events).valid, true);
  const events = fastInput(plugin, f, equality, policy);
  assert.equal(timingStats(events).minReactionMs, policy.minReactionMs - 1);
  assert.equal(rawScore(plugin, f, events).valid, true, 'NX104 injected log must be valid below raw boundary');
  logInvariant(plugin, f, events);
  const result = evaluate(host, plugin, f, events);
  const gap = authoritativeGap(plugin.id, 'host', 'reaction119', result, 'NX104 explicit in-memory timing mutation control');
  const detected = ratchet(gap ? [gap] : [], allowances, {strictEmpty: true});
  console.log('NX104_TIMING_CONTROL ' + JSON.stringify({injection, detected}));
  assert.deepEqual(detected.new, [], 'NX104 detected authoritative timing gap (injected only when NX104_INJECT=timing)');
});

test('NX104 detector controls reject coverage and exact-gap errors independently of allowances', () => {
  assert.ok(coverage(tables, [...c.plugins, {...c.plugins[0], id: 'nx104_fake'}], adapters).errors.some(e => e.code === 'unknown_plugin'));
  assert.ok(coverage(tables, c.plugins, adapters.slice(1)).errors.some(e => e.code === 'missing_adapter'));
  assert.ok(coverage(tables, c.plugins, [...adapters, adapters[0]]).errors.some(e => e.code === 'duplicate_adapter'));
  assert.ok(coverage(tables, [...c.plugins, c.plugins[0]], adapters).errors.some(e => e.code === 'duplicate_plugin'));
  assert.throws(() => validateGaps({schemaVersion: 1, gaps: [{jobId: '*'}]}), /invalid exact gap/);
  const gap = authoritativeGap('nghe_si', 'host', 'reaction119', {valid: true, flags: []}, 'test-only detector record');
  assert.equal(ratchet([gap], {schemaVersion: 1, gaps: [gap]}).new.length, 0);
  assert.equal(ratchet([gap], {schemaVersion: 1, gaps: [gap]}, {strictEmpty: true}).new.length, 1);
  assert.equal(ratchet([], {schemaVersion: 1, gaps: [gap]}).resolved.length, 1);
  assert.equal(authoritativeGap('nghe_si', 'host', 'reaction119', {valid: false, flags: ['reaction']}, 'rejected'), null);
});

test('NX104 exhaustive timing proofs fail closed for missing, forged and unrelated exceptions', () => {
  for (const jobId of ['huong_dan', 'tra_da']) {
    const plugin = c.plugins.find(p => p.id === jobId);
    const f = adapters.find(a => a.jobId === jobId).build(plugin, tables);
    assert.equal(evaluate(host, plugin, f, f.events).valid, true, jobId + ': proof needs an accepted human log');
    const proof = timingFeasibility(plugin, f, tables);
    assert.equal(proof.provenInfeasible, true, jobId + ': universal clock contradiction');
    assert.equal(proof.approval, 'NEEDS ORCHESTRATOR APPROVAL');
    assert.equal(proof.search.feasibleTimingLogs, 0);
    assert.deepEqual([...new Set(proof.search.records.map(r => r.rank))], proof.search.ranks);
    assert.deepEqual([...new Set(proof.search.records.map(r => r.seed))], proof.search.seeds);
    assert.ok(proof.search.acceptedHumanLogs >= proof.search.seeds.length * proof.search.ranks.length * 2);
    assert.ok(proof.search.records.every(r => r.humanRawAccepted && r.humanHostAccepted || r.rejectedHumanFlags.length > 0));
    for (const name of ['zero_jitter', 'combination']) {
      assert.equal(provenTimingNA(jobId, name, proof), true);
      assert.equal(provenTimingNA(jobId, name, null), false);
      assert.equal(provenTimingNA(jobId, name, structuredClone(proof)), false);
      assert.equal(provenTimingNA(jobId, name, {...proof, provenInfeasible: false}), false);
      assert.equal(provenTimingNA('nghe_si', name, proof), false);
      assert.equal(provenTimingNA(jobId === 'tra_da' ? 'huong_dan' : 'tra_da', name, proof), false);
    }
    for (const name of ['human', 'reaction120', 'human_jitter', 'reaction119', '*']) {
      assert.equal(provenTimingNA(jobId, name, proof), false);
    }
    const relaxed = {...tables, jobs: {...tables.jobs, validation: {...policy, minIntervalStddevMs: 100000}}};
    assert.throws(() => timingFeasibility(plugin, f, relaxed), /contradiction no longer holds/);
  }
});

test('NX104 alternate food and ship authorities reach scoreLog with trusted task validation', async () => {
  const {authorityPaths} = await import('./fixtures/nx104/authority_paths.mjs');
  report.authorityPaths = authorityPaths(c);
  console.log('NX104_AUTHORITY_PATHS ' + JSON.stringify(report.authorityPaths));
});

test('NX104 injection is explicit and disabled in the normal census', () => {
  assert.equal(injectedGuardCount(), injection === 'timing' ? 1 : 0);
});

test.after(() => {
  // Raw logs stay outside Git; the matrix is deterministic and contains no clock.
  console.log('NX104_MATRIX ' + JSON.stringify(report));
  if (process.env.NX104_MATRIX_PATH) fs.writeFileSync(process.env.NX104_MATRIX_PATH, JSON.stringify(report, null, 2) + '\n');
  if (process.env.NX104_LOGS_PATH) fs.writeFileSync(process.env.NX104_LOGS_PATH, gzipSync(JSON.stringify(rawEvidence) + '\n'));
});
