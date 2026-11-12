import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {traceRows, scanTree} from '../../tools/qa/gdd_trace.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const rows = JSON.parse(fs.readFileSync(path.join(repo, 'docs/v2/gdd_trace_rows.json'), 'utf8'));
const sections = ['§2.2', '§5.1', '§5.2', '§5.3', '§6.4', '§6.5', '§7', '§8',
  '§10.1', '§10.2', '§11', '§12', '§13.1', '§13.2', '§15', '§16', '§17'];
const inheritedIds = new Set(['jobs_rank_rules', 'venues', 'ownership_reclaim_refund',
  'relationship_points', 'meetings', 'tri_ky_title', 'tri_ky_personal_item_or_dish',
  'tri_ky_shop_helper', 'so_confirmation', 'kites_dk04', 'kites_dk05', 'kites_dk06',
  'kites_dk07', 'kites_dk08', 'reputation', 'chapter_talent_claims', 'goal_nguoi_hai_phong']);
const additions = rows.filter(row => !inheritedIds.has(row.id));
const words = text => text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const windows = tokens => tokens.slice(0, Math.max(0, tokens.length - 8))
  .map((_, i) => tokens.slice(i, i + 9).join(' '));
const strings = value => typeof value === 'string' ? [value]
  : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];

test('NX217: at least 24 added promises cover every requested GDD section', () => {
  const missing = sections.filter(section => !additions.some(row => row.gdd === section));
  assert.deepEqual(missing, [], 'missing GDD section rows');
  assert.ok(additions.length >= 24, `expected at least 24 additions, found ${additions.length}`);
});

test('NX217: ids are unique and new rows have the portable reference schema', () => {
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length, 'duplicate row ids');
  for (const row of additions) {
    assert.match(row.id, /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/, row.id);
    assert.deepEqual(Object.keys(row).sort(), ['consumer', 'gdd', 'id', 'producer', 'promise', 'test']);
    assert.ok(row.consumer && typeof row.consumer === 'object', `${row.id}: consumer required`);
    assert.deepEqual(Object.keys(row.consumer).sort(), ['file', 'symbol']);
    for (const ref of [row.consumer, row.producer, row.test].filter(Boolean)) {
      assert.equal(typeof ref.file, 'string', `${row.id}: reference filename`);
      assert.ok(ref.file.length > 0 && !path.posix.isAbsolute(ref.file)
        && !path.win32.isAbsolute(ref.file) && !ref.file.includes('\\')
        && !ref.file.includes('\0')
        && ref.file.split('/').every(part => part && part !== '.' && part !== '..'),
      `${row.id}: reference must be repository relative`);
    }
  }
});

test('NX217: the real tree traces all authored rows with valid statuses', () => {
  let traced;
  assert.doesNotThrow(() => { traced = traceRows(rows, scanTree(repo)); });
  assert.deepEqual(traced.map(row => row.id), rows.map(row => row.id).sort());
  const statuses = new Set(['OK', 'MISSING_PRODUCER', 'NO_TEST']);
  for (const row of traced) assert.ok(statuses.has(row.status), row.id);
  // Live gaps can close or move: no repository row has a pinned status here.
});

test('NX217: row text never repeats nine consecutive GDD words', () => {
  const gdd = gunzipSync(fs.readFileSync(path.join(repo, 'tests/fixtures/nx20/g5a/GDD.md.gz')),
    {maxOutputLength: 1024 * 1024}).toString('utf8');
  const sourceWindows = new Set(windows(words(gdd)));
  for (const row of rows) {
    const rowWindows = windows(words(strings(row).join(' ')));
    assert.ok(!rowWindows.some(window => sourceWindows.has(window)), `${row.id}: paraphrase required`);
  }
});

test('NX217: the paraphrase guard covers the nine-word boundary and punctuation', () => {
  const sample = 'first second third fourth fifth sixth eighth ninth tenth';
  const sourceWindows = new Set(windows(words(sample)));
  assert.equal(windows(words(sample).slice(0, 8)).length, 0);
  assert.ok(windows(words(sample.toUpperCase().replaceAll(' ', ', ')))
    .some(window => sourceWindows.has(window)));
});
