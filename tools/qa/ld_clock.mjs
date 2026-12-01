import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';

const port = Number(process.env.LD_CLOCK_PORT || 10030);
const g = await openGame({ port, quality: 'lite', software: true, captureNetwork: true });
try {
  assert.ok(g.hpReadyMs, g.errors.join(' | '));
  const p = g.pg;
  if (await p.locator('#hud').evaluate(el => el.classList.contains('hidden'))) await p.locator('#startBtn').click();
  await p.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'), null, { timeout: 30000 });
  for (const hour of [6, 12, 18, 0]) {
    await p.evaluate(h => {
      const day = window.__hp.dayNight;
      day.setWallClock(() => Date.UTC(2026, 9, 25, h - 7));
      day.setMode('vietnam');
    }, hour);
    try {
      await p.waitForFunction(h => document.getElementById('clock').textContent.includes(`${String(h).padStart(2, '0')}:00`), hour, { timeout: 60000 });
    } catch (error) {
      console.error('clock probe', await p.evaluate(() => ({ t: __hp.dayNight.t, mode: __hp.dayNight.mode, frozen: __hp.dayNight.frozen, hud: document.getElementById('clock').textContent })));
      throw error;
    }
    const state = await p.evaluate(() => ({ hour: __hp.dayNight.hours, clock: document.getElementById('clock').textContent, night: __hp.dayNight.night }));
    assert.equal(state.hour, hour);
    assert.match(state.clock, new RegExp(`${String(hour).padStart(2, '0')}:00`));
    if (hour === 12) assert.ok(state.night < 0.1);
    if (hour === 0) assert.ok(state.night > 0.9);
    console.log(`VN ${hour}:00 ${JSON.stringify(state)}`);
  }
  if (await p.locator('#dialogue').isVisible()) await p.keyboard.press('Escape');
  await p.locator('#phoneLauncher').click();
  assert.match(await p.locator('#phoneClock').textContent(), /00:00/);
  await p.locator('#phoneHome button[aria-label="Cài đặt"]').click();
  await p.locator('#phoneScreen select').first().selectOption('fast');
  assert.equal(await p.evaluate(() => __hp.dayNight.mode), 'fast');
  await p.locator('#phoneScreen select').first().selectOption('vietnam');
  assert.equal(await p.evaluate(() => __hp.dayNight.mode), 'vietnam');
  assert.deepEqual(g.networkRequests.filter(u => /\/js\/net\/|\/auth\//.test(u)), []);
  if (g.errors.length) {
    const failed = [];
    for (const url of new Set(g.networkRequests.filter(u => u.startsWith(`http://127.0.0.1:${port}/`)))) {
      const response = await p.request.head(url).catch(() => null);
      if (!response || response.status() >= 400) failed.push(`${response?.status() ?? 'network'} ${url}`);
    }
    console.error('failed resources:', failed);
  }
  assert.deepEqual(g.errors, []);
  console.log('solo phone, mode switch, no network and no JS errors: OK');
} finally { await g.close(); }
