import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('House invite keeps the canonical Friends route and real access editor', () => {
  const source = read('js/home.js');
  assert.match(source, /ctx\.openApp\('friends'\)/);
  assert.match(source, /dataset\.coach='home\.furniture'/);
  assert.match(source, /action:'settings',access/);
});

test('Activities list keeps check-in deep link and avoids rendering a fake canvas thumbnail', () => {
  const source = read('js/life.js');
  assert.match(source, /activity:'thu-vui',leisure:'photo'/);
  assert.match(source, /assets\/brand\/ui3-out\/hero-day\.webp/);
  assert.doesNotMatch(source, /toDataURL\(/);
});

test('Camera gallery is bounded and its mode controls remain synchronized with distance', () => {
  const source = read('js/ui/photo4.js');
  assert.match(source, /while\(gallery\.length>8\)/);
  assert.match(source, /distance=\(\{wide:12,normal:7,close:3\.5\}\)\[value\]/);
  assert.match(source, /shootingMode=value;distance=value==='photo'\?7:3\.5/);
});

test('Settings labels the saved graphics preference instead of claiming every device is automatic', () => {
  const source = read('js/phone/settings4.js');
  assert.match(source, /hp3d\.graphics\.v1/);
  assert.match(source, /graphicsLabel/);
});
