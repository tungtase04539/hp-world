#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireGpu } from '../../qa/gpulock.mjs';
import { PW_URL } from '../../qa/pw.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { readGlb, writeGlb, replaceImages, imageBytes } from '../../lib/glb_io.mjs';
import { texelAnatomy } from '../nqo/anatomy.mjs';
import { prepareMasks } from '../nqocq2/preview.mjs';
import { PATHS, sha256, jsonBytes } from '../nqocq2/bundle.mjs';
import { runtimePolicy } from '../nqo/runtime_motion.mjs';
import { assertRuntimePolicy } from '../nqo/audit.mjs';
import { cleanMaster, projectIdeal, nativeGlyphMetrics } from './texture.mjs';

const root = path.resolve(fileURLToPath(new URL('../../../', import.meta.url)));
const json = async name => JSON.parse(await fs.readFile(name, 'utf8'));
const mime = name => ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }[path.extname(name)] ?? 'application/octet-stream');
const save = async (name, bytes) => { await fs.mkdir(path.dirname(name), { recursive: true }); await fs.writeFile(name, bytes); };
const need = (ok, why) => { if (!ok) throw Error('NQOCQ3 ' + why); };

export async function prepareIdeal(out, inputs) {
  const sharp = getSharp(), master = await cleanMaster(await fs.readFile(inputs.logo)), rows = [];
  await save(path.join(out, 'ideal-art/owner-clean.png'), master.png);
  await save(path.join(out, 'ideal-art/owner-glyphs.png'), await sharp(master.labels, { raw: { width: master.width, height: master.height, channels: 4 } }).png().toBuffer());
  for (const row of inputs.files.filter(r => /^P[1278]$/.test(r.id))) {
    const bytes = await fs.readFile(path.join(out, 'rel1', row.path)); need(sha256(bytes) === row.sha256, 'ideal R1 SHA');
    const glb = readGlb(bytes), p = glb.json.meshes[0].primitives[0], m = glb.json.materials[p.material];
    const baseIndex = glb.json.textures[m.pbrMetallicRoughness.baseColorTexture.index].source;
    const { data, info } = await sharp(imageBytes(glb, baseIndex)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const anatomy = texelAnatomy(glb, info.width, info.height), header = await json(path.join(inputs.previous, 'frozen', row.tag, 'surface.json'));
    const chartBytes = await fs.readFile(path.join(inputs.previous, 'frozen', row.tag, header.chart.file));
    need(sha256(chartBytes) === header.chart.sha256, 'ideal frozen source charts');
    const sourceCharts = new Uint32Array(chartBytes.buffer, chartBytes.byteOffset, chartBytes.byteLength / 4), charts = new Uint32Array(info.width * info.height);
    const regionBytes = await fs.readFile(path.join(inputs.previous, 'frozen', row.tag, header.region.file)), skinBytes = await fs.readFile(path.join(inputs.previous, 'frozen', row.tag, header.skin.file));
    need(sha256(regionBytes) === header.region.sha256 && sha256(skinBytes) === header.skin.sha256, 'ideal frozen cloth/skin');
    const sourceRegion = new Uint16Array(regionBytes.buffer, regionBytes.byteOffset, regionBytes.byteLength/2), frozenRegion = new Uint16Array(charts.length), frozenSkin = new Uint8Array(charts.length);
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++)
      { const j = Math.floor((y + .5) * header.height / info.height) * header.width + Math.floor((x + .5) * header.width / info.width), i=y*info.width+x;
        charts[i]=sourceCharts[j]; frozenRegion[i]=sourceRegion[j]; frozenSkin[i]=skinBytes[j]; }
    const ideal = projectIdeal(data, anatomy, master, charts, { frozenRegion, frozenSkin }), encode = raw => sharp(raw, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
    const idealMap = await encode(ideal.rgba), idealGlb = writeGlb(replaceImages(glb, new Map([[baseIndex, { bytes: idealMap, mimeType: 'image/png' }]])));
    const name = row.id + '_' + row.tier, paths = {};
    for (const [role, raw] of [['clean', ideal.clean], ['glyphs', ideal.labels], ['support', ideal.support]]) {
      const file = 'ideal-art/' + name + '_' + role + '.png', png = await encode(raw);
      await save(path.join(out, file), png); paths[role] = { file, sha256: sha256(png) };
    }
    const glbFile = 'ideal/' + row.path; await save(path.join(out, glbFile), idealGlb);
    const donorFile = 'ideal-art/' + name + '_donors.json'; await save(path.join(out, donorFile), jsonBytes(ideal.changes));
    rows.push({ ...row, glbFile, idealSha256: sha256(idealGlb), ...ideal.metrics, paths,
      donorFile, donorSha256: sha256(jsonBytes(ideal.changes)), sourceR1Sha256: row.sha256, masterSha256: master.metrics.pngSha256 });
    console.log('NQOCQ3_IDEAL ' + row.id + ' ' + row.tier + ' scale=1.15 missingDonors=' + ideal.metrics.missingDonors);
  }
  const result = { schema: 'hp.nqocq3-ideal-layout/1', master: master.metrics, rows, candidate: false };
  await save(path.join(out, 'ideal-layout.json'), jsonBytes(result)); return result;
}

export async function captureBaseline(out, { waitMs = 10 * 60 * 1000 } = {}) {
  const inputs = await json(path.join(out, 'inputs.json')), baseline = await json(path.join(out, 'baseline.json'));
  need(baseline.inputsSha256 === sha256(await fs.readFile(path.join(out, 'inputs.json'))), 'baseline inputs changed');
  assertRuntimePolicy(inputs.runtimePolicy);
  const preview = path.join(out, 'baseline-preview'); need(!await fs.stat(path.join(preview, 'index.json')).catch(() => null), 'BASE captures already exist');
  await fs.mkdir(preview, { recursive: true });
  const ideal = await prepareIdeal(out, inputs), sharp = getSharp();
  const oldConfig = await json(path.join(inputs.previous, 'inputs.json'));
  const masks = await prepareMasks(inputs.previous, oldConfig, path.join(preview, 'source-masks'));
  const maskMap = new Map(masks.map(m => ['mask/' + m.file, path.join(preview, 'source-masks', m.file)]));
  const assets = new Map();
  for (const name of PATHS) {
    const row = inputs.files.find(r => r.path === name), bytes = await fs.readFile(path.join(out, 'rel1', name));
    need(sha256(bytes) === row.sha256, 'BASE asset changed'); assets.set('rel1/' + name, { bytes, sha256: row.sha256 });
  }
  for (const row of ideal.rows) {
    const bytes = await fs.readFile(path.join(out, row.glbFile)); need(sha256(bytes) === row.idealSha256, 'ideal changed');
    assets.set(row.glbFile, { bytes, sha256: row.idealSha256 });
  }
  const source = await fs.readFile(path.join(root, 'js/n1_character.js'), 'utf8'), policy = {
    sole: source.match(/^function soleSamples\(geometry\) \{[\s\S]*?^\}/m)?.[0],
    align: source.match(/^  function alignSoles\(\) \{[\s\S]*?^  \}/m)?.[0],
    change: source.match(/^  function change\(next, once = false\) \{[\s\S]*?^  \}/m)?.[0], ...runtimePolicy,
  };
  need(policy.sole && policy.align && policy.change, 'runtime camera policy functions');
  const index = { schema: 'hp.nqocq3-baseline-preview/1', base: inputs.BASE, R1: inputs.R1, inputsSha256: baseline.inputsSha256,
    idealLayoutSha256: sha256(await fs.readFile(path.join(out, 'ideal-layout.json'))), files: inputs.files.map(r => ({ path: r.path, sha256: r.sha256 })),
    viewport: [1280, 720], dpr: 1, fov: 60, day: 10, renderer: null, browserCount: 1, repeats: 3,
    details: [], sheets: [], glyphRows: [], masks, ancillary: [], errors: [], candidateCreated: false };
  const server = http.createServer(async (req, res) => {
    try {
      const name = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname.slice(1)); let bytes;
      if (name === 'favicon.ico') { res.writeHead(204).end(); return; }
      if (assets.has(name)) bytes = assets.get(name).bytes;
      else if (maskMap.has(name)) bytes = await fs.readFile(maskMap.get(name));
      else if (name === 'policy.json') bytes = jsonBytes(policy);
      else if (/(?:^|\/)assets(?:_lite)?\/lechan\.glb$/.test(name)) {
        const asset = name.match(/(assets(?:_lite)?\/lechan\.glb)$/)[1];
        bytes = execFileSync('git', ['show', inputs.R1 + ':' + asset], { cwd: root, timeout: 30000, maxBuffer: 64 * 1048576 });
        index.ancillary.push({ path: asset, sha256: sha256(bytes), rendered: false, relativeAlias: true });
      }
      else if (name.startsWith('ideal-art/')) { const file = path.resolve(out, name); need(file.startsWith(out + path.sep), 'ideal traversal'); bytes = await fs.readFile(file); }
      else {
        need(/^(?:lib|js|content|assets)\//.test(name) || name === 'tools/char/nqocq3/preview.html', 'static route');
        const file = path.resolve(root, name); need(file.startsWith(root + path.sep), 'static traversal');
        try { bytes = await fs.readFile(file); } catch (e) {
          if (!/^assets(?:_lite)?\//.test(name)) throw e;
          bytes = execFileSync('git', ['show', inputs.R1 + ':' + name], { cwd: root, timeout: 30000, maxBuffer: 64 * 1048576 });
          index.ancillary.push({ path: name, sha256: sha256(bytes), rendered: false });
        }
      }
      res.writeHead(200, { 'content-type': mime(name), 'cache-control': 'no-store' }).end(bytes);
    } catch (e) { index.errors.push('server ' + e.message); res.writeHead(500).end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  let context, release = () => {};
  try {
    release = await acquireGpu('NQOCQ3 R1 calibration and native ideal', waitMs);
    const { chromium } = await import(PW_URL);
    context = await chromium.launchPersistentContext(path.join(preview, 'browser-profile'), {
      headless: true, executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block',
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
    });
    context.setDefaultTimeout(30000);
    await context.route('**/*', async route => {
      const u = new URL(route.request().url());
      if (u.origin === origin || ['data:', 'blob:', 'about:'].includes(u.protocol)) return route.continue();
      const match = u.pathname.match(/(?:^|\/)(assets(?:_lite)?\/[^?]+)$/);
      if (match && !match[1].includes('..')) {
        try {
          const bytes = execFileSync('git', ['show', inputs.R1 + ':' + match[1]], { cwd: root, timeout: 30000, maxBuffer: 64 * 1048576 });
          index.ancillary.push({ path: match[1], sha256: sha256(bytes), rendered: false, intercepted: true });
          return route.fulfill({ status: 200, contentType: mime(match[1]), body: bytes });
        } catch {}
      }
      index.errors.push('external request denied ' + u.origin + u.pathname); return route.abort();
    });
    const page = context.pages()[0] ?? await context.newPage();
    page.on('pageerror', e => index.errors.push('pageerror ' + e.message));
    page.on('console', m => { if (m.type() === 'error') index.errors.push('console ' + m.text()); });
    page.on('requestfailed', r => index.errors.push('request ' + r.url() + ' ' + r.failure()?.errorText));
    page.on('response', r => { if (r.status() >= 400) index.errors.push('HTTP ' + r.status() + ' ' + r.url()); });
    async function capture(args, file, tags) {
      const result = await page.evaluate(a => window.nqocq3.shot(a), args), png = Buffer.from(result.png, 'base64');
      need(result.meta.sha256 === assets.get(args.url.slice(1))?.sha256, 'served GLB SHA mismatch');
      await save(path.join(preview, file), png);
      const row = { ...tags, ...result.meta, file, pngSha256: sha256(png) }; index.details.push(row);
      return { row, png };
    }
    for (const tier of [1, 3]) {
      await page.goto(origin + '/tools/char/nqocq3/preview.html?qa=1&qaTier=' + tier + '&quality=' + (tier === 1 ? 'lite' : 'full') + '&time=10&timefreeze=1', { waitUntil: 'networkidle', timeout: 120000 });
      await page.waitForFunction(() => window.nqocq3?.ready, null, { timeout: 120000 });
      const gpu = await page.evaluate(() => ({ renderer: window.nqocq3.renderer, tier: window.nqocq3.tier }));
      need(gpu.tier === tier && /Metal/.test(gpu.renderer) && !/SwiftShader|llvmpipe|software/i.test(gpu.renderer), 'real Metal GPU/tier'); index.renderer = gpu.renderer;
      for (const row of inputs.files.filter(r => r.tier === (tier === 1 ? 'lite' : 'full'))) {
        const common = { url: '/rel1/' + row.path, maskUrl: '/mask/' + row.id + '_' + row.tier + '.png' };
        for (let repeat = 0; repeat < 3; repeat++) {
          for (const [crop, angle] of [['torso', 0], ['sleeves', -90], ['back', 180], ['legs', 0]]) for (const mode of ['shaded', 'albedo', 'mask'])
            await capture({ ...common, crop, angle, mode, distanceM: 2 }, `quality/${row.id}_${row.tier}_r${repeat}_${crop}_${mode}.png`, { id: row.id, tierName: row.tier, repeat, type: 'cloth' });
          for (const [plateName, plate] of [['light', '#E8EEF5'], ['dark', '#20242A']]) for (const mode of ['shaded', 'hair-hidden', 'mask'])
            await capture({ ...common, crop: 'hair', distanceM: 2, plate, mode }, `quality/${row.id}_${row.tier}_r${repeat}_hair_${plateName}_${mode}.png`, { id: row.id, tierName: row.tier, repeat, type: 'hair', plateName });
        }
        const idealRow = ideal.rows.find(r => r.path === row.path);
        if (idealRow) {
          const idealCommon = { url: '/' + idealRow.glbFile, crop: 'sleeve', distanceM: 1, noLogoUrl: '/' + idealRow.paths.clean.file };
          for (let repeat = 0; repeat < 3; repeat++) {
            for (const mode of ['shaded', 'albedo', 'disabled', 'mask']) {
              const r = await capture({ ...idealCommon, mode, maskUrl: '/' + idealRow.paths.glyphs.file }, `ideal/${row.id}_${row.tier}_r${repeat}_${mode}.png`, { id: row.id, tierName: row.tier, repeat, type: 'ideal' });
              if (mode === 'mask') {
                const { data, info } = await sharp(r.png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
                index.glyphRows.push({ id: row.id, tier: row.tier, repeat, file: r.row.file, pngSha256: r.row.pngSha256,
                  ...nativeGlyphMetrics({ rgba: data, width: info.width, height: info.height }, ideal.master.glyphs) });
              }
              if (repeat === 0 && mode === 'shaded') {
                const sourceRect = [540, 260, 200, 200], nearestFile = r.row.file.replace('.png', '_nearest.png');
                const nearest = await sharp(r.png).extract({ left: sourceRect[0], top: sourceRect[1], width: sourceRect[2], height: sourceRect[3] }).resize(600, 600, { kernel: 'nearest' }).png().toBuffer();
                await save(path.join(preview, nearestFile), nearest); Object.assign(r.row, { sourceRect, nearestFile, nearestSha256: sha256(nearest), scale: 3, measurementFromNative: true });
              }
            }
          }
        }
        console.log('NQOCQ3_BASE_PREVIEW ' + row.id + ' ' + row.tier + ' repeats=3 ideal=' + Boolean(idealRow));
        await save(path.join(preview, 'checkpoint.json'), jsonBytes(index));
      }
    }
    need(!index.errors.length, 'BASE preview errors: ' + index.errors.join('; '));
  } catch (e) { index.errors.push('runner ' + e.stack); throw e; }
  finally {
    await context?.close(); release(); await new Promise(resolve => server.close(resolve));
    index.cleanup = { browserCreated: Boolean(context), browserClosed: true, gpuLeaseReleased: true, serverClosed: true };
    await save(path.join(preview, 'index.json'), jsonBytes(index));
  }
  return index;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2); const out = args[args.indexOf('--out') + 1];
  try { need(out && args.includes('--out'), '--out required'); await captureBaseline(path.resolve(out)); }
  catch (e) { console.error(e.stack); process.exitCode = 1; }
}
