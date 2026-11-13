// Full regeneration in an isolated tree: never overwrite the checked-in mapdata
// (even on failure), and never count a partial input set as a reproducible build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const inputs = [
  'osm_coast.json', 'osm_rivers.json', 'osm_roads_dt.json', 'osm_alleys.json',
  'osm_roads_region.json', 'osm_buildings.json', 'osm_lm_geom.json',
  'osm_school_geom.json', 'osm_lm2_geom.json', 'osm_lm3_geom.json',
  'osm_trees.json', 'osm_parks.json', 'osm_water_dt.json', 'osm_rail.json',
  'ov_buildings.csv',
].map(name => `tools/${name}`);
// Copy the actual generator and its local dependencies, not a reimplementation.
// Missing tracked code/data is an error; only absent external inputs may skip.
const pipeline = [
  'tools/data/osm_water_supp.json',
  'tools/process_osm.mjs', 'tools/site_publication.mjs', 'tools/street_fit.mjs', 'tools/bgeom.mjs',
  'tools/debugmask.mjs', 'tools/pano_loop/list_full_551.json',
  'js/traffic_rules.js', 'js/xsection.js', 'js/landmark_polys.js',
];
const sha256 = data => createHash('sha256').update(data).digest('hex');

test('process_osm reproduces js/mapdata.js byte for byte', { timeout: 600_000 }, t => {
  const missing = inputs.filter(file => !existsSync(join(root, file)));
  if (missing.length) {
    t.skip(`Missing OSM/Overture inputs: ${missing.join(', ')}. Copy the complete reference input set into tools/ (gitignored) to run regeneration.`);
    return;
  }
  // The generator writes LF. A Windows checkout with core.autocrlf=true (and no
  // .gitattributes rule, or a worktree checked out before the rule) holds CRLF;
  // compare against the LF content git stores, not the checkout's line endings.
  const expected = Buffer.from(readFileSync(join(root, 'js/mapdata.js'), 'latin1').replace(/\r\n/g, '\n'), 'latin1');
  const scratch = mkdtempSync(join(tmpdir(), 'hp-mapdata-repro-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  for (const file of [...pipeline, ...inputs]) {
    const target = join(scratch, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, file), target);
  }
  // Same invocation as KNOWLEDGE §7; no --traffic-only or existing output to reuse.
  const run = spawnSync(process.execPath, ['process_osm.mjs'], {
    cwd: join(scratch, 'tools'), encoding: 'utf8', timeout: 540_000,
    maxBuffer: 4 * 1024 * 1024, windowsHide: true,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, `Generator failed (signal ${run.signal}):\n${run.stdout}\n${run.stderr}`);
  const actual = readFileSync(join(scratch, 'js/mapdata.js'));
  let offset = 0;
  while (offset < Math.min(expected.length, actual.length) && expected[offset] === actual[offset]) offset++;
  assert.ok(actual.equals(expected),
    `Regenerated mapdata differs at byte ${offset}; expected ${expected.length} bytes SHA-256 ${sha256(expected)}, got ${actual.length} bytes SHA-256 ${sha256(actual)}. Check generator, source inputs and JSON key order; do not hand-edit mapdata.`);
});
