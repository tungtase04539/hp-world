import test from 'node:test';
import assert from 'node:assert/strict';

const fixture = `
    1     0     1 Ss   Thu Nov  6 09:05:01 2026
  100     1   100 Ss   Thu Nov 6 09:05:02 2026
  110   100   100 S+   Thu Nov  6 09:05:03 2026
  120   110   120 S    Thu Nov 6 09:05:04 2026
  130   100   100 R+   Thu Nov 6 09:05:05 2026
  140   110   100 Z    Thu Nov 6 09:05:06 2026
  150   110   150 Z+   Thu Nov 6 09:05:07 2026

PID PPID
  invalid 1 1 S Thu Nov 6 09:05:08 2026
  160 110 160 S
`;

test('WDMAC ps parser normalises creation keys and zombie states, skipping malformed rows', {timeout: 20000}, async () => {
  const mod = await import('../tools/qa/gfx/xb10_watchdog.mjs');
  assert.equal(typeof mod.parsePsRows, 'function', 'WDMAC parsePsRows missing');
  const rows = mod.parsePsRows(fixture);
  assert.ok(rows instanceof Map);
  assert.equal(rows.size, 7);
  assert.deepEqual(rows.get(1), {pid: 1, parent: 0, pgid: 1, start: 'Thu Nov 6 09:05:01 2026', state: 'S'});
  assert.deepEqual(rows.get(120), {pid: 120, parent: 110, pgid: 120, start: 'Thu Nov 6 09:05:04 2026', state: 'S'});
  assert.equal(rows.get(140).state, 'Z');
  assert.equal(rows.get(150).state, 'Z');
  assert.equal(rows.get(130).state, 'R');
  assert.equal(mod.parsePsRows('  1 0 1 Ss Thu Nov 6 09:05:01 2026  \n').get(1).start, rows.get(1).start);
  assert.equal(mod.parsePsRows(' \nPID PPID\n').size, 0);
});

test('WDMAC descendant closure follows parents across separate process groups', {timeout: 20000}, async () => {
  const mod = await import('../tools/qa/gfx/xb10_watchdog.mjs');
  assert.equal(typeof mod.parsePsRows, 'function', 'WDMAC parsePsRows missing');
  const rows = mod.parsePsRows(fixture), selected = new Set([110]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows.values()) if (!selected.has(row.pid) && selected.has(row.parent)) { selected.add(row.pid); changed = true; }
  }
  assert.deepEqual([...selected].sort((a, b) => a - b), [110, 120, 140, 150]);
  assert.equal(rows.get(120).pgid, 120);
  assert.equal(selected.has(130), false);
  assert.equal(selected.has(1), false);
});

test('WDMAC live process listing preserves the current process creation key and parent', {timeout: 20000}, async () => {
  const mod = await import('../tools/qa/gfx/xb10_watchdog.mjs');
  assert.equal(typeof mod.parsePsRows, 'function', 'WDMAC parsePsRows missing');
  assert.equal(typeof mod.listProcesses, 'function');
  const first = mod.listProcesses().get(process.pid), second = mod.listProcesses().get(process.pid);
  assert.ok(first);
  assert.ok(second);
  assert.equal(first.pid, process.pid);
  assert.equal(first.parent, process.ppid);
  assert.equal(second.parent, process.ppid);
  assert.equal(typeof first.start, 'string');
  assert.ok(first.start.length > 0);
  assert.equal(second.start, first.start);
  assert.notEqual(first.state, 'Z');
  assert.notEqual(second.state, 'Z');
});
