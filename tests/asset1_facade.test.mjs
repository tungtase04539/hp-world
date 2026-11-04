import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./net/register.mjs');
const THREE = await import('three');
const {guardCellPalette} = await import('../js/cellfacade.js');
const {rgbToLab, deltaE2000} = await import('../tools/npc4_lite_rebuild.mjs');
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/asset1_facade_colours.json', import.meta.url)));
const render = (hex, size = [12, 10, 8], material) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material || new THREE.MeshLambertMaterial({color: hex}));
  guardCellPalette([{o: mesh}], THREE); mesh.geometry.dispose(); return mesh.material;
};
const hsl = color => color.getHSL({}, THREE.SRGBColorSpace);

test('248 A5 facade sources retain at least 1.5x base perceptual clusters and six hue bins', t => {
  assert.equal(fixture.colours.length, 248);
  const colors = fixture.colours.map(row => render(row.hex, row.size).color);
  const hexes = [...new Set(colors.map(c => c.getHexString()))].sort(), clusters = [];
  for (const hex of hexes) {
    const lab = rgbToLab(...hex.match(/../g).map(v => parseInt(v, 16)));
    if (clusters.every(c => deltaE2000(c, lab) >= 8)) clusters.push(lab);
  }
  const bins = new Set(colors.map(hsl).filter(c => c.s >= .1).map(c => Math.floor(c.h * 12)));
  t.diagnostic(JSON.stringify({distinct: hexes.length, clusters: clusters.length, hueBins: bins.size, base: fixture.base}));
  assert.ok(clusters.length >= Math.max(12, 1.5 * fixture.base.clusters)); assert.ok(bins.size >= 6);
});
test('brand wall caps, glass branch and source-material sharing survive palette mapping', () => {
  for (const hex of ['#003bff', '#00a848', '#b10ad8', '#d10924']) {
    const source = hsl(new THREE.Color(hex)), result = hsl(render(hex).color);
    const cool = source.h * 360 > 65 && source.h * 360 < 330;
    assert.ok(result.s <= (cool ? .22 : .4) + 1e-5, hex);
    if (cool) assert.ok(result.l >= .58 - 1e-5, hex);
  }
  const glass = render('#33475a'); assert.ok(glass.userData.cellGlass);
  const shared = new THREE.MeshLambertMaterial({color: '#754530'});
  const one = render(null, undefined, shared), two = render(null, undefined, shared); assert.equal(one, two);
  const detail = new THREE.MeshLambertMaterial({color: '#754530'}); assert.equal(render(null, [1, 1, 1], detail), detail);
  for (const row of fixture.colours) assert.equal(render(row.hex).color.getHex(), render(row.hex).color.getHex());
});
test('opaque wall lightness order follows source lightness, apart from mandatory cool lift', () => {
  const rows = fixture.colours.map(r => ({source: hsl(new THREE.Color(r.hex)), material: render(r.hex)}))
    .filter(r => !r.material.userData.cellGlass && !(r.source.h * 360 > 65 && r.source.h * 360 < 330 && r.source.s > .45))
    .sort((a, b) => a.source.l - b.source.l);
  for (let i = 1; i < rows.length; i++) assert.ok(hsl(rows[i].material.color).l + 1e-5 >= hsl(rows[i - 1].material.color).l);
});
