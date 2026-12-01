import test from 'node:test';
import assert from 'node:assert/strict';
import { questBookModel } from '../js/ui/questbook3.js';

const now = Date.parse('2026-10-25T18:30:00Z'); // 26 October in Vietnam, Monday
const daily = { id: 'daily.d4.1', kind: 'daily', status: 'live', repeat: { mode: 'daily' } };
const weekly = { id: 'weekly.d4.1', kind: 'weekly', status: 'live', repeat: { mode: 'weekly' } };
const checkin = { id: 'checkin.d4.1', kind: 'achievement', status: 'live', repeat: { mode: 'daily' } };
const row = (questId, cycle, status, updatedAt) => ({ questId, cycle, status, updatedAt });

test('quest book uses the Vietnam calendar cycle despite active-first server order or older claimed rows', () => {
  const progress = [
    row(daily.id, '2026-10-25', 'claimed', '2026-10-25T10:00:00Z'),
    row(daily.id, '2026-10-26', 'active', '2026-10-25T18:01:00Z'),
    row(weekly.id, 'week:2026-10-19', 'claimed', '2026-10-25T12:00:00Z'),
    row(weekly.id, 'week:2026-10-26', 'done', '2026-10-25T18:02:00Z'),
    row(checkin.id, '2026-10-25', 'claimed', '2026-10-25T12:00:00Z'),
  ];
  const model = (tab, filter, rows = progress) => questBookModel({ catalog: [daily, weekly, checkin], progress: rows, tab, filter, showAll: true, now });
  assert.deepEqual(model('daily', 'active').rows.map(q => [q.id, q.progress?.cycle]), [[daily.id, '2026-10-26']]);
  assert.deepEqual(model('daily', 'done').rows.map(q => [q.id, q.progress?.cycle]), [[weekly.id, 'week:2026-10-26']]);
  assert.deepEqual(model('collection', 'active').rows.map(q => [q.id, q.progress?.cycle]), [[checkin.id, undefined]]);
  assert.deepEqual(model('daily', 'active', [...progress].reverse()).rows.map(q => q.id), [daily.id]);
});

test('quest book selects the newest row within one cycle and keeps one-time progress', () => {
  const once = { id: 'story.1.1', kind: 'main', status: 'live' };
  const progress = [row(once.id, 'once', 'done', '2026-10-25T18:00:00Z'), row(once.id, 'once', 'active', '2026-10-25T17:00:00Z')];
  const result = questBookModel({ catalog: [once], progress, tab: 'story', filter: 'done', showAll: true, now });
  assert.equal(result.rows[0].progress.status, 'done');
});
