await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {validate, expected, originals} = await import('./fixtures/nx82/consumer_runner.mjs');
const {fixtureMemory} = await import('./fixtures/nx80/memory.mjs');

const budget = 6656 * 1024 * 1024;
const events = max => `low 0\nhigh 0\nmax ${max}\noom 0\noom_kill 0\noom_group_kill 0`;
const members = [{pid: 101, rss: 32 * 1024 * 1024}, {pid: 102, rss: 16 * 1024 * 1024}];

// Replay the real validator with the named original inventory and the real
// membership classifier. Inject counters, without allocating GiBs or using /proc.
function completed(cgroupPids = [101, 102]) {
  const memory = fixtureMemory(members, cgroupPids, String(budget));
  return {
    file: originals[0], code: 0, signal: null, spawnError: null,
    expired: false, forced: false, survivors: [], scratchRemoved: true,
    temporaryEntries: [], inventory: structuredClone(expected[originals[0]]),
    rssPeak: memory.rss, cgroupShared: memory.cgroupShared,
    cgroupSoleTenantPeak: memory.cgroupSoleTenantCurrent ?? 0,
    cgroupSamplePeak: budget,
    cgroupEventsBefore: events(0), cgroupEventsAfter: events(0),
  };
}

test('CIFIX125 shared or unknown cgroup pressure cannot reject a completed owned consumer', () => {
  for (const pids of [[101, 102, 999], null, []]) {
    const row = completed(pids);
    assert.equal(row.cgroupShared, true);
    row.cgroupSamplePeak = budget + 1;
    row.cgroupEventsAfter = events(73); // Exact pressure delta in the CI failure.
    assert.doesNotThrow(() => validate(row));
    assert.equal(row.cgroupEventsAfter, events(73), 'retain the pressure evidence');
  }
});

test('CIFIX125 exclusively owned cgroup still rejects increased memory events', () => {
  const row = completed();
  assert.equal(row.cgroupShared, false);
  validate(row);
  assert.throws(() => validate({...row, cgroupEventsAfter: events(73)}), /cgroup memory events increased/);
});

test('CIFIX125 the unchanged 6656 MiB budget rejects owned overuse even with shared pressure', () => {
  for (const pids of [[101, 102], [101, 102, 999]]) {
    const row = completed(pids);
    validate({...row, rssPeak: budget});
    assert.throws(() => validate({...row, rssPeak: budget + 1}), /cgroup memory budget/);
    assert.throws(() => validate({...row, cgroupSoleTenantPeak: budget + 1}), /cgroup memory budget/);
  }
  assert.throws(() => validate({...completed(), cgroupSamplePeak: budget + 1}), /cgroup memory budget/);
});

test('CIFIX125 shared pressure never excuses consumer failure, incomplete TAP or retained resources', () => {
  const row = completed([101, 102, 999]);
  row.cgroupEventsAfter = events(73);
  const inventory = mutate => {
    const value = structuredClone(row.inventory);
    mutate(value);
    return {inventory: value};
  };
  for (const bad of [
    {code: 1}, {signal: 'SIGKILL'}, {spawnError: 'failed'}, {expired: true}, {forced: true},
    {survivors: [{pid: 102}]}, {scratchRemoved: false}, {temporaryEntries: ['retained.json']},
    inventory(value => value.names.pop()), inventory(value => value.counts.fail++),
    inventory(value => value.counts.cancelled++), inventory(value => value.counts.todo++),
    inventory(value => value.names[0] = 'unexpected test'),
    inventory(value => { value.counts.pass--; value.counts.skipped++; value.skips.push({name: value.names[0], reason: 'unexpected'}); }),
  ]) assert.throws(() => validate({...row, ...bad}), {code: 'ERR_ASSERTION'});
});
