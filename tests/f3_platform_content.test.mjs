import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterChat, analyzeChat } from '../js/shared/textfilter.js';
import { isBrand } from '../js/brands.js';
import { CLOTHES, PITY, SPIN_PRICE, drawPrize } from '../js/shared/economy.js';

const pack = JSON.parse(readFileSync(new URL('../content/platform/demo_day.json', import.meta.url), 'utf8'));
const extra = JSON.parse(readFileSync(new URL('../tools/data/brand_denylist_extra.json', import.meta.url), 'utf8')).names;
// Local to this content test; never broaden the game's filter or its brand exceptions.
// The three infrastructure names are taken from the privacy text in demo_content_online.js.
const services = [
  'Supabase', 'Cloudflare', 'Turnstile', 'Zalo', 'Discord', 'Facebook', 'Messenger',
  'WhatsApp', 'Telegram', 'Signal', 'WeChat', 'Viber', 'Line', 'Slack', 'Skype',
  'iMessage', 'TikTok', 'YouTube', 'Twitter', 'Instagram', 'Snapchat',
  'Apple', 'iPhone', 'iPad', 'iPod', 'iOS', 'MacBook', 'Samsung', 'Galaxy',
  'Xiaomi', 'Redmi', 'Poco', 'Huawei', 'Honor', 'Oppo', 'Vivo', 'Realme',
  'OnePlus', 'Nokia', 'Motorola', 'Sony', 'Xperia', 'Pixel', 'HTC', 'BlackBerry',
  'Asus', 'ROG', 'Android', 'Windows', 'Safari', 'Chrome',
];
const escapeRE = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = s => new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRE(s)}(?![\\p{L}\\p{N}_])`, 'iu');
const forbidden = [...extra, ...services].map(name => [name, word(name)]);
const kinds = ['announcement', 'whats_new', 'faq', 'known_issue'];

test('F3 pack has the exact versioned schema, unique valid IDs and required section counts', () => {
  assert.deepEqual(Object.keys(pack).sort(), ['entries', 'version']);
  assert.equal(pack.version, 1);
  assert.ok(Array.isArray(pack.entries));
  const seen = new Set(), counts = Object.fromEntries(kinds.map(k => [k, 0]));
  for (const entry of pack.entries) {
    assert.deepEqual(Object.keys(entry).sort(), ['active', 'en', 'id', 'kind', 'vi']);
    assert.ok(kinds.includes(entry.kind), entry.id);
    assert.match(entry.id, /^[a-z][a-z0-9_.-]{0,63}$/);
    assert.ok(entry.id.startsWith(entry.kind + '.'), entry.id);
    assert.equal(typeof entry.active, 'boolean');
    assert.equal(entry.active, entry.kind !== 'announcement', entry.id);
    const key = `${entry.kind}/${entry.id}`;
    assert.ok(!seen.has(key), `duplicate ${key}`);
    seen.add(key);
    counts[entry.kind]++;
  }
  assert.ok(counts.faq >= 12);
  assert.ok(counts.whats_new >= 1);
  assert.ok(counts.known_issue >= 4 && counts.known_issue <= 8);
  assert.equal(counts.announcement, 1);
  assert.equal(pack.entries.find(e => e.kind === 'announcement').id, 'announcement.welcome');
  assert.ok(pack.entries.some(e => e.id === 'whats_new.demo_launch'));
});

for (const entry of pack.entries) {
  test(`F3 player text: ${entry.id}`, () => {
    for (const locale of ['vi', 'en']) {
      const text = entry[locale], label = `${entry.id}.${locale}`;
      assert.equal(typeof text, 'string', label);
      assert.ok(text.length >= 20 && text.length <= 4000, label);
      assert.equal(text, text.trim().normalize('NFC'), label);
      assert.doesNotMatch(text, /[\r\n\u2028\u2029\u0000-\u001f]/u, label);
      assert.doesNotMatch(text, /\p{Extended_Pictographic}|[\uFE0F\u20E3\u{1F1E6}-\u{1F1FF}]/u, label);
      assert.doesNotMatch(text, /https?:\/\/|www\.|[\w.+-]+@[\w.-]+|\b[a-z0-9-]+\.[a-z]{2,}\b/iu, label);
      assert.doesNotMatch(text, /<[^>]*>|!\[|\]\(/u, label);
      const filtered = filterChat(text, { maxChars: 4000 });
      assert.equal(filtered.action, 'pass', `${label}: ${JSON.stringify(filtered.reasons)}`);
      assert.deepEqual(analyzeChat(text, { maxChars: 4000 }).hits, [], label);
      assert.equal(isBrand(text), false, label);
      for (const [name, pattern] of forbidden) assert.doesNotMatch(text, pattern, `${label}: ${name}`);
      // Google is permitted only for account linking, never as a general product mention.
      if (/\bGoogle\b/i.test(text)) {
        assert.ok(['faq.saving', 'faq.guest_chat'].includes(entry.id), label);
        assert.match(text, locale === 'vi' ? /liên kết Google/iu : /link(?:ing)? Google/iu, label);
      }
      if (entry.kind === 'faq') assert.match(text, locale === 'vi' ? /^Hỏi: .+ Đáp: .+$/u : /^Q: .+ A: .+$/u, label);
    }
    assert.match(entry.vi, /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/iu);
    assert.match(entry.vi, word('bạn'));
  });
}

test('F3 numeric claims match the shipped rules; other entries introduce no numeric promise', () => {
  const source = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  assert.match(source('server/src/api/operations.js'), /age < 16/);
  assert.match(source('server/src/game/voice.js'), /\['16-17', '18\+'\]/);
  assert.match(source('server/src/api/platform.js'), /if\(n\.n>=4\) bad\('party_full'/);
  assert.match(source('server/src/game/economy.js'), /new Date\(now\(\) \+ 86400000\)/);
  const common = CLOTHES.find(c => c.rarity === 'common'), rare = CLOTHES.find(c => c.rarity === 'rare');
  assert.equal(common.weight + rare.weight, 100);
  assert.equal(drawPrize(common.theme, 0, 199).rarity, 'rare');
  assert.equal(drawPrize(common.theme, 0, 200).rarity, 'common');
  assert.equal(drawPrize(common.theme, PITY - 1, 9999).rarity, 'rare');
  const allowed = {
    'faq.age16': [16], 'faq.group_join': [4], 'faq.mic': [16, 17, 18], 'faq.garage': [24],
    'faq.wheel': [1, SPIN_PRICE, common.weight, rare.weight, PITY - 1, PITY],
  };
  for (const entry of pack.entries) for (const locale of ['vi', 'en']) {
    const numbers = (entry[locale].match(/\d+(?:[.,]\d{3})*/g) || []).map(n => Number(n.replace(/[.,]/g, '')));
    assert.deepEqual([...new Set(numbers)].sort((a, b) => a - b), [...(allowed[entry.id] || [])].sort((a, b) => a - b), `${entry.id}.${locale}`);
  }
});

test('F3 report has one cited claims-table row for every pack ID', () => {
  const report = readFileSync(new URL('../docs/F3_REPORT.md', import.meta.url), 'utf8');
  for (const { id } of pack.entries) {
    const rows = report.split(/\r?\n/).filter(line => new RegExp(`^\\|\\s*\x60?${escapeRE(id)}\x60?\\s*\\|`).test(line));
    assert.equal(rows.length, 1, id);
    assert.match(rows[0], /(?:js|server|docs|phaseD)\/[^\s`|]+:\d+/, id);
    assert.equal(rows[0].split('|').length, 6, `${id}: four table columns`);
  }
});
