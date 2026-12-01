import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openGame as original, args } from '../../../../tools/qa/launch.mjs';
import { gpuLease, gpuChromeArgs } from './gpu_observer.mjs';
export { args };
const out = process.env.NX18_EVIDENCE;
if (!out) throw Error('NX18_EVIDENCE is required for the composition session');
fs.mkdirSync(out, { recursive: true });
const sourceHashes = Object.fromEntries(['tools/diag.mjs', 'tools/qa/launch.mjs', 'js/jobs4/port/props.js', 'js/jobs4/port/material_port.js']
  .map(file => [file, crypto.createHash('sha256').update(fs.readFileSync(new URL('../../../../' + file, import.meta.url))).digest('hex')]));
const summary = { started: new Date().toISOString(), phase: 'boot', originalOpenGameCalls: 0, originalCloseCalls: 0,
  sourceHashes, consoleErrors: [], pageErrors: [], requestErrors: [], responses: [], blockedExternal: [], cases: [], profiles: [], resourceFailures: [],
  note: 'One original openGame and one unchanged diag on the same Page. Hardware functionality/draw/resource counts; no FPS, GPU timing, VRAM or Gate B claim.' };
const save = () => fs.writeFileSync(path.join(out, 'browser-composition.json'), JSON.stringify({ ...summary, gpuLease }, null, 2) + '\n');
export async function openGame(options) {
  if (options.software) throw Error('NX18 requires the native hardware GPU path');
  summary.originalOpenGameCalls++; save();
  const game = await original({ ...options, captureNetwork: true, seed: 1818, blockServiceWorkers: true,
    beforeNavigate: async pg => {
      const localOrigin = `http://${options.host || '127.0.0.1'}:${options.port || 8177}`;
      await pg.route('**/*', route => {
        const url = new URL(route.request().url());
        if (!['http:', 'https:'].includes(url.protocol) || url.origin === localOrigin) return route.continue();
        summary.blockedExternal.push({ origin: url.origin, path: url.pathname }); save(); return route.abort('blockedbyclient');
      });
      pg.on('console', message => { if (message.type() === 'error') { summary.consoleErrors.push({ phase: summary.phase, message: message.text() }); save(); } });
      pg.on('pageerror', error => { summary.pageErrors.push({ phase: summary.phase, message: String(error) }); save(); });
      pg.on('requestfailed', request => { summary.requestErrors.push({ phase: summary.phase, path: new URL(request.url()).pathname, error: request.failure()?.errorText }); save(); });
      pg.on('response', response => { if (response.status() >= 400) { summary.responses.push({ phase: summary.phase, path: new URL(response.url()).pathname, status: response.status() }); save(); } });
      await options.beforeNavigate?.(pg);
    },
  });
  summary.game = { tier: game.tier, gpu: game.gpu, hpReadyMs: game.hpReadyMs, startReadyMs: game.startReadyMs };
  summary.nativeArgs = gpuChromeArgs(); summary.leaseBeforeComposition = { ...gpuLease }; save();
  try {
    summary.phase = 'composition';
    summary.renderer = await game.pg.evaluate(async () => {
      const { createComposition } = await import('/tests/v2/fixtures/nx18/browser_composition.mjs');
      window.nx18Composition = await createComposition(); return window.nx18Composition.info;
    });
    if (!/Apple|Metal/i.test(summary.renderer.gpu) || /SwiftShader|D3D11/i.test(summary.renderer.gpu)) throw Error('NX18 renderer is not native Apple/Metal');
    if (gpuLease.acquisitions !== 1 || gpuLease.active !== 1) throw Error('NX18 expected exactly one original GPU lease');
    for (const profile of ['T1', 'T3']) {
      const prepared = await game.pg.evaluate(profile => window.nx18Composition.begin(profile), profile);
      summary.profiles.push({ profile, prepared }); save();
      for (const name of ['stevedore', 'crane', 'pilot', 'welder', 'truck']) {
        try {
          summary.phase = `composition:${profile}:${name}`;
          const result = await game.pg.evaluate(name => window.nx18Composition.build(name), name);
          const screenshot = `composition-${profile}-${name}.png`;
          await game.pg.locator('[data-nx18-composition]').screenshot({ path: path.join(out, screenshot), timeout: 60000 });
          summary.cases.push({ profile, name, screenshot, ...result }); save();
        } finally {
          const cleanup = await game.pg.evaluate(() => window.nx18Composition.clear());
          summary.cases.push({ profile, name, cleanup }); save();
        }
      }
      const finished = await game.pg.evaluate(() => window.nx18Composition.finish());
      summary.profiles.push({ profile, finished }); save();
      if (!finished.resourceCheckPass) {
        const failure = { profile, memory: finished.after.memory };
        summary.resourceFailures.push(failure);
        game.errors.push('NX18 profile GPU resources retained: ' + JSON.stringify(failure));
        save();
      }
    }
    summary.compositionPass = summary.resourceFailures.length === 0;
  } catch (error) {
    summary.compositionPass = false; summary.compositionError = String(error.stack || error);
    game.errors.push('NX18 composition: ' + String(error));
  } finally {
    try { summary.shutdown = await game.pg.evaluate(() => window.nx18Composition?.shutdown()); }
    catch (error) { summary.shutdownError = String(error); game.errors.push('NX18 cleanup: ' + String(error)); }
    save();
  }
  if (summary.shutdown?.final?.resourceCheckPass === false) {
    summary.compositionPass = false;
    game.errors.push('NX18 shutdown GPU resources retained: ' + JSON.stringify(summary.shutdown.final.after.memory));
  }
  // diag receives this exact game object and runs all its original assertions.
  summary.phase = 'diag'; save();
  const close = game.close;
  game.close = async () => {
    summary.errorsBeforeClose = [...game.errors];
    summary.finalGame = await game.pg.evaluate(() => ({ tier: window.__hp?.tier, gpu: window.__hp?.gpu,
      assets: window.__hp?.assetFetchLog?.(), flags: { gfx2: new URLSearchParams(location.search).get('gfx2'),
        v2: new URLSearchParams(location.search).get('v2') } })).catch(error => ({ error: String(error) }));
    try { summary.originalCloseCalls++; await close(); }
    finally { summary.finished = new Date().toISOString(); save(); }
  };
  const onSignal = async () => { try { await game.close(); } finally { process.exit(143); } };
  process.once('SIGTERM', onSignal);
  return game;
}
