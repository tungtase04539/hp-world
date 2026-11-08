import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';

const root = new URL('../../', import.meta.url);
const text = path => fs.readFileSync(new URL(path, root), 'utf8');
const read = path => JSON.parse(text(path));
const sprite = text('assets/v2/d2-icons.svg');
const art = read('content/v2/so16/art.json');
const attributes = source => Object.fromEntries(
  [...source.matchAll(/([\w:-]+)="([^"]*)"/g)].map(match => [match[1], match[2]])
);
const symbols = [...sprite.matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)]
  .map(([, attrs, body]) => ({attrs: attributes(attrs), body}));

// Claude Design's self-made ICN1 bodies, owner approved 2026-11-08.
// Hash only child markup: svg -> symbol changes the wrapper, never the drawing.
const approved = [
  ['r07_quan_co_sut', 'rare-quan-co-sut', 'aa84b57fcb6518cecd9b0701a271598cfa53a7ced5da889f2f8655241a4c6ab2'],
  ['r11_phao_luoi_go', 'rare-phao-luoi-go', 'b62ce44612cf1bc90a40105b644ca5073e0be9ecc69aab806cca738818de3a4b'],
  ['r12_bua_dong_thuyen', 'rare-bua-dong-thuyen', 'e3b906e7ff706a070ed15950522a671836b9bff2b10504fe0de7557da745e9ac'],
  ['r13_the_cong_cang_cu', 'rare-the-cong-cang-cu', '116b9e32ce30a6bdcf8440b8a129b5cbdc5659f8f47d77353389cb1468b1ba79'],
  ['r14_moc_cau_mo_hinh', 'rare-moc-cau-mo-hinh', 'f106f8edcf358fd45df0c2f1fe3caa94ceadd39fd70c9bd23a3c5abf13a43256'],
  ['r15_kinh_han_cu', 'rare-kinh-han-cu', '159edd6e622876c317445651eeb7aa9bce852d8e0800af7ba22d9d1038c8f198'],
  ['r16_cap_long_com_ca', 'rare-cap-long-com-ca', '80765e0d6ad2d69fa8899d323499fb940f1c59f17b3c3a83998d2a04a71255e5'],
  ['r18_khung_dieu_tre', 'rare-khung-dieu-tre', 'a289732d6f6bd57e9d841ef82846b1bb12794f43a5aba8de49220869dbd78af4'],
  ['r19_dui_trong_le', 'rare-dui-trong-le', '97a98cb264e30aea2e0623aba5e6bcb00c3df2936e8d64177ce6603327b9cfa3'],
  ['r22_mam_go_ban_xoi', 'rare-mam-go-ban-xoi', 'e73d62d556a393445d5f3f3468a86f3eb29f4b93168ca9b786f64d17ba015d87'],
  ['r23_long_chim_tre', 'rare-long-chim-tre', 'aad507145747f731f1b1401fbabfc0057ee6709ee7c714405f6967d98904aee6'],
  ['r28_bien_go_quan_cu', 'rare-bien-go-quan-cu', '4c2b4d8db497a6006d0329ee5b4ecb4ea56e111dd90f00a9a3521c7be7bd0dc6'],
  ['r30_ngoi_mai_cu', 'rare-ngoi-mai-cu', '5077ce8ca4e839472971136cc66e6ed6d59bcdaaea96a519095dab8d7af43459']
];

test('ICN1: all 13 approved drawings exist among 43 rare symbols with D2 presentation', () => {
  assert.equal(new Set(symbols.map(s => s.attrs.id)).size, symbols.length, 'unique sprite IDs');
  const rare = symbols.filter(s => s.attrs.id.startsWith('d2-rare-'));
  assert.equal(rare.length, 43);
  for (const symbol of rare) {
    for (const [key, value] of Object.entries({
      viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    })) assert.equal(symbol.attrs[key], value, `${symbol.attrs.id}: ${key}`);
  }
  for (const [, icon, hash] of approved) {
    const symbol = symbols.find(s => s.attrs.id === `d2-${icon}`);
    assert.ok(symbol, icon);
    assert.equal(createHash('sha256').update(symbol.body).digest('hex'), hash, `${icon}: approved geometry`);
  }
});

test('ICN1: every authored rare item resolves through the Sổ catalog, with all 13 gaps closed', () => {
  assert.deepEqual(art.iconGaps, []);
  const entries = read('content/v2/so/do_hiem.json').entries;
  assert.equal(entries.length, 30);
  const ids = new Set(symbols.map(s => s.attrs.id));
  const catalog = buildSoCatalog({
    index: read('content/v2/so_index.json'), rows16: read('content/v2/so16/rows.json'),
    overlay: read('content/v2/so16/overlay.json'),
    missions: read('content/v2/so16/missions_src.json'), kites: read('content/v2/so16/kites_extra.json'),
    art: {...art, layout: read('content/v2/so16/layout.json'),
      frames: read('content/v2/so16/frames.json'), rewards: read('content/v2/so16/rewards.json')}
  });
  assert.equal(catalog.rows?.length, 362, catalog.code);
  const rareRows = art.rows.filter(row => row.page === 'rare' && row.art.icon);
  assert.deepEqual(rareRows.map(row => row.soId).sort(), entries.map(row => `so.rare.${row.id}`).sort());
  for (const entry of entries) {
    const id = `so.rare.${entry.id}`;
    const source = art.rows.find(row => row.soId === id);
    const row = catalog.byId[id];
    assert.ok(source && row, id);
    // js/v2/so_view.js renders art.icon as d2-icons.svg#d2-<name>.
    assert.ok(ids.has(`d2-${row.art.icon}`), `${id}: ${row.art.icon}`);
    assert.notEqual(row.art.iconMatch, 'gap', id);
    assert.equal(Object.hasOwn(source, 'fallbackIcon'), false, id);
    assert.equal(Object.hasOwn(row, 'fallbackIcon'), false, id);
  }
  for (const [entryId, icon] of approved) {
    const row = catalog.byId[`so.rare.${entryId}`];
    assert.equal(row.art.icon, icon, entryId);
    assert.equal(row.art.iconMatch, 'exact', entryId);
  }
  // The ten legacy flower pickups use their existing D6 plates, not item glyphs.
  const flowers = catalog.rows.filter(row => row.legacySource === 'flowers');
  assert.equal(flowers.length, 10);
  for (const row of flowers) assert.equal(row.art.plateId, 'hoa_phuong', row.id);
});

test('ICN1: the whole game sprite passes the existing vector element whitelist', () => {
  const allowed = new Set(['svg', 'symbol', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
  for (const [, tag] of sprite.matchAll(/<\/?([\w-]+)/g)) assert.ok(allowed.has(tag), tag);
  assert.doesNotMatch(sprite, /<(?:text|tspan|image|script|foreignObject|style)\b|\bon\w+\s*=|(?:href|url)\s*=|url\s*\(|<!DOCTYPE|<!ENTITY/i);
  assert.doesNotMatch(sprite, /#[\da-f]{3,8}\b|var\(/i);
});
