// The original launcher is byte-identical to the pinned base and keeps its
// existing native loader/GPU lease. Only the source server uses the base tree.
import fs from 'node:fs';
import { openGame as original, args } from '../../../../tools/qa/launch.mjs';
import { gpuLease, gpuChromeArgs } from './gpu_observer.mjs';
export { args };
const out = process.env.NX150_EVIDENCE;
const summary = { base: '888b95ac119b2e17bd2dddbadded9a2f1035e952', httpFailures: [], pageErrors: [], note: 'Native base diagnostic; same local asset availability, unchanged diagnostic and launcher, no help implementation.' };
const save = () => fs.writeFileSync(out + '/base-browser.json', JSON.stringify({ ...summary, gpuLease }, null, 2) + '\n');
export async function openGame(options) {
  const game = await original({ ...options, seed: 150, blockServiceWorkers: true, extra: (options.extra || '') + '&v2=1', beforeNavigate: async pg => {
    await pg.addInitScript(() => {
      import('/js/gamehooks.js').then(hooks => {
        const off = hooks.on('worldReady', game => { game.net = { online: false, hudIdentity: () => ({ playerId: 'A', playerName: 'QA' }) }; off(); });
      });
    });
    const origin = `http://127.0.0.1:${options.port || 8177}`;
    await pg.route('**/*', route => { const url = new URL(route.request().url()); return ['http:', 'https:'].includes(url.protocol) && url.origin !== origin ? route.abort('blockedbyclient') : route.continue(); });
    pg.on('response', response => { if (response.status() >= 400) { summary.httpFailures.push({ path: new URL(response.url()).pathname, status: response.status() }); save(); } });
    pg.on('pageerror', error => { summary.pageErrors.push(String(error)); save(); });
  } });
  summary.gpu = game.gpu; summary.tier = game.tier; summary.nativeArgs = gpuChromeArgs(); save();
  if (!/Apple|Metal/i.test(game.gpu || '') || /SwiftShader|D3D11/i.test(game.gpu || '')) game.errors.push('NX150 base diagnostic did not use the native Apple GPU');
  const close = game.close;
  game.close = async () => { summary.errors = [...game.errors]; try { await close(); } finally { summary.closed = true; save(); } };
  return game;
}
