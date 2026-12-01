import * as registryModule from '../../../../js/v2/registry.js';
import * as hooks from '../../../../js/gamehooks.js';
import { createWorldBootstrap } from '../../../../js/v2/world.js';
import { createI1Solo } from '../../../../js/v2/integration/solo.js';
import { listSoloStreetHelpSuccesses, readSoloStreetHelpSuccess } from '../../../../js/v2/solo/street_help.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS } from '../../../../js/shared/v2/clock.js';
import { streetEventsAt } from '../../../../js/shared/v2/world/street.js';
const check = (value, message) => { if (!value) throw Error('NX150: ' + message); };
const wait = async predicate => { for (let i = 0; i < 400; i++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 25)); } throw Error('NX150 browser wait expired'); };
export async function createBrowserProbe() {
  const game = window.__nx150Game; check(game, 'original game context was not captured');
  const ready = await registryModule.whenV2Ready(game);
  check(ready.enabled && ready.current() && ready.solo?.current(), 'real I1 readiness');
  await wait(() => game.npc80?.snapshot().status === 'ready');
  // Finish the synthetic returning account's actual origin picker before the
  // help baseline. The original UI/producer owns this choice; no success fact
  // or onboarding completion row is fabricated by the help fixture.
  await wait(() => game.v2Origin?.state()?.origin || document.querySelector('.v2-origin [data-origin-focus="start"]'));
  if (!game.v2Origin.state().origin) {
    document.querySelector('.v2-origin [data-origin-focus="start"]').click();
    await wait(() => game.v2Origin.state().origin || document.querySelector('.v2-origin [data-origin-focus="accept"]'));
    document.querySelector('.v2-origin [data-origin-focus="accept"]')?.click();
    await wait(() => game.v2Origin.state().origin);
  }
  await wait(() => !document.querySelector('.v2-origin-layer [aria-modal="true"]'));
  for (let i = 0; i < 10 && game.ui.isAnyModalOpen(); i++) game.ui.closeTopModal();
  check(!game.ui.isAnyModalOpen(), 'initial modal gating');
  const registry = registryModule.init({ v2: { search: '?v2=1' } }), npc = registryModule.solo('npc'), store = npc.store;
  check(npc.accountId === 'A' && npc.current() && store === ready.solo.store && store === registryModule.solo('wallet').store, 'cached account/shared store binding');
  check(await createI1Solo({ game, registry, tables: ready.content.tables }) === ready.solo, 'cached constructor must return the original I1 owner');
  const before = { wallet: store.get('v2.wallet'), xp: store.get('v2.jobs4'), relationship: store.get('npc80:A') };
  const previous = { pos: game.pState.pos.clone(), yaw: game.pState.yaw, v2: game.v2,
    now: Object.getOwnPropertyDescriptor(game.npc80Options, 'now'), rain: Object.getOwnPropertyDescriptor(game.npc80Options, 'raining') };
  // Clock and position fixtures only. States still come from the original
  // ready NPC80 controller's real schedules, anchors and paths on this game.
  let at = Math.ceil(V2_CLOCK_EPOCH_MS + (2 * 24 + 8) * GAME_DAY_S * 1000 / 24) + 1000, world, stopped = false, focus, started, instanceFetchBase = 0;
  game.npc80Options.now = () => at; game.npc80Options.raining = () => false;
  const counts = { frames: 0, interactions: 0 }, fetches = [];
  const observed = {
    on(name, fn) { counts.frames++; const off = hooks.on(name, fn); let live = true; return () => { if (live) { live = false; counts.frames--; off(); } }; },
    addInteraction(fn) { counts.interactions++; const off = hooks.addInteraction(fn); let live = true; return () => { if (live) { live = false; counts.interactions--; off(); } }; },
  };
  async function position() {
    await new Promise(resolve => setTimeout(resolve, 270));
    game.npc80.update(0, performance.now());
    const state = npc.state(), index = state.records.findIndex(row => row.id === 'npc.n18_chu_tam'), p = state.states[index];
    check(state.status === 'ready' && p?.talkable, 'real NPC ready/talkable state');
    game.pState.pos.set(p.x + 1, game.surfaceY(p.x + 1, p.z) + .86, p.z); game.releaseKeys();
  }
  const occurrence = streetEventsAt(ready.content.tables, 'K2', at).find(row => row.type === 'xe_chet_may');
  check(occurrence, 'canonical day 2, hour 8 occurrence');
  async function makeWorld() {
    instanceFetchBase = fetches.length;
    // Borrow the existing I1 scene owners; the additional bootstrap owns only
    // its real prompt/help lifecycle. Never install duplicate transit/meshes.
    const existing = ready.world.world;
    world = await createWorldBootstrap({
      clock: () => () => at, loadTables: async () => ready.content.tables, loadIcons: async () => ready.content.icons, styles: () => () => {},
      loadModules: async () => [
        { startWorldObjects: () => ({ isOpen: () => existing.objects.isOpen(), dispose() {} }) },
        { startStreetEvents: () => ({ active: () => existing.events.active(), dispose() {} }) },
        { startWorldMeshes: () => ({ update() {}, dispose() {} }) },
        { createSoloWorld: () => ready.solo.adapters.world }, observed, {}, {},
      ],
      loadTransit: async () => ({ startTransit: () => ({ dispose() {} }) }),
      streetHelp: { fetch: async (url, options) => { fetches.push(new URL(url).pathname); return fetch(url, options); } },
    })(game);
    await position(); hooks.emit('frame', 0, performance.now(), game);
  }
  await makeWorld(); check(fetches.length === 0, 'help content must be lazy');
  const root = () => document.querySelector('[data-street-help]');
  function prompt() { return hooks.interactions(game.pState.pos, game).find(row => row.kind === 'v2prompt:street-help:' + occurrence.id); }
  function retain() {
    const envelope = store.get('v2.street_help:A'), helpId = envelope?.occurrences[occurrence.id];
    check(helpId, 'producer reservation'); return { ...envelope.tasks[helpId], helpId };
  }
  async function prepare() {
    await position(); hooks.emit('frame', 0, performance.now(), game);
    const action = prompt(); check(action, 'real world prompt at the actual scheduled NPC');
    focus = document.createElement('button'); focus.textContent = 'QA'; focus.dataset.nx150Focus = ''; document.body.append(focus); focus.focus();
    await wait(() => document.getElementById('prompt')?.textContent.includes('Giúp sửa xe'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { prompt: action.label, position: { x: game.pState.pos.x, z: game.pState.pos.z }, clockFixture: at };
  }
  async function opened() {
    await wait(() => root()?.querySelector('[data-service-job="sua_xe"]'));
    check(root()?.querySelector('[data-service-job="sua_xe"]'), 'real mechanic mount');
    started = retain(); check(fetches.length === instanceFetchBase + 5, 'five help-specific lazy reads, cache per instance');
    return { name: 'open', accountId: npc.accountId, shared: store === ready.solo.store, persistent: store.status().persistent,
      occurrenceId: occurrence.id, startedAt: started.startedAt, fetches: [...fetches], position: { x: game.pState.pos.x, z: game.pState.pos.z }, clockFixture: at };
  }
  async function open() { await prepare(); await prompt().run(); return opened(); }
  const result = {
    info: { accountId: npc.accountId, persistent: store.status().persistent, defaultRegistry: true, realI1Ready: true,
      identityFixture: 'cached A with returning=true; initial origin chosen through its original UI before the help baseline',
      npcStatus: npc.state().status, storeKey: store.status().key, clockFixture: 'canonical day 2 hour 8 plus 1000ms; actions advance world ctx.nowMs',
      positionFixture: 'one metre from original NPC80 live scheduled x/z; surfaceY supplies player height', borrowedOwners: 'existing I1 objects/events/meshes/transit remain their sole owners', counts: { ...counts }, fetches: [...fetches] },
    open, prepare, opened,
    debug() {
      const describe = id => { const el = document.getElementById(id); return el ? { hidden: el.hidden, className: el.className, display: getComputedStyle(el).display, text: id === 'prompt' ? el.textContent : undefined } : null; };
      return { title: describe('titleScreen'), start: describe('startBtn'), prompt: describe('prompt'), busy: game.ui.isAnyModalOpen(),
        photoMode: !!game.photoMode, cine: window.__hp.cine.active, focused: document.hasFocus(), activeTag: document.activeElement?.tagName,
        interacting: game.input.interact, helpRoot: !!root(), position: { x: game.pState.pos.x, z: game.pState.pos.z },
        interactions: hooks.interactions(game.pState.pos, game).map(row => ({ kind: row.kind, d: row.d, label: row.label })) };
    },
    cancelled() { check(!root(), 'cancel removes the mount'); check(document.activeElement === focus, 'cancel restores keyboard focus');
      check(listSoloStreetHelpSuccesses(store, 'A').length === 0, 'cancel cannot create a success'); focus.remove();
      return { name: 'cancel', focusRestored: true, successes: 0, fetches: fetches.length }; },
    async modalTakeover() {
      await open();
      const dialog = document.createElement('section'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('role', 'dialog');
      dialog.tabIndex = -1; dialog.textContent = 'QA'; document.body.append(dialog); dialog.focus();
      try {
        hooks.emit('frame', 0, performance.now(), game);
        check(!root() && !prompt(), 'standalone modal cancels help and blocks its prompt');
        check(document.activeElement === dialog, 'new modal retains focus');
        check(listSoloStreetHelpSuccesses(store, 'A').length === 0, 'modal takeover cannot commit a help success');
        return { name: 'modal-takeover', domRemoved: true, focusPreserved: true, successes: 0 };
      } finally { dialog.remove(); focus.remove(); }
    },
    plan() {
      const plan = [];
      for (const step of started.task.steps) {
        if (step.action === 'torque') {
          plan.push({ type: 'down', atMs: Math.ceil(step.targetAtMs) });
          plan.push({ type: 'up', atMs: Math.ceil(step.targetAtMs + (step.arcCenterDeg - started.task.torque.startDeg) / started.task.torque.rotationDeg * started.task.torque.rotationMs) });
        } else {
          if (step.action !== 'test_engine') plan.push({ type: 'select', atMs: Math.ceil(step.targetAtMs), partId: step.partId });
          plan.push({ type: 'key', atMs: Math.ceil(step.targetAtMs), code: step.action === 'test_engine' ? 'Space' : 'Enter' });
        }
      }
      return plan;
    },
    async at(elapsedMs) { at = started.startedAt + elapsedMs; await position(); hooks.emit('frame', 0, performance.now(), game); },
    async completed() {
      await wait(() => !root()); const row = readSoloStreetHelpSuccess(store, 'A', started.helpId);
      check(row?.status === 'succeeded', 'actual user inputs must commit a help success');
      check(JSON.stringify(store.get('v2.wallet')) === JSON.stringify(before.wallet), 'wallet unchanged');
      check(JSON.stringify(store.get('v2.jobs4')) === JSON.stringify(before.xp), 'XP unchanged');
      check(JSON.stringify(store.get('npc80:A')) === JSON.stringify(before.relationship), 'relationship unchanged');
      check(localStorage.getItem('v2.street_help:A') === null, 'no separate feature storage document');
      focus.remove(); return { name: 'complete', row, unchangedWalletXpRelationship: true, persistent: store.status().persistent, secondDocument: false };
    },
    async flagOff() {
      await open(); game.v2 = { getV2Enabled: () => false }; hooks.emit('frame', 0, performance.now(), game);
      check(!root() && !prompt(), 'flag-off clears pending UI and prompt');
      game.v2 = previous.v2; world.dispose(); focus.remove();
      check(counts.frames === 0 && counts.interactions === 0, 'flag-off owner cleanup');
      return { name: 'flag-off', counts: { ...counts }, domRemoved: true };
    },
    async accountSwitch() {
      await makeWorld(); await open(); const before = JSON.stringify(store.get('v2.street_help:A'));
      window.__nx150Account = 'B'; hooks.emit('frame', 0, performance.now(), game);
      check(!root() && !prompt(), 'account switch clears the pending UI');
      check(store.get('v2.street_help:B') === undefined && JSON.stringify(store.get('v2.street_help:A')) === before, 'account switch has no help writes');
      world.dispose(); focus.remove(); check(counts.frames === 0 && counts.interactions === 0, 'account switch cleanup');
      return { name: 'account-switch', counts: { ...counts }, noForeignWrites: true, domRemoved: true };
    },
    dispose() {
      if (stopped) return { counts: { ...counts }, alreadyDisposed: true }; stopped = true;
      world?.dispose(); focus?.remove();
      const restore = (key, descriptor) => descriptor ? Object.defineProperty(game.npc80Options, key, descriptor) : delete game.npc80Options[key];
      restore('now', previous.now); restore('raining', previous.rain);
      // The synthetic account switch is terminal by design. Release the real
      // I1/NPC owners, then restore ordinary free-play input/pose for diag.
      ready.dispose(); registryModule.init({ v2: { search: '?v2=0' } }); game.v2 = previous.v2; game.net = window.__nx150PriorNet; game.returning = window.__nx150PriorReturning;
      game.pState.pos.copy(previous.pos); game.pState.yaw = previous.yaw; game.releaseKeys();
      check(!root() && counts.frames === 0 && counts.interactions === 0, 'final cleanup');
      return { counts: { ...counts }, domRemoved: true, originalPoseRestored: true, originalNetRestored: true, i1Released: true };
    },
  };
  return result;
}
