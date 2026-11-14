// Explicit native acceptance runner. No browser or server starts on import.
await import('../../../tests/net/register.mjs');
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
const { openGame } = await import('../launch.mjs');
const { tourQuery, roomVerdict, TOUR_ASSETS_SHA } = await import('./tour_lib.mjs');
const { createWalkGrid } = await import('../../../js/nq/interior/layout.js');
const { SITE } = await import('../../../js/nq/site.js');
const { decodePng } = await import('../gfx/png.mjs');
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const BASE = '01503bfb724f5af8fb4cf123baa569be56bcbff5';
const CELLS = Object.fromEntries(['hanh_lang', 'lop_hoc', 'truyen_thong', 'hoi_truong'].map(id => {
  const cell = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/nq/rooms', id + '.json'))); return [cell.id, cell];
}));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };
const json = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

function evidenceServer(out, base) {
  const substitutions = [], missing = new Set(), cached = new Map();
  const fixtures = path.join(out, 'fixtures'); fs.mkdirSync(fixtures, { recursive: true });
  const baseline = base ? execFileSync('git', ['show', BASE + ':js/nq/interior/controller.js'], { cwd: ROOT, timeout: 30000 }) : null;
  const server = http.createServer((req, res) => {
    try {
      const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
      let file = path.resolve(ROOT, rel);
      if (!file.startsWith(ROOT) || !['GET', 'HEAD'].includes(req.method)) throw Error('invalid');
      if (rel === 'js/nq/interior/controller.js' && baseline) { res.setHeader('Content-Type', 'text/javascript'); res.end(baseline); return; }
      if (rel === 'js/nq/interior/actor.js') {
        // Observation only: retain the returned rig through a QA callback. No
        // animation, appearance, positioning or disposal logic is replaced.
        const source = fs.readFileSync(file, 'utf8').replace('rig.setOutfit(outfit);', 'rig.setOutfit(outfit); globalThis.__nqod3Observe?.(rig);');
        res.setHeader('Content-Type', 'text/javascript'); res.end(source); return;
      }
      if (/^assets(?:_lite)?\//.test(rel) && !fs.existsSync(file)) {
        let asset = rel;
        const nq = /^(assets(?:_lite)?)\/n2\/nq_(?:hs|hsw|cn|le)_(male|female)\.glb$/.exec(rel);
        if (nq) {
          asset = `${nq[1]}/n2/cong_so_${nq[2]}.glb`;
          if (!substitutions.some(row => row.request === rel)) substitutions.push({ request: rel, source: asset, sha: TOUR_ASSETS_SHA, reason: 'D1 whole-body stand-in; no outfit assets are published by D3' });
        }
        if (missing.has(asset)) throw Error('missing pinned asset');
        if (!cached.has(asset)) {
          const target = path.join(fixtures, asset); fs.mkdirSync(path.dirname(target), { recursive: true });
          const fd = fs.openSync(target, 'w');
          try { execFileSync('git', ['show', TOUR_ASSETS_SHA + ':' + asset], { cwd: ROOT, timeout: 60000, stdio: ['ignore', fd, 'pipe'] }); cached.set(asset, target); }
          catch { missing.add(asset); throw Error('missing pinned asset'); }
          finally { fs.closeSync(fd); }
        }
        file = cached.get(asset);
      }
      const stat = fs.statSync(file); if (!stat.isFile()) throw Error('missing');
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  return { server, substitutions, missing };
}

function walkingPoint(cell) {
  const grid = createWalkGrid(cell), points = [];
  for (let z = 2; z < cell.D - .5; z += .5) for (let x = .5; x < cell.W - .5; x += .5) {
    const p = { x, z, yaw: 180 };
    if (grid.canStep(p, { x, z: z - 1.5 })) points.push(p);
  }
  points.sort((a, b) => Math.hypot(a.x - cell.W / 2, a.z - cell.D / 2) - Math.hypot(b.x - cell.W / 2, b.z - cell.D / 2));
  if (!points[0]) throw Error('no walking point: ' + cell.id); return points[0];
}

async function observe(page) {
  await page.evaluate(() => {
    const hp = window.__hp, renderer = hp.renderer, render = renderer.render;
    window.__nqod3Frames = []; window.__nqod3Clips = []; window.__nqod3First = [];
    renderer.render = function(scene, camera) {
      const actor = scene.children.find(child => child.name === 'nq-player');
      const beforeCalls = this.info.render.calls, beforeTris = this.info.render.triangles;
      const view = actor && window.__nqod3DetailCamera ? window.__nqod3DetailCamera : camera;
      const value = render.call(this, scene, view);
      if (actor) {
        const rig = window.__nqod3Rig, status = rig?.n1Status(), at = performance.now(), cell = hp.nq.state().cell;
        const counters = { calls: this.info.render.calls - (this.info.autoReset ? 0 : beforeCalls), tris: this.info.render.triangles - (this.info.autoReset ? 0 : beforeTris) };
        window.__nqod3Frame = { scene, camera, counters, at };
        if (!window.__nqod3First.some(row => row.group === actor)) {
          let visibleSkins = 0; actor.traverseVisible(mesh => { if (mesh.isSkinnedMesh) visibleSkins++; });
          window.__nqod3First.push({ group: actor, cell, at, status, visibleSkins });
        }
        const sequence = window.__nqod3Clips;
        if (!sequence.length || sequence.at(-1).clip !== status?.clip || sequence.at(-1).cell !== cell) sequence.push({ cell, at, clip: status?.clip ?? 'procedural' });
        if (window.__nqod3Rise || status?.clip === 'Stand' || status?.clip === 'SitDown' || status?.clip === 'Sit') {
          const hips = actor.getObjectByName('Hips');
          if (hips) { const p = hips.getWorldPosition(new hp.THREE.Vector3()); window.__nqod3Frames.push({ cell, at, clip: status.clip, rise: !!window.__nqod3Rise, hips: p.toArray(), root: actor.position.toArray() }); }
        }
      }
      return value;
    };
  });
}

async function sample(page, seat) {
  return page.evaluate(seat => {
    const hp = window.__hp, frame = window.__nqod3Frame, state = hp.nq.state();
    const indoor = state.indoor ? window.__nqod3Rig : null, rig = indoor ?? hp.player;
    const group = state.indoor ? frame?.scene.getObjectByName('nq-player') : rig.group;
    const root = group?.getObjectByName(rig.gender === 'female' ? 'N1_female' : 'N1_male');
    const hips = root?.getObjectByName('Hips'), p = new hp.THREE.Vector3();
    group?.updateMatrixWorld(true);
    const hipsWorld = hips ? hips.getWorldPosition(p).toArray() : null;
    const hipsLocal = hips ? group.worldToLocal(hips.getWorldPosition(p)).toArray() : null;
    let minSoleY = Infinity, allVerticesMinSoleY = Infinity, visibleN1 = 0, visibleProcedural = 0;
    root?.traverse(mesh => {
      if (!mesh.isSkinnedMesh || mesh.userData.n2OriginalGeometry) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) if (positions.getY(i) < .35) {
        p.fromBufferAttribute(positions, i); mesh.applyBoneTransform(i, p); mesh.localToWorld(p);
        allVerticesMinSoleY = Math.min(allVerticesMinSoleY, p.y);
        if (i % 3 === 0) minSoleY = Math.min(minSoleY, p.y);
      }
    });
    group?.traverseVisible(mesh => { if (mesh.isSkinnedMesh) { if (mesh.name === 'humanoid') visibleProcedural++; else visibleN1++; } });
    const yaw = group?.rotation.y ?? 0, targetYaw = seat ? Math.abs(seat.yaw) <= 2 * Math.PI && !Number.isInteger(seat.yaw) ? seat.yaw : seat.yaw * Math.PI / 180 : yaw;
    const facingError = Math.abs(Math.atan2(Math.sin(yaw - targetYaw), Math.cos(yaw - targetYaw))) * 180 / Math.PI;
    const gl = hp.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { tier: hp.tier, gpu: hp.gpu, renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER), cell: state.cell ?? 'outdoor',
      indoor: indoor?.n1Status() ?? null, indoorLook: indoor ? { gender: indoor.gender, override: indoor.costumeOverride(), outfit: indoor.outfitId() } : null,
      outdoor: { gender: hp.player.gender, override: hp.player.costumeOverride(), outfit: hp.player.outfitId(), status: hp.player.n1Status() },
      root: group?.position.toArray(), hipsWorld, hipsLocal, minSoleY: Number.isFinite(minSoleY) ? minSoleY : null,
      allVerticesMinSoleY: Number.isFinite(allVerticesMinSoleY) ? allVerticesMinSoleY : null, seat: seat ?? null, facingError, visibleN1, visibleProcedural,
      hipsXZError: seat && hipsWorld ? Math.hypot(hipsWorld[0] - seat.x, hipsWorld[2] - seat.z) : null,
      hipsClearance: seat && hipsWorld ? hipsWorld[1] - seat.y : null,
      counters: state.indoor ? frame?.counters : { calls: hp.renderer.info.render.calls, tris: hp.renderer.info.render.triangles }, memory: { ...hp.renderer.info.memory },
      player: state.room?.player ?? null, capturedAt: performance.now() };
  }, seat);
}

async function shot(g, run, out, name, pose, seat) {
  const row = { id: `${run.id}-${name}`, pose, ...(await sample(g.pg, seat)) };
  row.http4xx = g.failedResponses.slice(); row.consoleErrors = g.errors.slice();
  row.roomVerdict = row.cell === 'outdoor' ? null : roomVerdict(row.tier, row.counters);
  row.file = row.id + '.png';
  await g.pg.screenshot({ path: path.join(out, row.file), timeout: 30000 });
  if (row.cell !== 'outdoor') {
    row.detailCamera = await g.pg.evaluate(({ W, D }) => {
      const hp = window.__hp, frame = window.__nqod3Frame, actor = frame.scene.getObjectByName('nq-player');
      const bone = actor.getObjectByName('Hips'), point = bone ? bone.getWorldPosition(new hp.THREE.Vector3()) : actor.position.clone();
      const target = point.clone(); target.y = .8;
      const desired = actor.rotation.y + .7, choices = [];
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8, x = point.x + Math.sin(angle) * 3.2, z = point.z + Math.cos(angle) * 3.2;
        if (x > .3 && x < W - .3 && z > .3 && z < D - .3) choices.push({ x, z, error: Math.abs(Math.atan2(Math.sin(angle - desired), Math.cos(angle - desired))) });
      }
      choices.sort((a, b) => a.error - b.error); const position = choices[0] ?? { x: W / 2, z: D / 2 };
      const camera = new hp.THREE.PerspectiveCamera(45, innerWidth / innerHeight, .05, 100);
      camera.position.set(position.x, 1.8, position.z); camera.lookAt(target); camera.updateMatrixWorld();
      window.__nqod3DetailCamera = camera;
      return { position: camera.position.toArray(), target: target.toArray(), reason: 'QA detail only; default seated camera faces the board and hides the actor' };
    }, CELLS[row.cell]);
    await g.pg.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    row.detailFile = row.id + '-actor.png';
    await g.pg.screenshot({ path: path.join(out, row.detailFile), timeout: 30000 });
    await g.pg.evaluate(() => { window.__nqod3DetailCamera = null; });
  }
  run.rows.push(row); json(path.join(out, row.id + '.json'), row);
  fs.appendFileSync(path.join(out, 'rows.jsonl'), JSON.stringify(row) + '\n');
  console.log('NQOD3_SHOT ' + JSON.stringify({ id: row.id, clip: row.indoor?.clip, y: row.minSoleY, hipXZ: row.hipsXZError, hipClear: row.hipsClearance, verdict: row.roomVerdict }));
  return row;
}

export function makeSheet(out, tier, rows) {
  const entries = rows.filter(row => row.tier === tier), w = 320, h = 180, columns = 4, width = w * columns, height = h * Math.ceil(entries.length / columns);
  if (!entries.length) return;
  const pixels = Buffer.alloc(width * height * 4, 255);
  entries.forEach((row, i) => {
    const img = decodePng(path.join(out, row.detailFile ?? row.file)), scale = Math.min(w / img.width, h / img.height), dw = Math.round(img.width * scale), dh = Math.round(img.height * scale);
    for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
      const from = (Math.min(img.height - 1, Math.floor(y / scale)) * img.width + Math.min(img.width - 1, Math.floor(x / scale))) * 4;
      const to = ((Math.floor(i / columns) * h + y) * width + i % columns * w + x + Math.floor((w - dw) / 2)) * 4;
      img.data.copy(pixels, to, from, from + 4);
    }
  });
  function crc(b) { let c = 0xffffffff; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; }
  function chunk(type, data) { const name = Buffer.from(type), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([name, data]))); return Buffer.concat([n, name, data, c]); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  fs.writeFileSync(path.join(out, `T${tier}-contact.png`), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  json(path.join(out, `T${tier}-contact.json`), entries.map((row, i) => ({ row: Math.floor(i / columns), column: i % columns, file: row.detailFile ?? row.file, pose: row.pose })));
}

export async function runNqod3Shots({ out, probe = false, base = false, tierFilter = null, genderFilter = null, runFilter = null }) {
  fs.mkdirSync(out, { recursive: true });
  const result = { at: new Date().toISOString(), base: BASE, mode: base ? 'base-procedural' : 'candidate', assetsSha: TOUR_ASSETS_SHA, standin: 'same-LOD cong_so_<gender>.glb (D1)', runs: [], ok: false };
  const { server, substitutions, missing } = evidenceServer(out, base);
  let g, earlyBrowser;
  const deadline = setTimeout(() => { result.failure = 'NQOD3 A2 deadline'; void g?.close(); void earlyBrowser?.close(); server.closeAllConnections(); server.close(); }, 80 * 60 * 1000);
  const save = () => json(path.join(out, 'summary.json'), result);
  try {
    // openGame owns the GPU lease. Each browser closes before the next boot.
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const variants = probe ? [{ tier: tierFilter ?? 1, gender: genderFilter ?? 'female', portrait: false }] : [1, 3].flatMap(tier => ['male', 'female'].map(gender => ({ tier, gender, portrait: false }))).concat({ tier: 1, gender: 'female', portrait: true });
    for (const variant of variants.filter(v => (tierFilter === null || v.tier === tierFilter) && (genderFilter === null || v.gender === genderFilter) &&
      (runFilter === null || runFilter === `T${v.tier}-${v.gender}${v.portrait ? '-portrait' : ''}`))) {
      const run = { ...variant, id: `T${variant.tier}-${variant.gender}${variant.portrait ? '-portrait' : ''}`, rows: [] }; result.runs.push(run); save();
      try {
        g = await openGame({ port: server.address().port, quality: 'full', start: false, seed: 20113,
          viewport: variant.portrait ? { width: 430, height: 932 } : { width: 1280, height: 720 }, mobile: variant.portrait, deviceScaleFactor: 1,
          initialStorage: { 'hp3d.appearance.v1': JSON.stringify({ gender: variant.gender }), 'hp3d.nq.uniform.v1': JSON.stringify({ on: true, look: 'hs' }) },
          extra: tourQuery(variant.tier, 'flag', true), blockServiceWorkers: true, captureNetwork: true, chromeArgs: ['--use-angle=metal'],
          beforeNavigate: async page => { earlyBrowser = page.context().browser(); await page.addInitScript(() => { window.__nqod3Observe = rig => { window.__nqod3Rig = rig; }; }); }
        });
        g.pg.setDefaultTimeout(30000);
        await g.pg.evaluate(async gender => {
          for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
          document.querySelector(`#appearanceChoice [data-gender="${gender}"]`)?.click();
          const solo = document.querySelector('#mpSolo');
          if (solo && !solo.disabled && getComputedStyle(solo).display !== 'none') solo.click(); else document.querySelector('#startBtn')?.click();
          const source = window.__hp.player;
          source.setCostumeOverride('nq_hs'); if (source.gender !== gender) source.setGender(gender); source.setOutfit(0); await source.ready;
        }, variant.gender);
        await g.pg.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 60000 });
        if (variant.portrait && await g.pg.locator('#rotateDismiss').isVisible()) await g.pg.locator('#rotateDismiss').click();
        await g.pg.waitForFunction(() => !!window.__hp?.nq, null, { timeout: 30000 }); await g.pg.evaluate(() => window.__hp.nq.ready);
        await g.cleanUI();
        for (const selector of ['#coach-overlay .lean-coach-close', '[data-coach="resident.later"]']) if (await g.pg.locator(selector).first().isVisible()) await g.pg.locator(selector).first().click();
        const identity = await g.pg.evaluate(() => ({ tier: window.__hp.tier, gpu: window.__hp.gpu })); run.identity = identity;
        if (identity.tier !== variant.tier || !/Apple/.test(identity.gpu) || /SwiftShader|software/i.test(identity.gpu)) throw Error('Apple GPU/tier required');
        await observe(g.pg);
        await g.pg.evaluate(gate => window.__hp.teleport(gate.x, gate.z, (gate.yaw + 180) * Math.PI / 180, .12, 3.5), SITE.gate); await g.pg.waitForTimeout(600);
        if (!variant.portrait) await shot(g, run, out, 'gate', 'outdoor Idle');
        const rooms = probe || variant.portrait ? ['nq_lop_hoc'] : Object.keys(CELLS);
        for (const cell of rooms) {
          const beforeRequests = g.networkRequests.map(u => new URL(u).pathname).filter(p => /\/n2\/nq_/.test(p)).length;
          if (!await g.pg.evaluate(cell => window.__hp.nq.qa.enter(cell), cell)) throw Error('enter failed: ' + cell);
          const afterRequests = g.networkRequests.map(u => new URL(u).pathname).filter(p => /\/n2\/nq_/.test(p)).length;
          (run.indoorRequests ??= []).push({ cell, before: beforeRequests, after: afterRequests, added: afterRequests - beforeRequests });
          if (!await g.pg.evaluate(point => window.__hp.nq.qa.walkTo(point), walkingPoint(CELLS[cell]))) throw Error('walkTo failed');
          await g.pg.waitForTimeout(400);
          if (!variant.portrait) {
            await shot(g, run, out, `${cell}-idle`, 'stand Idle');
            await g.pg.keyboard.down('ArrowUp'); await g.pg.waitForTimeout(800); await shot(g, run, out, `${cell}-walk`, 'walk mid-stride'); await g.pg.keyboard.up('ArrowUp');
          }
          if (cell === 'nq_lop_hoc' || cell === 'nq_hoi_truong') {
            const seat = CELLS[cell].seats.find(s => s.id === (cell === 'nq_lop_hoc' ? 'seat_01' : 'seat_1_1'));
            if (!await g.pg.evaluate(id => window.__hp.nq.qa.walkTo('sit:' + id), seat.id)) throw Error('seat approach unavailable: ' + seat.id);
            if (!await g.pg.evaluate(id => window.__hp.nq.qa.act('sit:' + id), seat.id)) throw Error('sit failed: ' + seat.id);
            await g.pg.waitForTimeout(500);
            if (!variant.portrait) await shot(g, run, out, `${cell}-sitdown`, 'SitDown ~0.5s', seat);
            if (!base) await g.pg.waitForFunction(() => window.__nqod3Rig?.n1Status().clip === 'Sit', null, { timeout: 6000 });
            await g.pg.waitForTimeout(2100); await shot(g, run, out, `${cell}-sit`, 'Sit settled', seat);
            await g.pg.evaluate(() => { window.__nqod3Rise = true; return window.__hp.nq.qa.act('stand'); }); await g.pg.waitForTimeout(500);
            if (!variant.portrait) await shot(g, run, out, `${cell}-stand-mid`, 'Stand mid', seat);
            if (!base) await g.pg.waitForFunction(() => window.__nqod3Rig?.n1Status().clip === 'Idle', null, { timeout: 6000 });
            if (!base) await g.pg.waitForFunction(() => {
              const p = window.__hp.nq.state().room?.player, root = window.__nqod3Rig?.group.position;
              return p && root && Math.hypot(root.x - p.x, root.y - p.y, root.z - p.z) < 1e-5;
            }, null, { timeout: 6000 });
            await g.pg.waitForTimeout(300);
            if (!variant.portrait) await shot(g, run, out, `${cell}-stand-end`, 'after Stand');
            await g.pg.evaluate(() => { window.__nqod3Rise = false; });
          }
          await g.pg.evaluate(() => window.__hp.nq.qa.leave());
        }
        if (!probe && !base && variant.tier === 1 && variant.gender === 'female' && !variant.portrait) {
          await g.pg.evaluate(async () => {
            const hp = window.__hp; hp.player.setCostumeOverride(null); await hp.player.ready;
            const { applyNqUniform } = await import('/js/nq/role/uniform.js');
            const { uniformBadgeCanvas } = await import('/js/nq/tex/uniform_badge.js');
            const { contentTable, contentText } = await import('/js/shared/ui_text.js');
            const data = await (await fetch('/content/nq/uniform.json')).json(), table = contentTable(data, 'content/nq/uniform.json');
            const texture = new hp.THREE.CanvasTexture(uniformBadgeCanvas(contentText(table, 'badge', 'vi'))); texture.colorSpace = hp.THREE.SRGBColorSpace;
            window.__nqod3SourceTexture = texture; window.__nqod3SourceUndo = applyNqUniform(hp.player.group.getObjectByName('N1_female'), { texture, colors: table.colors });
          });
          await g.pg.evaluate(() => window.__hp.nq.qa.enter('nq_lop_hoc')); await g.pg.waitForTimeout(500);
          await shot(g, run, out, 'null-override-idle', 'override null + source uniform marker');
          await g.pg.evaluate(() => window.__hp.nq.qa.walkTo('sit:seat_01')); await g.pg.evaluate(() => window.__hp.nq.qa.act('sit:seat_01'));
          await g.pg.waitForFunction(() => window.__nqod3Rig?.n1Status().clip === 'Sit', null, { timeout: 6000 });
          await g.pg.waitForTimeout(2100); await shot(g, run, out, 'null-override-sit', 'override null Sit', CELLS.nq_lop_hoc.seats[0]);
          await g.pg.evaluate(() => window.__hp.nq.qa.leave());
        }
        await g.pg.evaluate(() => window.__hp.nq.qa.enter('nq_lop_hoc')); await g.pg.evaluate(() => window.__hp.nq.qa.leave()); await g.pg.waitForTimeout(400);
        run.leak = { before: await g.pg.evaluate(() => ({ ...window.__hp.renderer.info.memory })), cycles: [] };
        for (let i = 0; i < 3; i++) {
          const entered = await g.pg.evaluate(() => window.__hp.nq.qa.enter('nq_lop_hoc')); await g.pg.waitForTimeout(100); await g.pg.evaluate(() => window.__hp.nq.qa.leave()); await g.pg.waitForTimeout(100);
          run.leak.cycles.push({ entered, ...(await g.pg.evaluate(() => ({ ...window.__hp.renderer.info.memory }))) });
        }
        run.leak.after = await g.pg.evaluate(() => ({ ...window.__hp.renderer.info.memory }));
        run.outdoorAfterLeak = await g.pg.evaluate(() => ({ status: window.__hp.player.n1Status(), gender: window.__hp.player.gender, override: window.__hp.player.costumeOverride(), outfit: window.__hp.player.outfitId() }));
        Object.assign(run, await g.pg.evaluate(() => ({ clips: window.__nqod3Clips, poseTrace: window.__nqod3Frames, firstFrames: window.__nqod3First.map(({ group, ...row }) => row) })));
        run.rises = Object.values(CELLS).filter(cell => cell.seats.length).map(cell => {
          const frames = run.poseTrace.filter(frame => frame.rise && frame.cell === cell.id), seat = cell.seats[0];
          const step = key => Math.max(0, ...frames.slice(1).map((frame, i) => Math.hypot(...frame[key].map((v, j) => v - frames[i][key][j]))));
          return { cell: cell.id, frames: frames.length, maxRootStep: step('root'), maxHipStep: step('hips'),
            maxHeldHipDrift: Math.max(0, ...frames.filter(frame => frame.clip === 'Stand').map(frame => Math.hypot(frame.hips[0] - seat.x, frame.hips[2] - seat.z))) };
        }).filter(rise => rise.frames);
        run.ok = true;
      } catch (error) { run.failure = error.stack; console.error(error.stack); }
      finally {
        if (g) { run.errors = g.errors.slice(); run.http4xx = g.failedResponses.slice(); run.assetRequests = g.networkRequests.map(u => new URL(u).pathname).filter(p => /^\/assets/.test(p)); await g.close(); g = null; }
        else await earlyBrowser?.close(); earlyBrowser = null; save();
      }
    }
    const rows = result.runs.flatMap(run => run.rows); for (const tier of [1, 3]) makeSheet(out, tier, rows);
    result.substitutions = substitutions; result.missingPinnedAssets = [...missing]; result.ok = result.runs.every(run => run.ok);
  } catch (error) { result.failure = error.stack; console.error(error.stack); }
  finally { clearTimeout(deadline); await g?.close(); server.closeAllConnections(); if (server.listening) await new Promise(resolve => server.close(resolve)); save(); }
  console.log('NQOD3_A2 ' + JSON.stringify({ ok: result.ok, runs: result.runs.map(run => ({ id: run.id, ok: run.ok, shots: run.rows.length, failure: run.failure })) }));
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), out = args.find(arg => !arg.startsWith('--'));
  if (!out) throw Error('usage: node tools/qa/nq/nqod3_shots.mjs <own-evidence-directory> [--probe] [--base] [--tier=1|3] [--gender=male|female] [--run=T1-female]');
  const tierArg = args.find(arg => arg.startsWith('--tier='));
  const genderArg = args.find(arg => arg.startsWith('--gender='));
  const runArg = args.find(arg => arg.startsWith('--run='));
  const result = await runNqod3Shots({ out: path.resolve(out), probe: args.includes('--probe'), base: args.includes('--base'), tierFilter: tierArg ? Number(tierArg.slice(7)) : null, genderFilter: genderArg ? genderArg.slice(9) : null, runFilter: runArg ? runArg.slice(6) : null });
  if (!result.ok) process.exitCode = 1;
}
