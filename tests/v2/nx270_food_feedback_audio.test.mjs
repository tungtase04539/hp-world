import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createFoodPresentation} from '../../js/jobs4/food/presentation.js';
import {normalizeFoodState} from '../../js/jobs4/food/hud.js';
import {foodEnvironment} from './fixtures/nx270/environment.mjs';
import {FakeAudioContext, contexts, sources, settle, turnsUntil} from './fixtures/nx270/audio.mjs';

const look = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json', import.meta.url)));
const model = (overrides = {}) => ({jobId:'banh_da_cua', stationId:'noi_rieu', orderId:'o1', cueId:'c1', stageId:'noi_tang',
  quality:1.12, remainingMs:61000, gauges:[], controls:[{id:'work', kind:'work', label:'Giữ để vớt', enabled:true}],
  accessibility:{leftHanded:false, tapToHold:false, reducedMotion:true}, detail:{noi_rieu:{state:'cooking'}}, ...overrides});
const payload = beat => ({word:beat.word, shape:beat.shape, sfx:beat.sfx, hapticMs:[...beat.hapticMs]});
const cameraState = camera => ({position:camera.position.toArray(), quaternion:camera.quaternion.toArray(), fov:camera.fov,
  aspect:camera.aspect, view:camera.view ? {...camera.view} : null, zoom:camera.zoom, up:camera.up.toArray()});
function mount(t, extra = {}) {
  const e = foodEnvironment(), p = createFoodPresentation({...e, look, profile:'T1', ...extra});
  assert.equal(p.ok, true, 'real presentation setup must succeed');
  t.after(() => { p.dispose(); e.cleanup(); assert.equal(e.counts.listeners, 0); assert.equal(e.root.children.length, 0); });
  return {...e, p};
}
async function audioEnvironment(t) {
  const e = foodEnvironment(), originals = new Map(['document', 'AudioContext'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  globalThis.document = e.doc; globalThis.AudioContext = FakeAudioContext;
  const audio = await import('../../js/audio.js'), sound = await import('../../js/audio/job_sfx.js');
  const settings = audio.audioSettings(); audio.audioSettings({muted:false, master:.8, sfx:.6});
  t.after(() => {
    audio.audioSettings(settings); e.cleanup();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
    }
  });
  return {audio, sound};
}

test('NX270 failing-first: real food feedback starts the default procedural recipe without supplied feedback/sfx', async t => {
  const {sound} = await audioEnvironment(t), control = sound.createJobSfx();
  t.after(() => { control.stopAll(); settle(); });
  const start = sources().length; control.play('sfx-mg-perfect');
  assert.ok(sources().length > start, 'positive control must start the existing recipe');
  assert.ok(sources().slice(start).every(source => source.starts.length === 1), 'positive control must start every source');
  control.stopAll(); settle();
  const {p} = mount(t), before = sources().length;
  p.setState(model({feedback:{kind:'perfect', id:'beat-1'}}));
  assert.deepEqual(p.state.feedback, {kind:'perfect', id:'beat-1'}, 'HUD must accept the feedback before checking sound');
  await turnsUntil(() => sources().length > before, 'real food perfect feedback must start additional audio sources');
  assert.equal(sources().length - before, sound.JOB_SFX_RECIPES['sfx-mg-perfect'].voices.length);
  const played = sources().slice(before);
  assert.ok(played.every(source => source.starts.length === 1), 'real feedback must start every additional source');
  for (let i = 0; i < 5; i++) { p.setState(model({feedback:{kind:'perfect', id:'beat-1'}})); p.update(1000 + i); }
  assert.equal(sources().length, before + played.length);
  p.dispose(); p.dispose(); settle();
  assert.ok(played.every(source => source.ended && source.disconnected), 'mount disposal stops and disconnects its sources');
});

test('NX270 every existing food beat resolves and the real HUD forwards its unchanged observer payload', async t => {
  const {sound} = await audioEnvironment(t), {catalog} = await import('../../js/audio_catalog.js');
  const calls = [], observed = [], sfx = {play(id) { assert.equal(this, sfx); calls.push(id); }, stopAll() { calls.push('stopAll'); }};
  const {p} = mount(t, {sfx, feedback:value => observed.push(value)}), before = sources().length;
  const ids = Object.values(look.frame.feedback.beats).map(beat => beat.sfx).filter(Boolean);
  assert.deepEqual(ids, ['sfx-mg-perfect', 'sfx-mg-good', 'sfx-mg-miss', 'sfx-mg-oops', 'sfx-mg-streak', 'sfx-mg-step', 'sfx-mg-stamp']);
  for (const [kind, beat] of Object.entries(look.frame.feedback.beats)) {
    if (beat.sfx) assert.ok(Object.hasOwn(sound.JOB_SFX_RECIPES, beat.sfx) || Object.hasOwn(sound.JOB_SFX_ALIASES, beat.sfx)
      || catalog.entries.some(entry => entry.id === beat.sfx && entry.kind === 'sfx'), beat.sfx);
    const state = model({feedback:{kind, id:'beat-' + kind}});
    p.setState(state); p.setState(structuredClone(state)); p.update(1000);
    assert.deepEqual(observed.at(-1), payload(beat));
    assert.notEqual(observed.at(-1).hapticMs, beat.hapticMs);
  }
  assert.equal(observed.length, Object.keys(look.frame.feedback.beats).length);
  assert.deepEqual(calls, ids); assert.equal(sources().length, before, 'injected port never creates a default port');
  p.dispose(); p.dispose(); assert.deepEqual(calls, [...ids, 'stopAll']);
  const audible = mount(t);
  for (const [kind, beat] of Object.entries(look.frame.feedback.beats)) {
    const first = sources().length;
    audible.p.setState(model({feedback:{kind, id:'default-' + kind}}));
    if (beat.sfx) {
      await turnsUntil(() => sources().length > first, 'default food cue must synthesize: ' + beat.sfx);
      assert.equal(sources().length - first, sound.JOB_SFX_RECIPES[beat.sfx].voices.length);
      assert.ok(sources().slice(first).every(source => source.starts.length === 1));
      for (const context of contexts) context.advance(1);
      assert.ok(sources().slice(first).every(source => source.ended && source.disconnected));
    } else assert.equal(sources().length, first, 'the existing quiet beat has no audio id');
  }
});

test('NX270 dedup follows feedback and cue identity while new beats of the same grade play', t => {
  const calls = [], observed = [], {p} = mount(t, {sfx:{play:id => calls.push(id), stopAll() {}}, feedback:value => observed.push(value)});
  const beat = (id, cueId = 'c1') => model({cueId, feedback:{kind:'perfect', id}});
  p.setState(beat('one')); p.setState(beat('one')); p.update(1000); p.update(1100);
  assert.equal(calls.length, 1); assert.equal(observed.length, 1);
  p.setState(beat('two')); p.setState(beat('two', 'c2'));
  assert.equal(calls.length, 3); assert.equal(observed.length, 3);
  p.setState(model({feedback:{kind:'unknown', id:'bad'}})); assert.equal(calls.length, 3);
  p.setState(beat('two', 'c2')); assert.equal(calls.length, 4, 'a cleared identity can be presented again');
  p.setState(model({feedback:{kind:'ok', id:'quiet'}})); assert.equal(calls.length, 4); assert.equal(observed.length, 5);
});

test('NX270 sound and observer exceptions are independent and never interrupt state, updates or cleanup', t => {
  for (const fail of ['sound', 'observer', 'both']) {
    const calls = [], observed = [], sfx = {play(id) { calls.push(id); if (fail !== 'observer') throw Error('sound'); }, stopAll() { calls.push('stopAll'); throw Error('stop'); }};
    const observer = value => { observed.push(value); if (fail !== 'sound') throw Error('observer'); };
    observer.dispose = () => assert.fail('observer is caller-owned');
    const {p} = mount(t, {sfx, feedback:observer});
    for (const id of ['one', 'two']) {
      const state = model({feedback:{kind:'perfect', id}});
      assert.doesNotThrow(() => p.setState(state)); assert.deepEqual(p.state, normalizeFoodState(state, look));
      assert.doesNotThrow(() => p.update(1000));
    }
    assert.deepEqual(calls, ['sfx-mg-perfect', 'sfx-mg-perfect']); assert.equal(observed.length, 2);
    assert.doesNotThrow(() => { p.dispose(); p.dispose(); }); assert.equal(calls.at(-1), 'stopAll'); assert.equal(calls.length, 3);
  }
});

test('NX270 default sound honors current mute and master/sfx settings without extra contexts', async t => {
  const {audio, sound} = await audioEnvironment(t), observed = [], {p} = mount(t, {feedback:value => observed.push(value)});
  const count = contexts.length, before = sources().length;
  for (const [index, patch] of [{muted:true}, {master:0}, {sfx:0}].entries()) {
    audio.audioSettings({muted:false, master:.8, sfx:.6, ...patch});
    p.setState(model({feedback:{kind:'perfect', id:'muted-' + index}}));
    for (let i = 0; i < 16; i++) await new Promise(resolve => setImmediate(resolve));
    assert.equal(sources().length, before); assert.equal(contexts.length, count);
  }
  audio.audioSettings({muted:false, master:.2, sfx:.5});
  p.setState(model({feedback:{kind:'perfect', id:'audible'}}));
  await turnsUntil(() => sources().length > before, 'unmuted cue must play');
  const created = sources().slice(before), gains = created.flatMap(source => source.ctx.nodes.filter(node => node.kind === 'gain' && source.connections.includes(node)));
  assert.deepEqual(gains.flatMap(gain => gain.gain.events.filter(event => event.kind === 'linear').map(event => event.value)),
    sound.JOB_SFX_RECIPES['sfx-mg-perfect'].voices.map(layer => .5 * .2 * .5 * layer.amplitude));
  assert.equal(observed.length, 4); p.dispose(); settle();
});

test('NX270 two default mounts stop only their own voices and leave another minigame port alive', async t => {
  const {sound} = await audioEnvironment(t), other = sound.createJobSfx();
  t.after(() => { other.stopAll(); settle(); });
  const start = sources().length; other.play('sfx-weld-arc-loop'); const unrelated = sources().slice(start);
  const a = mount(t), b = mount(t), first = sources().length;
  a.p.setState(model({feedback:{kind:'perfect', id:'a'}}));
  await turnsUntil(() => sources().length > first, 'first mount cue'); const aSources = sources().slice(first), second = sources().length;
  b.p.setState(model({feedback:{kind:'good', id:'b'}}));
  await turnsUntil(() => sources().length > second, 'second mount cue'); const bSources = sources().slice(second);
  a.p.dispose(); a.p.dispose(); settle();
  assert.ok(aSources.every(source => source.ended && source.disconnected));
  assert.ok(bSources.every(source => !source.ended)); assert.ok(unrelated.every(source => !source.ended));
  b.p.setState(model({feedback:{kind:'good', id:'b-next'}})); assert.ok(sources().length > second + bSources.length);
  b.p.dispose(); settle(); assert.ok(bSources.every(source => source.ended)); assert.ok(unrelated.every(source => !source.ended));
});

test('NX270 injected ports belong to each mount, including silent disposal and construction failure', t => {
  const calls = [], port = name => ({play:id => calls.push([name, id]), stopAll() { calls.push([name, 'stopAll']); }});
  const a = mount(t, {sfx:port('a')}), b = mount(t, {sfx:port('b')});
  a.p.dispose(); a.p.dispose(); assert.deepEqual(calls, [['a', 'stopAll']]);
  b.p.setState(model({feedback:{kind:'good', id:'one'}})); assert.deepEqual(calls.at(-1), ['b', 'sfx-mg-good']);
  const e = foodEnvironment(); t.after(e.cleanup);
  const brokenKit = {...e.kit, render:{...e.kit.render, MiniGameFrame:() => e.doc.createElement('section')}};
  assert.equal(createFoodPresentation({...e, look, profile:'T1', kit:brokenKit, sfx:port('incompatible')}).code, 'food_kit_frame_incompatible');
  const thrownKit = {...e.kit, render:{...e.kit.render, MiniGameFrame() { throw Error('construction'); }}};
  assert.throws(() => createFoodPresentation({...e, look, profile:'T1', kit:thrownKit, sfx:port('throw')}), /construction/);
  const add = e.scene.add; e.scene.add = () => { throw Error('scene_add'); };
  try { assert.throws(() => createFoodPresentation({...e, look, profile:'T1', sfx:port('scene')}), /scene_add/); }
  finally { e.scene.add = add; }
  assert.deepEqual(calls.slice(-3), [['incompatible', 'stopAll'], ['throw', 'stopAll'], ['scene', 'stopAll']]);
  assert.equal(e.root.children.length, 0); assert.equal(e.counts.listeners, 1, 'failed mount removes HUD listeners');
});

test('NX270 audio leaves camera ownership, geometry, budgets, normalized state and action logs unchanged', t => {
  const calls = [], e = mount(t, {sfx:{play:id => calls.push(id), stopAll() {}}, feedback() { throw Error('observer'); }}), before = cameraState(e.camera);
  const state = model({feedback:{kind:'perfect', id:'one'}}); e.p.setState(state);
  assert.equal(e.p.setStation('pha_phin', {x:2, z:4}).ok, true); e.p.update(1000);
  const serving = e.p.addServing('banh_da_cua', 'on'); assert.ok(serving.id);
  const meshes = () => { const ids = []; e.p.object.traverse(object => { if (object.isMesh) ids.push(object.uuid); }); return ids; };
  const stats = structuredClone(e.p.budget), graph = meshes();
  e.p.setState({...state, feedback:{kind:'good', id:'two'}}); e.p.update(1001);
  assert.deepEqual(e.p.budget, stats); assert.deepEqual(meshes(), graph);
  assert.deepEqual(e.p.state, normalizeFoodState({...state, feedback:{kind:'good', id:'two'}}, look));
  const work = e.root.querySelector('.food-work');
  for (const type of ['pointerdown', 'pointerup']) work.dispatchEvent(Object.assign(new Event(type, {cancelable:true}), {pointerId:1, clientX:30, clientY:300}));
  assert.deepEqual(e.intents, ['start', 'end'].map(phase => ({kind:'work', cueId:'c1', orderId:'o1', stationId:'noi_rieu', value:{phase, x:30/390, y:300/844}})));
  e.p.dispose(); assert.deepEqual(cameraState(e.camera), before); assert.equal(e.scene.children.length, 0);
  assert.deepEqual(calls, ['sfx-mg-perfect', 'sfx-mg-good']);
});

for (const scenario of ['silent', 'latest', 'dispose', 'reject', 'absent']) test('NX270 isolated lazy audio: ' + scenario, () => {
  const result = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', 'tests/v2/fixtures/nx270/probe.mjs', scenario],
    {cwd:new URL('../../', import.meta.url), encoding:'utf8', timeout:30000});
  assert.equal(result.status, 0, result.stdout + result.stderr + String(result.error ?? ''));
  assert.match(result.stdout, new RegExp('NX270_PROBE ' + scenario + ' PASS'));
});
