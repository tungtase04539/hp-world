import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { hostPorts, census } from './ports.mjs';
import { assertCraneLayout } from '../../../tools/qa/g3c_shots.mjs';

const config = JSON.parse(fs.readFileSync(process.env.NX21_READ_OVERLAY, 'utf8'));
const read = file => config.files[file] ?? fs.readFileSync(path.join(config.root, file), 'utf8').replace(/\r\n/g, '\n');
const load = file => import(pathToFileURL(path.join(config.root, file)).href);
const delay = globalThis.setTimeout;
let phase = null;
const operations = [];
globalThis.__nx21Touch = operation => {
  if (phase) operations.push({ phase, operation, caller: new Error().stack.split('\n').slice(2, 5).join('\n') });
};
const e = hostPorts({ touch: globalThis.__nx21Touch });
Object.assign(globalThis, { document: e.doc, window: e.win, location: { search: '?v2=0', hostname: 'localhost' },
  __nx21Host: e, __hp: e, game: e, registerPhoneApp: (...args) => globalThis.__nx21Touch('registration.registerPhoneApp', args) });
e.win.document = e.doc;
for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame']) globalThis[name] = () => { globalThis.__nx21Touch(name); return 0; };
globalThis.fetch = () => { globalThis.__nx21Touch('fetch'); return Promise.reject(Error('NX21 unexpected fetch')); };
const settle = () => new Promise(resolve => delay(resolve, 30));
const noEffects = contract => assert.deepEqual(operations, [], `${contract}: ${JSON.stringify(operations)}`);
const stage = (name, fn) => {
  try { return fn(); } catch (error) { throw Error(`${name}: ${error.message}`, { cause: error }); }
};
const frozen = (value, at = 'PORT_DESIGN') => {
  if (!value || typeof value !== 'object') return;
  assert.ok(Object.isFrozen(value), `NX21_DESIGN_FROZEN: ${at}`);
  for (const [key, child] of Object.entries(value)) frozen(child, at + '/' + key);
};

async function main() {
  phase = 'js/v2/registry.js import';
  const registry = await load('js/v2/registry.js'); await settle(); noEffects('NX21_REGISTRY_IMPORT');
  // OFF fixtures keep the kill switch explicit when the release default flips.
  for (const search of ['?v2=0', '?v2=0&qa=1', '?v2=0&v2=1']) {
    const game = { ...e, v2: { search, buildFlag: false } };
    // All three context guards are satisfied. Only the flag can prevent boot.
    assert.equal(game.scene.isScene, true); assert.equal(game.camera.isCamera, true); assert.ok(game.renderer);
    phase = 'registry flag off ' + JSON.stringify(search);
    assert.equal(registry.isV2Enabled(game.v2), false, 'NX21_REGISTRY_OFF: flag decision');
    const local = registry.createV2Registry().init(game);
    assert.equal(local.enabled(), false); assert.deepEqual(local.features(), []);
    registry.init(game); await settle(); noEffects('NX21_REGISTRY_OFF');
    assert.deepEqual(await registry.whenV2Ready(game), { enabled: false }, 'NX21_REGISTRY_OFF: readiness');
  }

  const modules = new Map();
  for (const file of config.producers) {
    phase = file + ' import';
    try { modules.set(file, await load(file)); }
    catch (error) { throw Error(`NX21_PRODUCER_IMPORT: ${file}: ${error.message}`, { cause: error }); }
    await settle(); noEffects('NX21_EAGER_IMPORT');
  }
  phase = null;
  const { PORT_DESIGN: design } = await load('js/shared/v2/jobs/port/design.js');
  const { createPortFrame } = modules.get('js/jobs4/port/frame.js');
  const { createPortProps } = modules.get('js/jobs4/port/props.js');
  const { createCraneProps } = modules.get('js/jobs4/port/crane_props.js');
  const { mountCrane } = modules.get('js/jobs4/port/crane.js');
  const { cranePlugin } = await load('js/shared/v2/jobs/port/crane.js');
  const { createCraneState } = await load('js/shared/v2/jobs/port/crane_physics.js');
  const THREE = await import('three');
  stage('NX21_DESIGN', () => {
    assert.equal(design.version, 1, 'PORT_DESIGN.version'); frozen(design);
    const fixture = read('content/v2/jobs_port.json');
    // Pin the approved data packet, not the ESM/producer implementation bytes.
    assert.equal(createHash('sha256').update(fixture).digest('hex'), 'fd9340227e04009969134380543acec928444b7b3b719d380637a623553ccae7', 'NX21_DESIGN_FIXTURE: approved jobs_port.json');
    assert.deepEqual(design, JSON.parse(fixture), 'NX21_DESIGN_DATA: PORT_DESIGN agrees with the approved packet (including caps/layouts)');
    for (const job of Object.values(design.jobs)) {
      assert.ok(design.frame.cameras[job.camera.default], 'NX21_DESIGN_LAYOUT: ' + job.id + ' camera');
      assert.ok(design.frame.layouts[job.controls.touch.layout], 'NX21_DESIGN_LAYOUT: ' + job.id + ' controls');
      assert.ok(design.budgets.jobs[job.id], 'NX21_DESIGN_CAP: ' + job.id);
    }
  });
  stage('NX21_FRAME_API', () => {
    assert.equal(typeof createPortFrame, 'function'); assert.ok(Object.isFrozen(createPortFrame));
    for (const factory of [createPortProps, createCraneProps, mountCrane]) assert.equal(typeof factory, 'function');
    const before = JSON.stringify(e.counts);
    phase = 'disabled frame';
    const disabled = createPortFrame({ ...e, enabled: false });
    assert.ok(Object.isFrozen(disabled)); assert.equal(disabled.root, null);
    for (const name of ['update', 'resize', 'setEstimate', 'showFeedback', 'dispose']) { assert.equal(typeof disabled[name], 'function', name); disabled[name](); }
    disabled.dispose(); noEffects('NX21_DISABLED_FRAME'); assert.equal(JSON.stringify(e.counts), before);
    const abort = new AbortController(); abort.abort();
    const aborted = createPortFrame({ ...e, enabled: true, signal: abort.signal }); aborted.dispose();
    noEffects('NX21_DISABLED_FRAME'); phase = null;
    assert.throws(() => createPortFrame({ ...e, enabled: true, kit: {} }), /invalid_frame_port/);
    assert.throws(() => createPortFrame({ ...e, enabled: true, clock: {} }), /invalid_frame_port/);
  });
  stage('NX21_FRAME_SLOTS', () => {
    const h = hostPorts(), frame = createPortFrame({ ...h, enabled: true });
    assert.deepEqual(h.counts.widgets, ['ShiftTimer', 'QualityMeter', 'MiniGameFrame']);
    for (const slot of ['header', 'body', 'stage', 'step', 'gauges', 'controls', 'hint', 'feedback'])
      assert.ok(frame.root.querySelector(`[data-port-slot="${slot}"]`), 'missing ' + slot);
    const canvas = h.doc.createElement('canvas'); frame.root.querySelector('[data-port-slot="stage"]').append(canvas);
    frame.update({ title: 'Ca cảng', remainingS: 45, quality: 1.25, gameHour: 21 });
    assert.equal(frame.root.dataset.theme, 'night'); assert.ok(frame.root.find(node => node === canvas));
    for (const [w, hgt, layout] of [[1280, 720, 'pc'], [390, 844, 'port'], [844, 390, 'land']]) {
      h.viewport(w, hgt); frame.resize({ width: w, height: hgt, safeArea: { top: 33 } });
      assert.equal(frame.root.dataset.layout, layout, 'frame layout'); assert.equal(frame.root.style['--pc-port-safe-top'], '33px');
    }
    frame.dispose(); frame.dispose();
    assert.equal(h.counts.releasedInput, 1); assert.equal(h.counts.releasedCamera, 1); assert.equal(h.counts.listeners, 0);
    assert.equal(h.root.children.length, 0); assert.equal(h.doc.head.children.length, 0);
  });

  const jobsTable = JSON.parse(read('content/v2/jobs.json')), profiles = design.budgets.classes.profiles;
  const statsAgree = (props, profile) => {
    const actual = census(props.root), stats = props.stats();
    for (const key of ['calls', 'tris', 'lights']) assert.equal(actual[key], stats[key], `NX21_CAP_CENSUS: ${profile} ${key}`);
    for (const key of ['calls', 'tris', 'texMiB', 'particles', 'lights'])
      assert.ok(Number.isFinite(stats[key]) && stats[key] >= 0 && stats[key] <= design.budgets.classes.outdoor[key][profile], `NX21_CAP: ${profile} ${key}=${stats[key]}`);
    assert.equal(actual.lights, 0, 'no job lights'); assert.ok(Object.isFrozen(stats)); return stats;
  };
  stage('NX21_PROPS_CAP', () => {
    for (const profile of profiles) {
      const props = createPortProps({ profile, design });
      try {
        for (const size of ['c20', 'c40', 'c40hc']) {
          const group = props.container({ size }), mesh = group.getObjectByName('iso-shells'), dims = design.props.iso[size];
          assert.ok(mesh, profile + ' container not cut'); mesh.geometry.computeBoundingBox(); const box = mesh.geometry.boundingBox;
          for (const [axis, bound] of [['x', dims.W], ['y', dims.H], ['z', dims.L]]) assert.ok(Math.abs(box.max[axis] - box.min[axis] - bound) < 1e-6, `NX21_PROPS_BOUNDS: ${size} ${axis}`);
          assert.equal(box.min.y, 0); assert.ok(group.userData.trisPerInstance <= design.props.props[size === 'c20' ? 'container_20' : 'container_40'].tris[profile]);
          const sockets = props.castingSockets(size); frozen(sockets, 'castingSockets'); assert.equal(sockets.bottom.length + sockets.top.length, 8);
          assert.deepEqual(group.getObjectByName('castings-0').children.map(node => node.position.toArray()), [...sockets.bottom, ...sockets.top]);
        }
        props.quay(); statsAgree(props, profile);
        const resources = new Set(); props.root.traverse(node => { if (node.geometry) resources.add(node.geometry); if (node.material) { resources.add(node.material); for (const key of ['map', 'normalMap']) if (node.material[key]) resources.add(node.material[key]); } });
        const disposed = new Map([...resources].map(resource => [resource, 0]));
        for (const resource of resources) resource.addEventListener('dispose', () => disposed.set(resource, disposed.get(resource) + 1));
        props.dispose(); props.dispose(); assert.ok([...disposed.values()].every(n => n === 1), 'owned resources released once');
      } finally { props.dispose(); }
      const limited = createPortProps({ profile, remainingBudget: { calls: 0, tris: 0, texMiB: 0 } });
      assert.equal(limited.container().userData.cut, 'scene_budget', 'NX21_CAP: remaining allowance'); assert.equal(census(limited.root).calls, 0); limited.dispose();
    }
  });
  stage('NX21_CRANE_PROPS', () => {
    for (const profile of profiles) for (const rank of ['hoc_viec', 'tho_ca']) {
      const task = cranePlugin.makeTask(17, rank, { jobsTable, design }), props = createCraneProps({ task, profile, design, canvasFactory: () => null });
      try {
        const stats = statsAgree(props, profile);
        for (const row of stats.props) {
          assert.ok(row.tris <= design.props.props[row.id].tris[profile], `NX21_CAP: ${profile} ${row.id} triangles`);
          assert.ok(row.calls <= design.props.props[row.id].calls, `NX21_CAP: ${profile} ${row.id} calls`);
        }
        const state = createCraneState(task); props.update(state); assert.equal(props.root.getObjectByName('crane-spreader').position.y, state.y);
        const frame = props.root.getObjectByName('crane-frame'); assert.ok(frame, 'NX21_CRANE_BOUNDS: frame not cut'); frame.geometry.computeBoundingBox();
        const box = frame.geometry.boundingBox, dims = design.props.props[task.crane.kind].dims, rtg = task.crane.kind === 'rtg_trainer';
        assert.ok(box.min.x >= (rtg ? -dims.spanM / 2 - 3 : -dims.backreachM - 2), 'NX21_CRANE_BOUNDS: west');
        assert.ok(box.max.x <= (rtg ? dims.spanM / 2 + 3 : dims.railGaugeM + dims.outreachM + 2), 'NX21_CRANE_BOUNDS: east');
        assert.ok(box.min.y >= 0 && box.max.y <= (rtg ? dims.overallHeightM + 2 : dims.apexM + 2), 'NX21_CRANE_BOUNDS: height');
        assert.ok(Math.max(Math.abs(box.min.z), Math.abs(box.max.z)) <= (rtg ? dims.travelLengthM : dims.sillLengthM) / 2 + 2, 'NX21_CRANE_BOUNDS: depth');
        const sockets = props.castingSockets(task.orders[0].size);
        for (let i = 0; i < 4; i++) assert.deepEqual(props.root.getObjectByName('crane-pin-' + (i + 1)).position.toArray(), sockets.top[i].map((v, j) => j === 1 ? 0 : v));
        if (profile === 'T0') assert.equal(props.root.getObjectByName('crane-ropes'), undefined);
      } finally { props.dispose(); props.dispose(); assert.equal(props.root.children.length, 0); }
    }
  });
  stage('NX21_CRANE_LAYOUT', () => {
    for (const [w, hgt] of [[390, 844], [844, 390], [1280, 720]]) {
      const h = hostPorts({ width: w, height: hgt }), task = cranePlugin.makeTask(17, 'hoc_viec', { jobsTable, design });
      const mounted = mountCrane({ ...h, enabled: true, task, canvasFactory: () => null });
      try {
        mounted.resize({ width: w, height: hgt }); mounted.update({ nowMs: 300 });
        const root = mounted.root, slot = name => root.querySelector(`[data-port-slot="${name}"]`), node = id => root.querySelector(`[data-crane="${id}"]`);
        const rect = el => ({ ...el.getBoundingClientRect(), visible: !el.hidden, blocked: el.dataset.layoutBlocked === 'true' });
        const state = mounted.snapshot().state, order = task.orders[0], box = state.boxes[0], d = task.rules.iso[order.size], bounds = slot('stage').getBoundingClientRect(), points = [];
        for (const x of [-d.W / 2, d.W / 2]) for (const y of [0, d.H]) for (const z of [-d.L / 2, d.L / 2]) {
          const p = h.camera.project([box.position[0] + x, box.position[1] + y, box.position[2] + z]); points.push({ x: bounds.left + p.x * bounds.width, y: bounds.top + p.y * bounds.height });
        }
        assertCraneLayout({ stage: rect(slot('stage')), gauges: rect(slot('gauges')), controls: rect(slot('controls')), hint: rect(slot('hint')),
          finish: rect(node('finish')), offset: rect(node('offset')), predictor: rect(node('predictor')),
          brackets: root.querySelectorAll('[data-crane="corner"]').map(rect),
          box: { left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)), top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)) } }, `${w}x${hgt} host rectangles`);
      } finally { mounted.dispose(); mounted.dispose(); }
      assert.equal(h.counts.listeners, 0); assert.equal(h.counts.releasedInput, 1); assert.equal(h.counts.releasedCamera, 1); assert.equal(h.scene.children.length, 0);
    }
  });
  // Positive control: this same valid context DOES enter boot when enabled.
  operations.length = 0; phase = 'registry enabled control';
  const enabledGame = { ...e, v2: { search: '?v2=1' } }; registry.init(enabledGame);
  assert.equal((await registry.whenV2Ready(enabledGame)).enabled, true);
  assert.deepEqual(operations.map(row => row.operation), ['integration/boot.js import', 'integration/boot.js startI1Client'], 'NX21_REGISTRY_CONTROL');
  phase = null;
  return { ok: true, importedProducers: config.producers.length, importEffects: 0, profiles: profiles.length, layouts: 3, registryOffCases: 3, registryEnabledControl: true };
}

try { console.log(JSON.stringify(await main())); }
catch (error) { console.error(error.stack); process.exitCode = 1; }
