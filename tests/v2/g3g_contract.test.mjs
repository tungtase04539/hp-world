import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createPortShips, register, finalizeDue } from '../../server/src/game/jobs4/port.js';
import { normalizeLog } from '../../js/shared/v2/jobs/score_util.js';

test('G3g disabled factory and explicit disabled registration touch no dependency', async () => {
  let calls = 0;
  const denied = new Proxy({}, { get() { calls++; throw Error('disabled_dependency_access'); } });
  const port = createPortShips({ enabled: false, db: denied, tables: denied, authority: denied });
  assert.ok(Object.isFrozen(port));
  for (const name of ['create','join','leave','start','action','state','submit','cancel','finalizeDue']) assert.equal(typeof port[name], 'function');
  await register(denied, { enabled: false });
  assert.equal(calls, 0);
  assert.equal(typeof finalizeDue, 'function');
});

test('G3g actual G2 normalization preserves the full fractional port envelope losslessly', () => {
  const events = [
    { atMs: 331, reactionMs: 331, kind: 'pt', payload: { x: 0.012345, y: -0.234567 } },
    { atMs: 859, reactionMs: 859, kind: 'tap', payload: { c: 'corner', id: 'r1_c1_pin_1' } }
  ];
  assert.deepEqual(normalizeLog(events), events);
  assert.deepEqual(normalizeLog(JSON.parse(JSON.stringify(events))), events);
});

test('G3g migration owns one mixed store and no existing table alteration', () => {
  const sql = fs.readFileSync(new URL('../../server/src/db/migrations/238_jobs4_port.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE v2_jobs4_mixed_shift/);
  assert.match(sql, /CREATE TABLE v2_jobs4_mixed_member/);
  assert.match(sql, /'ca_tau'\s*,\s*'tour_photo'/);
  assert.doesNotMatch(sql, /ALTER TABLE (?!v2_jobs4_mixed_)/i);
  assert.doesNotMatch(sql, /CREATE TABLE v2_jobs4_group\b/);
});

test('G3g dispatch executable bytes and default boot imports are unchanged', () => {
  const root=new URL('../../',import.meta.url);
  const changed=execFileSync('git',['diff','--name-only','--diff-filter=MDRT','g3-base','--'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
  assert.deepEqual(changed.filter(p=>/\.(?:m?js|html|css)$/.test(p)),[]);
  const own=fs.readFileSync(new URL('../../server/src/game/jobs4/port.js',import.meta.url),'utf8');
  assert.doesNotMatch(own,/\b(?:setTimeout|setInterval|spawn_agent)\s*\(/);
});
