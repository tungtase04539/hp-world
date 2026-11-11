// NX125: immutable legacy evidence and independent school contracts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const BASE_SHA = 'f0b783f9f1ffa8f29c1b857afc9bf9367a7f6bfa';
const ANCHOR_SHA256 = '24f7c576fee332a36fb934200184c380e22a90e56269c7336f805933dbc14188';
const KEYS = ['thcsnq', 'thcstp'];
const TITLES = ['THCS NGÔ QUYỀN', 'THCS TRẦN PHÚ'];
const TREE_SOURCE_SHA256 = '2045d5b278b9f9e03ba3b5ea67001a99c92c4f86244a4b1da138750c0f986cbb';
const TREE_TRIANGLES = { 3: [['phuong4',1056],['phuong5',1094]], 1: [['phuong4',562],['phuong5',596]] };
// Analytical maxima, deliberately NOT labelled measured legacy ceilings.
// Each polygon edge emits at most one rectangular block; only the frontage
// can split into two. A block has 8 wall + 8 roof/soffit triangles; the five
// gate boxes have 60. Actual browser measurements can only be smaller.
const LEGACY_UPPER_BOUND = { thcsnq: 284, thcstp: 252 };
const sha = value => createHash('sha256').update(value).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, timeout: 30000, maxBuffer: 32 << 20 });
function anchor(source) {
  const start = '  function schoolCompound(key, label) {';
  const end = "  schoolCompound('thcstp', 'THCS TRẦN PHÚ');";
  assert.equal(source.split(start).length, 2, 'unique school function anchor');
  assert.equal(source.split(end).length, 2, 'unique second school call anchor');
  return source.slice(source.indexOf(start), source.indexOf(end) + end.length)
    .replace(/\r\n/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trim() + '\n';
}

// This matches the legacy edge and UV formula, including all five candidates.
// landmarkHit is deliberately irrelevant to candidate exclusion.
function legacySite(P, F, o, hash) {
  const inside = (x, z) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [a, b] = P[i], [u, v] = P[j];
      if ((b > z) !== (v > z) && x < (u - a) * (z - b) / (v - b) + a) c = !c;
    }
    return c;
  };
  let best;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    if (inside((a[0] + b[0]) / 2 + nx * .05, (a[1] + b[1]) / 2 + nz * .05)) { nx = -nx; nz = -nz; }
    const score = L * Math.max(0, nx * F[0] + nz * F[1]);
    if (!best || score > best.score) best = { i, a, L, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, nx, nz, score };
  }
  const at = (t, d) => [best.a[0] + best.ux * (best.L / 2 + t) - best.nx * d,
    best.a[1] + best.uz * (best.L / 2 + t) - best.nz * d];
  const th = Math.atan2(F[0], F[1]), gate = at(0, 1.2);
  const posts = [-4.4, 4.4].map(x => [gate[0] + x * Math.cos(th), gate[1] - x * Math.sin(th), .6]);
  return { edge: best.i, gate, posts, flag: at(0, 9),
    candidates: Array.from({ length: 5 }, (_, i) => at((hash(i, 6) - .5) * o.hv * 1.1,
      14 + hash(i, 17) * Math.max(4, o.hu * 2 - 34))) };
}

async function treeCost() {
  // CPU geometry only. The browser probe independently measures the same kits.
  const THREE = await import('three');
  const trees = await import('../../js/trees.js');
  for (const variant of [0, 1]) trees.plant('phuong', 100 + 50 * variant, 100,
    { exact: 1, median: 1, variant, h: 9, r: 4 });
  trees.buildTrees(new THREE.Scene(), { facade: false, groundHeight: () => 2 });
  console.log('NX125_TREE_COST ' + JSON.stringify({ tier: +process.env.HP_TIER,
    sourceSha256: sha(fs.readFileSync(path.join(ROOT,'js/trees.js'))),
    kits: trees.treeSystem().stats().kitTris.filter(([name]) => name.startsWith('phuong')) }));
}

function writeLauncherAdapter(out, save) {
  // Load the original launcher through an evidence-only ESM adapter. Its
  // browser creation and close become shared-browser/context operations;
  // diag.mjs and tour.mjs themselves execute byte-for-byte unchanged.
  const launchPath = path.join(ROOT,'tools/qa/launch.mjs');
  let source = fs.readFileSync(launchPath,'utf8');
  const begin = source.indexOf('  const br = await chromium.launch({');
  const end = source.indexOf('\n  const ctx = await br.newContext',begin);
  assert.ok(begin >= 0 && end > begin,'launcher adapter text anchors');
  source = source.slice(0,begin) + '  const br = globalThis.__nx125SharedBrowser;\n' + source.slice(end);
  const lease = "  const releaseGpu = software ? () => {} : await acquireGpu(`launch :${port} ${quality || ''}${mobile ? ' mobile' : ''}`);";
  assert.ok(source.includes(lease),'launcher lease anchor');
  source = source.replace(lease,"  if (software) throw Error('NX125 requires the shared native GPU');\n  const releaseGpu = () => {};");
  source = source.replaceAll('await br.close()', 'await ctx.close()');
  const urlAnchor = 'http://${host}:${port}/index.html${q}';
  assert.ok(source.includes(urlAnchor),'launcher base URL anchor');
  source = source.replace(urlAnchor,'http://${host}:${port}/base/index.html${q}');
  save('launch-adapted.mjs', source);
  const adapter = `import fs from 'node:fs';\nexport async function load(url, context, next) {\n  if (url.split('?')[0] === ${JSON.stringify(pathToFileURL(launchPath).href)}) return {format:'module',source:fs.readFileSync(${JSON.stringify(path.join(out,'launch-adapted.mjs'))},'utf8'),shortCircuit:true};\n  return next(url,context);\n}\n`;
  save('shared-launch-loader.mjs',adapter);
  return pathToFileURL(path.join(out,'shared-launch-loader.mjs')).href;
}

function writeProbeEvidence(out) {
  fs.mkdirSync(out,{recursive:true});
  const save=(name,value)=>fs.writeFileSync(path.join(out,name),value);
  const rows=[];
  for (const tool of ['tools/qa/clearance.mjs','tools/qa/launch.mjs','tools/diag.mjs','tools/tour.mjs','tools/waterbfs.mjs','js/world.js','js/main.js','js/trees.js']) {
    const digest=sha(fs.readFileSync(path.join(ROOT,tool)));
    save(tool.replaceAll('/','_')+'.sha256',digest+'\n');rows.push({path:tool,sha256:digest});
  }
  save('tool-source-hashes.json',JSON.stringify(rows,null,2)+'\n');
  writeLauncherAdapter(out,save);
}

async function originalTools(browser, port, out, save, result) {
  const adapterUrl=writeLauncherAdapter(out,save);
  const { register } = await import('node:module');
  register(adapterUrl,import.meta.url);
  globalThis.__nx125SharedBrowser = browser;
  result.originalTools=[];
  const originalArgv=process.argv, originalExit=process.exit, originalLog=console.log, originalError=console.error;
  class ToolExit { constructor(code) { this.code=code; } }
  for (const tier of [3,1]) for (const tool of ['diag','tour']) {
    const lines=[],dest=path.join(out,'base-tools-t'+tier,tool); fs.mkdirSync(dest,{recursive:true});
    process.argv=[process.execPath,path.join(ROOT,'tools',tool+'.mjs'),'--port',String(port),'--quality',tier===3?'full':'lite','--out',dest,'--wait','300'];
    process.exit=code=>{throw new ToolExit(code);};
    console.log=(...args)=>{lines.push(args.map(String).join(' '));originalLog(...args);};
    console.error=(...args)=>{lines.push(args.map(String).join(' '));originalError(...args);};
    let code=0, error=null;
    const contextsBefore=new Set(browser.contexts());
    let timer;
    try {
      await Promise.race([import(pathToFileURL(path.join(ROOT,'tools',tool+'.mjs')).href+'?nx125='+tier),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('original tool deadline 600 s')),600000);})]);
    } catch (e) { if(e instanceof ToolExit)code=e.code;else{code=1;error=String(e.stack||e);lines.push(error);} }
    finally {
      clearTimeout(timer);process.exit=originalExit;console.log=originalLog;console.error=originalError;process.argv=originalArgv;
      for (const context of browser.contexts()) if(!contextsBefore.has(context))await context.close();
      fs.writeFileSync(path.join(dest,'tool.log'),lines.join('\n')+'\n');
      result.originalTools.push({tool,tier,code,error,scope:'immutable base only'});
    }
  }
}

async function gpuAcceptance() {
  const argv = process.argv.slice(2), get = name => argv[argv.indexOf(name) + 1];
  assert.equal(get('--base'), BASE_SHA, 'GPU comparison base cannot change');
  const out = path.resolve(get('--out'));
  fs.mkdirSync(out, { recursive: true });
  const save = (name, value) => fs.writeFileSync(path.join(out, name), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
  assert.equal(sha(anchor(git('show', `${BASE_SHA}:js/world.js`).toString())), ANCHOR_SHA256);
  for (const tool of ['tools/qa/clearance.mjs', 'tools/qa/launch.mjs', 'tools/diag.mjs', 'tools/tour.mjs', 'tools/waterbfs.mjs', 'js/world.js', 'js/main.js', 'js/trees.js']) {
    save(tool.replaceAll('/', '_') + '.sha256', sha(fs.readFileSync(path.join(ROOT, tool))) + '\n');
  }
  const cache = new Map();
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost'), base = url.pathname.startsWith('/base/');
      const name = decodeURIComponent(url.pathname.slice(base ? 6 : 1)) || 'index.html';
      const full = path.resolve(ROOT, name);
      if (!full.startsWith(ROOT) || name.split('/').includes('..')) { res.writeHead(403).end(); return; }
      let body;
      if (base && /\.(?:js|mjs|html|css|json)$/.test(name)) {
        if (!cache.has(name)) cache.set(name, git('show', `${BASE_SHA}:${name}`));
        body = cache.get(name);
      } else body = fs.readFileSync(full);
      const types = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'content-type': types[path.extname(name)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const { PW_URL } = await import('../../tools/qa/pw.mjs');
  const { acquireGpu, gpuChromeArgs } = await import('../../tools/qa/gpulock.mjs');
  const release = await acquireGpu('NX125 one browser baseline and acceptance', 120000);
  let browser;
  const result = { base: BASE_SHA, anchorSha256: ANCHOR_SHA256, platform: process.platform, arch: process.arch, browserLifetimes: 0, baseline: {}, final: {}, problems: [] };
  const watchdog = setTimeout(() => { console.error('NX125 GPU internal deadline'); browser?.close().finally(() => process.exit(124)); }, 2350 * 1000);
  try {
    const { chromium } = await import(PW_URL);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true, timeout: 60000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
        '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...gpuChromeArgs()] });
    result.browserLifetimes++;
    console.log('NX125_BROWSER_STARTED one native browser');
    for (const tier of [3, 1]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
      const pg = await context.newPage(), errors = [], failedResources = [];
      pg.setDefaultTimeout(120000);
      pg.on('pageerror', e => errors.push(e.message));
      pg.on('response', r => { if (r.status() >= 400) failedResources.push({ status: r.status(), path: new URL(r.url()).pathname }); });
      // Evidence-only clearance.mjs:48-52 route. Fail closed on the exact current needle.
      await pg.route('**/js/main.js', async route => {
        const response = await route.fetch(), source = await response.text();
        const needle = 'world.freezeStatic(!WEAK_GPU);';
        assert.equal(source.split(needle).length, 2, 'exact freezeStatic needle');
        await route.fulfill({ response, body: source.replace(needle, 'if (window.__hpPreFreeze) await window.__hpPreFreeze(scene, world);\n' + needle),
          headers: { ...response.headers(), 'content-type': 'application/javascript', 'cache-control': 'no-store' } });
      });
      await pg.addInitScript({ content: `window.__nxLegacySite = ${legacySite.toString()};
        window.__hpPreFreeze = async (scene, world) => {
          const {LM_POLY} = await import('./js/landmark_polys.js');
          const {LM_FACE} = await import('./js/mapdata.js');
          const {obbOf} = await import('./js/lm/index.js');
          const {hash2} = await import('./js/lm/kit.js');
          const {treeSystem} = await import('./js/trees.js');
          const rows = {};
          for (const key of ['thcsnq','thcstp']) {
            const site = window.__nxLegacySite(LM_POLY[key],LM_FACE[key],obbOf(LM_POLY[key]),hash2);
            const classrooms = scene.children.filter(o => o.name === 'lm_' + key);
            const gates = scene.children.filter(o => o.isGroup && !o.name && Math.hypot(o.position.x-site.gate[0],o.position.z-site.gate[1]) < .001);
            if (gates.length !== 1) throw Error('legacy gate inventory mismatch ' + key);
            let triangles=0,calls=0;
            const objects=[];
            for (const root of [...classrooms,...gates]) root.traverse(o=>{
              if (!o.isMesh) return;
              const tris=(o.geometry.index?.count??o.geometry.attributes.position.count)/3 * (o.isInstancedMesh?o.count:1);
              const count=Array.isArray(o.material)?Math.max(1,o.geometry.groups.length):1;
              triangles+=tris;calls+=count;objects.push({name:o.name,type:o.type,triangles:tris,calls:count,material:Array.isArray(o.material)?o.material.map(m=>m.name):o.material.name});
            });
            const flags=scene.children.filter(o=>o.isMesh && o.userData.dyn && Math.hypot(o.position.x-site.flag[0],o.position.z-site.flag[1])<.001);
            if (flags.length!==1) throw Error('retained flag inventory mismatch '+key);
            rows[key]={triangles,calls,objects,site,poly:LM_POLY[key],face:LM_FACE[key],masses:world.lmMasses.filter(m=>m.key===key),retainedFlags:flags.length};
          }
          window.__nxBeforeFreeze={rows,treeStats:treeSystem()?.stats()};
        };` });
      const url = `http://127.0.0.1:${port}/base/index.html?quality=${tier === 3 ? 'full' : 'lite'}&qa=1&month=6&time=10&timefreeze=1`;
      console.log('NX125_BASE_BOOT tier=' + tier);
      await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await pg.waitForFunction(() => !!window.__nxBeforeFreeze, { timeout: 300000 });
      const baseline = await pg.evaluate(() => ({ ...window.__nxBeforeFreeze,
        renderer: (() => { const canvas=document.createElement('canvas'), gl=canvas.getContext('webgl2'), ext=gl?.getExtension('WEBGL_debug_renderer_info'); const r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';gl?.getExtension('WEBGL_lose_context')?.loseContext();return r; })() }));
      assert.match(baseline.renderer, /Apple|Metal/i);
      assert.doesNotMatch(baseline.renderer, /SwiftShader|llvmpipe|software|D3D11/i);
      await pg.waitForFunction(() => !!window.__hp?.teleport, { timeout: 300000 });
      Object.assign(baseline, await pg.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu })));
      assert.equal(baseline.tier, tier);
      baseline.errors=errors;baseline.failedResources=failedResources;
      result.baseline[tier]=baseline;
      await pg.evaluate(() => {
        __hp.pinQuality(true);__hp.player.group.visible=false;
        for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
        for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','resident-coach']){const el=document.getElementById(id);if(el)el.style.display='none';}
        document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();
      });
      for (const key of KEYS) {
        const row=baseline.rows[key];
        await pg.evaluate(({site,face})=>{const hp=__hp;hp.aerialOff();hp.setTime(10/24);hp.camOcclusion(false);
          hp.teleport(site.gate[0]+face[0]*19,site.gate[1]+face[1]*19,Math.atan2(face[0],face[1]),-.02,.1);},{site:row.site,face:row.face});
        await pg.waitForTimeout(600);
        await pg.screenshot({path:path.join(out,`baseline-t${tier}-${key}-street.png`),timeout:30000});
        await pg.evaluate(({poly})=>{const x=poly.reduce((s,p)=>s+p[0],0)/poly.length,z=poly.reduce((s,p)=>s+p[1],0)/poly.length;__hp.aerial(x,z,95);},{poly:row.poly});
        await pg.waitForTimeout(400);
        await pg.screenshot({path:path.join(out,`baseline-t${tier}-${key}-yard.png`),timeout:30000});
      }
      save('baseline-t'+tier+'.json', baseline);
      console.log('NX125_BASE_MEASURED ' + JSON.stringify({ tier, renderer:baseline.renderer,
        schools:Object.fromEntries(KEYS.map(key=>[key,{triangles:baseline.rows[key].triangles,calls:baseline.rows[key].calls}])),
        flameTreeKits:baseline.treeStats?.kitTris?.filter(([name])=>name.startsWith('phuong')) }));
      await context.close();
    }
    save('baseline-ready.json', result);
    for(const tier of [3,1])for(const key of KEYS){
      const kits=result.baseline[tier].treeStats.kitTris.filter(([name])=>name.startsWith('phuong'));
      assert.equal(kits.length,2,'both real flame-tree variants measured');
      assert.deepEqual(kits,TREE_TRIANGLES[tier],'browser/CPU tree geometry agreement');
      const removed=result.baseline[tier].rows[key];
      assert.ok(removed.triangles<=LEGACY_UPPER_BOUND[key],'source-derived maximum is conservative');
      const oneTreeMinimum=Math.min(...kits.map(([,triangles])=>triangles));
      if(oneTreeMinimum>removed.triangles)result.problems.push({kind:'per-school budget',key,tier,
        measuredRemovedTriangles:removed.triangles,minimumNewTreeTriangles:oneTreeMinimum,
        excessBeforeAnyNewArchitecture:oneTreeMinimum-removed.triangles});
    }
    // The task explicitly requires stopping on an unmet budget. Retain original
    // diagnostics on the unchanged base, with no candidate or visual pass claim.
    assert.ok(result.problems.length,'review feasibility if these pinned inputs change');
    await originalTools(browser,port,out,save,result);
    process.exitCode=1;
  } finally {
    clearTimeout(watchdog);
    save('acceptance.json', result);
    await browser?.close(); release(); await new Promise(resolve=>server.close(resolve));
  }
}

if (process.argv.includes('--gpu')) await gpuAcceptance();
else if(process.argv.includes('--tree-cost'))await treeCost();
else if(process.argv.includes('--probe-evidence')){
  const i=process.argv.indexOf('--out');assert.ok(i>=0&&process.argv[i+1],'evidence output directory');
  writeProbeEvidence(path.resolve(process.argv[i+1]));
}
else {
  const { test } = await import('node:test');
  test('NX125 immutable schoolCompound source through both calls', () => {
    assert.equal(sha(anchor(git('show', `${BASE_SHA}:js/world.js`).toString())), ANCHOR_SHA256);
    assert.equal(sha(anchor(fs.readFileSync(path.join(ROOT,'js/world.js'),'utf8'))), ANCHOR_SHA256);
    assert.equal(sha(git('show',`${BASE_SHA}:js/trees.js`)),TREE_SOURCE_SHA256);
  });
  for(const tier of [3,1])test('NX125 fresh T'+tier+' flame-tree geometry has no free triangle credit',()=>{
    const child=spawnSync(process.execPath,['--import','./tests/net/register.mjs',fileURLToPath(import.meta.url),'--tree-cost'],
      {cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:120000,maxBuffer:8<<20});
    assert.equal(child.status,0,child.stderr);
    const line=child.stdout.split('\n').find(line=>line.startsWith('NX125_TREE_COST '));assert.ok(line,'real tree generator result');
    const cost=JSON.parse(line.slice('NX125_TREE_COST '.length));
    assert.equal(cost.tier,tier);assert.equal(cost.sourceSha256,TREE_SOURCE_SHA256);assert.deepEqual(cost.kits,TREE_TRIANGLES[tier]);
    for(const key of KEYS)assert.ok(Math.min(...cost.kits.map(([,triangles])=>triangles))>LEGACY_UPPER_BOUND[key],
      key+': even one mandatory new tree exceeds the maximum removable geometry before adding architecture');
  });
  for (const [i,key] of KEYS.entries()) test('NX125 '+key+' exposes its independent named/default builder', async () => {
    const mod = await import(pathToFileURL(path.join(ROOT,'js/lm',key+'.js')));
    assert.equal(typeof mod.build,'function');
    assert.equal(mod.default.build,mod.build);
    assert.equal(typeof mod.default.suppress,'object');
    assert.ok(TITLES[i].normalize('NFC')===TITLES[i]);
  });
}
