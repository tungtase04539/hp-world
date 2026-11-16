const defaultLoadSync = () => import('./board/sync.js');
const defaultLoadLookSync = () => import('./netlook/sync.js');
const defaultLoadIdSync = () => import('./netid/sync.js');
const defaultLoadIdReport = () => import('./netid/report_ui.js');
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
      let installedApi = installation;
      const loadIdSync = opts.loadIdSync === undefined ? defaultLoadIdSync : opts.loadIdSync;
      if (typeof game.net?.nqId === 'function' && typeof loadIdSync === 'function') {
        const {nqIdSyncEnabled} = await import('./flag.js');
        const search = opts.search ?? globalThis.location?.search ?? '';
        if (nqIdSyncEnabled(search) && !installation.state().disposed) {
          let idSync, reportUI;
          try {
            const idModule = await loadIdSync();
            if (!installation.state().disposed) {
              idSync = idModule.createNqIdSync({game,installation,storage:opts.storage,now:opts.now,events:opts.events,search});
              installedApi = Object.freeze({...installation,dispose(...args) { reportUI?.dispose(); idSync?.dispose(); return installation.dispose(...args); }});
              const loadReport = opts.loadIdReport === undefined ? defaultLoadIdReport : opts.loadIdReport;
              if (typeof loadReport === 'function') {
                const reportModule = await loadReport();
                if (!installation.state().disposed) reportUI = reportModule.createNqIdReportUI({game,sync:idSync,installation,doc:opts.doc});
              }
            }
          } catch { /* Optional identity transport keeps old/offline hosts usable. */ }
        }
      }
      return installedApi;
    });
    installed.set(game, pending);
    pending.catch(() => installed.delete(game));
  }
  return installed.get(game);
}
