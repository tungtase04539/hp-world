// NQA5: taking part in the 20/11 yard ceremony — salute, applause, a teacher by the stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

await import('../net/register.mjs');
const {createYardActs, yardActFor, yardTeacherOn, yardTeacherSpot, YARD_TEACHER_ID, YARD_ACT_KEY, CLAP_PHASES, CLAP_GAP_MS,
  SALUTE_RADIUS, TEACHER_LINGER_MS, TEACHER_REACH} = await import('../../js/nq/yard/acts.js');
const {SITE, inYard} = await import('../../js/nq/site.js');
const {NQ_PHASES, parseCeremonyTable, parseCeremonyOverrides, createCeremonyClock, ceremonyStateAt} = await import('../../js/nq/shared/ceremony.js');
const {createNqEmitter} = await import('../../js/nq/glue/events.js');
const {createRoleTasks} = await import('../../js/nq/role/tasks.js');
const {createVisitTracker} = await import('../../js/nq/visit/tracker.js');
const {createFlowers} = await import('../../js/nq/teachers/flowers.js');
const {createTeacherTalk} = await import('../../js/nq/teachers/talk.js');
const read = name => JSON.parse(fs.readFileSync(new URL('../../content/nq/' + name + '.json', import.meta.url), 'utf8'));
const TEXT = read('yard_acts'), TEACHERS = read('teachers'), VISIT = read('visit'), table = parseCeremonyTable(read('ceremony'));
const vn = (h, m, s = 0, day = 20) => Date.UTC(2026, 10, day, h - 7, m, s);
const nearFlag = () => ({x: SITE.flagpole.x + 8, y: 2, z: SITE.flagpole.z - 2});

function fakeDocument() {
  class Element extends EventTarget {
    constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.disabled = false; this.hidden = false; this._text = ''; }
    append(...nodes) { for (const node of nodes) { node.remove?.(); node.parentNode = this; this.children.push(node); } }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(row => row !== this); this.parentNode = null; }
    set textContent(value) { for (const child of this.children) child.parentNode = null; this.children = []; this._text = String(value); }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    getAttribute(key) { return this.attrs[key] ?? null; }
    focus() { doc.activeElement = this; }
    blur() {}
    click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
    all() { return this.children.flatMap(node => [node, ...node.all()]); }
  }
  const doc = new EventTarget();
  doc.createElement = tag => new Element(tag);
  doc.body = new Element('body');
  doc.activeElement = null;
  doc.modal = false;
  doc.querySelectorAll = () => doc.modal ? [{hidden: false}] : [];
  doc.find = pick => doc.body.all().find(pick) ?? null;
  return doc;
}
const yardButton = doc => doc.find(node => node.tagName === 'BUTTON' && node.dataset.nqYardact !== undefined);
const press = (doc, extra = {}) => {
  const event = new Event('keydown', {cancelable: true});
  for (const [key, value] of Object.entries({code: YARD_ACT_KEY, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...extra}))
    Object.defineProperty(event, key, {value});
  doc.dispatchEvent(event);
  return event;
};

function harness({phase = 'flag', pos = nearFlag(), role = 'student', lang = 'vi', social = null, flowers = null, withTalk = false, THREE, parent, n1 = null, touch} = {}) {
  const doc = fakeDocument(), win = new EventTarget(), seen = [], toasts = [], cues = [], emotes = [], clips = [], socialSent = [];
  win.CustomEvent = CustomEvent;
  win.addEventListener('hp3d:nq', event => seen.push(event.detail));
  const world = {time: vn(7, 31), state: {decorOn: true, ceremonyDay: true, day: '2026-11-20', session: 's0730', phase, tPhase: .2}};
  let emoteId = 0, stops = 0;
  const game = {pState: {pos: {...pos}, yaw: 0, mounted: null, ride: null}, interior: {active: false},
    player: {group: {rotation: {y: 0}}, playClip(clip) { clips.push(clip); emoteId = -1; return true; }, stopEmote() { stops++; emoteId = 0; }, emoteId: () => emoteId,
      ...(n1 ? {n1Status: () => n1} : {})},
    ...(touch === undefined ? {} : {input: {isTouch: touch}}),
    ui: {toast: text => toasts.push(text)},
    net: social ? {social: {enabled: () => social === 'on', emote: id => socialSent.push(id)}} : null};
  const providers = [];
  const hooks = {emit: (name, value) => emotes.push([name, value]), addInteraction(fn) { providers.push(fn); return () => providers.splice(providers.indexOf(fn), 1); }};
  const bus = createNqEmitter(win, () => {}), identity = {get: () => role ? {role, at: vn(6, 0), khoa: '2024–2027'} : null};
  const tasks = createRoleTasks({identity, now: () => world.time, emit: bus.emit, events: win, storage: null, getPos: () => game.pState.pos});
  tasks.start();
  const tracker = createVisitTracker({content: VISIT, events: win, storage: null, now: () => world.time});
  const rigs = [], scene = parent ?? {children: [], add(node) { node.parent = scene; scene.children.push(node); }, remove(node) { scene.children = scene.children.filter(row => row !== node); node.parent = null; }};
  const makeHumanoid = () => {
    const rig = {group: {name: '', userData: {}, parent: null, rotation: {y: 0}, position: {x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, {x, y, z}); }}},
      torso: null, tris: 0, disposed: 0, mesh: {geometry: {dispose() { rig.disposed++; }}}};
    rigs.push(rig); return rig;
  };
  const shown = [];
  const talk = withTalk ? createTeacherTalk({document: doc, L: pair => pair[lang] ?? pair.vi, content: TEACHERS, flowers})
    : {show: options => shown.push(options)};
  const acts = createYardActs({doc, win, THREE, game, hooks, site: SITE, table, getState: () => world.state, now: () => world.time, emit: bus.emit,
    sfx: {play: (cue, opts) => { cues.push([cue, opts]); return true; }}, lang: () => lang, makeHumanoid, teachers: TEACHERS.teachers, talk, tasks,
    getRole: () => identity.get()?.role, parent: scene, prefix: '<b>E</b> — '});
  const offers = at => providers.flatMap(fn => fn(at ?? game.pState.pos));
  return {doc, win, seen, toasts, cues, emotes, clips, socialSent, world, game, tasks, tracker, acts, rigs, scene, shown, talk, offers, stops: () => stops};
}

test('NQA5 prompt: the salute is offered only in the flag phase near the flagpole, applause only from the show to the closing', () => {
  const near = nearFlag(), centre = SITE.yard.centre;
  assert.equal(inYard(near.x, near.z), true, 'NQA5: the test position must be inside the yard');
  for (const phase of NQ_PHASES) {
    const expected = phase === 'flag' ? 'salute' : CLAP_PHASES.includes(phase) ? 'clap' : null;
    assert.equal(yardActFor(phase, near, SITE), expected, 'NQA5: wrong action for phase ' + phase);
  }
  assert.deepEqual(CLAP_PHASES, ['show', 'flowers', 'confetti']);
  assert.equal(yardActFor(null, near, SITE), null);
  assert.equal(yardActFor('flag', {x: SITE.flagpole.x + SALUTE_RADIUS + 1, z: SITE.flagpole.z}, SITE), null, 'NQA5: salute must stay within the flag task radius');
  assert.equal(yardActFor('flag', {x: SITE.flagpole.x + SALUTE_RADIUS - .5, z: SITE.flagpole.z}, SITE), 'salute');
  assert.equal(yardActFor('show', {x: centre.x + 60, z: centre.z}, SITE), null, 'NQA5: applause is a yard action');
  assert.equal(yardActFor('flag', {x: NaN, z: 0}, SITE), null);

  const h = harness({phase: 'gather'});
  h.acts.update(.016);
  assert.equal(yardButton(h.doc), null, 'NQA5: no ceremony button while people gather');
  assert.equal(press(h.doc).defaultPrevented, false);
  h.world.state = {...h.world.state, phase: 'flag'}; h.acts.update(.016);
  const button = yardButton(h.doc);
  assert.ok(button, 'NQA5: the flag phase must show the salute button');
  assert.equal(button.dataset.nqYardact, 'salute');
  assert.equal(button.textContent, YARD_ACT_KEY.slice(3) + TEXT.salute.prompt.vi);
  assert.equal(TEXT.salute.prompt.vi, 'Đứng nghiêm chào cờ');
  h.world.state = {...h.world.state, phase: 'speech'}; h.acts.update(.016);
  assert.equal(yardButton(h.doc), null, 'NQA5: the speech has no action');
  h.world.state = {...h.world.state, phase: 'show'}; h.acts.update(.016);
  assert.equal(yardButton(h.doc).textContent, YARD_ACT_KEY.slice(3) + TEXT.clap.prompt.vi);
  assert.equal(TEXT.clap.prompt.vi, 'Vỗ tay');
  h.doc.modal = true; h.acts.update(.016);
  assert.equal(yardButton(h.doc), null, 'NQA5: a dialog hides the ceremony button');
  h.doc.modal = false; h.game.interior.active = true; h.acts.update(.016);
  assert.equal(yardButton(h.doc), null, 'NQA5: indoors has no yard action');
  h.game.interior.active = false; h.game.pState.mounted = {}; h.acts.update(.016);
  assert.equal(yardButton(h.doc), null, 'NQA5: riders are not offered the action');
  h.game.pState.mounted = null; h.acts.update(.016);
  assert.ok(yardButton(h.doc));
  h.acts.dispose();
  assert.equal(yardButton(h.doc), null, 'NQA5: disposal removes the button');
  assert.equal(press(h.doc).defaultPrevented, false, 'NQA5: disposal releases the key');
  const english = harness({phase: 'flag', lang: 'en'}); english.acts.update(.016);
  assert.equal(yardButton(english.doc).textContent, YARD_ACT_KEY.slice(3) + TEXT.salute.prompt.en);
});

test('NQA5 salute: faces the flag, holds the pose, toasts, and completes the student flag task and the visit step once', () => {
  const h = harness({phase: 'flag'});
  h.win.dispatchEvent(new CustomEvent('hp3d:nq', {detail: {type: 'gate_enter', gate: 'gate_n'}}));
  h.acts.update(.016);
  assert.deepEqual(h.tasks.progress().done, [], 'NQA5: nothing is done before the salute');
  assert.equal(h.tracker.progress().steps.find(step => step.id === 'flag').done, false);
  const typing = press(h.doc, {target: {tagName: 'INPUT'}});
  assert.equal(typing.defaultPrevented, false, 'NQA5: typing N in a field must not salute');
  assert.equal(h.clips.length, 0);
  assert.equal(press(h.doc).defaultPrevented, true);
  const pos = h.game.pState.pos, yaw = Math.atan2(SITE.flagpole.x - pos.x, SITE.flagpole.z - pos.z);
  assert.ok(Math.abs(h.game.pState.yaw - yaw) < 1e-9, 'NQA5: the player must face the flagpole');
  assert.equal(h.game.player.group.rotation.y, h.game.pState.yaw);
  assert.equal(h.clips.length, 1);
  assert.equal(h.clips[0].loop, true, 'NQA5: the pose holds for the phase');
  assert.deepEqual(h.toasts, ['Bạn đã cùng cả trường chào cờ.']);
  assert.deepEqual(h.tasks.progress().done, ['flag']);
  assert.equal(h.tracker.progress().steps.find(step => step.id === 'flag').done, true);
  assert.equal(h.seen.filter(detail => detail.type === 'flag_visit').length, 1);
  assert.equal(h.seen.find(detail => detail.type === 'flag_visit').phase, 'flag');
  assert.equal(h.seen.filter(detail => detail.type === 'role_task' && detail.task === 'flag').length, 1);
  h.acts.update(.016);
  assert.equal(h.acts.state().saluting, true);
  assert.equal(yardButton(h.doc).dataset.state, 'active');
  assert.equal(yardButton(h.doc).textContent, YARD_ACT_KEY.slice(3) + TEXT.salute.active.vi);
  yardButton(h.doc).click();
  assert.equal(h.clips.length, 1, 'NQA5: pressing again while saluting changes nothing');
  // Walking away ends the pose; saluting again neither repeats the event nor the task.
  h.game.pState.pos.x += .8; h.acts.update(.016);
  assert.equal(h.acts.state().saluting, false);
  assert.equal(h.stops(), 1);
  assert.equal(yardButton(h.doc).dataset.state, 'ready');
  yardButton(h.doc).click();
  assert.equal(h.clips.length, 2);
  assert.equal(h.seen.filter(detail => detail.type === 'flag_visit').length, 1, 'NQA5: one flag event per ceremony session');
  assert.equal(h.seen.filter(detail => detail.type === 'role_task').length, 1);
  assert.deepEqual(h.tasks.progress().done, ['flag']);
  // The pose ends with the phase.
  h.world.state = {...h.world.state, phase: 'speech'}; h.acts.update(.016);
  assert.equal(h.acts.state().saluting, false);
  assert.equal(h.stops(), 2);
  assert.equal(yardButton(h.doc), null);
  // A later session of the same day may salute again; the task stays done once.
  h.world.state = {...h.world.state, phase: 'flag', session: 's1200'}; h.acts.update(.016);
  h.acts.trigger();
  assert.equal(h.seen.filter(detail => detail.type === 'flag_visit').length, 2);
  assert.equal(h.seen.filter(detail => detail.type === 'role_task').length, 1);
  const guest = harness({phase: 'flag', role: 'guest'});
  guest.acts.update(.016); guest.acts.trigger();
  assert.deepEqual(guest.toasts, ['Bạn đã cùng cả trường chào cờ.'], 'NQA5: every role may salute');
  assert.deepEqual(guest.tasks.progress().done, []);
});

test('NQA5 applause: plays the existing cue and clap emote, at most once every three seconds', () => {
  const h = harness({phase: 'show', pos: {...SITE.yard.centre, y: 2}, social: 'on'});
  h.acts.update(.016);
  assert.equal(h.acts.trigger(), true);
  assert.deepEqual(h.cues.map(row => row[0]), ['applause']);
  assert.deepEqual(h.emotes, [['emote', 3]]);
  assert.deepEqual(h.socialSent, [3], 'NQA5: online players see the clap through the existing emote sync');
  assert.equal(h.seen.length, 0, 'NQA5: applause adds no campus event');
  h.acts.update(.016);
  assert.equal(yardButton(h.doc).dataset.state, 'cooling');
  for (const later of [1, 1500, CLAP_GAP_MS - 1]) {
    h.world.time = vn(7, 31) + later;
    assert.equal(h.acts.trigger(), false, 'NQA5: applause within ' + later + ' ms must be refused');
    assert.equal(press(h.doc).defaultPrevented, false);
  }
  assert.equal(h.cues.length, 1);
  h.world.time = vn(7, 31) + CLAP_GAP_MS; h.acts.update(.016);
  assert.equal(yardButton(h.doc).dataset.state, 'ready');
  yardButton(h.doc).click();
  assert.equal(h.cues.length, 2);
  assert.equal(h.acts.state().claps, 2);
  assert.deepEqual(h.socialSent, [3, 3]);
  assert.equal(CLAP_GAP_MS, 3000);
  const offline = harness({phase: 'confetti', pos: {...SITE.yard.centre, y: 2}, social: 'off'});
  offline.acts.update(.016); offline.acts.trigger();
  assert.deepEqual(offline.socialSent, [], 'NQA5: nothing is sent while the social link is off');
  assert.deepEqual(offline.cues.map(row => row[0]), ['applause']);
  assert.equal(offline.toasts.length, 0);
});

test('NQA5 uniform: a detailed avatar keeps its outfit — no gesture swap for the salute or the applause', () => {
  const detailed = {loaded: true, compatibility: false, fallback: null};
  const h = harness({phase: 'flag', n1: detailed, social: 'on'});
  h.acts.update(.016); h.acts.trigger();
  assert.equal(h.clips.length, 0, 'NQA5: the uniformed avatar must not switch to the procedural body');
  assert.deepEqual(h.toasts, ['Bạn đã cùng cả trường chào cờ.']);
  assert.deepEqual(h.tasks.progress().done, ['flag']);
  assert.equal(h.acts.state().saluting, true);
  assert.ok(Math.abs(h.game.pState.yaw - Math.atan2(SITE.flagpole.x - h.game.pState.pos.x, SITE.flagpole.z - h.game.pState.pos.z)) < 1e-9);
  h.game.pState.pos.z += 1; h.acts.update(.016);
  assert.equal(h.acts.state().saluting, false);
  assert.equal(h.stops(), 0, 'NQA5: nothing to stop when no clip was played');
  h.world.state = {...h.world.state, phase: 'show'}; h.game.pState.pos = {...SITE.yard.centre, y: 2}; h.acts.update(.016);
  assert.equal(h.acts.trigger(), true);
  assert.deepEqual(h.cues.map(row => row[0]), ['applause']);
  assert.deepEqual(h.emotes, [], 'NQA5: no clap emote on the detailed avatar');
  assert.deepEqual(h.socialSent, []);
  // An avatar already drawn procedurally (wardrobe outfit, fallback, not loaded) may pose.
  for (const status of [{loaded: true, compatibility: true}, {loaded: false, compatibility: false}, {loaded: true, compatibility: false, fallback: 'error'}]) {
    const p = harness({phase: 'flag', n1: status}); p.acts.update(.016); p.acts.trigger();
    assert.equal(p.clips.length, 1, 'NQA5: procedural avatar plays the attention clip: ' + JSON.stringify(status));
    p.world.state = {...p.world.state, phase: 'speech'}; p.acts.update(.016);
    assert.equal(p.stops(), 1);
  }
  // Key hint: shown for keyboard play (also on a touch laptop), hidden in the game's touch mode.
  const keyboard = harness({phase: 'flag', touch: false}); keyboard.acts.update(.016);
  assert.equal(yardButton(keyboard.doc).dataset.touch, '0');
  keyboard.game.input.isTouch = true; keyboard.acts.update(.016);
  assert.equal(yardButton(keyboard.doc).dataset.touch, '1');
});

test('NQA5 applause burst: a small untextured instanced burst that disposes with the feature', async () => {
  const THREE = await import('three');
  const parent = new THREE.Group();
  const h = harness({phase: 'show', pos: {...SITE.yard.centre, y: 2}, THREE, parent});
  h.acts.update(.016); h.acts.trigger(); h.acts.update(.1);
  const mesh = parent.children.find(node => node.name === 'nq_yard_clap');
  assert.ok(mesh?.isInstancedMesh, 'NQA5: the burst is one instanced mesh');
  assert.ok(mesh.count > 0 && mesh.count <= 24);
  assert.equal(mesh.geometry.attributes.position.count, 4, 'NQA5: each piece is one quad');
  assert.equal(mesh.material.map, null, 'NQA5: no texture on phones');
  assert.equal(mesh.visible, true);
  for (let i = 0; i < 12; i++) h.acts.update(.1);
  assert.equal(mesh.visible, true, 'NQA5: the rings follow the applause sound');
  for (let i = 0; i < 13; i++) h.acts.update(.1);
  assert.equal(mesh.visible, false, 'NQA5: the burst ends with the applause (under 2.5 s)');
  h.acts.dispose();
  assert.equal(parent.children.length, 0);
});

test('NQA5 teacher: stands by the stage only through the flowers phase and ten minutes after it', () => {
  const real = ms => ceremonyStateAt(ms, table);
  assert.equal(TEACHER_LINGER_MS, 600000);
  for (const [h, m, s, expected] of [[7, 45, 59, false], [7, 46, 0, true], [7, 47, 30, true], [7, 48, 0, true], [7, 57, 59, true], [7, 58, 0, false],
    [7, 31, 0, false], [12, 16, 0, true], [12, 28, 0, false], [21, 27, 59, true], [23, 0, 0, false]]) {
    const time = vn(h, m, s);
    assert.equal(yardTeacherOn(time, table, real(time)), expected, `NQA5: teacher window wrong at ${h}:${m}:${s}`);
  }
  assert.equal(yardTeacherOn(vn(7, 47, 0, 19), table, real(vn(7, 47, 0, 19))), false, 'NQA5: only on the ceremony day');
  assert.equal(yardTeacherOn(vn(7, 47, 0, 21), table, real(vn(7, 47, 0, 21))), false);
  assert.equal(yardTeacherOn(NaN, table, {phase: null}), false);
  // QA overrides: ?nq2011ceremony=flowers forces the window on any day; another forced phase does not.
  for (const [search, expected] of [['?nq2011ceremony=flowers', true], ['?nq2011ceremony=flag', false], ['?nq2011date=2026-11-20T07:50', true],
    ['?nq2011date=2026-11-20T07:59', false], ['?nq2011ceremony=confetti&nq2011date=2026-11-20T07:49', true]]) {
    const clock = createCeremonyClock({now: () => Date.UTC(2026, 5, 1), table, overrides: parseCeremonyOverrides(search, {flagOn: true})});
    assert.equal(yardTeacherOn(clock.nowMs(), table, clock.state()), expected, 'NQA5: QA override ' + search);
  }

  const spot = yardTeacherSpot(SITE);
  assert.equal(inYard(spot.x, spot.z), true, 'NQA5: the teacher stands in the yard');
  const ring = SITE.stage.ring, onStage = ring.reduce((inside, a, i) => {
    const b = ring[(i + ring.length - 1) % ring.length];
    return (a[1] > spot.z) !== (b[1] > spot.z) && spot.x < (b[0] - a[0]) * (spot.z - a[1]) / (b[1] - a[1]) + a[0] ? !inside : inside;
  }, false);
  assert.equal(onStage, false, 'NQA5: beside the stage, not on it');
  const stageDistance = Math.hypot(spot.x - SITE.stage.x, spot.z - SITE.stage.z);
  assert.ok(stageDistance < SITE.stage.w / 2 + 3, 'NQA5: the teacher stays by the stage');
  const facing = {x: Math.sin(spot.yaw), z: Math.cos(spot.yaw)};
  assert.ok(facing.x * (SITE.yard.centre.x - spot.x) + facing.z * (SITE.yard.centre.z - spot.z) > 0, 'NQA5: the teacher faces the yard');
  assert.ok(Math.hypot(spot.x - SITE.flagpole.x, spot.z - SITE.flagpole.z) > 2, 'NQA5: clear of the flagpole');
  assert.equal(yardTeacherSpot(SITE, () => 2.4).y, 2.4);

  const h = harness({phase: 'show', pos: {x: spot.x + 1.5, y: 2, z: spot.z}});
  h.world.time = vn(7, 40); h.acts.update(.016);
  assert.equal(h.rigs.length, 0, 'NQA5: no teacher before the flowers phase');
  assert.deepEqual(h.offers(), []);
  h.world.state = {...h.world.state, phase: 'flowers'}; h.world.time = vn(7, 46, 30); h.acts.update(.016);
  assert.equal(h.rigs.length, 1, 'NQA5: exactly one extra character');
  assert.equal(h.rigs[0].group.userData.nqTeacherId, YARD_TEACHER_ID);
  assert.deepEqual({x: h.rigs[0].group.position.x, z: h.rigs[0].group.position.z}, {x: spot.x, z: spot.z});
  assert.equal(h.acts.state().teacher, true);
  h.acts.update(.016);
  assert.equal(h.rigs.length, 1, 'NQA5: the teacher is built once');
  const offers = h.offers();
  assert.equal(offers.length, 1);
  assert.equal(offers[0].kind, 'nq:yard-teacher');
  assert.equal(offers[0].label, '<b>E</b> — ' + TEXT.teacher.prompt.vi);
  assert.ok(offers[0].d <= TEACHER_REACH);
  assert.deepEqual(h.offers({x: spot.x + TEACHER_REACH + .5, z: spot.z}), [], 'NQA5: the prompt needs the player beside the teacher');
  offers[0].run();
  assert.equal(h.shown.length, 1);
  assert.equal(h.shown[0].teacherId, YARD_TEACHER_ID);
  assert.equal(h.shown[0].highlightGift, true);
  assert.deepEqual(h.shown[0].lines.map(row => row.vi), TEXT.teacher.greet.map(row => row.vi));
  // Closing phase and the ten minutes after it: still there, without the gift highlight.
  h.world.state = {...h.world.state, phase: 'confetti'}; h.world.time = vn(7, 49); h.acts.update(.016);
  h.world.state = {...h.world.state, phase: null, session: null}; h.world.time = vn(7, 57); h.acts.update(.016);
  assert.equal(h.acts.state().teacher, true);
  h.offers()[0].run();
  assert.equal(h.shown[1].highlightGift, false);
  h.world.time = vn(7, 58); h.acts.update(.016);
  assert.equal(h.acts.state().teacher, false, 'NQA5: the teacher goes back indoors after the window');
  assert.equal(h.rigs[0].disposed, 1);
  assert.equal(h.scene.children.length, 0);
  assert.deepEqual(h.offers(), []);
  // Far from the school nothing is built; disposal removes a standing teacher.
  const far = harness({phase: 'flowers', pos: {x: SITE.yard.centre.x + 400, y: 2, z: SITE.yard.centre.z}});
  far.acts.update(.016);
  assert.equal(far.rigs.length, 0);
  const live = harness({phase: 'flowers'}); live.acts.update(.016); live.acts.dispose();
  assert.equal(live.rigs[0].disposed, 1);
  assert.deepEqual(live.offers(), []);
  const alumni = harness({phase: 'flowers', role: 'alumni', pos: {x: spot.x + 1, y: 2, z: spot.z}});
  alumni.acts.update(.016); alumni.offers()[0].run();
  assert.deepEqual(alumni.shown[0].lines.map(row => row.vi), TEXT.teacher.alumni.map(row => row.vi));
  assert.deepEqual(alumni.tasks.progress().done, ['reunion'], 'NQA5: meeting the yard teacher counts as the alumni reunion');
});

test('NQA5 flowers: the yard teacher uses the normal gift flow and the daily limit is unchanged', () => {
  const spot = yardTeacherSpot(SITE), events = new EventTarget(), given = [];
  events.addEventListener('hp3d:nq', event => given.push(event.detail));
  let time = vn(7, 47);
  const values = new Map(), storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  const flowers = createFlowers({storage, now: () => time, events, teacherIds: TEACHERS.teachers.map(row => row.id)});
  const h = harness({phase: 'flowers', pos: {x: spot.x + 1.2, y: 2, z: spot.z}, flowers, withTalk: true});
  h.world.time = time; h.acts.update(.016);
  const dialogButton = label => h.doc.find(node => node.tagName === 'BUTTON' && node.dataset.nqYardact === undefined && node.textContent === label);
  const line = () => h.doc.find(node => node.tagName === 'P')?.textContent;
  h.offers()[0].run();
  assert.equal(h.talk.root.dataset.nqTeacherId, YARD_TEACHER_ID);
  assert.equal(line(), TEXT.teacher.greet[0].vi, 'NQA5: the yard greeting replaces the classroom greeting');
  assert.equal(dialogButton(TEACHERS.ui.give.vi), null, 'NQA5: no gift button without a bouquet');
  h.talk.close();
  assert.equal(flowers.claim().ok, true);
  assert.equal(flowers.claim().code, 'holding');
  h.offers()[0].run();
  const gift = dialogButton(TEACHERS.ui.give.vi);
  assert.ok(gift, 'NQA5: a held bouquet offers "Tặng hoa" in the yard');
  assert.equal(gift.dataset.highlightGift, 'true');
  gift.click();
  const teacher = TEACHERS.teachers.find(row => row.id === YARD_TEACHER_ID);
  assert.ok(teacher.thanks.some(row => row.vi === line()), 'NQA5: the teacher thanks the player with her usual lines');
  assert.deepEqual(given, [{type: 'flower_given', teacherId: YARD_TEACHER_ID, day: '2026-11-20'}]);
  assert.equal(dialogButton(TEACHERS.ui.give.vi), null);
  assert.equal(flowers.state().held, 0);
  assert.equal(flowers.state().given[YARD_TEACHER_ID], '2026-11-20');
  // Same day: no second bouquet from the stall, no second gift to the same teacher (also indoors).
  assert.deepEqual(flowers.claim(), {ok: false, code: 'claimed_today'});
  assert.deepEqual(flowers.give(YARD_TEACHER_ID), {ok: false, code: 'given_today'});
  assert.deepEqual(flowers.give('nq_t03'), {ok: false, code: 'no_flower'});
  assert.equal(given.length, 1);
  h.talk.close();
  // The classroom dialogue keeps its own greeting.
  h.talk.show({teacherId: YARD_TEACHER_ID, role: 'student'});
  assert.ok(teacher.greet.some(row => row.vi === line()), 'NQA5: without yard lines the room greeting is unchanged');
  h.talk.close();
  time += 86400000;
  assert.equal(flowers.claim().ok, true, 'NQA5: the next day opens one new bouquet');
});

test('NQA5 content and source: bilingual self-written strings, no phone model names, client only', () => {
  const pairs = [];
  (function walk(node) {
    if (node && typeof node === 'object') { if (typeof node.vi === 'string') pairs.push(node); else Object.values(node).forEach(walk); }
  })(TEXT);
  assert.ok(pairs.length >= 10);
  for (const pair of pairs) {
    assert.ok(pair.vi.trim() && pair.en.trim(), 'NQA5: every string needs vi and en');
    assert.equal(pair.vi, pair.vi.normalize('NFC'));
  }
  assert.equal(TEXT.salute.done.vi, 'Bạn đã cùng cả trường chào cờ.');
  const source = fs.readFileSync(new URL('../../js/nq/yard/acts.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../../css/nq.css', import.meta.url), 'utf8');
  assert.doesNotMatch(source + css, /iPhone|iPad/);
  assert.doesNotMatch(source, /fetch\(|WebSocket|\.send\(/, 'NQA5: no new network messages');
  assert.match(css, /\[data-nq-yardact\]\{[^}]*top:calc\(92px[^}]*min-height:48px/);
  assert.match(css, /\[data-nq-yardact\]\[data-touch="1"\] kbd\{display:none\}/);
  assert.match(css, /@media \(max-height:500px\)\{\[data-nq-yardact\]\{[^}]*min-height:44px/);
  const install = fs.readFileSync(new URL('../../js/nq/glue/install.js', import.meta.url), 'utf8');
  assert.match(install, /createYardActs\(/);
  assert.match(install, /yardActs\.update\(dt\)/);
});
