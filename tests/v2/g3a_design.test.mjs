import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { envSkip, pathHas } from '../helpers/env_gate.mjs';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { generateDesign } from '../../tools/v2/gen_g3_design.mjs';

const root = new URL('../../', import.meta.url), sha = x => createHash('sha256').update(x).digest('hex');
const input = process.env.G3A_DESIGN_INPUT || '/work/attach/G3a-in/design';
const skip = envSkip('G3a source packet', { missing: pathHas(input) ? [] : ['G3A_DESIGN_INPUT'], owner: 'G3a/I1', hint: 'point G3A_DESIGN_INPUT at the supplied design directory' });
const json = fs.readFileSync(new URL('content/v2/jobs_port.json', root), 'utf8');
const pointer = (obj, ptr) => ptr ? ptr.slice(1).split('/').reduce((o, k) => o[k.replace(/~1/g, '/').replace(/~0/g, '~')], obj) : obj;
function frozenTree(obj) { if (obj && typeof obj === 'object') { assert.ok(Object.isFrozen(obj)); for (const v of Object.values(obj)) frozenTree(v); } }

test('G3a design JSON/ESM schema, frozen source, narrow jobs and vehicle geometry ownership', () => {
  assert.deepEqual(PORT_DESIGN, JSON.parse(json)); frozenTree(PORT_DESIGN);
  assert.deepEqual(Object.keys(PORT_DESIGN), ['version', 'source', 'ownerDefaults', 'frame', 'jobs', 'groupTasks', 'props', 'vehicles', 'materials', 'lamps', 'palettes', 'budgets', 'tuning']);
  assert.deepEqual(Object.keys(PORT_DESIGN.jobs), ['boc_xep', 'lai_cau', 'hoa_tieu', 'tho_han', 'xe_tai']);
  assert.deepEqual(Object.keys(PORT_DESIGN.groupTasks), ['ca_tau', 'tug_push', 'weld_pair']);
  assert.ok(!PORT_DESIGN.props.props.river_boat_ghe);
  assert.ok(!PORT_DESIGN.frame.cameras['cam.fish_rod']);
  for (const v of Object.values(PORT_DESIGN.vehicles.vehicles)) assert.ok(!v.parts);
  for (const id of ['c20', 'c40']) {
    const d = PORT_DESIGN.props.iso[id], v = PORT_DESIGN.vehicles.vehicles[id === 'c20' ? 'container_20' : 'container_40'];
    assert.deepEqual([d.L, d.W, d.H], [v.dims.L, v.dims.W, v.dims.H]);
  }
  for (const j of Object.values(PORT_DESIGN.jobs)) {
    assert.ok(PORT_DESIGN.frame.cameras[j.camera.default]);
    assert.ok(PORT_DESIGN.frame.layouts[j.controls.touch.layout]);
    assert.ok(PORT_DESIGN.budgets.jobs[j.id]);
    for (const b of j.beats) assert.ok(PORT_DESIGN.tuning.beats[j.id][b.id]);
  }
  for (const id of PORT_DESIGN.props.container.palette.map(([id]) => id)) assert.ok(PORT_DESIGN.props.colours[id]);
  for (const [id, bands] of Object.entries(PORT_DESIGN.tuning.beats)) for (const b of Object.values(bands)) {
    assert.ok(Number.isFinite(b.weight) && b.weight >= 0, id); assert.ok(b.source.file && b.source.pointer);
  }
  assert.equal(PORT_DESIGN.ownerDefaults.containerTruckPlayerFuelPerKm, 0);
  assert.equal(PORT_DESIGN.ownerDefaults.caTauRounds * PORT_DESIGN.ownerDefaults.containersPerRound, 12);
  assert.equal(PORT_DESIGN.ownerDefaults.portSteelVesselBowEyes, false);
});

test('G3a source SHA256 and every retained JSON pointer agree with immutable supplied slices', { skip }, () => {
  const sources = {};
  for (const [file, proof] of Object.entries(PORT_DESIGN.source.files)) {
    const raw = fs.readFileSync(path.join(input, file)); assert.equal(sha(raw), proof.sha256, file);
    assert.match(proof.sourceSha256, /^[a-f0-9]{64}$/); sources[file] = JSON.parse(raw);
  }
  for (const [dest, src] of Object.entries(PORT_DESIGN.source.pointers))
    assert.deepEqual(pointer(PORT_DESIGN, dest), pointer(sources[src.file], src.pointer), dest);
  assert.equal(PORT_DESIGN.props.props.truck_chassis_slot.note.includes('1.39'), true);
});

test('G3a two generations are byte identical, check mode writes neither generated file', { skip }, () => {
  const a = generateDesign(input), b = generateDesign(input);
  assert.equal(a.json, b.json); assert.equal(a.module, b.module);
  assert.equal(a.json, json); assert.equal(a.module, fs.readFileSync(new URL('js/shared/v2/jobs/port/design.js', root), 'utf8'));
  const paths = ['content/v2/jobs_port.json', 'js/shared/v2/jobs/port/design.js'].map(p => new URL(p, root));
  const before = paths.map(p => [fs.statSync(p).mtimeMs, sha(fs.readFileSync(p))]);
  const result = spawnSync(process.execPath, ['tools/v2/gen_g3_design.mjs', '--input', input, '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.deepEqual(paths.map(p => [fs.statSync(p).mtimeMs, sha(fs.readFileSync(p))]), before);
});
