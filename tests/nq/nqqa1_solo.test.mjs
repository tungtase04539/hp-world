// NQQA1 (18/11/2026, owner: "kiểm tra lại tất cả trải nghiệm trong trường THPT Ngô Quyền"):
// regressions found by playing the solo journey as a student, an alumnus and a guest.
await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const THREE = await import('three');
const {host, descend, fixtureRooms} = await import('./fixtures/nq01/rooms.test.mjs');
const {createNqInterior} = await import('../../js/nq/interior/controller.js');
const {createWalkGrid, entryPoint, validateLinks} = await import('../../js/nq/interior/layout.js');
const {createNqView} = await import('../../js/nq/glue/view.js');
const {createRoleTasks} = await import('../../js/nq/role/tasks.js');
const {createNqNametag} = await import('../../js/nq/role/nametag.js');
const {CELL_IDS, NQ_EVENT} = await import('../../js/nq/contract.js');
const W = await import('../../js/nq/world/interactions.js');
const {anchorsFrom} = await import('../../js/nq/world/entrances.js');
const {SITE} = await import('../../js/nq/site.js');
const {yardLayout} = await import('../../js/nq/yard/decor.js');
const {contentTable} = await import('../../js/shared/ui_text.js');
const read = file => JSON.parse(fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'));
const interior = read('content/nq/interior.json'), integration = read('content/nq/integration.json');
const roles = read('content/nq/roles.json'), world = read('content/nq/world.json'), visit = read('content/nq/visit.json');
const cells = Object.fromEntries(Object.values(CELL_IDS).map(id => [id, read('content/nq/rooms/' + id.slice(3) + '.json')]));
const text = node => descend(node).map(el => el.textContent ?? '').join('\n');
const anchors = () => anchorsFrom(SITE, {stalls: yardLayout(SITE).stalls});

async function room(id, options = {}, entry) {
  const h = host(), {rooms} = fixtureRooms(cells);
  const controller = createNqInterior(h.game, {...h.options, rooms, strings: interior, ...options});
  assert.equal(await controller.enter(id, entry), true, 'enter ' + id);
  return {h, controller};
}
const bar = h => descend(h.body).filter(el => /\bnq(Primary|Action)\b/.test(el.className) && !el.hidden).map(el => el.textContent);

test('NQQA1 classroom offers one seat button per bench and names the assigned seat', async () => {
  const {h, controller} = await room(CELL_IDS.LOP_HOC, {preferredSeat: () => 'seat_15'});
  // At the classroom door the two nearest benches used to give eight identical "Ngồi vào chỗ" buttons.
  const door = bar(h), sits = door.filter(label => /Ngồi vào chỗ/.test(label));
  assert.ok(sits.length >= 1 && sits.length <= 2, 'one sit action per bench in range, got ' + JSON.stringify(door));
  assert.ok(door.some(label => /Về hành lang/.test(label)), 'the way back is not buried under seats: ' + JSON.stringify(door));
  // The full list stays available to act(id) and QA tools.
  assert.equal(controller.actions().filter(a => a.act === 'sit').length, cells[CELL_IDS.LOP_HOC].seats.length);
  // Beside the assigned bench the button is the player's own seat, and E sits there.
  const seat = cells[CELL_IDS.LOP_HOC].seats.find(s => s.id === 'seat_15');
  assert.equal(controller.setPosition({x: seat.approach.x, z: seat.approach.z, yaw: 0}), true);
  const mine = bar(h);
  assert.ok(mine.some(label => /Ngồi vào chỗ của bạn/.test(label)), JSON.stringify(mine));
  assert.equal(await controller.act(), true);
  assert.equal(controller.snapshot.seated, 'seat_15', 'E takes the assigned seat, not the first of the bench');
  assert.deepEqual(h.events.filter(e => e.type === 'seat').map(e => e.detail.seatId), ['seat_15']);
  await controller.dispose();
});

test('NQQA1 without an assigned seat the bench keeps its plain label', async () => {
  const {h, controller} = await room(CELL_IDS.LOP_HOC);
  const seat = cells[CELL_IDS.LOP_HOC].seats.find(s => s.id === 'seat_15');
  controller.setPosition({x: seat.approach.x, z: seat.approach.z, yaw: 0});
  assert.ok(!bar(h).some(label => /của bạn/.test(label)));
  assert.equal(await controller.act(), true);
  assert.equal(controller.snapshot.seated, 'seat_13', 'first seat of that bench by id, as before');
  await controller.dispose();
});

test('NQQA1 Esc/E/arrows belong to an open modal dialog, not to the room', async () => {
  const {h, controller} = await room(CELL_IDS.TRUYEN_THONG);
  const dialog = {hidden: false, getClientRects: () => [1]};
  let open = true;
  h.doc.querySelectorAll = selector => open && /aria-modal/.test(selector) ? [dialog] : [];
  const before = {...controller.snapshot.player};
  const esc = h.key('Escape'); await Promise.resolve();
  assert.equal(controller.active, true, 'Esc on an exhibit card must not throw the player out to the yard');
  assert.ok(!esc.stopped, 'the dialog still receives its own Esc');
  h.key('ArrowLeft'); h.advance(500); h.render();
  assert.deepEqual({...controller.snapshot.player}, before, 'no walking under a dialog');
  open = false;
  h.key('Escape'); await new Promise(resolve => setTimeout(resolve, 0)); await controller.leave();
  assert.equal(controller.active, false, 'with no dialog Esc leaves as before');
});

// Leaving returns the player to the door used: that part is NQCAM2's (`exit` pose, tests/nqcam2_exit.test.mjs).
// What NQQA1 adds on top: the classroom door names its room, so the corridor spawns the player at "Vào lớp học".
test('NQQA1 the classroom door spawns at the classroom door of the corridor and composes with the NQCAM2 exit pose', async () => {
  const rows = W.roomDoors(anchors()), byId = Object.fromEntries(rows.map(row => [row.id, row]));
  assert.equal(byId.L1.via, CELL_IDS.LOP_HOC, 'the classroom door names the classroom');
  assert.equal(byId.d1.via, undefined); assert.equal(byId.L2.via, undefined);
  // interactions hand exit + via to the controller (prompt and walk-in).
  const calls = [], controller = {enter(...args) { calls.push(args); return Promise.resolve(true); }};
  const w = W.createNqInteractions({enabled: true, anchors: anchors(), strings: world, controller});
  const l1 = anchors().classroom, at = {x: l1.x, z: l1.z, y: SITE.groundY}, item = w.provider(at, {}).find(i => i.kind === 'nq:l1');
  assert.match(item.label, /Vào hành lang lớp học/, 'the classroom door prompt names the classroom corridor');
  item.run();
  assert.deepEqual(calls[0], [CELL_IDS.HANH_LANG, {exit: W.doorExit(byId.L1, at), via: CELL_IDS.LOP_HOC}]);
  const l2 = anchors().namesakeClassrooms, up = {x: l2.x, z: l2.z, y: l2.y};
  w.provider(up, {}).find(i => i.kind === 'nq:l2').run();
  assert.deepEqual(calls[1], [byId.L2.cell, {exit: W.doorExit(byId.L2, up)}], 'other doors pass the exit pose only');
  w.dispose();
  // controller: via picks the spawn, exit is where leaving puts the player.
  const exit = {x: l2.x + .4, z: l2.z + .4, y: l2.y, yaw: l2.yaw};
  const {h, controller: c} = await room(CELL_IDS.HANH_LANG, {}, {via: CELL_IDS.LOP_HOC, exit});
  const link = cells[CELL_IDS.HANH_LANG].pointsOut.find(p => p.o?.to === CELL_IDS.LOP_HOC), p = c.snapshot.player;
  assert.ok(Math.hypot(p.x - link.x, p.z - link.z) < 1.2, 'spawned at "Vào lớp học", not in the middle of the corridor');
  assert.ok(c.actions().filter(a => a.d <= 1.2).some(a => a.id === link.id));
  await c.leave();
  assert.deepEqual([h.game.pState.pos.x, h.game.pState.pos.z, h.game.pState.pos.y], [exit.x, exit.z, exit.y]);
  // default entry still spawns at the corridor's own door and leaves at the stage door.
  const {h: h2, controller: c2} = await room(CELL_IDS.HANH_LANG);
  const q = c2.snapshot.player;
  assert.ok(Math.hypot(q.x - link.x, q.z - link.z) > 1.2, 'the stage door keeps its own spawn');
  await c2.leave();
  assert.deepEqual([h2.game.pState.pos.x, h2.game.pState.pos.z], [SITE.d1.x, SITE.d1.z]);
});

test('NQQA1 the hall teacher can be reached and stands on the floor', () => {
  const cell = cells[CELL_IDS.HOI_TRUONG], grid = createWalkGrid(cell), start = entryPoint(cell, CELL_IDS.HANH_LANG);
  const point = cell.pointsOut.find(p => p.id === 'mc_spot');
  assert.equal(grid.canWalk(point) && grid.reachable(start, point), true, 'talk point is walkable from the door');
  assert.equal(point.o.teacherId, 'nq_t03');
  const npc = point.o.npcSpot, stage = cell.rects.find(r => r.id === 'stage');
  assert.ok(npc.x > stage.x + stage.w, 'the teacher no longer stands inside the stage block');
  assert.ok(Math.hypot(npc.x - point.x, npc.z - point.z) <= 1.2);
  assert.deepEqual(validateLinks(Object.values(cells)), [], 'no unreachable point is left in the four rooms');
});

function viewHost() {
  const h = host();
  h.doc.querySelectorAll = () => [];
  const view = createNqView({doc: h.doc, win: h.win, content: contentTable(integration, 'content/nq/integration.json'),
    interior: contentTable(interior, 'content/nq/interior.json'), captions: {ceremony: {}}, lang: () => 'vi', onRole() {}, onUniform() {}, onTasks() {},
    visit: contentTable(visit, 'content/nq/visit.json')});
  return {h, view};
}
// The seven visit steps are NQA12's passport (tests/nq/nqa12_passport.test.mjs); NQQA1 keeps the seat line and the Esc rule.
test('NQQA1 activities card: seat by place under its activity, one passport list, Esc only when open', () => {
  const {h, view} = viewHost(), ROLES = contentTable(roles, 'content/nq/roles.json');
  const classroom = contentTable(cells[CELL_IDS.LOP_HOC], 'content/nq/rooms/lop_hoc.json');
  const steps = visit.steps.map((step, i) => ({id: step.id, done: i < 2}));
  assert.equal(view.isOpen(), false);
  view.activities(ROLES, ['flag', 'seat', 'duty', 'drum'], {done: ['seat'], assignedSeat: 'seat_15'}, classroom, {steps, count: 2, total: 7, badge: false});
  assert.equal(view.isOpen(), true);
  const shown = text(h.body);
  assert.doesNotMatch(shown, /seat_\d+/, 'no internal seat id on screen');
  assert.doesNotMatch(shown, /\{(seat|row|side)\}/, 'no unfilled placeholder');
  assert.match(shown, /bàn thứ 2 tính từ bảng, dãy phía cửa ra vào/);
  const items = descend(h.body).filter(el => el.dataset.nqStep);
  assert.deepEqual(items.map(el => el.dataset.nqStep), visit.steps.map(s => s.id), 'the seven steps are listed once (NQA12 passport)');
  assert.deepEqual(items.map(el => el.dataset.done), ['1', '1', '0', '0', '0', '0', '0']);
  assert.equal(descend(h.body).filter(el => el.dataset.nqVisitStep).length, 0, 'no second visit list');
  assert.equal(descend(h.body).filter(el => el.textContent === 'Về thăm trường: 2/7 bước').length, 1, 'one visit progress heading');
  assert.equal(descend(h.body).filter(el => el.dataset.nqTaskDone).map(el => el.dataset.nqTaskDone).join(), 'seat');
  // the seat line stands right after the hint of "Vào chỗ trong lớp" and before its done mark
  const panel = descend(h.body).find(el => el.dataset.nqPanel === 'tasks'), kids = [...panel.children];
  const at = kids.findIndex(el => el.dataset.nqSeat);
  assert.equal(kids[at].dataset.nqSeat, '2:door');
  assert.equal(kids[at - 2].textContent, roles.activities.seat.title.vi); assert.equal(kids[at - 1].textContent, roles.activities.seat.hint.vi);
  assert.equal(kids[at + 1].dataset.nqTaskDone, 'seat');
  assert.equal(kids.filter(el => el.dataset.nqSeat).length, 1);
  // window side / first row
  view.activities(ROLES, ['seat'], {done: [], assignedSeat: 'seat_01'}, classroom);
  assert.match(text(h.body), /bàn thứ 1 tính từ bảng, dãy phía cửa sổ/);
  const esc = () => { const event = {type: 'keydown', key: 'Escape', preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }}; h.doc.dispatchEvent(event); return event; };
  assert.equal(esc().stopped, true, 'a handled Esc does not travel on to the host');
  assert.equal(view.isOpen(), false);
  assert.ok(!esc().stopped, 'with nothing open Esc is left alone');
  view.dispose();
});

function taskHost(role) {
  const events = new EventTarget(), values = new Map(), now = Date.parse('2026-11-19T09:00:00+07:00');
  const storage = {getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k)};
  const identity = {get: () => ({role, at: now})}, done = [];
  const make = () => createRoleTasks({identity, storage, now: () => now, events, emit: d => done.push(d.task), seats: cells[CELL_IDS.LOP_HOC].seats});
  const fire = detail => events.dispatchEvent(Object.assign(new Event(NQ_EVENT), {detail}));
  return {make, fire, done, values};
}
test('NQQA1 a guest can finish both guest activities', () => {
  const {make, fire, done} = taskHost('guest'), tasks = make(); tasks.start();
  assert.deepEqual(tasks.available(), ['tour', 'flowers']);
  fire({type: 'gate_enter'}); assert.deepEqual(tasks.progress().done, []);
  // NQA12 owns the triggers: the tour is done on the first room entry (the host calls roomEntered()), once.
  fire({type: 'exhibit_view', id: 'm1920_opening', cell: CELL_IDS.TRUYEN_THONG}); fire({type: 'seat', cell: CELL_IDS.LOP_HOC, seatId: 'seat_01'});
  assert.deepEqual(tasks.progress().done, [], 'viewing an exhibit or sitting is not a second trigger');
  assert.equal(tasks.roomEntered(), true); assert.equal(tasks.roomEntered(), false, 'never completed twice');
  fire({type: 'flower_given', teacherId: 'nq_t04'}); fire({type: 'flower_given', teacherId: 'nq_t04'});
  assert.deepEqual(tasks.progress().done, ['tour', 'flowers']); assert.deepEqual(done, ['tour', 'flowers'], 'one role_task event per activity');
  tasks.stop();
  const again = make(); again.start();
  assert.deepEqual(again.progress().done, ['tour', 'flowers'], 'guest progress survives a reload the same day');
  again.stop();
});
test('NQQA1 guest events do not complete other roles', () => {
  const {make, fire} = taskHost('student'), tasks = make(); tasks.start();
  fire({type: 'exhibit_view', id: 'x', cell: CELL_IDS.TRUYEN_THONG}); fire({type: 'flower_given', teacherId: 'nq_t04'});
  assert.equal(tasks.roomEntered(), false);
  assert.deepEqual(tasks.progress().done, []); tasks.stop();
});

test('NQQA1 own name tag shrinks when the camera is close', () => {
  const parent = new THREE.Group(), canvas = () => ({width: 0, height: 0, getContext: () => new Proxy({measureText: s => ({width: [...s].length * 10})}, {get: (t, k) => k in t ? t[k] : () => {}})});
  const tag = createNqNametag({THREE, parent, lang: 'vi', now: () => Date.parse('2026-11-19T09:00:00+07:00'), makeCanvas: canvas, moderate: s => ({ok: true, text: s})});
  const record = {role: 'guest'};
  const student = {role: 'student', name: 'Nguyễn Văn An', khoa: '2024–2027', at: Date.parse('2026-11-18T09:00:00+07:00')};
  assert.equal(tag.update(record, true, 3), false);
  assert.equal(tag.update(student, true), true);
  const sprite = parent.children[0];
  assert.equal(sprite.scale.x, 3.2, 'callers without a camera distance keep the full plate');
  tag.update(student, true, 3);
  assert.ok(sprite.scale.x <= 3.2 * .45 && sprite.scale.y <= .45, 'at 3 m the plate no longer fills the screen: ' + sprite.scale.x);
  assert.ok(sprite.position.y - sprite.scale.y / 2 >= 1.75, 'still above the head');
  tag.update(student, true, 20);
  assert.equal(sprite.scale.x, 3.2); assert.equal(sprite.position.y, 2.25);
  tag.dispose();
});

test('NQQA1 content: plain-Vietnamese year error, located task hints, new strings in both languages', () => {
  assert.doesNotMatch(roles.errors.format.vi, /YYYY/);
  assert.match(roles.errors.format.vi, /4 chữ số/);
  assert.match(roles.activities.flag.hint.vi, /20\/11/);
  assert.match(roles.activities.flag.hint.vi, /7:30.*12:00.*17:30.*19:30.*21:00/);
  const ceremony = read('content/nq/ceremony.json');
  assert.deepEqual(ceremony.sessions.map(s => s.start), ['07:30', '12:00', '17:30', '19:30', '21:00'], 'hint lists the real sessions');
  assert.equal(ceremony.ceremonyDay, '11-20');
  // NQA34 renamed the L1 plaque: the hints quote the plaque as it is painted (world.signs.l1).
  for (const id of ['seat', 'old_class']) for (const lang of ['vi', 'en']) assert.ok(roles.activities[id].hint[lang].includes('“' + world.signs.l1[lang] + '”'), id + '.' + lang);
  assert.match(roles.activities.duty.hint.vi, /giữa sân/); assert.match(roles.activities.drum.hint.vi, /cầu thang/);
  for (const key of ['seat', 'guard', 'flowerClaimed', 'flowerHolding', 'flowerToday', 'flowerLater', 'taskDone'])
    for (const lang of ['vi', 'en']) assert.ok(integration[key][lang].trim(), key + '.' + lang);
  // One task-completion line (NQA12's "Hoàn thành: {task}"); the standalone photo-corner prompt and its toast are gone (NQA34).
  assert.match(integration.taskDone.vi, /\{task\}/); assert.equal(integration.photoTaken, undefined); assert.equal(world.prompt.photo, undefined);
  assert.equal(fs.readFileSync(new URL('../../content/nq/integration.json', import.meta.url), 'utf8').split('"taskDone"').length - 1, 1, 'no duplicate key');
  assert.match(roles.activities.visit.hint.vi, /đầu thẻ/, 'the passport list is above the role tasks');
  assert.doesNotMatch(roles.activities.tour.hint.vi, /kỷ vật|ngồi/, 'the tour hint matches its trigger (entering a room)');
  for (const side of ['window', 'door']) for (const lang of ['vi', 'en']) assert.ok(integration.seatSide[side][lang].trim());
  for (const lang of ['vi', 'en']) { assert.ok(interior.sitMine[lang].trim()); assert.ok(world.prompt.l1[lang].trim()); }
  assert.doesNotMatch(integration.seat.vi, /\{seat\}/);
});

// On a touch phone #prompt and #map2Turn are display:none (css/lean-hud.css) yet they used to win the
// single hint lane, so "Bạn đã nhận một bó hoa…" and every other toast stayed hidden next to a stall, door or drum.
function hudHints({touch = false, touchPc = false, safety = false, coach = false} = {}) {
  const source = fs.readFileSync(new URL('../../js/ui/game-hud.js', import.meta.url), 'utf8');
  const nodes = new Map(['toast', 'resident-coach', 'prompt', 'map2Turn'].map(id => { const classes = new Set(); return [id, {id, hidden: id === 'resident-coach' && !coach, textContent: id, dataset: {hudPriority: id === 'toast' && safety ? '100' : '20'}, classList: {contains: x => classes.has(x), toggle(x, value) { value ? classes.add(x) : classes.delete(x); }}}]; }));
  const body = new Set([...(touch ? ['touch'] : []), ...(touchPc ? ['touch-pc'] : [])]);
  const context = {hintNodes: nodes, matchMedia: () => ({matches: !touch}), document: {getElementById: id => id === 'phone' ? {hidden: true} : {classList: {contains: () => true}}, querySelector: () => false, body: {classList: {contains: x => body.has(x)}}}};
  vm.createContext(context); vm.runInContext('let hintPending=false;' + source.slice(source.indexOf('  function selectHint(){'), source.indexOf('  function queueHint()')) + ';selectHint();', context);
  return [...nodes.values()].filter(n => !n.classList.contains('hud-hint-muted')).map(n => n.id).sort();
}
test('NQQA1 on a touch phone the unseen prompt no longer mutes toasts', () => {
  assert.deepEqual(hudHints({touch: true}), ['toast'], 'toast shows beside an interactable on a phone');
  assert.deepEqual(hudHints({touch: true, touchPc: true}), ['prompt'], 'a touch laptop still draws the prompt, one surface');
  assert.deepEqual(hudHints(), ['map2Turn', 'prompt'], 'desktop lanes unchanged');
});
test('NQQA1 on a touch phone a toast goes before the standing coach hint', () => {
  assert.deepEqual(hudHints({touch: true, coach: true}), ['toast'], 'newcomer with the coach open still sees "Đã hoàn thành…"');
  assert.deepEqual(hudHints({touch: true, touchPc: true, coach: true}), ['resident-coach'], 'touch laptop keeps the old single-surface order');
  assert.deepEqual(hudHints({coach: true}), ['map2Turn', 'prompt', 'resident-coach'], 'desktop lanes unchanged');
});
test('NQQA1 school chips follow the game language', () => {
  const h = host(); h.doc.querySelectorAll = () => []; let language = 'vi';
  const view = createNqView({doc: h.doc, win: h.win, content: contentTable(integration, 'content/nq/integration.json'),
    interior: contentTable(interior, 'content/nq/interior.json'), captions: {ceremony: {}}, lang: () => language, onRole() {}, onUniform() {}, onTasks() {}});
  const labels = () => descend(h.body).filter(el => el.dataset.nqControl).map(el => el.textContent);
  view.showControls(true, false);
  assert.deepEqual(labels(), ['Chọn vai tham quan', 'Hoạt động của bạn', 'Bật/tắt đồng phục']);
  language = 'en'; view.showControls(true, false);
  assert.deepEqual(labels(), ['Choose a visitor role', 'Your activities', 'Toggle school uniform']);
  assert.equal(descend(h.body).filter(el => el.dataset.nqControls).length, 1, 'one chip row only');
  view.dispose();
});
test('NQQA1 teachers carry no backpack and the two women teachers have long hair', async () => {
  const {createTeacherRoster} = await import('../../js/nq/teachers/roster.js');
  const data = read('content/nq/teachers.json'), schemes = [];
  const makeHumanoid = scheme => { schemes.push(scheme); return {group: new THREE.Group(), torso: new THREE.Object3D()}; };
  const spots = Object.fromEntries(data.teachers.map(t => [t.id, {x: 0, y: 0, z: 0, yaw: 0}]));
  createTeacherRoster({makeHumanoid, teachers: data.teachers, spots, parent: new THREE.Group()});
  assert.equal(schemes.length, 4);
  assert.ok(schemes.every(s => s.backpack === null && s.hat === null), 'no default yellow backpack on staff');
  assert.deepEqual(Object.fromEntries(data.teachers.map((t, i) => [t.role.vi, schemes[i].longHair])),
    {'Cô chủ nhiệm': true, 'Thầy dạy Sử': false, 'Cô dạy Văn': true, 'Bác bảo vệ': false});
});
test('NQQA1 the ceremony caption stays under the HUD toast', () => {
  const h = host(); h.doc.querySelectorAll = () => [];
  const view = createNqView({doc: h.doc, win: h.win, content: contentTable(integration, 'content/nq/integration.json'),
    interior: contentTable(interior, 'content/nq/interior.json'), captions: contentTable(read('content/nq/captions.json'), 'content/nq/captions.json'), lang: () => 'vi', onRole() {}, onUniform() {}, onTasks() {}});
  view.update({phase: 'show', tPhase: 0}, true);
  const caption = descend(h.body).find(el => el.dataset.nqCaption);
  assert.ok(caption && caption.textContent.trim(), 'caption shown');
  const toastZ = Number(/#toast\s*\{[^}]*z-index:\s*(\d+)/.exec(fs.readFileSync(new URL('../../css/lean-hud.css', import.meta.url), 'utf8') + fs.readFileSync(new URL('../../css/game-ui.css', import.meta.url), 'utf8'))?.[1] ?? 920);
  assert.ok(Number(caption.style.zIndex) < toastZ, `caption z ${caption.style.zIndex} must stay below #toast ${toastZ}`);
  assert.ok(Number(caption.style.zIndex) > 35, 'still above the interior panel');
  view.dispose();
});
test('NQQA1 school chips hide under the portrait rotate sheet', () => {
  const {h, view} = viewHost();
  let rotate = {hidden: false, classList: {contains: () => false}, getClientRects: () => [1]};
  h.doc.getElementById = id => id === 'rotateHint' ? rotate : null;
  view.showControls(true, false);
  assert.equal(descend(h.body).filter(el => el.dataset.nqControls).length, 0, 'no chip floats over the rotate sheet');
  rotate = {hidden: false, classList: {contains: name => name === 'hidden'}, getClientRects: () => []};
  view.showControls(true, false);
  assert.equal(descend(h.body).filter(el => el.dataset.nqControls).length, 1, 'chips return once the sheet is dismissed');
  view.dispose();
});
