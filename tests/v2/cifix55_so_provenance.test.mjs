import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const root = new URL('../../', import.meta.url);
const inputs = [
  'js/landmarks.js',
  'js/mapdata.js',
  'js/shared/life2.js',
  'js/shared/v2/so.js',
  'js/shared/v2/ids.js',
  'content/v2/so_index.json',
  'content/v2/so/cong_trinh.json',
  'content/v2/so/chuyen_cu.json',
  'content/v2/so/am_thuc.json',
  'content/v2/so/ca.json',
  'content/v2/so/dieu.json',
  'content/v2/so/do_hiem.json',
];

test('CIFIX55 committed Sổ provenance covers all current repository inputs', () => {
  const art = JSON.parse(fs.readFileSync(new URL('content/v2/so16/art.json', root)));
  const expected = Object.fromEntries(inputs.map(file => [file,
    createHash('sha256').update(fs.readFileSync(new URL(file, root))).digest('hex'),
  ]));
  assert.deepEqual(art.provenance.repoAnchors, expected);
});
