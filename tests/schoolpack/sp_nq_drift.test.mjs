import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { STORAGE_KEYS, CELL_IDS, NQ_EVENT } from '../../js/nq/contract.js';
import { NQ_DEFAULT, NQ_SYNC_DEFAULT, nqEnabled, nqSyncEnabled } from '../../js/nq/flag.js';
import { POLY, SITE } from '../../js/nq/site.js';
import * as identity from '../../js/nq/role/identity.js';
import { nqPack, ROOT, readJson } from './helpers.mjs';

const source = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('legacy storage, cells, event and supplementary literal keys equal live NQ', () => {
  const l = nqPack().legacy;
  assert.deepEqual(Object.fromEntries(Object.keys(STORAGE_KEYS).map(k => [k, l.storageKeys[k]])), STORAGE_KEYS);
  assert.equal(Object.keys(l.storageKeys).length, 8);
  assert.deepEqual(l.cellIds, CELL_IDS); assert.equal(l.event, NQ_EVENT);
  for (const [k, file] of Object.entries({ roletasks: 'js/nq/role/tasks.js', uniform: 'js/shared/nq_looks.js', sync: 'js/nq/board/sync.js' })) {
    assert.ok(source(file).includes("'" + l.storageKeys[k] + "'"));
  }
  assert.equal(l.storagePrefix, 'hp3d.nq'); assert.equal(l.cellPrefix, 'nq_'); assert.equal(l.teacherPrefix, 'nq_t'); assert.equal(l.qaApiKey, 'nq');
});

test('historical defaults stay frozen while live flags follow either build default', () => {
  const f = nqPack().legacy.flag;
  assert.equal(f.default, false); assert.equal(f.syncDefault, false);
  assert.equal(typeof NQ_DEFAULT, 'boolean'); assert.equal(NQ_SYNC_DEFAULT, false);
  const defaults={false:false,true:true};
  for(const search of ['', '?nq2011=yes', '?nq2011=1&nq2011=0'])assert.equal(nqEnabled(search),defaults[NQ_DEFAULT],search);
  assert.equal(nqEnabled('?' + f.param + '=1'), true); assert.equal(nqEnabled('?' + f.param + '=0'), false);
  assert.equal(nqEnabled('?nq2011=1'), true);
  assert.equal(nqSyncEnabled('?' + f.param + '=1&' + f.syncParam + '=1'), true);
  assert.equal(nqSyncEnabled('?' + f.param + '=1&' + f.syncParam + '=0'), false);
  assert.equal(nqSyncEnabled('?' + f.syncParam + '=1'), {false:false,true:true}[NQ_DEFAULT]);
  assert.equal(nqSyncEnabled('?' + f.param + '=0&' + f.syncParam + '=1'), false);
  for (const k of ['qaDate', 'qaCeremony']) assert.ok(source('js/nq/shared/ceremony.js').includes("'" + f[k] + "'"));
});

test('captured site polygon, gate, flagpole and map centre equal live NQ', () => {
  const p = nqPack();
  assert.deepEqual(p.legacy.site.poly, POLY); assert.equal(POLY.length, 6);
  assert.deepEqual(p.legacy.site.gate, SITE.gate);
  assert.deepEqual(p.legacy.site.flagpole, SITE.flagpole);
  assert.deepEqual(p.legacy.site.centre, SITE.yard.centre);
  assert.deepEqual(p.map.center, SITE.yard.centre);
});

test('visit ids, teachers, server board and planned-only APIs retain their meaning', () => {
  const p = nqPack(), l = p.legacy;
  assert.equal(l.visit.titleId, readJson(path.join(ROOT, p.content.visit)).title);
  assert.equal(l.visit.badgeId, source('js/nq/visit/tracker.js').match(/badge:\s*['"]([^'"]+)['"]/)?.[1]);
  assert.deepEqual(l.teacherIds, readJson(path.join(ROOT, p.teachers.json)).teachers.map(t => t.id));
  assert.equal(p.teachers.gatePost, 'nq_t04');
  const server = source('server/src/api/nq_board.js');
  assert.ok(server.includes("app.http.get('" + l.server.board + "'"));
  assert.ok(server.includes('FROM ' + l.server.table));
  assert.deepEqual(Object.keys(l.server).sort(), ['board', 'table']);
  assert.deepEqual(l.serverPlanned, { look: '/v1/nq/look', id: '/v1/nq/id' });
});

test('founded and grade span use NQ_RULES when present, otherwise the frozen design facts', () => {
  const p = nqPack(), rules = identity.NQ_RULES ?? { founded: 1920, gradeSpan: 3 };
  assert.equal(p.founded, rules.founded); assert.equal(p.gradeSpan, rules.gradeSpan);
  const years = readJson(path.join(ROOT, p.content.history)).milestones.map(m => m.year);
  assert.equal(p.founded, Math.min(...years));
});

test('additional live storage literals are diagnostic only', t => {
  const known = new Set(Object.values(nqPack().legacy.storageKeys));
  const found = new Set();
  for (const file of fs.readdirSync(path.join(ROOT, 'js/nq'), { recursive: true }).filter(f => f.endsWith('.js'))) {
    for (const m of source('js/nq/' + file).matchAll(/['"](hp3d\.nq\.[^'"]+)['"]/g)) if (!known.has(m[1])) found.add(m[1]);
  }
  t.diagnostic('Additional live storage literals: ' + ([...found].sort().join(', ') || 'none'));
});
