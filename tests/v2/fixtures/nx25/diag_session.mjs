// Only the launcher is adapted for CPU/single-session QA. tools/diag.mjs and
// every one of its entity/traffic/hero assertions execute unchanged.
import fs from 'node:fs';
import { chromium } from '/usr/local/lib/node_modules/playwright-core/index.mjs';
export { args } from '../../../../tools/qa/launch.mjs';
export async function openGame() {
  const port = Number(process.env.NX25_CDP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('NX25_CDP_PORT required');
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const pg = browser.contexts().flatMap(ctx => ctx.pages()).find(page => page.url().includes('/index.html'));
  if (!pg) throw Error('NX25 existing game-shot page required');
  const summary = JSON.parse(fs.readFileSync(`${process.env.NX25_BROWSER_OUT || '/work/evidence/nx25'}/shots/nx25-host/summary.json`, 'utf8'));
  const errors = [];
  pg.on('pageerror', e => errors.push(e.message));
  return { pg, errors, hpReadyMs: summary.hpReadyMs, startReadyMs: summary.startReadyMs, tier: summary.tier, gpu: summary.gpu,
    async close() { /* Borrowed session: only /opt/box/game-shot.mjs closes it. */ } };
}
