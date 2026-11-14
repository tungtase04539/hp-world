const defaultLoadSync = () => import('./board/sync.js');
const defaultLoadLookSync = () => import('./netlook/sync.js');
const installed = new WeakMap();

export async function installNq(game, opts={}) {
  if (!game || typeof game !== 'object') throw new TypeError('nq_invalid_host');
  if (!installed.has(game)) {
    const pending = import('./glue/install.js').then(async module => {
      const installation = await module.createInstallation(game, {loadSync:defaultLoadSync, ...opts});
      const loadLookSync = opts.loadLookSync === undefined ? defaultLoadLookSync : opts.loadLookSync;
      if (typeof game.net?.nqLook === 'function' && typeof loadLookSync === 'function') {
        try {
          const lookModule = await loadLookSync();
          if (!installation.state().disposed) lookModule.createNqLookSync({game,installation,storage:opts.storage});
        } catch { /* Optional capability; an old/offline host still installs NQ. */ }
      }
      return installation;
    });
    installed.set(game, pending);
    pending.catch(() => installed.delete(game));
  }
  return installed.get(game);
}
