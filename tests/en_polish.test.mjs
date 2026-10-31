import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dictionaries } from '../js/i18n.js';
import { checkPair } from '../tools/check_i18n.mjs';

test('VI and EN keys and interpolation slots match', () => {
  assert.deepEqual(checkPair(dictionaries.vi, dictionaries.en), []);
  assert.match(dictionaries.en.intro, /Nhà hát lớn \(Opera House\)/);
  assert.match(dictionaries.en.intro, /sông Cấm \(Cấm River\)/);
});

test('landmark labels retain their Vietnamese names in EN', () => {
  const source = fs.readFileSync('js/landmarks.js', 'utf8');
  const labels = [...source.matchAll(/name: \{ vi: '([^']+)', en: '([^']+)' \}/g)];
  assert.ok(labels.length >= 25);
  for (const [, vi, en] of labels) assert.equal(en, vi);
});

test('player-facing copy uses accented place names', () => {
  assert.match(execFileSync(process.execPath, ['tools/en_polish_names.mjs'], { encoding: 'utf8' }), /0 unaccented/);
});

test('phone contact, call and quest labels have EN paths', () => {
  const source = fs.readFileSync('js/phone/apps.js', 'utf8');
  for (const text of ['Contacts', 'Call history', 'Directions', 'Missed call']) {
    assert.ok(source.includes(`'${text}'`), `${text} missing`);
  }
  const quests = fs.readFileSync('js/phone/quests.js', 'utf8');
  assert.match(source, /mountQuests/);
  assert.equal(dictionaries.en.quests, 'Quests');
  for (const [vi, en] of [
    ['Chuyến làm quen', 'City tour'],
    ['Hằng ngày', 'Daily'],
    ['Tuỳ chọn', 'Optional'],
    ['Việc hôm nay · Xong ', 'Today · Complete '],
    ['Hộ chiếu · địa danh đã khám phá', 'Passport · discovered landmarks'],
  ]) {
    assert.ok(quests.includes(`tr('${vi}','${en}')`), `${en} missing in unified quest app`);
  }
});
