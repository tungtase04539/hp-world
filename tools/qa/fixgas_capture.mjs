// Visual QA for the central fuel station and mounted player; serves either baseline or edited worktree.
// Usage: node tools/qa/fixgas_capture.mjs --port 9891 --out <dir> --quality full|lite
import fs from 'fs';
import path from 'path';
import { openGame, args } from './launch.mjs';

const A = args(), out = A.get('out', 'shots/fixgas');
fs.mkdirSync(out, { recursive: true });
const g = await openGame({ port: A.get('port', '9891'), quality: A.get('quality', 'full'), software: A.has('software'),
  viewport: { width: +A.get('w', '1280'), height: +A.get('h', '720') } });
const findings = { quality: A.get('quality', 'full'), tier: g.tier, gpu: g.gpu, errors: g.errors };
try {
  if (!g.hpReadyMs) throw new Error('Game did not start: ' + g.errors.join('; '));
  const pg = g.pg;
  // openGame can click while the Start button is still disabled; click once it is ready.
  await pg.evaluate(() => {
    if (document.getElementById('hud')?.classList.contains('hidden')) {
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      document.getElementById('startBtn')?.click();
    }
  });
  await pg.waitForFunction(() => !document.getElementById('hud')?.classList.contains('hidden'), { timeout: 10000 });
  await g.cleanUI();
  await pg.evaluate(async () => {
    const ui = await import('./js/ui.js');
    for (let i = 0; i < 12 && ui.isAnyModalOpen(); i++) if (!ui.closeTopModal()) break;
  });
  await pg.evaluate(() => {
    const hp = window.__hp;
    hp.traffic.setEnabled(false); hp.setTime(0.55);
    hp.teleport(194, 35, -Math.PI / 2, 0.04, 0.1);
    hp.player.group.visible = false;
  });
  await pg.waitForTimeout(2600);
  await pg.screenshot({ timeout: 120000, path: path.join(out, 'gas_street.png') });
  await pg.evaluate(() => window.__hp.aerial(222, 35, 82, 260));
  await pg.waitForTimeout(1800);
  await pg.screenshot({ timeout: 120000, path: path.join(out, 'gas_aerial.png') });
  const riderViews = A.has('brief') ? [['male', 'day', 0.55]]
    : ['male', 'female'].flatMap(gender => [['day', 0.55], ['night', 0.88]].map(([clock, time]) => [gender, clock, time]));
  for (const [gender, clock, time] of riderViews) {
    const state = await pg.evaluate(async ({ gender, time, useE }) => {
      const hp = window.__hp;
      hp.aerialOff(); hp.player.setGender(gender); await hp.player.ready;
      const v = hp.vehicles.find(v => v.type === 'motorbike');
      hp.teleport(useE ? v.pos.x + 1.1 : 0, useE ? v.pos.z + 0.3 : 72, 1.15, 0.12, 6.5); hp.setTime(time);
      if (!useE) { v.pos.set(0, hp.gh(0, 72), 72); v.mesh.position.copy(v.pos); }
      v.heading = Math.PI; v.mesh.rotation.y = v.heading; v.vel = 0;
      if (!useE) hp.mount(v);
      hp.player.group.visible = true;
      return { n1: hp.player.n1Status(), body: v.mesh.getObjectByName('player_motorbike')?.geometry?.boundingBox?.toArray?.() || null };
    }, { gender, time, useE: A.has('key-e') });
    if (A.has('key-e')) {
      await pg.evaluate(async () => {
        const ui = await import('./js/ui.js');
        for (let i = 0; i < 12 && ui.isAnyModalOpen(); i++) if (!ui.closeTopModal()) break;
      });
      await pg.keyboard.press('e');
    }
    await pg.waitForTimeout(2200);
    await pg.screenshot({ timeout: 120000, path: path.join(out, `moto_${gender}_${clock}.png`) });
    findings[`${gender}_${clock}`] = { ...state, frame: await pg.evaluate(async () => {
      const hp = window.__hp, v = hp.pState.mounted;
      return { n1: hp.player.n1Status(), mounted: !!v,
        player: hp.player.group.position.toArray(), bike: v?.mesh.position.toArray(),
        playerVisible: hp.player.group.visible, n1Visible: hp.player.group.getObjectByName('N1_' + hp.player.gender)?.visible,
        hudHidden: document.getElementById('hud')?.classList.contains('hidden'),
        modal: (await import('./js/ui.js')).isAnyModalOpen() };
    }) };
  }
  findings.errors = g.errors;
  fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(findings, null, 2));
  console.log(JSON.stringify(findings));
  if (findings.errors.length || riderViews.some(([gender, clock]) => {
    const frame = findings[`${gender}_${clock}`]?.frame;
    return !frame?.mounted || !frame.n1?.loaded || frame.modal;
  })) throw new Error('FIX-GAS capture failed: see check.json');
} finally { await g.close(); }
