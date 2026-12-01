import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { listMigrations, migrate, verifyMigrations } from '../src/db/migrate.js';

function fixture(t, files = {}) {
  const dir = fs.mkdtempSync(path.join(import.meta.dirname, 'nx262-tmp-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, sql] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), sql);
  return dir;
}

// Record even transaction entry and reads, so admission cannot hide a scaffold,
// security guard or receipt relocation behind a successful fake SQL operation.
function fakeDb({ schema = 'public', rows = [], onFirstTx } = {}) {
  const calls = [], receipts = new Map(rows.map(row => [row.version, { ...row }]));
  let nextTx = 0, activeTx = null;
  const record = (op, sql, params) => calls.push({ op, tx: activeTx, ...(sql === undefined ? {} : { sql, params }) });
  const handle = {
    async exec(sql) { record('exec', sql); },
    async query(sql, params = []) {
      record('query', sql, params);
      if (sql.startsWith('SELECT pg_advisory_xact_lock(') || sql.includes('FROM pg_publication_tables')) return { rows: [] };
      if (sql === 'SELECT version, checksum FROM schema_migrations') return { rows: [...receipts.values()] };
      if (sql.startsWith('INSERT INTO schema_migrations ')) {
        const [version, name, checksum] = params;
        assert.equal(receipts.has(version), false, 'receipt must only be inserted once');
        receipts.set(version, { version, name, checksum });
      } else if (sql.startsWith('DELETE FROM schema_migrations ')) {
        receipts.delete(params[0]);
      } else if (sql.startsWith('UPDATE schema_migrations SET version=')) {
        const [oldVersion, newVersion, name] = sql.includes('version=$2') ? params : [params[2], params[0], params[1]];
        const old = receipts.get(oldVersion);
        assert.ok(old, 'only an existing legacy receipt can move');
        receipts.delete(oldVersion);
        receipts.set(newVersion, { ...old, version: newVersion, name });
      } else {
        assert.fail(`unexpected fake query: ${sql}`);
      }
      return { rows: [] };
    },
    async one(sql, params = []) {
      record('one', sql, params);
      if (sql === 'SELECT max(version) AS v FROM schema_migrations') return { v: Math.max(0, ...receipts.keys()) };
      assert.match(sql, /^SELECT (?:name,checksum|\*|1|checksum) FROM schema_migrations WHERE version\s*=/);
      const row = receipts.get(params[0]);
      return row && (params.length < 2 || row.name === params[1]) ? { ...row } : null;
    },
  };
  return {
    schema, calls, receipts, ...handle,
    async tx(fn) {
      const previous = activeTx;
      activeTx = ++nextTx;
      record('tx');
      try {
        if (activeTx === 1) onFirstTx?.();
        return await fn(handle);
      } finally { activeTx = previous; }
    },
  };
}

const invalidInventories = [
  ['invalid filename', dir => fs.writeFileSync(path.join(dir, 'bad-name.sql'), ''), /bad migration file name/],
  ['duplicate version', dir => fs.writeFileSync(path.join(dir, '001_duplicate.sql'), ''), /duplicate version/],
  ['unreadable SQL', dir => fs.mkdirSync(path.join(dir, '999_bad.sql')), /EISDIR/],
];

for (const schema of ['public', 'game']) {
  for (const [label, invalidate, category] of invalidInventories) {
    test(`NX262 ${schema}: ${label} makes ZERO DB calls with the listMigrations error`, async t => {
      const dir = fixture(t, { '001_tiny.sql': 'SELECT 1;\n' });
      invalidate(dir);
      let expected;
      assert.throws(() => listMigrations(dir), error => {
        expected = error;
        assert.match(error.message, category);
        return true;
      });
      const db = fakeDb({ schema });
      await assert.rejects(migrate(db, { dir }), error => {
        assert.equal(error.constructor, expected.constructor);
        assert.equal(error.message, expected.message);
        assert.equal(error.code, expected.code);
        return true;
      });
      assert.deepEqual(db.calls, [], 'inventory rejection must make ZERO DB calls');
    });
  }
}

test('NX262 listMigrations preserves numeric order, BOM removal and LF-normalized checksums', t => {
  const lf = 'CREATE TABLE tiny (id integer);\nINSERT INTO tiny VALUES (1);\n';
  const crlf = lf.replace(/\n/g, '\r\n');
  const dir = fixture(t, { '010_last.sql': 'SELECT 10;', '002_first.sql': '\uFEFF' + crlf, 'notes.txt': 'ignored' });
  const plain = fixture(t, { '002_first.sql': lf });
  const list = listMigrations(dir);
  assert.deepEqual(list.map(m => [m.version, m.name]), [[2, '002_first.sql'], [10, '010_last.sql']]);
  assert.equal(list[0].sql, crlf, 'strip the BOM while retaining the SQL line endings');
  assert.equal(list[0].checksum, createHash('sha256').update(lf).digest('hex'));
  assert.equal(list[0].checksum, listMigrations(plain)[0].checksum);
});

test('NX262 valid inventory keeps transaction order and skips an already-applied receipt', async t => {
  const dir = fixture(t, { '010_last.sql': 'SELECT 10;', '002_first.sql': 'SELECT 2;' });
  const list = listMigrations(dir), db = fakeDb();
  assert.deepEqual(await migrate(db, { dir }), { applied: list.map(m => m.name), current: 10 });
  assert.deepEqual(db.calls.filter(c => c.op === 'exec').slice(1).map(c => [c.tx, c.sql]), [[3, 'SELECT 2;'], [4, 'SELECT 10;']]);
  assert.equal(db.calls.filter(c => c.op === 'tx').length, 4, 'scaffold, relocation, then one transaction per migration');
  for (const tx of db.calls.filter(c => c.op === 'tx')) {
    assert.deepEqual(db.calls.find(c => c.tx === tx.tx && c.op === 'query'), {
      op: 'query', tx: tx.tx, sql: 'SELECT pg_advisory_xact_lock($1)', params: [72_420_001],
    });
  }
  const start = db.calls.length, warnings = [];
  assert.deepEqual(await migrate(db, { dir, log: { warn: (...args) => warnings.push(args) } }), { applied: [], current: 10 });
  assert.deepEqual(warnings, []);
  assert.equal(db.calls.slice(start).filter(c => c.op === 'exec').length, 1, 'only the scaffold repeats');
  assert.equal(db.calls.filter(c => c.op === 'query' && c.sql.startsWith('INSERT INTO schema_migrations ')).length, 2);
});

test('NX262 changed applied checksums remain warnings and extra database versions allow rollback', async t => {
  const dir = fixture(t, { '001_tiny.sql': 'SELECT 1;' });
  const db = fakeDb({ rows: [
    { version: 1, name: '001_tiny.sql', checksum: 'previous-checksum' },
    { version: 998, name: '998_future.sql', checksum: 'future-checksum' },
  ] });
  const warnings = [];
  assert.deepEqual(await migrate(db, { dir, log: { warn: (...args) => warnings.push(args) } }), { applied: [], current: 998 });
  assert.deepEqual(warnings, [['migration changed after it was applied (ignored; add a new file instead)', { name: '001_tiny.sql' }]]);
  assert.equal(db.calls.some(c => c.op === 'exec' && c.sql === 'SELECT 1;'), false);
  assert.equal(db.receipts.get(1).checksum, 'previous-checksum');
  assert.equal(db.receipts.size, 2);
});

test('NX262 the first transaction cannot change the validated SQL or legacy relocation snapshot', async t => {
  const dir = fixture(t, {
    '001_first.sql': 'SELECT 1;', '002_second.sql': 'SELECT 2;',
    '111_platform_photos.sql': 'SELECT 111;', '120_club_fixture.sql': 'SELECT 120;',
  });
  const inventory = listMigrations(dir);
  const legacy = (version, name, replacement) => ({ version, name, checksum: inventory.find(m => m.version === replacement).checksum, applied_at: 'preserved' });
  let enteredDb = false;
  const reads = [], listings = [], originalRead = fs.readFileSync, originalList = fs.readdirSync;
  t.mock.method(fs, 'readFileSync', function (file, ...args) {
    if (String(file).startsWith(dir + path.sep)) {
      assert.equal(enteredDb, false, 'SQL cannot be re-read after the first DB call');
      reads.push(path.basename(file));
    }
    return originalRead.call(this, file, ...args);
  });
  t.mock.method(fs, 'readdirSync', function (file, ...args) {
    if (String(file) === dir) {
      assert.equal(enteredDb, false, 'the migration directory cannot be rediscovered after the first DB call');
      listings.push(file);
    }
    return originalList.call(this, file, ...args);
  });
  const db = fakeDb({ rows: [legacy(91, '091_platform_photos.sql', 111), legacy(90, '090_club_fixture.sql', 120)], onFirstTx() {
    enteredDb = true;
    fs.unlinkSync(path.join(dir, '002_second.sql'));
    for (const name of ['001_first.sql', '111_platform_photos.sql', '120_club_fixture.sql']) fs.writeFileSync(path.join(dir, name), 'SELECT 999;');
    fs.writeFileSync(path.join(dir, 'bad-name.sql'), 'SELECT 999;');
    fs.writeFileSync(path.join(dir, '999_late.sql'), 'SELECT 999;');
  } });
  assert.deepEqual(await migrate(db, { dir }), { applied: ['001_first.sql', '002_second.sql'], current: 120 });
  assert.deepEqual(reads, inventory.map(m => m.name));
  assert.equal(listings.length, 1);
  assert.deepEqual(db.calls.filter(c => c.op === 'exec').slice(1).map(c => c.sql), ['SELECT 1;', 'SELECT 2;']);
  for (const version of [111, 120]) {
    assert.equal(db.receipts.get(version).checksum, inventory.find(m => m.version === version).checksum);
    assert.equal(db.receipts.get(version).applied_at, 'preserved');
  }
  assert.equal(db.receipts.has(90) || db.receipts.has(91) || db.receipts.has(999), false);
});

test('NX262 PGlite applies a tiny BOM/CRLF inventory once and retains drift warning behavior', async t => {
  const dir = fixture(t, {
    '001_tiny.sql': '\uFEFFCREATE TABLE tiny (id integer PRIMARY KEY);\r\n',
    '010_seed.sql': 'INSERT INTO tiny VALUES (7);\n',
  });
  const { createDb } = await import('../src/db/db.js');
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  const inventory = listMigrations(dir);
  assert.deepEqual(await migrate(db, { dir }), { applied: inventory.map(m => m.name), current: 10 });
  assert.deepEqual((await db.query('SELECT * FROM tiny')).rows, [{ id: 7 }]);
  assert.deepEqual((await db.query('SELECT version,name,checksum FROM schema_migrations ORDER BY version')).rows,
    inventory.map(({ version, name, checksum }) => ({ version, name, checksum })));
  assert.deepEqual(await migrate(db, { dir }), { applied: [], current: 10 });
  fs.writeFileSync(path.join(dir, '001_tiny.sql'), 'CREATE TABLE tiny (changed integer);\n');
  const warnings = [];
  assert.deepEqual(await migrate(db, { dir, log: { warn: (...args) => warnings.push(args) } }), { applied: [], current: 10 });
  assert.deepEqual(warnings, [['migration changed after it was applied (ignored; add a new file instead)', { name: '001_tiny.sql' }]]);
  assert.deepEqual((await db.query('SELECT * FROM tiny')).rows, [{ id: 7 }]);
});

test('NX262 verifyMigrations remains read-only and accepts extra database versions', async () => {
  const db = fakeDb({ rows: [...listMigrations(), { version: 999, name: '999_future.sql', checksum: 'future' }] });
  assert.deepEqual(await verifyMigrations(db), { applied: [], current: 999 });
  assert.deepEqual(db.calls, [{ op: 'query', tx: null, sql: 'SELECT version, checksum FROM schema_migrations', params: [] }]);
});

for (const kind of ['missing receipt', 'changed checksum']) {
  test(`NX262 verifyMigrations still rejects a ${kind}`, async () => {
    const inventory = listMigrations(), rows = inventory.map(m => ({ ...m }));
    if (kind === 'missing receipt') rows.shift();
    else rows[0].checksum = 'changed';
    const db = fakeDb({ rows });
    await assert.rejects(verifyMigrations(db), { message: `Database migration required: ${inventory[0].name}` });
    assert.equal(db.calls.length, 1);
    assert.equal(db.calls[0].op, 'query');
  });
}
