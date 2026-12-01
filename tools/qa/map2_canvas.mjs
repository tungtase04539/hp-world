// Real browser regression for CSS/backing-store resize feedback (map2 integration).
import assert from 'node:assert/strict';
import { openGame, args } from './launch.mjs';
const a = args(process.argv.slice(2));
const g = await openGame({ port: +a.get('port', '9969'), quality: 'lite' });
try {
  const cdp = await g.ctx.newCDPSession(g.pg);
  const rows = [];
  for (const [width, height, dpr] of [[1366, 900, 1], [1366, 900, 1.25], [1366, 900, 2], [390, 844, 2]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
    await g.pg.waitForTimeout(150);
    const row = await g.pg.evaluate(async () => {
      const { drawMinimap } = await import('./js/map2/index.js');
      const canvas = document.getElementById('minimap');
      drawMinimap(0, 60, Math.PI);
      const before = [canvas.clientWidth, canvas.clientHeight];
      for (let i = 0; i < 500; i++) drawMinimap(180, -456, i / 40);
      return { dpr: devicePixelRatio, before, after: [canvas.clientWidth, canvas.clientHeight], backing: [canvas.width, canvas.height] };
    });
    assert.deepEqual(row.after, row.before, '500 draws must not change CSS dimensions');
    assert.ok(row.after[0] > 0 && row.after[0] <= 210 && row.after[1] <= 165, 'responsive minimap remains bounded');
    assert.deepEqual(row.backing, row.after.map(n => Math.round(n * Math.min(2, row.dpr))));
    rows.push({ viewport: [width, height], ...row });
  }
  assert.deepEqual(g.errors, []);
  console.log(JSON.stringify({ passed: true, draws: 2000, tier: g.tier, gpu: g.gpu, rows }));
} finally { await g.close(); }
