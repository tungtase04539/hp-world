import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';
register('../cityx_node_loader.mjs', import.meta.url);
import {cityxBudget, cityxLodRecords, cityxTileCost} from '../../js/cityx_policy.js';
const {createCityxPropAssets, cityxPropCost} = await import('../../js/cityx_materials.js');
export function measureCityxBudget() {
  const dir = new URL('../../content/cityx/', import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', dir))), assets = createCityxPropAssets();
  const budget = cityxBudget(0), rows = [], pairs = [];
  try {
    for (const tile of manifest.tiles.filter(t => ['4,2', '5,5'].includes(t.key))) {
      const packed = fs.readFileSync(new URL(tile.file, dir));
      assert.equal(createHash('sha256').update(packed).digest('hex'), tile.sha256);
      const payload = JSON.parse(gunzipSync(packed));
      const oldRecords = cityxLodRecords(payload.props, 0), records = cityxLodRecords(payload.props, 0, tile);
      const oldCost = cityxPropCost(oldRecords, assets.geometries), cost = cityxPropCost(records, assets.geometries);
      const measured = Object.fromEntries(['triangles', 'bytes', 'calls'].map(k => [k, tile.tierCosts[0][k] - oldCost[k] + cost[k]]));
      assert.deepEqual(measured, cityxTileCost(tile, 0), 'selector estimate equals runtime buffers and instance counts');
      assert.ok(measured.bytes < tile.tierCosts[0].bytes);
      assert.deepEqual(cityxTileCost({...tile, sha256: 'changed-payload'}, 0), tile.tierCosts[0], 'stale overrides fail closed');
      for (const tier of [1, 2, 3]) {
        assert.deepEqual(cityxLodRecords(payload.props, tier, tile), cityxLodRecords(payload.props, tier));
        assert.deepEqual(cityxTileCost(tile, tier), tile.tierCosts[tier]);
      }
      rows.push({key: tile.key, sha256: tile.sha256, before: tile.tierCosts[0], after: measured,
        beforeCounts: [0, 1, 2].map(k => oldRecords.filter(p => p[2] === k).length),
        afterCounts: [0, 1, 2].map(k => records.filter(p => p[2] === k).length)});
      for (const neighbour of manifest.tiles.filter(t => t.key !== tile.key && Math.abs(t.x - tile.x) <= 1 && Math.abs(t.z - tile.z) <= 1)) {
        const before = {}, after = {};
        for (const k of ['triangles', 'bytes', 'calls']) {
          before[k] = tile.tierCosts[0][k] + neighbour.tierCosts[0][k];
          after[k] = cityxTileCost(tile, 0)[k] + cityxTileCost(neighbour, 0)[k];
          assert.ok(after[k] <= budget[k], `${tile.key} + ${neighbour.key}: ${k}`);
        }
        pairs.push({keys: [tile.key, neighbour.key], cardinal: Math.abs(tile.x - neighbour.x) + Math.abs(tile.z - neighbour.z) === 1, before, after});
      }
    }
    return {budget, rows, pairs, alternativeTriangleBudget: Math.ceil(Math.max(...pairs.map(p => p.before.triangles)) / 10000) * 10000};
  } finally { assets.dispose(); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--out'), out = index >= 0 ? process.argv[index + 1] : null;
  if (!out || out.startsWith('--')) throw Error('Required argument: --out');
  const evidence = measureCityxBudget();
  fs.writeFileSync(out, JSON.stringify(evidence, null, 2) + '\n'); console.log(JSON.stringify(evidence.rows));
}
