import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { openGame as original, args } from '../../../../tools/qa/launch.mjs';
import { gpuLease, gpuChromeArgs } from './gpu_observer.mjs';
export { args };
const out = process.env.NX150_EVIDENCE;
if (!out) throw Error('NX150_EVIDENCE required');
const summary = { note: 'Functional evidence only. One unchanged launcher and unchanged diag share this exact returned game/Page. Synthetic cached account A; labelled help clock/position; real NPC80/I1/G20/mechanic. No performance/appearance/Gate B claim.',
  started: new Date().toISOString(), phase: 'boot', openCalls: 0, closeCalls: 0, pageErrors: [], consoleErrors: [], requestFailures: [], httpFailures: [], cases: [],
  sourceHashes: Object.fromEntries(['tools/diag.mjs', 'tools/qa/launch.mjs', 'js/v2/world.js', 'js/v2/street_help_ui.js', 'js/v2/solo/street_help.js', 'tests/v2/fixtures/nx150/browser_probe.mjs'].map(file => [file,
    createHash('sha256').update(fs.readFileSync(new URL('../../../../' + file, import.meta.url))).digest('hex')])) };
const save = () => fs.writeFileSync(path.join(out, 'browser-probe.json'), JSON.stringify({ ...summary, gpuLease }, null, 2) + '\n');
export async function openGame(options) {
  if (options.software) throw Error('NX150 requires native Apple GPU');
  summary.openCalls++; save();
  const game = await original({ ...options, extra: (options.extra || '') + '&v2=1', seed: 150, blockServiceWorkers: true,
    beforeNavigate: async pg => {
      // No session/auth storage is inspected. The fixture identity is captured
      // before registry.init's asynchronous I1 bootstrap observes gameCtx.
      await pg.addInitScript(() => {
        window.__nx150Account = 'A';
        window.__nx150Capture = import('/js/gamehooks.js').then(hooks => {
          const off = hooks.on('worldReady', game => {
            window.__nx150Game = game;
            window.__nx150PriorNet = game.net;
            window.__nx150PriorReturning = game.returning;
            game.returning = true;
            game.net = { online: false, hudIdentity: () => ({ playerId: window.__nx150Account, playerName: 'QA' }) };
            off();
          });
        });
      });
      const origin = `http://${options.host || '127.0.0.1'}:${options.port || 8177}`;
      await pg.route('**/*', route => {
        const url = new URL(route.request().url());
        if (['http:', 'https:'].includes(url.protocol) && url.origin !== origin) return route.abort('blockedbyclient');
        return route.continue();
      });
      pg.on('pageerror', error => { summary.pageErrors.push({ phase: summary.phase, message: String(error) }); save(); });
      pg.on('console', message => { if (message.type() === 'error') { summary.consoleErrors.push({ phase: summary.phase, message: message.text() }); save(); } });
      pg.on('requestfailed', request => { summary.requestFailures.push({ phase: summary.phase, path: new URL(request.url()).pathname, error: request.failure()?.errorText }); save(); });
      pg.on('response', response => { if (response.status() >= 400) { summary.httpFailures.push({ phase: summary.phase, path: new URL(response.url()).pathname, status: response.status() }); save(); } });
      await options.beforeNavigate?.(pg);
    } });
  summary.game = { tier: game.tier, gpu: game.gpu, hpReadyMs: game.hpReadyMs, startReadyMs: game.startReadyMs };
  summary.nativeArgs = gpuChromeArgs(); save();
  try {
    if (!/Apple|Metal/i.test(game.gpu || '') || /SwiftShader|D3D11/i.test(game.gpu || '')) throw Error('native Apple renderer required');
    if (gpuLease.acquisitions !== 1 || gpuLease.active !== 1) throw Error('expected one original GPU lease');
    summary.phase = 'help';
    summary.setup = await game.pg.evaluate(async () => {
      const { createBrowserProbe } = await import('/tests/v2/fixtures/nx150/browser_probe.mjs');
      window.__nx150Probe = await createBrowserProbe(); return window.__nx150Probe.info;
    }); save();
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.prepare()));
    summary.beforeNativeE = await game.pg.evaluate(() => window.__nx150Probe.debug()); save();
    await game.pg.keyboard.press('e');
    summary.cases.push({ ...await game.pg.evaluate(() => window.__nx150Probe.opened()), input: 'native keyboard E' }); save();
    await game.pg.screenshot({ path: path.join(out, 'help-mechanic.png') });
    await game.pg.keyboard.press('Escape');
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.cancelled())); save();
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.modalTakeover())); save();
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.prepare()));
    await game.pg.keyboard.press('e');
    summary.cases.push({ ...await game.pg.evaluate(() => window.__nx150Probe.opened()), input: 'native keyboard E' }); save();
    const plan = await game.pg.evaluate(() => window.__nx150Probe.plan());
    for (const item of plan) {
      await game.pg.evaluate(atMs => window.__nx150Probe.at(atMs), item.atMs);
      if (item.type === 'select') await game.pg.locator('[data-street-help] [data-service-action="part"]').selectOption(item.partId);
      else if (item.type === 'down') await game.pg.keyboard.down('t');
      else if (item.type === 'up') await game.pg.keyboard.up('t');
      else await game.pg.keyboard.press(item.code);
    }
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.completed())); save();
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.flagOff())); save();
    summary.cases.push(await game.pg.evaluate(() => window.__nx150Probe.accountSwitch())); save();
    summary.helpPass = true;
  } catch (error) {
    summary.helpPass = false; summary.probeError = String(error.stack || error); game.errors.push('NX150 help probe: ' + String(error));
    summary.afterFailure = await game.pg.evaluate(() => window.__nx150Probe?.debug()).catch(error => ({ error: String(error) }));
  } finally {
    try { summary.cleanup = await game.pg.evaluate(() => window.__nx150Probe?.dispose()); }
    catch (error) { summary.cleanupError = String(error); game.errors.push('NX150 probe cleanup: ' + String(error)); }
    summary.phase = 'diag'; save();
  }
  // Every original diagnostic assertion/output/error is preserved on this exact
  // game object. The original close still owns Chrome and the original lease.
  const close = game.close; let closed = false;
  game.close = async () => {
    if (closed) return; closed = true; summary.errorsBeforeClose = [...game.errors];
    try { summary.closeCalls++; await close(); }
    finally { summary.finished = new Date().toISOString(); save(); }
  };
  process.once('SIGTERM', async () => { try { await game.close(); } finally { process.exit(143); } });
  return game;
}
