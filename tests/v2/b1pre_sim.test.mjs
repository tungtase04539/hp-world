import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { runSim, loadSimTables } from '../../tools/economy_sim_v2.mjs';
import { shiftPay } from '../../js/shared/v2/econ.js';
import { runB1Pre, runGroupScenarios, capProbe, renderReport } from '../../tools/v2/b1pre_sim.mjs';

const root = new URL('../../', import.meta.url);
const tables = loadSimTables();
// B1PRE is an immutable pre-tuning report. Replay its inputs after owner Q8(B)
// applies ECONGRP1 to live content; the new gate tests measure the live table.
tables.economy.groupMoney = [0, 0, .1, .15, .2];
const original = structuredClone(tables);
let generated;
const fresh = () => generated ??= runB1Pre(tables);

test('n=1 reproduces the unchanged solo simulator', () => {
  assert.deepEqual(fresh().groupScenarios[0].result, runSim(tables, { seed: 20261105 }));
  assert.equal(fresh().baseline.matchesSnapshot, true);
  assert.equal(fresh().groupScenarios[0].result.pass, true);
});

test('flattened group slots equal direct groupRealPlayers for n=2..5', () => {
  for (const n of [2, 3, 4, 5]) {
    const clone = structuredClone(tables);
    clone.economy.groupMoney.fill(tables.economy.groupMoney[Math.min(4, n)]);
    for (const [rank, minute, earnedToday] of [
      ['hoc_viec', 0, 0], ['tho_ca', 150, 1499999], ['chu', 240, 1500000]
    ]) {
      const args = { rank, seconds: 60, quality: 1, minutesWorkedToday: minute,
        earnedToday, dailyCap: 1500000 };
      assert.equal(shiftPay(clone.economy, args),
        shiftPay(tables.economy, { ...args, groupRealPlayers: n }));
    }
  }
  assert.equal(fresh().groupScenarios.flatMap(s => s.cloneChecks).length, 15);
  assert.ok(fresh().groupScenarios.flatMap(s => s.cloneChecks).every(c => c.clonePay === c.directPay));
  assert.equal(typeof runGroupScenarios, 'function');
});

test('import performs no data IO and a full run preserves loaded tables', () => {
  const source = `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    // Node's ESM loader itself reads the source modules. Permit those reads,
    // but reject any data read or mutation performed by imported module code.
    const sourceFile = file => ['.mjs', '.js', '.cjs'].some(ext =>
      (file instanceof URL ? file.pathname : String(file)).endsWith(ext));
    const readSync = fs.readFileSync, readAsync = fs.promises.readFile;
    fs.readFileSync = (file, ...args) => {
      if (!sourceFile(file)) throw Error('import data read');
      return readSync(file, ...args);
    };
    fs.promises.readFile = async (file, ...args) => {
      if (!sourceFile(file)) throw Error('import data read');
      return readAsync(file, ...args);
    };
    for (const key of ['writeFileSync','appendFileSync','mkdirSync','renameSync','unlinkSync']) {
      fs[key] = () => { throw Error('import IO: ' + key); };
    }
    for (const key of ['writeFile','appendFile','mkdir','rename','unlink']) {
      fs.promises[key] = async () => { throw Error('import IO: ' + key); };
    }
    syncBuiltinESMExports();
    process.argv[2] = '--write';
    await import(${JSON.stringify(new URL('../../tools/v2/b1pre_sim.mjs', import.meta.url).href)});
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', source],
    { cwd: root, encoding: 'utf8', timeout: 10000 });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, '');
  assert.equal(child.stderr, '');
  fresh();
  assert.deepEqual(tables, original);
});

test('generated data/report reproduce and cap, granularity, XP and proposal oracles hold', () => {
  const data = fresh();
  const archivedBytes = fs.readFileSync(new URL('docs/v2/b1pre_sim.json', root), 'utf8');
  const archived = JSON.parse(archivedBytes), expected = structuredClone(archived);
  // runB1Pre records hashes from disk even when passed historical tables.
  // Only this source receipt changes; every historical measurement stays pinned.
  const current = data.baseline.hashes.find(h => h.file === 'content/v2/economy.json');
  const historical = expected.baseline.hashes.find(h => h.file === current.file);
  assert.equal(current.prefix, historical.prefix);
  assert.equal(current.sha256, createHash('sha256').update(fs.readFileSync(new URL(current.file, root))).digest('hex'));
  assert.equal(current.matchesPrefix, current.sha256.startsWith(current.prefix));
  Object.assign(historical, current);
  assert.deepEqual(data, expected);
  assert.equal(archivedBytes, JSON.stringify(archived, null, 2) + '\n');
  assert.equal(fs.readFileSync(new URL('docs/v2/B1PRE_REPORT.md', root), 'utf8'), renderReport(archived));
  assert.equal(data.capGrid.length, 560);
  assert.equal(new Set(data.capGrid.map(r => r.id)).size, 560);
  assert.equal(data.capGrid.filter(r => r.rank === 'chu').length, 140);
  for (const row of data.capGrid) {
    assert.equal(row.hard.total, Math.min(row.dailyCap, row.noCap.total), row.id);
    assert.ok(row.soft.total >= row.hard.total && row.soft.total <= row.noCap.total, row.id);
    assert.equal(row.soft.reachedCap, row.noCap.total >= row.dailyCap, row.id);
    assert.equal(row.shift6 !== null, row.soft.reachedCap, row.id);
    if (row.u18) assert.ok(row.minutes <= tables.economy.u18.dailyLimitMinutes);
    if (row.shift6) {
      assert.equal(row.shift6.deltaDong, row.shift6.total - row.soft.total);
      assert.ok(Number.isSafeInteger(row.shift6.total));
    }
    const model = capProbe(tables, { ...row.input, model: {
      softCapFactor: tables.economy.softCapFactor, decay: tables.economy.decay
    } });
    assert.deepEqual(model.soft, row.soft, 'substitution model reproduces runtime: ' + row.id);
  }
  const crossing = data.capGrid.find(r => r.n === 1 && r.profile === 'cham' &&
    r.stack === 'standard' && r.age === 'first72h' && r.rank === 'chu');
  assert.equal(crossing.soft.crossingMinute, 237);
  assert.equal(crossing.soft.total, 1510419);
  assert.equal(crossing.soft.paidAfterCrossing, 9498);
  assert.equal(crossing.hard.total, 1500000);
  assert.equal(crossing.noCap.total, 1519920);
  assert.equal(crossing.shift6.total, 1520000);
  assert.equal(crossing.shift6.deltaDong, 9581);
  const full = data.talent.find(r => r.n === 4 && r.mode === 'club_full_roles');
  assert.equal(full.groupBonusPct, 100);
  assert.equal(full.adult.multiplier, 2);
  assert.equal(full.u18.multiplier, 2);
  assert.equal(full.u18.clippedPct, 50);
  for (const proposal of data.proposals) {
    assert.ok(proposal.measurements.length > 0);
    if (proposal.needsCodeChange) {
      assert.ok(proposal.measurements.every(m => m.unchanged));
      assert.equal(proposal.model.label, 'model; needs code change');
      assert.deepEqual(proposal.model.runtimeClone, proposal.model.before);
      assert.notEqual(proposal.model.after.soft.total, proposal.model.before.soft.total);
    }
  }
});

test('historical economy and original generated documents retain B1PRE BASE sha256 prefixes', () => {
  for (const [file, prefix] of [
    ['content/v2/economy.json', 'd4f3c8c9ce69bf29'],
    ['docs/v2/ECONOMY_SIM.md', 'bd89bbd7a6d10d34'],
    ['docs/v2/economy_sim_v2.json', '1c918e744253c270'],
    ['tools/economy_sim_v2.mjs', '08d2ebe4e3bef5d0'],
    ['js/shared/jobs3.js', 'c75f839bd54a6026']
  ]) {
    const bytes = file === 'content/v2/economy.json' ? JSON.stringify(tables.economy, null, 2) + '\n'
      : fs.readFileSync(new URL(file, root));
    const hash = createHash('sha256').update(bytes).digest('hex');
    assert.ok(hash.startsWith(prefix), file + ': ' + hash);
  }
});
