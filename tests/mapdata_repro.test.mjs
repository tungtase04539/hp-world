import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROADS_DT } from '../js/mapdata.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const inputs = [
  'osm_alleys.json', 'osm_buildings.json', 'osm_coast.json', 'osm_lm2_geom.json',
  'osm_lm3_geom.json', 'osm_lm_geom.json', 'osm_parks.json', 'osm_rail.json',
  'osm_rivers.json', 'osm_roads_dt.json', 'osm_roads_region.json',
  'osm_school_geom.json', 'osm_trees.json', 'osm_water_dt.json', 'ov_buildings.csv',
].map((name) => `tools/${name}`);
const sources = [
  'tools/process_osm.mjs', 'tools/street_fit.mjs', 'tools/bgeom.mjs',
  'tools/debugmask.mjs', 'tools/pano_loop/list_full_551.json',
  'js/traffic_rules.js', 'js/xsection.js', 'js/landmark_polys.js',
];

test('reviewed hospital road widths remain unchanged', () => {
  const approved = [
    { id: 174415363, w: 9, sw: 2.9 },
    { id: 242306171, w: 12.1, sw: 5.5 },
    { id: 399882621, w: 13.4, sw: 6.5 },
  ];
  for (const expected of approved) {
    const roads = ROADS_DT.filter((road) => road.id === expected.id);
    assert.equal(roads.length, 1, `expected one road for way ${expected.id}`);
    assert.deepEqual({ id: roads[0].id, w: roads[0].w, sw: roads[0].sw }, expected);
  }
});

test('full OSM generation reproduces mapdata byte for byte', { timeout: 240000 }, (context) => {
  const missing = inputs.filter((input) => !existsSync(join(root, input)));
  if (missing.length) {
    context.skip(`missing OSM/Overture inputs: ${missing.join(', ')}`);
    return;
  }

  const sandbox = mkdtempSync(join(tmpdir(), 'hp-mapdata-repro-'));
  context.after(() => rmSync(sandbox, { recursive: true, force: true }));
  for (const file of [...sources, ...inputs]) {
    const target = join(sandbox, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, file), target);
  }

  const result = spawnSync(process.execPath, ['process_osm.mjs'], {
    cwd: join(sandbox, 'tools'), encoding: 'utf8', timeout: 180000, maxBuffer: 4 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `generator failed:\n${result.stdout}\n${result.stderr}`);

  const expected = readFileSync(join(root, 'js/mapdata.js'));
  const actual = readFileSync(join(sandbox, 'js/mapdata.js'));
  if (!actual.equals(expected)) {
    let offset = 0;
    while (offset < Math.min(expected.length, actual.length) && expected[offset] === actual[offset]) offset++;
    const excerpt = (bytes) => bytes.subarray(Math.max(0, offset - 40), offset + 80).toString('utf8');
    assert.fail(`mapdata differs at byte ${offset} (committed ${expected.length}, generated ${actual.length} bytes)\n` +
      `committed: ${excerpt(expected)}\ngenerated: ${excerpt(actual)}`);
  }
});
