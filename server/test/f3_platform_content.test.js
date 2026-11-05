import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { register } from '../src/api/platform.js';
import { validatePack, planImport, importPack } from '../scripts/platform-content-import.mjs';

const pack = JSON.parse(readFileSync(new URL('../../content/platform/demo_day.json', import.meta.url), 'utf8'));
const importer = fileURLToPath(new URL('../scripts/platform-content-import.mjs', import.meta.url));
const clone = value => structuredClone(value);
const badPacks = () => {
  const change = fn => { const next = clone(pack); fn(next); return next; };
  return [
    null, [], {}, { ...pack, extra: true }, { ...pack, version: 2 }, { version: 1, entries: [] },
    change(p => { p.entries[0].active = true; }),
    change(p => { delete p.entries[0].active; }),
    change(p => { p.entries[1].active = 'true'; }),
    change(p => { p.entries[1].id = 'Bad id'; }),
    change(p => { p.entries[1].id = 'a'.repeat(65); }),
    change(p => { p.entries[1].kind = 'news'; }),
    change(p => { p.entries[1].title = 'Unexpected title'; }),
    change(p => { p.entries[1].vi = 'á'.repeat(4001); }),
    change(p => { p.entries[1].en = 'a'.repeat(4001); }),
    change(p => { p.entries[1].vi = ' '; }),
    change(p => { p.entries[1].en = 'a'.repeat(19); }),
    change(p => { p.entries[1].en += '\nAnother paragraph here.'; }),
    change(p => { p.entries.push(clone(p.entries[1])); }),
  ];
};

test('F3 invalid packs are rejected before any database read or write', async () => {
  let touched = 0;
  const db = { query() { touched++; throw Error('unexpected DB access'); }, one() { touched++; throw Error('unexpected DB access'); } };
  const putContent = () => { touched++; throw Error('unexpected write'); };
  for (const bad of badPacks()) {
    assert.throws(() => validatePack(bad));
    await assert.rejects(planImport(db, bad));
    await assert.rejects(importPack({ db, putContent, pack: bad, apply: true }));
  }
  assert.equal(touched, 0);
  assert.doesNotThrow(() => validatePack(pack));
  const boundary = { version: 1, entries: [{ ...pack.entries[1], id: 'a' + 'b'.repeat(63), vi: 'á'.repeat(4000), en: 'x'.repeat(20) }] };
  assert.doesNotThrow(() => validatePack(boundary));
});

test('F3 CLI rejects invalid input before opening DB, without exposing input or connection details', () => {
  const dir = mkdtempSync(join(tmpdir(), 'f3-invalid-'));
  try {
    const marker = 'F3_PRIVATE_INPUT_SENTINEL';
    const file = join(dir, 'invalid.json'), dbDir = join(dir, 'must-not-exist');
    const bad = clone(pack); bad.entries[0].active = true; bad.entries[0].vi = marker;
    writeFileSync(file, JSON.stringify(bad));
    for (const args of [['--file', file, '--apply'], ['--file', file], ['--unknown']]) {
      const result = spawnSync(process.execPath, [importer, ...args], {
        cwd: dir, encoding: 'utf8', timeout: 10000,
        env: { ...process.env, NODE_ENV: 'test', DB_DRIVER: 'pglite', DB_URL: '', DB_URL_FILE: '', PGLITE_DIR: dbDir },
      });
      assert.ifError(result.error);
      assert.equal(result.status, 1);
      assert.equal(existsSync(dbDir), false);
      assert.doesNotMatch(result.stdout + result.stderr, new RegExp(marker));
    }
    // Malformed JSON errors must not echo the parser's snippet of the input.
    writeFileSync(file, `{"private":"${marker}",`);
    const malformed = spawnSync(process.execPath, [importer, '--file', file], { encoding: 'utf8', timeout: 10000 });
    assert.equal(malformed.status, 1);
    assert.doesNotMatch(malformed.stderr, new RegExp(marker));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('F3 real platform import: dry-run, order, exact rows, no-op replay, owner announcement and zero broadcasts', async () => {
  const db = await createDb({ driver: 'pglite' });
  const broadcasts = [], writes = [], services = new Map([['sessions', { broadcastChat: text => broadcasts.push(text) }]]);
  const snapshot = async () => (await db.query('SELECT kind,id,vi,en,active,revision,updated_at::text AS updated_at FROM game.platform_content ORDER BY kind,id')).rows;
  try {
    await migrate(db);
    const app = { db, http: { get() {}, post() {} }, has: key => services.has(key), get: key => services.get(key), provide: (key, value) => services.set(key, value) };
    await register(app);
    const platform = app.get('platform');
    const putContent = async (kind, id, body) => { writes.push({ kind, id, ...body }); return platform.putContent(kind, id, body); };

    const dry = await importPack({ db, putContent, pack });
    assert.equal(dry.written, 0);
    assert.ok(dry.planned.every(p => p.action === 'insert'));
    assert.equal(writes.length, 0);
    assert.deepEqual(await snapshot(), []);

    const first = await importPack({ db, putContent, pack, apply: true });
    assert.equal(first.written, pack.entries.length);
    assert.deepEqual(writes.map(w => w.id), pack.entries.map(e => e.id).reverse());
    const rows = await snapshot();
    assert.equal(rows.length, pack.entries.length);
    for (const entry of pack.entries) {
      const row = rows.find(r => r.kind === entry.kind && r.id === entry.id);
      assert.ok(row, entry.id);
      assert.deepEqual({ kind: row.kind, id: row.id, vi: row.vi, en: row.en, active: row.active }, entry);
      assert.equal(row.revision, 1);
    }
    assert.deepEqual((await platform.content('faq')).map(r => r.id), pack.entries.filter(e => e.kind === 'faq' && e.active).map(e => e.id));
    assert.deepEqual(await platform.content('announcement'), []);

    const second = await importPack({ db, putContent, pack, apply: true });
    assert.equal(second.written, 0);
    assert.ok(second.planned.every(p => p.action === 'same'));
    assert.deepEqual(await snapshot(), rows, 'revisions AND exact timestamp text must be unchanged');
    assert.equal(writes.length, pack.entries.length);
    const afterDry = await importPack({ db, putContent, pack });
    assert.equal(afterDry.written, 0);
    assert.ok(afterDry.planned.every(p => p.action === 'same'));
    assert.deepEqual(await snapshot(), rows);

    const announcement = pack.entries.find(e => e.kind === 'announcement');
    await db.query("UPDATE game.platform_content SET active=true,vi=$3,en=$4 WHERE kind=$1 AND id=$2", [announcement.kind, announcement.id, 'Thông báo riêng đang được chủ dự án sử dụng.', 'A notice maintained by the project owner.']);
    const owner = await snapshot();
    const skip = await importPack({ db, putContent, pack, apply: true });
    assert.equal(skip.written, 0);
    assert.equal(skip.planned.find(p => p.id === announcement.id).action, 'skip_owner_active');
    assert.deepEqual(await snapshot(), owner);
    assert.equal(broadcasts.length, 0);
    assert.ok(writes.filter(w => w.kind === 'announcement').every(w => w.active === false));

    // Updates distinguish VI, EN and active; rows outside the pack survive byte-for-byte.
    await db.query("INSERT INTO game.platform_content(kind,id,vi,en,active) VALUES('faq','owner.extra',$1,$2,true)", ['Nội dung riêng của chủ dự án, ngoài gói nhập.', 'Owner content that is outside the imported pack.']);
    const unrelated = await db.one("SELECT *,updated_at::text AS updated_at FROM game.platform_content WHERE id='owner.extra'");
    const changed = clone(pack), faqs = changed.entries.filter(e => e.kind === 'faq');
    faqs[0].vi += ' Bạn có thể xem lại mục này.';
    faqs[1].en += ' You can return to this entry.';
    faqs[2].active = false;
    const beforeUpdate = await snapshot();
    const updateDry = await importPack({ db, putContent, pack: changed });
    assert.equal(updateDry.written, 0);
    assert.equal(updateDry.planned.filter(p => p.action === 'update').length, 3);
    assert.deepEqual(await snapshot(), beforeUpdate);
    const update = await importPack({ db, putContent, pack: changed, apply: true });
    assert.equal(update.written, 3);
    assert.deepEqual(writes.slice(-3).map(w => w.id), faqs.slice(0, 3).map(e => e.id).reverse());
    const afterUpdate = await snapshot();
    for (const row of afterUpdate) {
      const old = beforeUpdate.find(r => r.kind === row.kind && r.id === row.id);
      assert.equal(row.revision, old.revision + (faqs.slice(0, 3).some(e => e.id === row.id) ? 1 : 0));
    }
    assert.deepEqual(await db.one("SELECT *,updated_at::text AS updated_at FROM game.platform_content WHERE id='owner.extra'"), unrelated);
    assert.deepEqual(new Set((await platform.content('faq')).map(r => r.id)), new Set([...faqs.filter(e => e.active).map(e => e.id), 'owner.extra']));
    assert.equal(broadcasts.length, 0);
  } finally { await db.close(); }
});

test('F3 snapshots caller input and rechecks owner activation after the plan', async () => {
  const draft = clone(pack), writes = [];
  const db = {
    async query() { draft.entries[0].active = true; return { rows: [] }; },
    async one() { return { active: true }; },
  };
  const result = await importPack({ db, pack: draft, apply: true, putContent: async (kind, id, body) => writes.push({ kind, id, body }) });
  assert.equal(result.written, pack.entries.length - 1);
  assert.equal(result.planned.find(p => p.kind === 'announcement').action, 'skip_owner_active');
  assert.equal(writes.some(w => w.kind === 'announcement'), false);
});
