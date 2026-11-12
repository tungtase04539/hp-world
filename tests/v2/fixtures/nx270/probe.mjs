import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {createFoodPresentation} from '../../../../js/jobs4/food/presentation.js';
import {foodEnvironment} from './environment.mjs';
import {FakeAudioContext, contexts, sources, turnsUntil, settle} from './audio.mjs';

const scenario = process.argv[2];
const look = JSON.parse(fs.readFileSync(new URL('../../../../content/v2/jobs_food_look.json', import.meta.url)));
const model = (kind, id) => ({jobId:'banh_da_cua', stationId:'noi_rieu', orderId:'o1', cueId:'c1', feedback:{kind, id}});
const e = foodEnvironment(), observed = [], requests = [], unhandled = [];
globalThis.document = e.doc;
const hook = registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier === '../../audio/job_sfx.js' && context.parentURL?.endsWith('/js/jobs4/food/presentation.js')) {
    requests.push(specifier);
    if (scenario === 'reject') throw new Error('nx270_import_rejected');
  }
  return nextResolve(specifier, context);
}});
process.on('unhandledRejection', error => unhandled.push(error));
let p, control;
try {
  if (scenario !== 'absent') globalThis.AudioContext = FakeAudioContext;
  else { delete globalThis.AudioContext; delete globalThis.webkitAudioContext; }
  if (scenario === 'silent') {
    const descriptors = new Map(['AudioContext', 'webkitAudioContext', 'localStorage', 'addEventListener', 'setTimeout', 'setInterval']
      .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
    try {
      for (const key of descriptors.keys()) Object.defineProperty(globalThis, key, {configurable:true, get() { throw Error('premature_audio:' + key); }});
      p = createFoodPresentation({...e, look, profile:'T1'});
      assert.equal(p.ok, true);
      p.setState({}); p.setState(model('ok', 'silent-beat')); p.update(1000); p.dispose();
    } finally {
      for (const [key, descriptor] of descriptors) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
      }
    }
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(requests, [], 'no cue means no audio module import');
    assert.equal(contexts.length, 0);
  } else {
    const audio = await import('../../../../js/audio.js');
    audio.audioSettings({muted:false, master:.8, sfx:.6});
    const sound = await import('../../../../js/audio/job_sfx.js');
    control = sound.createJobSfx();
    if (scenario !== 'absent') { control.play('sfx-mg-good'); assert.ok(sources().length > 0, 'positive control'); control.stopAll(); settle(); }
    const before = sources().length;
    p = createFoodPresentation({...e, look, profile:'T1', feedback:payload => observed.push(payload)});
    assert.equal(p.ok, true);
    p.setState(model('perfect', 'first'));
    p.setState(model('miss', 'second'));
    p.setState(model('task_done', 'newest'));
    assert.equal(observed.length, 3, 'observer stays synchronous while loading');
    assert.equal(sources().length, before, 'same-turn cues precede the lazy import completion');
    if (scenario === 'dispose') p.dispose();
    await turnsUntil(() => requests.length > 0, 'lazy import was not requested');
    if (scenario === 'latest') {
      const layers = sound.JOB_SFX_RECIPES['sfx-mg-stamp'].voices;
      await turnsUntil(() => sources().length > before, 'newest queued cue did not play');
      assert.equal(sources().length - before, layers.length, 'only one queued recipe plays');
      assert.deepEqual(sources().slice(before).map(source => source.kind), layers.map(layer => layer.kind === 'noise' ? 'bufferSource' : 'oscillator'));
    } else {
      for (let i = 0; i < 64; i++) await new Promise(resolve => setImmediate(resolve));
      assert.equal(sources().length, before, 'disposed, absent or rejected audio stays silent');
      if (scenario === 'absent') assert.equal(contexts.length, 0);
      p.setState(model('good', 'after-load'));
      assert.equal(observed.length, scenario === 'dispose' ? 3 : 4);
      for (let i = 0; i < 64; i++) await new Promise(resolve => setImmediate(resolve));
      assert.equal(sources().length, before);
    }
    assert.equal(requests.length, 1, 'each mount loads at most once');
    assert.deepEqual(unhandled, []);
  }
  console.log('NX270_PROBE ' + scenario + ' PASS');
} finally {
  p?.dispose(); control?.stopAll(); settle(); e.cleanup(); hook.deregister();
  assert.equal(e.counts.listeners, 0);
  assert.equal(e.root.children.length, 0);
}
