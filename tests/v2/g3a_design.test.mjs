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
  // Only the reviewed NX128 additions may differ from the immutable source pointers.
  const addedEnPointers = Object.freeze([
    "/jobs/boc_xep/loop/0/en",
    "/jobs/boc_xep/loop/1/en",
    "/jobs/boc_xep/loop/2/en",
    "/jobs/boc_xep/loop/3/en",
    "/jobs/boc_xep/loop/4/en",
    "/jobs/boc_xep/loop/5/en",
    "/jobs/lai_cau/loop/0/en",
    "/jobs/lai_cau/loop/1/en",
    "/jobs/lai_cau/loop/2/en",
    "/jobs/lai_cau/loop/3/en",
    "/jobs/lai_cau/loop/4/en",
    "/jobs/lai_cau/loop/5/en",
    "/jobs/hoa_tieu/loop/0/en",
    "/jobs/hoa_tieu/loop/1/en",
    "/jobs/hoa_tieu/loop/2/en",
    "/jobs/hoa_tieu/loop/3/en",
    "/jobs/hoa_tieu/loop/4/en",
    "/jobs/hoa_tieu/loop/5/en",
    "/jobs/tho_han/loop/0/en",
    "/jobs/tho_han/loop/1/en",
    "/jobs/tho_han/loop/2/en",
    "/jobs/tho_han/loop/3/en",
    "/jobs/tho_han/loop/4/en",
    "/jobs/tho_han/loop/5/en",
    "/jobs/xe_tai/loop/0/en",
    "/jobs/xe_tai/loop/1/en",
    "/jobs/xe_tai/loop/2/en",
    "/jobs/xe_tai/loop/3/en",
    "/jobs/xe_tai/loop/4/en",
    "/groupTasks/ca_tau/en",
    "/groupTasks/tug_push/en",
    "/groupTasks/weld_pair/en",
    "/props/props/sts_crane/en",
    "/props/props/rtg_trainer/en",
    "/props/props/spreader/en",
    "/props/props/container_20/en",
    "/props/props/container_40/en",
    "/props/props/container_stack/en",
    "/props/props/truck_chassis_slot/en",
    "/props/props/ship_cell_guides/en",
    "/props/props/windsock/en",
    "/props/props/quay/en",
    "/props/props/bollards/en",
    "/props/props/quay_fenders/en",
    "/props/props/pilot_boat/en",
    "/props/props/cargo_ship_60/en",
    "/props/props/cargo_ship_98/en",
    "/props/props/feeder_120/en",
    "/props/props/tug_24/en",
    "/props/props/buoy_port/en",
    "/props/props/buoy_stbd/en",
    "/props/props/buoy_cardinal_n/en",
    "/props/props/pilot_ladder/en",
    "/props/props/weld_rig/en",
    "/props/props/pallet_1210/en",
    "/props/props/sack_25/en",
    "/props/props/sack_50/en",
    "/props/props/carton_s/en",
    "/props/props/carton_m/en",
    "/props/props/crate_wood/en",
    "/props/props/bale_cloth/en",
    "/props/props/chock_wood/en",
    "/props/props/strap_ratchet/en",
    "/props/props/hand_truck/en",
    "/props/props/cargo_pile/en",
    "/props/props/forklift_15/en",
    "/props/props/pallet_rack/en",
    "/props/props/yard_marks/en",
    "/props/props/gate_booth/en",
    "/props/props/gate_barrier/en",
    "/props/props/container_code_panel/en",
    "/props/props/seal_tag/en",
  ]);
  assert.ok(addedEnPointers.every(ptr => typeof pointer(PORT_DESIGN, ptr) === 'string' && pointer(PORT_DESIGN, ptr).trim()), 'all NX128 EN additions must exist and be non-empty');
  const generatedSource = structuredClone(PORT_DESIGN);
  for (const ptr of addedEnPointers) delete pointer(generatedSource, ptr.slice(0, -3)).en;
  for (const [dest, src] of Object.entries(PORT_DESIGN.source.pointers))
    assert.deepEqual(pointer(generatedSource, dest), pointer(sources[src.file], src.pointer), dest);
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
