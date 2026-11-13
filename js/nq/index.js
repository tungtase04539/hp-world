const defaultLoadSync = () => import('./board/sync.js');
const installed = new WeakMap();

export async function installNq(game, opts={}) {
  if (!game || typeof game !== 'object') throw new TypeError('nq_invalid_host');
  if (!installed.has(game)) {
    const pending = import('./glue/install.js').then(module => module.createInstallation(game, {loadSync:defaultLoadSync, ...opts}));
    installed.set(game, pending);
    pending.catch(() => installed.delete(game));
  }
  return installed.get(game);
}
