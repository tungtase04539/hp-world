// Explicit I1 composition; imports alone register no app, listener or timer.
import { createJobHost } from '../../shared/v2/jobs/host.js';
import { logLimits } from '../../shared/v2/jobs/score_util.js';
import { portPlugins } from '../../shared/v2/jobs/port/index.js';
import { createRunner } from '../runner.js';
import { mountStevedore } from './stevedore.js';
import { mountCrane } from './crane.js';
import { mountPilot } from './pilot.js';
import { mountWelder } from './welder.js';
import { ensurePortClientCss, mountShipLobby } from './ship_lobby.js';

export const portMiniGames = Object.freeze({ boc_xep: mountStevedore, lai_cau: mountCrane, hoa_tieu: mountPilot, tho_han: mountWelder });
const noop = () => {};
const disabled = Object.freeze({ root: null, update: noop, resize: noop, dispose: noop, snapshot: () => null });

// Adapt G3a's published slots/seconds to the real G14 kit. All rendered widgets
// still come from G14. Keep the same body and controls alive when titles change.
const adaptedKits = new WeakSet();
const kitAdapters = new WeakMap();
export function createPortKit(kit) {
  if (!['MiniGameFrame', 'ShiftTimer', 'QualityMeter'].every(k => typeof kit?.render?.[k] === 'function') ||
      !['update', 'ensureCss', 'glyph'].every(k => typeof kit?.[k] === 'function')) throw TypeError('port_kit_required');
  if (adaptedKits.has(kit)) return kit;
  if (kitAdapters.has(kit)) return kitAdapters.get(kit);
  const kinds = new WeakMap();
  const render = Object.freeze({
    ShiftTimer: ({ remainingS }) => {
      const node = kit.render.ShiftTimer({ remainingMs: remainingS * 1000 });
      kinds.set(node, 'timer'); return node;
    },
    QualityMeter: ({ quality, label }) => {
      const node = kit.render.QualityMeter({ value: quality });
      kinds.set(node, 'meter'); labelMeter(node, label); return node;
    },
    MiniGameFrame: ({ title, header, body }) => {
      const node = kit.render.MiniGameFrame({ title, bodyElement: body });
      const heading = node.querySelector('.v2k-mini-header');
      // G14 supplies its own default pair; replace that pair with the real
      // G14 instances already requested by G3a, so only one pair is visible.
      heading.querySelector('.v2k-shift-timer')?.remove();
      heading.querySelector('.v2k-quality-meter')?.remove();
      heading.append(header);
      node.querySelector('[data-action="abandon"]').dataset.action = 'leave';
      kinds.set(node, 'frame'); return node;
    },
  });
  function labelMeter(node, label) {
    node.dataset.portEstimate = label === 'Ước tính' ? 'true' : 'false';
    const title = node.querySelector('.v2k-title');
    if (title) title.textContent = label || 'Chất lượng';
  }
  const adapted = Object.freeze({ render, ensureCss: () => kit.ensureCss(), glyph: (...args) => kit.glyph(...args),
    update(node, props) {
      if (kinds.get(node) === 'timer') return kit.update(node, { remainingMs: props.remainingS * 1000 });
      if (kinds.get(node) === 'meter') { kit.update(node, { value: props.quality }); labelMeter(node, props.label); return node; }
      if (kinds.get(node) === 'frame') { if (props.title !== undefined) node.querySelector('.v2k-title').textContent = props.title; return node; }
      return kit.update(node, props);
    },
  });
  adaptedKits.add(adapted); kitAdapters.set(kit, adapted); return adapted;
}

// With `offer`, start the real G2 runner and return its synchronous lifecycle
// plus a ready promise. Without `offer`, compose an already-owned G2 mount.
export function mountPortJob(options = {}) {
  if (!options.enabled || options.signal?.aborted) return disabled;
  const jobId = options.jobId ?? options.offer?.jobId ?? options.task?.jobId;
  if (jobId === 'ca_tau') return mountShipLobby(options);
  const mount = portMiniGames[jobId];
  if (!mount) throw TypeError('unknown_port_job');
  const kit = createPortKit(options.kit);
  const doc = options.root?.ownerDocument;
  if (!doc) throw TypeError('port_root_required');
  const { tables, transport, clock, offer, host: hooks = {} } = options;
  if (offer && typeof clock?.nowMs !== 'function') throw TypeError('port_clock_required');
  let dropCss = null;
  const releaseCss = () => { if (dropCss) { const release = dropCss; dropCss = null; release(); } };
  const startUI = props => {
    dropCss = ensurePortClientCss(doc);
    try { return mount(props); } catch (error) { releaseCss(); throw error; }
  };
  if (!options.offer) {
    const ui = startUI({ ...options, kit, host: { ...hooks,
      result: value => { try { return hooks.result?.(value); } finally { releaseCss(); } },
      cancel: reason => { try { return hooks.cancel?.(reason); } finally { releaseCss(); } },
    } });
    let released = false;
    const dispose = () => { if (released) return; released = true; try { ui.dispose?.(); } finally { releaseCss(); } };
    return Object.freeze({ ...ui, dispose });
  }
  const host = createJobHost({ tables, plugins: portPlugins });
  let ui, disposed = false, origin = null, capture = null, recordingFailed = false, closing = false;
  const runnerClock = () => {
    if (capture !== null) return capture;
    if (origin === null) { origin = clock.nowMs(); return 0; }
    return clock.nowMs() - origin;
  };
  const runner = createRunner({ host, transport, clock: runnerClock, limits: logLimits(tables.jobs), onResult: options.onResult,
    plugin: { mount: ({ task, clock: elapsedClock, record, finish }) => {
      const recordEvent = event => {
        if (closing || disposed) return;
        capture = event.atMs;
        try { if (!record(event)) { recordingFailed = true; throw Error('port_runner_event_rejected'); } }
        finally { capture = null; }
        (hooks.event ?? hooks.onEvent)?.(event);
      };
      ui = startUI({ ...options, kit, task, clock: elapsedClock, host: { ...hooks,
        submit: { taskId: offer.taskId, reqId: 65535 },
        event: recordEvent, onEvent: recordEvent,
        result() { if (recordingFailed) throw Error('port_runner_incomplete');
          // Mount callbacks are fire-and-forget; runner.finish remains available
          // for an exact network retry after the mount has closed.
          return finish().catch(error => { hooks.onError?.(error); return { error: error.message }; }).finally(releaseCss);
        },
        cancel(reason) { closing = true; hooks.cancel?.(reason); runner.dispose(); },
      } });
      return { dispose() { closing = true; try { ui?.dispose?.(); } finally { releaseCss(); } } };
    } },
  });
  const ready = runner.start(offer, { root: options.root }).catch(error => { releaseCss(); throw error; });
  return Object.freeze({ ready, runner, get root() { return ui?.root ?? options.root.querySelector('.pc-port'); },
    update: arg => { if (!disposed) ui?.update?.(arg); }, resize: arg => { if (!disposed) ui?.resize?.(arg); },
    snapshot: () => ({ runner: runner.snapshot(), game: ui?.snapshot?.(), recordingFailed }),
    dispose() { if (disposed) return; disposed = true; runner.dispose(); releaseCss(); },
  });
}
