// The original launch implementation is reused with box-only flags. No runtime
// module, diagnostic threshold or finding is filtered or replaced.
import fs from 'node:fs';
import path from 'node:path';
import { openGame as original, args } from '../../../../tools/qa/launch.mjs';
export { args };
export async function openGame(options) {
  const game = await original({ ...options, software: true, viewport: { width: 640, height: 360 }, deviceScaleFactor: 1,
    blockServiceWorkers: true, seed: 8303, extra: (options.extra || '') + '&aq=0&time=12&timefreeze=1',
    chromeArgs: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--disable-sync'] });
  if (game.hpReadyMs) {
    await game.pg.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), { timeout: 180000 });
    await game.pg.evaluate(() => {
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      const button = document.getElementById('mpSolo') || document.getElementById('startBtn'); button?.click();
    });
    await game.pg.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), { timeout: 180000 });
  }
  const close = game.close;
  game.close = async () => {
    try {
      const extra = await game.pg.evaluate(() => ({
        entered: document.getElementById('titleScreen')?.classList.contains('hidden'),
        assets: window.__hp?.assetFetchLog?.(), tier: window.__hp?.tier, gpu: window.__hp?.gpu,
      })).catch(error => ({ error: String(error) }));
      fs.mkdirSync(process.env.NX03_DIAG_OUT, { recursive: true });
      fs.writeFileSync(path.join(process.env.NX03_DIAG_OUT, 'browser.json'), JSON.stringify({ errors: game.errors, ...extra }, null, 2));
    } finally { await close(); }
  };
  return game;
}
