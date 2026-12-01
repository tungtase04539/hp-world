// One installed game-shot browser, reused over CDP for every G3b stage interaction.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { OVERLAY_SELECTORS, workRect, boundsInside } from './g3b_framing.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const arg = name => { const i = process.argv.indexOf('--' + name); return i < 0 ? null : process.argv[i + 1]; };
const out = path.resolve(arg('out') ?? '/work/evidence/g3b'); fs.mkdirSync(out, { recursive: true });
const save = (name, value) => fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n');
const pause = ms => new Promise(r => setTimeout(r, ms));
const portSocket = net.createServer(); await new Promise(r => portSocket.listen(0, '127.0.0.1', r));
const cdpPort = portSocket.address().port; await new Promise(r => portSocket.close(r));
const log = fs.openSync(path.join(out, 'game-shot.log'), 'w');
const helperArgs = ['/opt/box/game-shot.mjs', '--root', root, '--path', '/index.html?quality=lite', '--name', 'installed-session', '--out', out,
  '--w', '640', '--h', '360', '--shots', '0', '--title-shot', 'off', '--frames', '0', '--settle-s', '120',
  '--ready-timeout-s', '600', '--timeout-s', '900', '--chrome-arg', '--remote-debugging-port=' + cdpPort];
const child = spawn(process.execPath, helperArgs, { cwd: root, stdio: ['ignore', log, log] });
let helperExit = null; child.on('exit', (code, signal) => { helperExit = { code, signal }; });
const report = { command: ['node', ...helperArgs], browserSessions: 1, shots: [], budgets: {}, errors: [], httpErrors: [], failedRequests: [], failures: [],
  sources: Object.fromEntries(['js/jobs4/port/stevedore.js', 'js/jobs4/port/stevedore_props.js', 'css/v2/port/stevedore.css', 'tools/qa/g3b_stage.html', 'tools/qa/g3b_shots.mjs']
    .map(file => [file, createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')])),
  limitations: ['CPU SwiftShader proves behavior and counts; H1 owns real GPU timing.', 'G14 kit-port double in a labelled test stage; real G14 integration belongs to G3h.'] };
let browser, page, cdp, attached = false;
async function checkLayout(name) {
  const layout = await page.evaluate(overlaySelectors => {
    const frame = document.querySelector('.pc-stevedore'), bounds = frame.getBoundingClientRect();
    const selectors = ['.pc-stevedore-manifest', '.pc-port-gauges', '.pc-port-hint', '.pc-stevedore-ghost',
      '.pc-stevedore-stick', '.pc-stevedore-fork-slider', '.pc-port-step', '.pc-port-feedback', 'button'];
    const boxes = [...frame.querySelectorAll(selectors.join(','))].filter(e => e.getClientRects().length).map(e => {
      const r = e.getBoundingClientRect();
      return { name: e.dataset.stevedoreAction ?? e.className ?? e.textContent, x: r.x, y: r.y, width: r.width, height: r.height,
        target: e.matches('button,input,.pc-stevedore-stick'), panel: e.matches('.pc-port-gauges'),
        overflow: e.matches('.pc-port-gauges') && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) };
    });
    const rect = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
    const plates = [], canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    const rgba = colour => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = colour; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    const luminance = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      .reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
    const previousTheme = frame.dataset.theme;
    for (const theme of ['day', 'night']) {
      frame.dataset.theme = theme;
      for (const plate of frame.querySelectorAll('.pc-port-step,.pc-stevedore-ghost,.pc-stevedore-manifest li')) {
        if (!plate.getClientRects().length) continue;
        const style = getComputedStyle(plate), ink = rgba(style.color), backing = rgba(style.backgroundColor);
        const opacity = Number(style.opacity), alpha = ink[3] / 255 * opacity;
        const effectiveInk = ink.slice(0, 3).map((v, i) => v * alpha + backing[i] * (1 - alpha));
        const a = luminance(effectiveInk), b = luminance(backing);
        plates.push({ name: plate.matches('li') ? 'manifest:' + plate.dataset.piece : plate.className, state: plate.dataset.state,
          text: plate.textContent, theme, ink, backing, opacity, contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) });
      }
    }
    frame.dataset.theme = previousTheme;
    const manifest = frame.querySelector('.pc-stevedore-manifest'), manifestBounds = rect(manifest);
    const manifestRows = [...manifest.querySelectorAll('li')].map(row => {
      const style = getComputedStyle(row), range = document.createRange(); range.selectNodeContents(row);
      // Rows can contain separate flex children for the ellipsised name and kg.
      // Element rectangles and glyph rectangles have different y coordinates;
      // measure text fragments only, and inspect the actual ellipsis owner.
      const label = row.querySelector('.pc-stevedore-manifest-name') ?? row, labelStyle = getComputedStyle(label);
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), textRects = [];
      while (walker.nextNode()) { const textRange = document.createRange(); textRange.selectNodeContents(walker.currentNode); textRects.push(...textRange.getClientRects()); }
      return { piece: row.dataset.piece, state: row.dataset.state, text: row.textContent, title: row.title, bounds: rect(row),
        lineCount: new Set(textRects.map(r => r.y)).size, rawRangeLineCount: new Set([...range.getClientRects()].map(r => r.y)).size,
        whiteSpace: style.whiteSpace, textOverflow: labelStyle.textOverflow, overflowX: labelStyle.overflowX, rowTextOverflow: style.textOverflow };
    });
    const fork = frame.querySelector('.pc-stevedore-fork'), capacity = frame.querySelector('.pc-stevedore-fork-capacity');
    const forkLabel = { forklift: frame.dataset.forklift === 'true', layout: frame.dataset.layout, title: fork.title,
      capacity: capacity.textContent, capacityBounds: rect(capacity), statusBounds: rect(frame.querySelector('.pc-stevedore-fork-status')) };
    let sceneWindow = null;
    if (frame.dataset.layout === 'land') {
      const r = selector => rect(frame.querySelector(selector));
      const stage = r('.pc-port-stage'), manifest = r('.pc-stevedore-manifest'), stick = r('.pc-stevedore-stick'), actions = r('.pc-stevedore-actions');
      const left = Math.max(manifest.right, stick.right), right = actions.x;
      const top = Math.max(r('.pc-port-gauges').bottom, ...boxes.filter(b => /pc-port-step|pc-port-feedback|pc-stevedore-ghost/.test(b.name)).map(b => b.y + b.height));
      const bottom = r('.pc-port-hint').y;
      sceneWindow = { x: left, y: top, width: right - left, height: bottom - top, canvas: stage, widthFraction: (right - left) / stage.width,
        manifestWidth: manifest.width, joystickBottomGap: stage.bottom - stick.bottom,
        panelBackground: getComputedStyle(frame.querySelector('.pc-stevedore-manifest')).backgroundColor };
    }
    const stageCanvas = rect(frame.querySelector('.pc-port-stage canvas'));
    const overlayRects = [...frame.querySelectorAll(overlaySelectors.join(','))].filter(e => e.getClientRects().length)
      .map(e => ({ name: e.dataset.stevedoreAction ?? e.className, ...rect(e) }));
    return { bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }, boxes, plates, sceneWindow, canvas: stageCanvas, overlayRects,
      cameraFraming: window.g3bQA.snapshot().cameraFraming,
      cameraMatrices: window.g3bQA.snapshot().cameraMatrices,
      manifest: { bounds: manifestBounds, scrollTop: manifest.scrollTop, rows: manifestRows }, forkLabel };
  }, OVERLAY_SELECTORS);
  layout.workRect = workRect(layout.canvas, layout.overlayRects);
  layout.forkliftMarginNdc = .02;
  const problems = [], epsilon = .5, b = layout.bounds;
  for (const a of layout.boxes) {
    if (a.target && (a.width < 44 || a.height < 44)) problems.push('small_target:' + a.name);
    if (a.x < b.x - epsilon || a.y < b.y - epsilon || a.x + a.width > b.x + b.width + epsilon || a.y + a.height > b.y + b.height + epsilon || a.overflow) problems.push('clipped:' + a.name);
  }
  for (const p of layout.plates) if (p.contrast < 4.5 || p.backing[3] !== 255) problems.push('label_contrast:' + p.name + ':' + p.theme);
  if (layout.manifest.bounds.width <= 132) for (const row of layout.manifest.rows) {
    if (row.lineCount !== 1 || row.whiteSpace !== 'nowrap' || row.textOverflow !== 'ellipsis' || row.overflowX !== 'hidden' || row.bounds.height > 19 || row.title !== row.text) problems.push('manifest_wrap:' + row.piece);
  }
  const heldRow = layout.manifest.rows.find(row => row.state === 'held');
  if (heldRow && (heldRow.bounds.y < layout.manifest.bounds.y || heldRow.bounds.bottom > layout.manifest.bounds.bottom)) problems.push('held_manifest_clipped');
  const f = layout.forkLabel;
  if (f.forklift && (f.title !== 'Tải trọng tối đa 1.500 kg' || f.capacity !== (f.layout === 'land' ? ' ≤1.500 kg' : 'tải ≤1.500 kg') ||
      (f.layout !== 'land' && f.capacityBounds.y < f.statusBounds.bottom))) problems.push('fork_capacity_label');
  const framing = layout.cameraFraming;
  // Retain the previous portrait canvas safety inset as well as the HUD check.
  if (f.forklift && f.layout === 'port' && (!framing || framing.left < -.95 || framing.right > .95 || framing.top > .95 || framing.bottom < -.95)) problems.push('forklift_cropped');
  if (f.forklift) {
    if (!boundsInside(framing, { left: -1, right: 1, bottom: -1, top: 1 })) { if (!problems.includes('forklift_cropped')) problems.push('forklift_cropped'); }
    else if (!layout.workRect.valid || !boundsInside(framing, layout.workRect, layout.forkliftMarginNdc)) problems.push('forklift_under_hud');
  }
  if (layout.sceneWindow && (layout.sceneWindow.widthFraction < .5 || layout.sceneWindow.height < 44)) problems.push('scene_obscured');
  for (let i = 0; i < layout.boxes.length; i++) for (let j = i + 1; j < layout.boxes.length; j++) {
    const a = layout.boxes[i], b = layout.boxes[j];
    if (Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > epsilon &&
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > epsilon) problems.push('overlap:' + a.name + ':' + b.name);
  }
  const result = { name, ...layout, problems, pass: problems.length === 0 };
  report.layouts ??= []; report.layouts.push(result); save('layout-checks.json', report.layouts);
  if (problems.length) report.failures.push(name + ': ' + problems.join(', '));
  save('qa-summary.json', report);
  console.log(JSON.stringify({ layout: name, pass: result.pass, problems, sceneWidthFraction: layout.sceneWindow?.widthFraction }));
  return result;
}
function compact(s) {
  return { ...s, recorded: undefined, state: s.state ? { actor: s.state.actor, carrying: s.state.carrying, forkY: s.state.forkY, phiDeg: s.state.phiDeg,
    drops: s.state.drops, pieces: s.state.pieces.map(p => ({ id: p.id, status: p.status, position: p.position, owner: p.owner, coverage: p.coverage })),
    helpers: s.state.helpers, assistance: s.state.assistance, flags: s.state.flags, finished: s.state.finished } : null };
}
try {
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  for (let i = 0; i < 180; i++) {
    if (helperExit) throw Error('installed game-shot exited before CDP: ' + JSON.stringify(helperExit));
    try { browser = await chromium.connectOverCDP('http://127.0.0.1:' + cdpPort, { timeout: 1000 }); break; } catch { await pause(500); }
  }
  if (!browser) throw Error('CDP attachment timeout'); attached = true;
  const context = browser.contexts()[0];
  for (let i = 0; i < 30 && !context.pages().length; i++) await pause(200);
  page = context.pages()[0];
  if (!page) throw Error('installed helper page missing');
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('requestfailed', r => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) report.failedRequests.push({ url: r.url(), why: r.failure()?.errorText }); });
  page.on('response', r => { if (r.status() >= 400) report.httpErrors.push({ status: r.status(), url: r.url() }); });
  await page.waitForFunction(() => !!window.__hp?.teleport && document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 600000 });
  const helperSummary = path.join(out, 'installed-session/summary.json');
  for (let i = 0; i < 60; i++) { if (fs.existsSync(helperSummary) && JSON.parse(fs.readFileSync(helperSummary)).phase === 'settle') break; await pause(500); }
  const initial = JSON.parse(fs.readFileSync(helperSummary));
  if (initial.phase !== 'settle') throw Error('installed helper has not finished world setup');
  const world = await page.evaluate(() => {
    const hp = window.__hp, requests = performance.getEntriesByType('resource').map(e => new URL(e.name).pathname);
    const last = new Map(); for (const e of hp.assetFetchLog?.() ?? []) last.set(e.url, e);
    return { url: location.href, tier: hp.tier, gpu: hp.gpu, requests, portRequests: requests.filter(p => /\/(js\/jobs4\/port|css\/v2\/port)/.test(p)),
      diag: hp.diag(), traffic: hp.traffic.check(), trafficStats: hp.traffic.stats(), npc4: hp.npc4?.check(),
      boats: hp.vehicles.map(v => ({ type: v.type, x: v.pos.x, z: v.pos.z, height: hp.gh(v.pos.x, v.pos.z), land: v.land })),
      questText: [...document.querySelectorAll('#questList .qprog')].map(e => e.textContent),
      assetFetch: { urls: last.size, failed: [...last.values()].filter(e => e.error) } };
  });
  try { const { checkHerokit } = await import('../check_herokit.mjs'); world.herokit = await checkHerokit(); } catch (e) { world.herokit = { notRun: e.message }; }
  world.flagOffPass = world.portRequests.length === 0;
  const t = world.traffic, tv = Math.max(1, t.vehicles), tw = Math.max(1, t.walkers);
  world.diagProblems = [...world.diag, ...(world.herokit?.problems ?? [])];
  for (const b of world.boats) if ((!b.land && b.height > -.6) || (b.land && b.height < .3)) world.diagProblems.push('vehicle_height:' + b.type);
  for (const [name, bad] of Object.entries({ wrongSide: t.wrongSide > .01 * tv, offRoad: t.offRoad > .01 * tv, overlap: t.overlap > .01 * tv,
    wrongWay: t.wrongWay > 0, walkInBuilding: t.walkInBuilding > .01 * tw, walkOnRoad: t.walkOnRoad > .03 * tw, outside: t.outside > 0 })) if (bad) world.diagProblems.push('traffic:' + name);
  if (world.npc4 && (world.npc4.invalid.length || world.npc4.overCap)) world.diagProblems.push('npc4');
  if (!world.trafficStats.bikes || !world.trafficStats.cars || !(world.trafficStats.walkers || world.npc4?.active)) world.diagProblems.push('traffic:missing_kinds');
  world.diagStatus = world.diagProblems.length ? 'FAIL: inherited world, unchanged boot graph' : 'PASS';
  report.flagOff = world.flagOffPass; report.world = { tier: world.tier, gpu: world.gpu, diagStatus: world.diagStatus, assetFailures: world.assetFetch.failed.length };
  save('flag-off-world.json', world); await page.screenshot({ path: path.join(out, 'flag-off.png'), timeout: 180000 });
  const origin = new URL(page.url()).origin;
  await page.goto(origin + '/tools/qa/g3b_stage.html', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => !!window.g3bQA, null, { timeout: 60000 });
  cdp = await context.newCDPSession(page);
  const cases = [
    { name: 'carrying', width: 1280, height: 720, rank: 'hoc_viec', profile: 'T1', mode: 'carrying' },
    { name: 'aligned', width: 1280, height: 720, rank: 'hoc_viec', profile: 'T1', mode: 'aligned' },
    { name: 'forklift-rack-rain-night', width: 1280, height: 720, rank: 'tho', profile: 'T1', rain: true, night: true, mode: 'aligned', piece: 4 },
    { name: 'foreman', width: 1280, height: 720, rank: 'tho_ca', profile: 'T1', mode: 'before_finish' },
    { name: 'chu-active', width: 1280, height: 720, rank: 'chu', profile: 'T1', night: true, mode: 'before_finish' },
    { name: 't0-landscape', width: 844, height: 390, rank: 'tho', profile: 'T0', rain: true, night: true, reduced: true, mode: 'aligned', piece: 0 },
    { name: 't0-foreman-portrait', width: 390, height: 844, rank: 'tho_ca', profile: 'T0', rain: true, mode: 'before_finish' },
    { name: 't0-foreman-landscape', width: 844, height: 390, rank: 'tho_ca', profile: 'T0', mode: 'before_finish' },
    { name: 'foreman-portrait', width: 390, height: 844, rank: 'tho_ca', profile: 'T1', mode: 'before_finish' },
    { name: 'foreman-landscape', width: 844, height: 390, rank: 'tho_ca', profile: 'T1', mode: 'before_finish' }
  ];
  for (const c of cases) {
    await page.setViewportSize({ width: c.width, height: c.height }); await page.emulateMedia({ reducedMotion: c.reduced ? 'reduce' : 'no-preference' });
    await page.evaluate(c => window.g3bQA.setup(c), c);
    const s = await page.evaluate(c => window.g3bQA.drive(c), c);
    await page.screenshot({ path: path.join(out, c.name + '.png'), timeout: 60000 });
    report.shots.push({ name: c.name, viewport: [c.width, c.height], ...compact(s) });
    await checkLayout(c.name);
    if (s.state?.flags.length) report.failures.push(c.name + ': state flags ' + s.state.flags);
  }
  // A trusted browser touch sequence, including OS-style touchCancel → pointercancel.
  for (const [width, height, suffix] of [[390, 844, 'portrait'], [844, 390, 'landscape'], [1280, 720, 'pc']]) {
  await page.setViewportSize({ width, height }); await page.emulateMedia({ reducedMotion: 'reduce' });
  // Foreman includes all action buttons, helper assignments and the fork slider.
  await page.evaluate(() => window.g3bQA.setup({ rank: 'tho_ca', profile: 'T1' }));
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const rect = await page.locator('[data-stevedore-action=lift]').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }] });
  const holding = await page.evaluate(() => window.g3bQA.advance(1000));
  await page.screenshot({ path: path.join(out, 'touch-hold-' + suffix + '.png'), timeout: 60000 });
  await checkLayout('touch-hold-' + suffix);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  const cancelled = await page.evaluate(() => window.g3bQA.advance(250));
  await page.screenshot({ path: path.join(out, 'touch-cancel-' + suffix + '.png'), timeout: 60000 });
  await checkLayout('touch-cancel-' + suffix);
  report.shots.push({ name: 'touch-hold-' + suffix, viewport: [width, height], ...compact(holding) }, { name: 'touch-cancel-' + suffix, viewport: [width, height], ...compact(cancelled) });
  if (!holding.state.carrying || cancelled.state.carrying || cancelled.held.length || cancelled.state.pieces.some(p => p.status === 'placed')) report.failures.push('touch cancellation failed:' + suffix);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  }
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(profile => window.g3bQA.setup({ rank: 'tho_ca', profile }), profile);
    const s = await page.evaluate(() => window.g3bQA.drive({ mode: 'before_finish' }));
    report.budgets[profile] = { allocations: s.budgets, draw: s.draw, renderer: s.renderer, g: 'N/A: props facade has no renderer' };
  }
  await page.evaluate(() => window.g3bQA.setup({ rank: 'hoc_viec', profile: 'T0' }));
  const completed = await page.evaluate(() => window.g3bQA.drive({ mode: 'complete' })); report.completion = compact(completed);
  if (!completed.disposed || completed.results !== 1 || !completed.estimate.valid || Object.values(completed.leaseCounts).some(n => n !== 0)) throw Error('completion cleanup failed');
  for (const profile of ['T2', 'T3']) {
    await page.setViewportSize({ width: 960, height: 540 });
    const appearance = await page.evaluate(profile => window.g3bQA.appearance(profile), profile);
    await page.screenshot({ path: path.join(out, 'cargo-' + profile.toLowerCase() + '.png'), timeout: 60000 });
    report.shots.push({ name: 'cargo-' + profile.toLowerCase(), viewport: [960, 540], ...appearance });
    if (appearance.cargo.count !== 6 || appearance.cargo.trisPerInstance !== 12 || appearance.cargo.texture) report.failures.push('cargo contract:' + profile);
  }
  await page.evaluate(() => window.g3bQA.cleanup());
  report.finalCssLinks = await page.locator('link[data-port-css]').count();
  for (const shot of report.shots) for (const target of shot.targets ?? []) if (target.width < 44 || target.height < 44) throw Error('small target: ' + shot.name + ':' + target.label);
  // Let the installed helper finish in this same page/session. Its world tier/entry
  // were captured before navigation; complete world resource/diag data is saved above.
  save('qa-summary.json', report);
  while (!helperExit) await pause(500);
  const helperFinal = JSON.parse(fs.readFileSync(helperSummary)); report.helper = { ...helperExit, pass: helperFinal.pass, pageerrors: helperFinal.pageerrors, sameOriginFailed: helperFinal.sameOriginFailed };
  report.pass = report.flagOff && helperExit.code === 0 && helperFinal.pass && !report.errors.length && !report.httpErrors.some(e => /g3b|stevedore/.test(e.url)) && report.finalCssLinks === 0 && !report.failures.length;
} catch (e) { report.fatal = e.stack; report.pass = false; }
finally {
  if (attached && browser) await browser.close().catch(() => {});
  if (!helperExit) child.kill('SIGTERM'); fs.closeSync(log); save('qa-summary.json', report);
}
console.log(JSON.stringify({ pass: report.pass, shots: report.shots.length, errors: report.errors, fatal: report.fatal, out }));
process.exitCode = report.pass ? 0 : 1;
