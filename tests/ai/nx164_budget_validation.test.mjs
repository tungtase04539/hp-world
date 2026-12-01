import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { envSkip } from '../helpers/env_gate.mjs';
import * as budgetModule from '../../tools/ai/oa_image_budget.mjs';

const moduleUrl = new URL('../../tools/ai/oa_image_budget.mjs', import.meta.url);
const usage = { input_tokens: 200, output_tokens: 1000 };
const promptRow = { model: 'gpt-image-2.5-sunburst', size: '1024x1024', quality: 'medium', prompt: 'Original plaster facade' };
const at = '2026-11-12T00:00:00.000Z';

function fixture(t) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'nx164-budget-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  assert.equal(typeof budgetModule.createImageBudget, 'function', 'explicitly rooted budget factory is required');
  const api = budgetModule.createImageBudget({ work });
  const ledger = path.join(work, 'spend.jsonl');
  const write = rows => fs.writeFileSync(ledger, rows.map(row => JSON.stringify(row)).join('\n') + '\n');
  const bytes = () => fs.existsSync(ledger) ? fs.readFileSync(ledger) : null;
  return { work, ledger, api, write, bytes };
}

// Independent compatibility oracle: the original arithmetic, used only on valid synthetic rows.
function baseTotal(rows) {
  const settled = new Set(rows.filter(row => row.event === 'settled').map(row => row.reservation));
  return rows.reduce((sum, row) => sum + (row.event === 'reserve' ? (settled.has(row.reservation) ? 0 : row.usd)
    : row.event === 'settled' ? 0 : row.usd ?? (row.usage
      ? (row.usage.output_tokens * (row.batch === true ? 15 : 30) + row.usage.input_tokens * (row.batch === true ? 2.5 : 5)) / 1e6
      : row.n === 0 ? 0 : NaN)), 0);
}

function census() {
  return [
    { at, model: promptRow.model, ms: 7, n: 1, prompt: promptRow.prompt, quality: 'medium', size: '1024x1024', status: 200, tag: 'sample', usage },
    { at, event: 'reserve', mode: 'standard', prompt: promptRow.prompt, reservation: 'standard-1', usd: 0.75 },
    { at, model: promptRow.model, ms: 8, n: 1, prompt: promptRow.prompt, quality: 'medium', reservation: 'standard-1', size: '1024x1024', status: 200, tag: 'result', usage, usd: 0.062 },
    { at, event: 'settled', reservation: 'standard-1' },
    { at, batch: true, event: 'reserve', prompts: [promptRow], reservation: 'batch-1', usd: 0.5 },
    { at, batch: true, batch_id: 'synthetic-batch', event: 'image', files: ['one.png'], id: 'one', model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', reservation: 'batch-1', size: '1024x1024', status: 200, usage, usd: 0.0155 },
    { at, model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', size: '1024x1024', status: 200, tag: 'usage', usage },
    { at, model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', size: '1024x1024', status: 200, tag: 'unpriced', usage: null },
    { at, costUsd: 999, model: promptRow.model, n: 1, output: 'synthetic.png', prompt: promptRow.prompt, source: 'synthetic', status: 200, tag: 'metadata', usage },
    { at, background: 'transparent', batch: true, batch_id: 'synthetic-batch', event: 'image', files: ['two.png'], id: 'two', model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', reservation: 'batch-1', size: '1024x1024', status: 200, usage, usd: 0.0155 },
    { at, event: 'reserve', mode: 'npc4_standard', reservation: 'bulk-1', tag: 'reservation:synthetic', usd: 0.25 },
    { at, model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', reservation: 'bulk-1', size: '1024x1024', status: 200, tag: 'bulk:synthetic', usage, usd: 0.031 },
    { at, model: promptRow.model, n: 1, prompt: promptRow.prompt, quality: 'medium', references: ['synthetic.png'], size: '1024x1024', status: 200, tag: 'reference', usage },
    { actualBilledUsd: 0, at, model: promptRow.model, note: 'synthetic summary', requests: 2, reservedUsd: 0, tag: 'summary', usage: null },
  ];
}

test('cost rejects multiplication and addition overflow on the existing pure seam', () => {
  assert.throws(() => budgetModule.cost({ output_tokens: 1e308, input_tokens: 0 }), /cost|usage|finite|overflow/i);
  assert.throws(() => budgetModule.cost({ output_tokens: 5e306, input_tokens: 1e307 }), /cost|usage|finite|overflow/i);
});

test('pure prices, zero and fractions retain the original arithmetic', () => {
  assert.equal(budgetModule.cost(usage), 0.031);
  assert.equal(budgetModule.cost(usage, true), 0.0155);
  assert.equal(budgetModule.cost({ input_tokens: 0, output_tokens: 0 }), 0);
  assert.equal(budgetModule.cost({ input_tokens: 0.125, output_tokens: 0.25 }), (0.25 * 30 + 0.125 * 5) / 1e6);
  for (const batch of [false, true]) {
    const expected = (8192 * (batch ? 15 : 30) + Buffer.byteLength(promptRow.prompt, 'utf8') * (batch ? 2.5 : 5)) / 1e6;
    assert.equal(budgetModule.ceiling(promptRow, batch), expected);
  }
  for (const value of [undefined, null, -1, '1', NaN, Infinity, -Infinity]) {
    for (const field of ['input_tokens', 'output_tokens']) {
      assert.throws(() => budgetModule.cost({ ...usage, [field]: value }), /usage|tokens|finite/i);
    }
  }
  for (const value of [null, [], 'usage', 1]) assert.throws(() => budgetModule.cost(value));
  for (const size of ['0x1024', '16x16', '1024x0', '9999999999999999999999999999999x1024', '3840x16']) {
    assert.throws(() => budgetModule.ceiling({ ...promptRow, size }));
  }
  assert.throws(() => budgetModule.ceiling({ ...promptRow, prompt: null }));
  const original = Buffer.byteLength;
  try {
    Buffer.byteLength = () => Number.MAX_VALUE;
    assert.throws(() => budgetModule.ceiling(promptRow), /ceiling|finite|overflow/i);
  } finally { Buffer.byteLength = original; }
});

test('import and construction never access budget storage; pure math performs no I/O', {
  skip: envSkip('NX164 synthetic storage', { missing: [], owner: 'NX164', hint: 'The default host path is asserted as text only; all storage uses owned temporary roots.' }),
}, async t => {
  const { work } = fixture(t);
  const target = path.join(work, 'not-created');
  const names = ['existsSync', 'readFileSync', 'mkdirSync', 'openSync', 'appendFileSync', 'writeFileSync'];
  const saved = new Map(names.map(name => [name, fs[name]]));
  let importing = true;
  try {
    for (const name of names) fs[name] = (...args) => {
      // The native ESM loader reads the module's source; only that code read is allowed.
      if (importing && ['readFileSync', 'openSync'].includes(name) && (args[0] instanceof URL ? fileURLToPath(args[0]) : args[0]) === fileURLToPath(moduleUrl)) return saved.get(name)(...args);
      assert.fail('unexpected filesystem operation: ' + name);
    };
    const fresh = await import(moduleUrl.href + '?nx164-import-safe');
    importing = false;
    const rooted = fresh.createImageBudget({ work: target });
    assert.throws(() => fresh.createImageBudget(), /rooted/i);
    assert.throws(() => fresh.createImageBudget({ work: '.' }), /rooted/i);
    for (const name of ['entries', 'spent', 'append', 'locked', 'reserve', 'settle']) assert.equal(typeof rooted[name], 'function');
    assert.equal(fresh.cost(usage), 0.031);
    assert.ok(Number.isFinite(fresh.ceiling(promptRow)));
    assert.equal(fresh.WORK, 'C:/Users/Admin/hp-world-work/openai');
    assert.equal(fresh.LEDGER, fresh.WORK + '/spend.jsonl');
    for (const name of ['entries', 'spent', 'append', 'locked', 'reserve', 'settle']) assert.equal(typeof fresh[name], 'function');
  } finally { for (const [name, fn] of saved) fs[name] = fn; }
  assert.equal(fs.existsSync(target), false);
});

test('all 14 census classes cover 13 key sets, with exact base totals and both unpriced refusals', t => {
  const { api, write, bytes } = fixture(t);
  const rows = census();
  assert.equal(rows.length, 14);
  assert.equal(new Set(rows.map(row => Object.keys(row).sort().join(','))).size, 13);
  const expected = [0.031, 0.75, 0.062, 0, 0.5, 0.0155, 0.031, null, 0.031, 0.0155, 0.25, 0.031, 0.031, null];
  for (const [i, row] of rows.entries()) {
    const prefix = row.event === 'settled' ? [rows[1]] : [];
    write([...prefix, row]);
    const before = bytes();
    if (expected[i] === null) {
      assert.throws(() => api.spent(), /line 1.*usage|line 1.*price/i, 'census class ' + (i + 1));
      assert.deepEqual(bytes(), before);
    } else {
      assert.equal(api.spent(), expected[i], 'census class ' + (i + 1));
      assert.equal(api.spent(), baseTotal([...prefix, row]));
    }
  }
  const valid = rows.filter((_, i) => i !== 7 && i !== 13);
  valid.push({ event: 'settled', reservation: 'batch-1' }, { event: 'settled', reservation: 'bulk-1' });
  write(valid);
  assert.equal(api.spent(), baseTotal(valid));
  assert.equal(api.entries().length, 14);
  t.diagnostic('census=14 classes/13 key sets; mixed valid total=' + api.spent());
});

test('rooted ledgers are isolated and legacy zero/explicit/usage prices keep their meaning', t => {
  const one = fixture(t), two = fixture(t);
  assert.deepEqual(one.api.entries(), []);
  assert.equal(one.api.spent(), 0);
  assert.equal(one.bytes(), null);
  const rows = [{ n: 0 }, { usd: 0 }, { usd: 0.125 }, { usage }, { usd: 0.062, usage }, { usage, batch: true, costUsd: 900, actualBilledUsd: 800, reservedUsd: 700 }];
  one.write(rows);
  assert.equal(one.api.spent(), baseTotal(rows));
  assert.equal(two.api.spent(), 0);
  assert.equal(two.bytes(), null);
  one.api.append({ usd: 0.25 });
  assert.equal(one.api.spent(), baseTotal([...rows, { usd: 0.25 }]));
});

test('failed-call rows with usage:null keep their explicit usd price', t => {
  const { api, write } = fixture(t);
  write([{ tag: 'x', n: 0, usage: null, usd: 0, reservation: 'r1', status: 500 }]);
  assert.equal(api.spent(), 0);
  write([{ tag: 'x', n: 0, usage: null, usd: 0.25, status: 500 }, { usd: 0.1 }]);
  assert.equal(api.spent(), 0.35);
  write([{ n: 0, usage: null }]);
  assert.throws(() => api.spent(), /usage|price/i);
  write([{ usd: 0.1, usage: { ...usage, output_tokens: -1 } }]);
  assert.throws(() => api.spent(), /usage/i);
});

test('malformed JSON, nonobjects and nonfinite JSON numbers fail with private diagnostics', async t => {
  const { api, ledger, bytes } = fixture(t);
  const privateText = 'synthetic-private-payload';
  const invalid = [
    ['{"usd":-1,"prompt":"' + privateText + '"}', /line 2.*usd/i],
    ['{"usd":"0.1"}', /line 2.*usd/i], ['{"usd":null}', /line 2.*usd/i],
    ['{"usd":1e999}', /line 2.*usd/i], ['{"usd":NaN}', /line 2.*json/i],
    ['{"usd":Infinity}', /line 2.*json/i], ['{"prompt":"' + privateText, /line 2.*json/i],
    ['[]', /line 2.*record/i], ['null', /line 2.*record/i], ['true', /line 2.*record/i],
    ['"' + privateText + '"', /line 2.*record/i], ['   ', /line 2.*json/i],
  ];
  for (const [line, pattern] of invalid) {
    fs.writeFileSync(ledger, '{"usd":0}\n' + line + '\n');
    const before = bytes();
    const check = error => pattern.test(error.message) && !error.message.includes(privateText);
    assert.throws(() => api.spent(), check);
    assert.throws(() => api.entries(), check);
    assert.throws(() => api.append({ usd: 0 }), check);
    await assert.rejects(api.reserve('new-id', 0.1), check);
    await assert.rejects(api.settle('new-id'), check);
    assert.deepEqual(bytes(), before);
  }
});

test('all present usd and usage fields are validated, including zero-result and settled records', async t => {
  const { api, write, bytes } = fixture(t);
  for (const value of [-1, '-1', '0', null, NaN, Infinity, -Infinity, undefined]) {
    for (const template of [{ n: 0 }, { event: 'image', reservation: 'r', n: 0 }, { event: 'settled', reservation: 'r' }]) {
      write([{ event: 'reserve', reservation: 'r', usd: 1 }]);
      const before = bytes();
      assert.throws(() => api.append({ ...template, usd: value }), /usd/i);
      assert.deepEqual(bytes(), before);
    }
    await assert.rejects(api.reserve('r', value), /usd|amount|finite/i);
  }
  for (const badUsage of [null, false, [], {}, { ...usage, output_tokens: -1 }, { ...usage, input_tokens: '0' }, { ...usage, output_tokens: Infinity }]) {
    for (const template of [{ n: 0 }, { usd: 0 }, { event: 'settled', reservation: 'r' }, { event: 'reserve', reservation: 'other', usd: 1 }]) {
      if (badUsage === null && template.usd === 0 && !template.event) continue; // priced failed-call row, see next test
      write([{ event: 'reserve', reservation: 'r', usd: 1 }]);
      const before = bytes();
      assert.throws(() => api.append({ ...template, usage: badUsage }), /usage/i);
      assert.deepEqual(bytes(), before);
    }
  }
  for (const row of [{}, { event: 'unknown' }, { event: 'unknown', n: 0 }, { costUsd: 1 }, { actualBilledUsd: 0, reservedUsd: 0, usage: null }]) {
    write([row]);
    assert.throws(() => api.spent(), /price|usage/i);
  }
  write([{ event: 'reserve', reservation: 'r', usd: 1 }, { event: 'settled', reservation: 'r', usd: 0.125, usage }]);
  assert.equal(api.spent(), 0, 'validated settlement metadata keeps its original nonbillable meaning');
});

test('invalid and duplicate reservations or orphan/duplicate settlements cannot erase obligations', async t => {
  const { api, write, bytes } = fixture(t);
  const reserve = { event: 'reserve', reservation: 'r', usd: 1 };
  for (const id of [undefined, null, 1, {}, [], '', ' ', ' r', 'r\n']) {
    for (const event of ['reserve', 'settled', 'image']) {
      write([{ event, reservation: id, usd: 1 }]);
      assert.throws(() => api.spent(), /line 1.*reservation/i);
    }
    write([{ usd: 0 }]);
    const before = bytes();
    await assert.rejects(api.reserve(id, 1), /reservation/i);
    await assert.rejects(api.settle(id), /reservation/i);
    assert.deepEqual(bytes(), before);
  }
  for (const rows of [
    [reserve, { ...reserve }], [reserve, { ...reserve, usd: 2 }],
    [{ event: 'settled', reservation: 'r' }],
    [{ event: 'settled', reservation: 'r' }, reserve],
    [reserve, { event: 'settled', reservation: 'r' }, { event: 'settled', reservation: 'r' }],
    [{ ...reserve, usd: -1 }, { event: 'settled', reservation: 'r' }],
    [{ ...reserve, usd: null }, { event: 'settled', reservation: 'r' }],
    [reserve, { event: 'settled', reservation: 'r', usd: -1 }],
  ]) {
    write(rows);
    const before = bytes();
    assert.throws(() => api.spent(), /line \d+.*(?:reservation|usd)/i);
    await assert.rejects(api.settle('r'));
    await assert.rejects(api.reserve('fresh', 0.1));
    assert.deepEqual(bytes(), before);
  }
});

test('reserve and settle retries validate the entire ledger and never append duplicates', async t => {
  const { api, write, bytes } = fixture(t);
  const extra = { batch: true, prompts: [promptRow] };
  await api.reserve('batch-retry', 1, extra);
  const reserved = bytes();
  await api.reserve('batch-retry', 1, extra);
  assert.deepEqual(bytes(), reserved);
  await assert.rejects(api.reserve('batch-retry', 2, extra), /reservation|conflict/i);
  await assert.rejects(api.reserve('batch-retry', 1, { ...extra, batch: false }), /reservation|conflict/i);
  assert.throws(() => api.append({ event: 'reserve', reservation: 'batch-retry', usd: 1 }), /reservation/i);
  assert.deepEqual(bytes(), reserved);
  api.append({ event: 'image', reservation: 'batch-retry', id: 'one', usd: 0.1, usage });
  api.append({ event: 'image', reservation: 'batch-retry', id: 'two', usd: 0.2, usage });
  api.append({ tag: 'bulk:synthetic', reservation: 'batch-retry', usd: 0.3, usage });
  assert.equal(api.spent(), baseTotal(api.entries()));
  await api.settle('batch-retry');
  assert.equal(api.spent(), 0.1 + 0.2 + 0.3);
  const settled = bytes();
  await api.settle('batch-retry');
  await api.reserve('batch-retry', 1, extra);
  assert.deepEqual(bytes(), settled);
  await assert.rejects(api.settle('orphan'), /reservation/i);
  assert.deepEqual(bytes(), settled);
  write([...api.entries(), { usd: -1 }]);
  const corrupt = bytes();
  await assert.rejects(api.settle('batch-retry'), /usd/i);
  await assert.rejects(api.reserve('batch-retry', 1, extra), /usd/i);
  assert.deepEqual(bytes(), corrupt);
});

test('a failed reservation may settle with no image and release its full obligation', async t => {
  const { api } = fixture(t);
  await api.reserve('failure-no-image', 0.125, { mode: 'npc4_standard', tag: 'reservation:synthetic' });
  assert.equal(api.spent(), 0.125);
  await api.settle('failure-no-image');
  assert.equal(api.spent(), 0);
  assert.equal(api.entries().length, 2);
});

test('invalid API inputs and conflicting reservation extras are refused before any directory mutation', async t => {
  const { work } = fixture(t);
  const target = path.join(work, 'not-created');
  const api = budgetModule.createImageBudget({ work: target });
  for (const row of [null, [], 'row', { usd: NaN }, { usd: Infinity }, { usd: -1 }, { n: 0, usage: null }, { usd: 0, toJSON: () => ({ usd: -1 }) }]) {
    assert.throws(() => api.append(row));
    assert.equal(fs.existsSync(target), false);
  }
  for (const extra of [null, [], { event: 'image' }, { reservation: 'other' }, { usd: -1 }, { usd: 0 }, { usd: Infinity }, { usd: undefined }, { toJSON: () => ({ event: 'reserve', reservation: 'other', usd: 1 }) }]) {
    await assert.rejects(api.reserve('r', 1, extra));
    assert.equal(fs.existsSync(target), false);
  }
  await assert.rejects(api.reserve('r', 0));
  await assert.rejects(api.reserve('r', Infinity));
  assert.equal(fs.existsSync(target), false);
  await api.reserve('r', 1, { event: 'reserve', reservation: 'r', usd: 1 });
  assert.equal(api.spent(), 1);
});

test('running totals, reservation additions and the unchanged 40 dollar boundary are checked before append', async t => {
  const { api, write, bytes, ledger } = fixture(t);
  write([{ usd: 39.5 }]);
  await api.reserve('at-cap', 0.5);
  assert.equal(api.spent(), 40);
  const capBytes = bytes();
  await assert.rejects(api.reserve('over-cap', 0.000001), /40|cap/i);
  assert.deepEqual(bytes(), capBytes);
  write([{ usd: Number.MAX_VALUE }]);
  const hugeBytes = bytes();
  assert.throws(() => api.append({ usd: Number.MAX_VALUE }), /total|overflow|finite/i);
  await assert.rejects(api.reserve('overflow', Number.MAX_VALUE), /total|overflow|finite/i);
  assert.deepEqual(bytes(), hugeBytes);
  write([{ usd: Number.MAX_VALUE }, { usd: Number.MAX_VALUE }]);
  assert.throws(() => api.spent(), /line 2.*(?:total|overflow|finite)/i);
  write([{ event: 'reserve', reservation: 'huge', usd: Number.MAX_VALUE }, { event: 'reserve', reservation: 'huge-two', usd: Number.MAX_VALUE }]);
  assert.throws(() => api.spent(), /line 2.*(?:total|overflow|finite)/i);
  fs.writeFileSync(ledger, '{"usd":0.125}');
  api.append({ usd: 0.25 });
  assert.equal(api.spent(), 0.375);
});

test('callback rejection releases the exclusive lock and preserves the original error', async t => {
  const { api, work, bytes } = fixture(t);
  const original = new Error('synthetic callback rejection');
  await assert.rejects(api.locked(async () => { throw original; }), error => error === original);
  assert.equal(fs.existsSync(path.join(work, 'image-budget.lock')), false);
  assert.equal(bytes(), null);
  await api.reserve('after-rejection', 0.125);
  assert.equal(api.spent(), 0.125);
});

function controlledChild(source, args) {
  const child = fork(source, args, { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], timeout: 12000, killSignal: 'SIGKILL' });
  const messages = [], waiters = [];
  let stderr = '', exit = null;
  child.stderr.on('data', chunk => { stderr += chunk; });
  const done = new Promise(resolve => {
    child.once('close', (code, signal) => {
      exit = { code, signal };
      for (const waiter of waiters.splice(0)) waiter.reject(new Error('child exited before IPC barrier: ' + JSON.stringify(exit) + ' ' + stderr));
      resolve(exit);
    });
  });
  child.on('message', message => {
    const index = waiters.findIndex(waiter => waiter.type === message.type);
    if (index < 0) messages.push(message);
    else waiters.splice(index, 1)[0].resolve(message);
  });
  child.on('error', error => { for (const waiter of waiters.splice(0)) waiter.reject(error); });
  return {
    child, done,
    wait(type) {
      const index = messages.findIndex(message => message.type === type);
      if (index >= 0) return Promise.resolve(messages.splice(index, 1)[0]);
      if (exit) return Promise.reject(new Error('child already exited: ' + stderr));
      return new Promise((resolve, reject) => waiters.push({ type, resolve, reject }));
    },
    async reap() { if (!exit) child.kill('SIGKILL'); await done; },
  };
}

test('two IPC-controlled children prove contention is fail-fast and retry reserves exactly once', { timeout: 15000 }, async t => {
  const { api, work, bytes } = fixture(t);
  const source = path.join(work, 'lock-child.mjs');
  fs.writeFileSync(source, `
    import assert from 'node:assert/strict';
    const [url, work, role] = process.argv.slice(2);
    const { createImageBudget } = await import(url);
    const api = createImageBudget({ work });
    const inbox = [], waiters = [];
    process.on('message', message => {
      const resolve = waiters.shift();
      if (resolve) resolve(message); else inbox.push(message);
    });
    const next = () => inbox.length ? Promise.resolve(inbox.shift()) : new Promise(resolve => waiters.push(resolve));
    const send = type => new Promise((resolve, reject) => process.send({ type }, error => error ? reject(error) : resolve()));
    try {
      if (role === 'owner') {
        await api.locked(async () => { await send('held'); assert.equal((await next()).type, 'release'); });
        await send('released');
      } else {
        await send('ready');
        assert.equal((await next()).type, 'contend');
        await assert.rejects(api.reserve('contender', 0.125), /locked/i);
        await send('refused');
        assert.equal((await next()).type, 'retry');
        await api.reserve('contender', 0.125);
        await api.reserve('contender', 0.125);
        await send('reserved-once');
      }
      process.disconnect();
    } catch (error) { console.error(error); process.exitCode = 1; process.disconnect(); }
  `);
  let owner, contender;
  try {
    owner = controlledChild(source, [moduleUrl.href, work, 'owner']);
    await owner.wait('held');
    const before = bytes();
    contender = controlledChild(source, [moduleUrl.href, work, 'contender']);
    await contender.wait('ready');
    contender.child.send({ type: 'contend' });
    await contender.wait('refused');
    assert.deepEqual(bytes(), before);
    assert.ok(fs.existsSync(path.join(work, 'image-budget.lock')));
    owner.child.send({ type: 'release' });
    await owner.wait('released');
    assert.deepEqual(await owner.done, { code: 0, signal: null });
    contender.child.send({ type: 'retry' });
    await contender.wait('reserved-once');
    assert.deepEqual(await contender.done, { code: 0, signal: null });
    assert.equal(api.entries().length, 1);
    assert.equal(api.spent(), 0.125);
    assert.equal(fs.existsSync(path.join(work, 'image-budget.lock')), false);
    t.diagnostic('two children: held -> refused/no append -> released -> retry/replay -> one reserve; both reaped');
  } finally {
    await Promise.all([owner?.reap(), contender?.reap()]);
  }
});
