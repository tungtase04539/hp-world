// E3b: một Chrome cho toàn bộ góc của mỗi tree/tier/time. Chỉ kiểm chức năng/hình ảnh, không đo hiệu năng.
// node --max-old-space-size=512 tools/qa/e3b/shots.mjs --tree /work/base-ro --port 8180 --tier 1 --time 10 --spots all --out /work/evidence/e3b/base-t1
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const args = process.argv.slice(2), arg = (k, d) => args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : d;
const tree = path.resolve(arg('tree', '.')), out = path.resolve(arg('out', '/work/evidence/e3b/shots'));
const tier = +arg('tier', '1'), hour = +arg('time', '10'), label = tree.includes('base') ? 'base' : 'final';
fs.mkdirSync(out, { recursive: true });
const pano = (x, z, h, d = 25, pitch = 0.02) => { const yaw = -h * Math.PI / 180; return [x - Math.sin(yaw) * Math.cos(pitch) * d, z - Math.cos(yaw) * Math.cos(pitch) * d, yaw, pitch, d]; };
const F = JSON.parse(fs.readFileSync(path.join(tree, 'audit/facade_fp.json')));
const pc = id => F.panos.find(p => p[0] === id).slice(1, 3);
export const cameras = {
  hospital: [-950, 470, -Math.PI / 2, 0.18, 140],
  gate: [577, -461, 0, 0.03, 16],
  'tranphu-h180': pano(...pc('pano_231'), 180),
  'tranphu-h225': pano(...pc('pano_231'), 225),
  'tranphu-top': [690, -245, 0, 1.45, 130],
  'hd-016-h000': pano(...pc('pano_016'), 0),
  'hd-017-h045': pano(...pc('pano_017'), 45),
  'hd-019-h000': pano(...pc('pano_019'), 0),
  'hd-top': [460, -860, 0, 1.45, 150],
  'hero-bank': [499.3, -266.8, 0, 0.08, 24],
  'hero-office': [582.4, -235.9, -Math.PI / 2, 0.08, 24],
};
const selected = arg('spots', 'all') === 'all' ? Object.keys(cameras) : arg('spots').split(',');
for (const name of selected) if (!cameras[name]) throw new Error('unknown spot ' + name);
const record = { tree, label, tier, hour, viewport: [640, 360], msaa: 0, assetMode: 'lite assets at every tier (box input)', started: new Date().toISOString(), shots: [], errors: [], requests: [], assetFallbacks: [], runtime: null };
const save = () => fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(record, null, 2));
save();
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '');
  let file = path.resolve(tree, rel || 'index.html');
  if (!file.startsWith(tree + path.sep)) { res.writeHead(403).end(); return; }
  // T3 dùng renderer T3 nhưng hộp chỉ có asset lite. Ánh xạ có ghi bằng chứng, không chép/vendoring asset.
  if (rel.startsWith('assets/') && rel.endsWith('.glb')) {
    const lite = path.join(tree, 'assets_lite', rel.slice(7));
    if (fs.existsSync(lite)) { file = lite; if (!record.assetFallbacks.includes(rel)) record.assetFallbacks.push(rel); }
  }
  fs.stat(file, (error, st) => {
    if (error || !st.isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(resolve => server.listen(+arg('port', '8180'), '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
record.url = `${origin}/index.html?quality=lite&qa=1&qaTier=${tier}&aq=0&labels=0&time=${hour}&timefreeze=1&assetsrc=pages`;
let browser;
try {
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, chromiumSandbox: false, timeout: 180000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--disable-sync', '--disable-features=Translate,MediaRouter,OptimizationHints', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const context = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await context.route('**/*', route => route.request().url().startsWith(origin + '/') || route.request().url().startsWith('data:') ? route.continue() : route.abort());
  // Chỉ trong response của harness: MSAA tắt như cấu hình hộp, cùng cách cho base/final.
  await context.route('**/js/device.js', route => {
    const source=fs.readFileSync(path.join(tree,'js/device.js'),'utf8'),needle='msaa: TIER >= 2 ? 4 : 0';
    if(!source.includes(needle))throw new Error('MSAA QA hook đã đổi; cần rà lại');
    return route.fulfill({contentType:'text/javascript',body:source.replace(needle,'msaa: 0')});
  });
  // Đọc mesh gốc ngay trước freezeStatic gộp mất tên; chỉ response QA, không sửa world trên đĩa.
  await context.route('**/js/world.js', route => {
    const source=fs.readFileSync(path.join(tree,'js/world.js'),'utf8'),needle='world.freezeStatic = (shadowOn) => {';
    if(!source.includes(needle))throw new Error('freezeStatic QA hook đã đổi');
    const hook=`\n    window.__e3bWallBuild=[];scene.traverse(o=>{if(o.name==='cb_wall_dbp')window.__e3bWallBuild.push({position:o.position.toArray(),rotationY:o.rotation.y,width:o.geometry?.parameters?.width,height:o.geometry?.parameters?.height});});\n`;
    return route.fulfill({contentType:'text/javascript',body:source.replace(needle,needle+hook)});
  });
  const page = await context.newPage();
  page.on('pageerror', e => { record.errors.push(e.message); save(); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(origin)) record.requests.push({ path: new URL(r.url()).pathname, status: r.status() }); });
  page.on('requestfailed', r => { if (r.url().startsWith(origin) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) record.requests.push({ path: new URL(r.url()).pathname, error: r.failure()?.errorText }); });
  await page.goto(record.url, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await page.waitForFunction(() => window.__hp?.teleport, null, { timeout: 900000 });
  await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return !b || !b.classList.contains('loading'); }, null, { timeout: 900000 });
  record.entry = await page.evaluate(() => {
    document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const ok = el => el && !el.disabled && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
    for (const id of ['mpSolo', 'startBtn']) { const b = document.getElementById(id); if (ok(b)) { b.click(); return id; } }
    return null;
  });
  await page.waitForFunction(() => { const t = document.getElementById('titleScreen'); return !t || t.classList.contains('hidden'); }, null, { timeout: 600000 });
  record.actualTier = await page.evaluate(({ hour }) => {
    const hp = window.__hp; hp.pinQuality?.(true); hp.setTime?.(hour / 24);
    for (const id of ['hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'gpuWarn']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    return hp.tier;
  }, { hour });
  record.runtimeEarly = await page.evaluate(async hasZone => {
    const hp=window.__hp,D=hp.world?.rbData,zone=hasZone?await import('/js/hdzone.js'):null;
    return {handle:'window.__hp.world.rbData.dead + world.fabric.at',houses:(zone?.HD_KEEP||[]).map(k=>({id:k.id,centroid:k.c,fabricAt:hp.world.fabric?.at(...k.c)})),anchorWall:window.__e3bWallBuild||[]};
  },fs.existsSync(path.join(tree,'js/hdzone.js')));save();
  for (const spot of selected) {
    const teleport = cameras[spot];
    const frameBefore=await page.evaluate(tp => {window.__hp.teleport(...tp);return window.__hp.renderer.info.render.frame;}, teleport);
    await page.waitForTimeout(12000);
    const frames = await page.evaluate(async () => { let n = 0; while (n < 4) { await new Promise(requestAnimationFrame); n++; } return n; });
    await page.waitForFunction(n=>window.__hp.renderer.info.render.frame>=n+4,frameBefore,{timeout:300000});
    const file = `e3b-${label}-t${tier}-${spot}.png`;
    await page.screenshot({ path: path.join(out, file), timeout: 300000 });
    const actual=await page.evaluate(()=>({camera:window.__hp.camera.position.toArray(),frame:window.__hp.renderer.info.render.frame}));
    record.shots.push({ spot, teleport, frames, frameBefore, actual, fixedWaitMs: 12000, file }); save();
    console.log(label, tier, hour, spot);
  }
  record.runtime = await page.evaluate(async hasZone => {
    const hp = window.__hp, world = hp.world, scene = hp.scene, D = world?.rbData;
    const proof = { handle: 'window.__hp.world.rbData.dead + world.fabric.at', hasData: !!D, houses: [], hospitals: [], anchorWall: [], scatterIntersections: [], diag: hp.diag?.() };
    for(const [osm,x,z]of [[1019670903,-945.4,469.1],[1019670902,-944.7,523.4],[1019670905,-982.8,402.9]]){const b=world.fabric?.at(x,z);proof.hospitals.push({osm,b,dead:b>=0?D.dead[b]:null,floors:b>=0?D.floors[b]:null});}
    const zone = hasZone ? await import('/js/hdzone.js') : null;
    if (zone?.HD_KEEP && D) for (const keep of zone.HD_KEEP) {
      const matches = [];
      for (let b = 0; b < D.nB; b++) { let a = 0, x = 0, z = 0; const start = D.vStart[b], end = D.vStart[b+1];
        for (let i = start; i < end; i++) { const j = i + 1 < end ? i+1 : start, q = D.x[i]*D.z[j]-D.x[j]*D.z[i]; a += q; x += (D.x[i]+D.x[j])*q; z += (D.z[i]+D.z[j])*q; }
        x /= 3*a; z /= 3*a; if (Math.hypot(x-keep.c[0],z-keep.c[1]) <= 2) matches.push({ b, centroid: [x,z], dead: D.dead[b], floors: D.floors[b], fabricAt:world.fabric?.at(x,z) }); }
      proof.houses.push({ id: keep.id, matches });
    }
    if(zone?.hdKeepHit&&scene){const matrix=new hp.THREE.Matrix4(),point=new hp.THREE.Vector3();
      scene.traverse(o=>{if(!o.isInstancedMesh||o.name!=='hd_rubble')return;
        for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);const P=[[-.5,-.4],[.5,-.4],[.5,.4],[-.5,.4]].map(([x,z])=>{point.set(x,0,z).applyMatrix4(matrix);return [point.x,point.z];});if(zone.hdKeepHit(P))proof.scatterIntersections.push({name:o.name,instance:i});}
      });
    }
    proof.anchorWall=window.__e3bWallBuild||[];
    return proof;
  }, fs.existsSync(path.join(tree, 'js/hdzone.js')));
  record.assetFetch = await page.evaluate(() => window.__hp.assetFetchLog?.() ?? null);
  record.finished = new Date().toISOString();
  if (record.errors.length || record.requests.some(r => /\.(m?js|glb)$/.test(r.path)) || record.actualTier !== tier) process.exitCode = 1;
} catch (error) { record.fatal = error.stack; process.exitCode = 1; }
finally { save(); await browser?.close(); await new Promise(resolve => server.close(resolve)); }
