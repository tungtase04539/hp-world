// FBSALUTE — the yard's "active" salute state is the one flag the network layer reads (pState.nqSalute).
await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {createYardActs} = await import('../../js/nq/yard/acts.js');
const {SITE} = await import('../../js/nq/site.js');
const shared = await import('../../js/shared/nq_attention.js').catch(() => ({}));

function harness() {
  const el = () => ({dataset: {}, setAttribute() {}, append() {}, remove() {}, addEventListener() {}, textContent: ''});
  const doc = {body: el(), createElement: el, addEventListener() {}, removeEventListener() {}};
  const clips = [], sent = [];
  let phase = 'flag', emote = 0;
  const setEmote = v => emote = v;
  const host = {pState: {pos: {x: -220, y: 2, z: 280}, yaw: 0}, interior: {active: false}, player: {group: {rotation: {y: 0}},
    playClip(c) { clips.push(c); emote = -1; return true; }, emoteId: () => emote, stopEmote() { emote = 0; }}, net: {social: {enabled: () => true, emote: id => sent.push(id)}}};
  // The school glue hands the yard a wrapper created from the host game (js/nq/glue/install.js): the flag must reach the host's pState.
  const game = Object.create(host, {ui: {value: {toast() {}}}});
  const acts = createYardActs({doc, win: new EventTarget(), game, hooks: {emit() {}}, site: SITE, table: {phases: [], sessions: []},
    getState: () => ({phase, day: '2026-11-20', session: 's0730'}), now: () => Date.UTC(2026, 10, 20, 0, 31), emit() {}});
  return {acts, host, clips, sent, setEmote, phase: v => phase = v};
}

test('FBSALUTE yard: pState.nqSalute is true exactly while the salute is active, on every way out of it', t => {
  const h = harness(); t.after(() => h.acts.dispose());
  h.acts.update(.016); assert.notEqual(h.host.pState.nqSalute, true, 'offered but not started');
  assert.equal(h.acts.trigger(), true);
  assert.equal(h.host.pState.nqSalute, true); assert.equal(h.acts.state().saluting, true);
  assert.equal(h.clips[0], shared.NQ_ATTENTION, 'local and remote rigs play the one shared clip');
  assert.equal(h.host.pState.yaw, Math.atan2(SITE.flagpole.x - h.host.pState.pos.x, SITE.flagpole.z - h.host.pState.pos.z), 'the synced yaw faces the flagpole');
  for (let i = 0; i < 120; i++) h.acts.update(.016);
  assert.equal(h.host.pState.nqSalute, true, 'held'); assert.deepEqual(h.sent, [], 'no emote is sent for attention');
  h.host.pState.pos.x += .51; h.acts.update(.016);
  assert.equal(h.host.pState.nqSalute, false, 'walking away releases');
  h.acts.update(.016); h.acts.trigger(); assert.equal(h.host.pState.nqSalute, true);
  h.phase('speech'); h.acts.update(.016); assert.equal(h.host.pState.nqSalute, false, 'the phase ending releases');
  h.phase('flag'); h.acts.update(.016); h.acts.trigger(); assert.equal(h.host.pState.nqSalute, true);
  h.host.pState.mounted = {type: 'motorbike'}; h.acts.update(.016); assert.equal(h.host.pState.nqSalute, false, 'mounting releases');
  h.host.pState.mounted = null; h.acts.update(.016); h.acts.trigger(); assert.equal(h.host.pState.nqSalute, true);
  h.host.interior.active = true; h.acts.update(.016); assert.equal(h.host.pState.nqSalute, false, 'going indoors releases');
  h.host.interior.active = false; h.acts.update(.016); h.acts.trigger(); assert.equal(h.host.pState.nqSalute, true);
  h.acts.dispose(); assert.equal(h.host.pState.nqSalute, false, 'leaving the school (dispose) releases');
});

test('FBSALUTE yard: opening the phone ends the salute (button, local pose and the replicated flag agree)', t => {
  const h = harness(); t.after(() => h.acts.dispose());
  h.acts.update(.016); h.acts.trigger(); assert.equal(h.host.pState.nqSalute, true);
  h.host.pState.phoneOpen = true; h.acts.update(.016);
  assert.equal(h.host.pState.nqSalute, false); assert.equal(h.acts.state().saluting, false);
  h.host.pState.phoneOpen = false; for (let i = 0; i < 60; i++) h.acts.update(.016);
  assert.equal(h.host.pState.nqSalute, false, 'closing the phone does not restart it by itself');
  assert.equal(h.acts.trigger(), true); assert.equal(h.host.pState.nqSalute, true, 'the player salutes again with the button');
});

test('FBSALUTE yard: after a real gesture ends the local rig returns to attention, as remote viewers already see', t => {
  const h = harness(); t.after(() => h.acts.dispose());
  h.acts.update(.016); h.acts.trigger(); assert.equal(h.clips.length, 1);
  for (let i = 0; i < 30; i++) h.acts.update(.016);
  assert.equal(h.clips.length, 1, 'held: the clip is not replayed');
  h.setEmote(2); for (let i = 0; i < 30; i++) h.acts.update(.016); // a gesture from the wheel is playing
  assert.equal(h.clips.length, 1, 'not while the gesture plays'); assert.equal(h.host.pState.nqSalute, true, 'the salute state itself is kept');
  h.setEmote(0); h.acts.update(.016); // it ended
  assert.equal(h.clips.length, 2); assert.equal(h.clips[1], shared.NQ_ATTENTION);
  for (let i = 0; i < 30; i++) h.acts.update(.016);
  assert.equal(h.clips.length, 2, 'replayed exactly once');
});
