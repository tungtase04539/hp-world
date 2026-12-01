import { input } from '../../input.js';

export const TRANSPORT_CONTROL_PORT_VERSION = 1;

// No keyboard translator or touch layout lives here. G5 owns document capture;
// the host input producer owns legacy suppression and the existing touch calls.
export function createTransportControlPort(game, options = {}) {
  const producer = game?.input ?? input;
  if (producer !== input) throw Error('transport_host_input_required');
  let disposed = false, owned = null;
  function claimContextActions(actions) {
    if (disposed) throw Error('transport_controls_disposed');
    if (owned) throw Error('input_context_busy');
    const token = {};
    const releaseInput = producer.claimContextActions(actions, {
      signal: options.signal,
      isInputBlocked: () => !!game?.ui?.isAnyModalOpen?.() || !!game?.photoMode || !!options.isInputBlocked?.(),
    });
    let released = false;
    const release = () => {
      if (released) return; released = true;
      releaseInput();
      options.signal?.removeEventListener('abort', release);
      globalThis.window?.removeEventListener?.('pagehide', release);
      if (owned?.token === token) owned = null;
    };
    owned = { token, release };
    options.signal?.addEventListener('abort', release, { once: true });
    globalThis.window?.addEventListener?.('pagehide', release);
    return release;
  }
  function dispose() { if (disposed) return; disposed = true; owned?.release(); }
  return Object.freeze({ claimContextActions, dispose });
}
