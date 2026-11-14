// Explicit native capture CLI. Importing this module never starts a browser/server.
await import('../../../tests/net/register.mjs');
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as policy from './nqoe_lib.mjs';

const S = '9a994e2034d4d00d24049d52f73cdf63b73a698e';
const LOOKS = ['hs', 'hsw', 'cn', 'le'].flatMap(key => ['male', 'female'].map(gender => ({ key, gender, look: key === 'hs' && gender === 'female' ? 'hs_bow' : key })));
const PROFILES = { '1': { tier: 1, profile: 'T1', width: 430, height: 932, dpr: 3, touch: true, cpu: 4 }, '2m': { tier: 2, profile: 'T2M', width: 390, height: 844, dpr: 3, touch: true, cpu: 1 }, '3': { tier: 3, profile: 'T3', width: 1280, height: 720, dpr: 1, touch: false, cpu: 1 } };
const VIEWS = [{ id: 'square', x: -6, z: 49, distance: 6 }, { id: 'yard', x: -239, z: 281, distance: 6 }, { id: 'far', x: -6, z: 49, distance: 40 }];
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const delay = ms => new Promise(r => setTimeout(r, ms));
export function readStorageBlob(root, pin, relative) {
  return execFileSync('git', ['-C', root, 'cat-file', 'blob', pin + ':' + relative], {timeout:45000,maxBuffer:256*1048576,stdio:['ignore','pipe','pipe']});
}
export function readStorageDiff(root, before, after) {
  return execFileSync('git', ['-C', root, 'diff', '--name-status', before, after], {timeout:45000,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim().split('\n').filter(Boolean).map(line=>{const[status,path]=line.split('\t');return{status,path};});
}
export function parseOptions(argv) {
  const get = (key, fallback) => { const i = argv.indexOf('--' + key); return i < 0 ? fallback : argv[i + 1]; };
  const mode = get('mode'), tier = get('tier', '3'), pairs = Number(get('pairs', '5')), stopAt = get('stop-at');
  if (!['perf', 'anim', 'wear', 'drape'].includes(mode) || !PROFILES[tier] || !Number.isInteger(pairs) || pairs < 1) throw Error('Usage: nqoe_cert.mjs --mode perf|anim|wear|drape --root DIR --tier 1|2m|3 --out DIR [--pairs 5] [--probe]');
  if (!get('root') || !get('out')) throw Error('--root and --out are required');
  if (stopAt && !Number.isFinite(Date.parse(stopAt))) throw Error('--stop-at requires an ISO timestamp');
  return { mode, tier, pairs, root: path.resolve(get('root')), out: path.resolve(get('out')), inputs: get('inputs', process.env.MAC_ATTACH_DIR), stopAt, probe: argv.includes('--probe') };
}

// Screenshot compositing only; no generation/retouching of certification pixels.
function png(width, height, data) {
  const crc = b => { let c = 0xffffffff; for (const v of b) { c ^= v; for (let j = 0; j < 8; j++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const n = Buffer.from(t), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(Buffer.concat([n, d]))); return Buffer.concat([l, n, d, c]); };
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6;
  const scan = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) data.copy(scan, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(scan)), chunk('IEND', Buffer.alloc(0))]);
}
async function sheet(files, target) {
  const { decodePng } = await import('../gfx/png.mjs'), columns = 8, w = 240, h = 320, rows = Math.ceil(files.length / columns), width = columns * w, height = rows * h;
  const pixels = Buffer.alloc(width * height * 4, 255);
  files.forEach((f, i) => {
    const image = decodePng(f), x0 = i % columns * w, y0 = Math.floor(i / columns) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const from = (Math.floor(y * image.height / h) * image.width + Math.floor(x * image.width / w)) * 4; image.data.copy(pixels, ((y0 + y) * width + x0 + x) * 4, from, from + 4); }
  });
  fs.writeFileSync(target, png(width, height, pixels));
}

export async function measureScopePixels({root, tier, key, gender, manifestFile}) {
    if (!manifestFile || !fs.existsSync(manifestFile)) return { pass: false, reason: 'approved-concept colour metadata missing' };
    const { readGlb, imageBytes } = await import('../../lib/glb_io.mjs');
    const { decodePng } = await import('../gfx/png.mjs');
    const { freezeSurface, regionMedian } = await import('../../char/nqocq2/texture.mjs');
    const { texelAnatomy, chestBand, p2NavyAllowed } = await import('../../char/nqo/anatomy.mjs');
    const { rgbToLab, deltaE2000 } = await import('../../npc4_lite_rebuild.mjs');
    const relative = `${tier === 1 ? 'assets_lite' : 'assets'}/n2/nq_${key}_${gender}.glb`, bytes = fs.readFileSync(path.join(root, relative));
    const approved = JSON.parse(fs.readFileSync(manifestFile)).files.find(r => r.path === relative);
    if (!approved || approved.sha256 !== policy.sha256(bytes) || approved.bytes !== bytes.length) throw Error('scope blob not A0-certified');
    const glb = readGlb(bytes), imageIndex = policy.baseColourImageIndex(glb.json), image = decodePng(imageBytes(glb, imageIndex)), frozen = freezeSurface(glb, image.data, image.width, image.height, approved.id);
    const colour = frozen.regions.map(region => {
      const mask = Uint8Array.from(frozen.region, v => Number(v === region.label)), actual = regionMedian(image.data, mask), concept = approved.colour.find(r => r.region === region.name);
      return { region: region.name, pixels: region.count, actual, reference: concept?.referenceRgb, deltaE00: actual && concept ? deltaE2000(rgbToLab(...actual), concept.referenceLab) : null };
    });
    let navyChestPixels = null, navyOutsideAllowed = null;
    if (key === 'hs') {
      const anatomy = texelAnatomy(glb, image.width, image.height), band = chestBand(anatomy); navyChestPixels = 0; navyOutsideAllowed = 0;
      for (let i = 0; i < band.length; i++) { const [r, gg, b] = image.data.subarray(i * 4, i * 4 + 3), navy = b > r + 22 && b > 55 && r < 100 && gg < 110;
        if (navy && band[i]) navyChestPixels++;
        if (gender === 'female' && navy && anatomy.island[i] && anatomy.y[i] > anatomy.heightM * .53 && !p2NavyAllowed(anatomy, i)) navyOutsideAllowed++;
      }
    }
    return { pass: false, measured: true, reason: 'pixel measurements and declared decals retained; sleeve/tag/stripes require image review', path: relative, sha256: approved.sha256, imageIndex, colour,
      colourPass: colour.every(c => c.pixels > 0 && Number.isFinite(c.deltaE00) && c.deltaE00 <= 18), navyChestPixels, navyOutsideAllowed, pocketPixels: frozen.authoredPocketPixels,
      declaredDecals: approved.decals.map(d => ({ kind: d.kind, scope: d.scope, text: d.text, pixels: d.pixels, physicalM: d.physicalM })),
      provenance: 'expected colours from hash-verified Q2 approved-concept metadata; actual medians recomputed from published texture and anatomical UV regions; declarations do not prove native legibility' };
  }

export async function runCertification(opts) {
  const { openGame } = await import('../launch.mjs');
  const { staticServer, abba } = await import('../gfx/perf_gate_lib.mjs');
  const { pixelStats } = await import('../gfx/png.mjs');
  const p = { ...PROFILES[opts.tier] };
  if (opts.mode === 'wear' && p.tier === 1) { p.width = 390; p.height = 844; }
  fs.mkdirSync(opts.out, { recursive: true });
  const result = { schema: 'hp.nqoe-capture/1', mode: opts.mode, root: opts.root, assetsSha: S, profile: p.profile, tier: p.tier, startedAt: new Date().toISOString(), toolSha256: policy.sha256(fs.readFileSync(fileURLToPath(import.meta.url))), policySha256: policy.sha256(fs.readFileSync(new URL('./nqoe_lib.mjs', import.meta.url))), method: 'Native Chrome/openGame/gpulock, ANGLE Metal. Exact published GLBs. Loopback-only ephemeral fixtures.', rows: [], boots: [], shots: [], failures: [] };
  const output = path.join(opts.out, opts.probe ? 'probe.json' : opts.mode + '.json');
  const persist = () => save(output, result);
  const checkDeadline = () => { if (opts.stopAt && Date.now() >= Date.parse(opts.stopAt)) throw Error('NQOE capture timebox reached: ' + opts.stopAt); };
  let host, server, g, actors = [], heartbeat, earlyBrowser, local;
  async function account(gender, x = -6, z = 49) {
    const { guest } = await import('../../../server/test/core_util.mjs');
    const { withN1Gender } = await import('../../../js/shared/n1.js');
    const bytes = withN1Gender(null, gender), auth = await guest(server, 'KhachPho', { appearance: Buffer.from(bytes).toString('hex') });
    await server.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0,appearance=$3,n1_gender=$4 WHERE account_id=$5', [x, z, Buffer.from(bytes), gender === 'female' ? 1 : 0, auth.account.id]);
    return auth;
  }
  async function look(actor, token) {
    const { post } = await import('../../../server/test/core_util.mjs');
    let response = await post(server, '/v1/nq/look', { look: token }, { authorization: 'Bearer ' + actor.auth.accessToken });
    if (response.status === 401) {
      const renewed = await post(server, '/v1/auth/refresh', { refreshToken: actor.auth.refreshToken });
      if (renewed.status !== 200) throw Error('fixture session refresh HTTP ' + renewed.status);
      actor.auth = { ...actor.auth, ...renewed.body };
      response = await post(server, '/v1/nq/look', { look: token }, { authorization: 'Bearer ' + actor.auth.accessToken });
      result.sessionRefreshes = (result.sessionRefreshes ?? 0) + 1;
    }
    if (response.status !== 200) throw Error('look POST HTTP ' + response.status);
  }
  function position(view) {
    const own = local && server.app.get('sessions').byAccount.get(local.account.id);
    const place = (session, x, z) => {
      if (!session) return;
      session.entity.setPose(x, z, 2, 0, 0, 0, 0);
      server.app.get('sessions').world.relocate(session.entity);
      session.v.reset(x, z, 0, performance.timeOrigin + performance.now()); session.v.points = 0;
    };
    place(own, view.x, view.z);
    for (const [i, actor] of actors.entries()) {
      actor.x = view.x + (i % 4 - 1.5) * 1.2; actor.z = view.z - view.distance - Math.floor(i / 4) * 1.2;
      const session = server.app.get('sessions').byAccount.get(actor.auth.account.id);
      place(session, actor.x, actor.z);
    }
  }
  async function teleportLocal({x,z}) {
    if (server && local) {
      const session = server.app.get('sessions').byAccount.get(local.account.id);
      session.entity.setPose(x,z,2,0,0,0,0); server.app.get('sessions').world.relocate(session.entity);
      session.v.reset(x,z,0,performance.timeOrigin+performance.now()); session.v.points=0;
    }
    await g.pg.evaluate(({x,z})=>window.__hp.teleport(x,z,0,.1,3),{x,z});
    await g.pg.waitForTimeout(500); // Let the production teleport/render and network correction settle.
  }
  async function grid(view, side) {
    position(view);
    await g.pg.evaluate(({ x, z }) => { const hp = window.__hp; hp.teleport(x, z, 0, .05, .1); hp.camOcclusion(false); }, view);
    for (const [i, actor] of actors.entries()) await look(actor, side === 'A' ? 'none' : LOOKS[i].look);
    const expected = actors.map((a, i) => ({ id: a.welcome.netId, look: side === 'A' ? 'none' : LOOKS[i].look }));
    await g.pg.waitForFunction(({ expected, near }) => expected.every(({ id, look }) => {
      const a = window.__hp.net.avatars().nqOf(id); return a?.look === look && (look === 'none' || !near || a.dressed);
    }), { expected, near: view.distance < 30 }, { timeout: 45000 });
  }
  async function boot(side = 'A', online = true) {
    checkDeadline();
    local = online ? await account('male') : null;
    const storage = { 'hp3d.appearance.v1': JSON.stringify({ gender: 'male' }),
      'hp3d.nq.role.v1': JSON.stringify({role:'alumni',name:'Nguyễn Văn An',khoa:'1990–1993',share:false,at:Date.now()}),
      'hp3d.nq.uniform.v1': JSON.stringify({ on: opts.mode !== 'perf', look: opts.mode === 'perf' ? 'none' : 'hs' }) };
    if (local) Object.assign(storage, { 'hp3d.server': server.game, 'hp3d.mp.v1': JSON.stringify({ [server.game]: { refreshToken: local.refreshToken, account: local.account } }) });
    const observedSource = fs.readFileSync(path.join(opts.root, 'js/n1_character.js'), 'utf8');
    const marker = 'rig.n1Status = () =>';
    if (!observedSource.includes(marker)) throw Error('N1 observation contract missing');
    result.observation = { sourceSha256: policy.sha256(observedSource), insertion: 'globalThis.__nqoeObserveRig?.(rig, () => mixer);', changes: 'retain rig and mixer for measurement only; no pose/animation branches replaced' };
    g = await openGame({ port: host.port, quality: '', start: false, seed: 201114, captureNetwork: true, blockServiceWorkers: true,
      viewport: { width: p.width, height: p.height }, mobile: p.touch, deviceScaleFactor: p.dpr, initialStorage: storage,
      extra: `&nq2011=1&qaTier=${p.tier}&qaProfile=${p.profile}&time=10&timefreeze=1&weather=clear${opts.mode === 'perf' ? '&perfstatic=1' : ''}${online ? '&server=' + encodeURIComponent(server.game) : ''}`,
      beforeLaunch: async () => {
        const ncpu = os.cpus().length, started = Date.now(); let load = os.loadavg()[0];
        while (load > 1.5 * ncpu && Date.now() - started < 600000) { await delay(1000); load = os.loadavg()[0]; }
        result.host = { load, ncpu, limit: ncpu * 1.5, waitedMs: Date.now() - started };
        if (load > 1.5 * ncpu) throw Error('host load did not settle below 1.5x ncpu in 10 minutes');
      },
      beforeNavigate: async page => {
        earlyBrowser = page.context().browser();
        await page.route('**/*', route => { const url = new URL(route.request().url()); return /^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost'].includes(url.hostname) ? route.abort() : route.continue(); });
        await page.route('**/js/n1_character.js', route => route.fulfill({ contentType: 'text/javascript', body: observedSource.replace(marker, 'globalThis.__nqoeObserveRig?.(rig, () => mixer); ' + marker) }));
        await page.addInitScript(() => { window.__nqoeRigs = new Map(); window.__nqoeObserveRig = (rig, mixer) => window.__nqoeRigs.set(rig.group, { rig, mixer }); });
        if (p.cpu > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu }); await cdp.send('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }); }
      } });
    g.pg.setDefaultTimeout(45000);
    await g.pg.waitForFunction(() => window.__hp?.teleport && !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 180000 });
    await g.pg.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.getElementById('startBtn')?.click(); });
    await g.pg.waitForFunction(() => document.getElementById('titleScreen')?.classList.contains('hidden'), null, { timeout: 60000 });
    if (online) await g.pg.waitForFunction(() => window.__hp.net?.status()?.conn === 'live', null, { timeout: 60000 });
    await g.pg.waitForFunction(() => !!window.__hp.nq, null, { timeout: 30000 }); await g.pg.evaluate(() => window.__hp.nq.ready);
    if(await g.pg.evaluate(()=>window.__hp.nq.state().role?.role)!=='alumni')throw Error('fixture alumni identity was not accepted');
    await g.pg.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.__hp.gfx.stats.start(); window.__hp.pinQuality(true); });
    if (opts.mode === 'perf') {
      result.traffic = await g.pg.evaluate(phone => {
        const hp = window.__hp, render = hp.renderer.render, names = [];
        const hide = scene => { if (scene !== hp.scene) return; for (const child of scene.children) if (/^(traffic_|npc4_)/.test(child.name)) { child.visible = false; if (!names.includes(child.name)) names.push(child.name); } };
        hide(hp.scene); hp.renderer.render = function(scene, ...args) { hide(scene); return render.call(this, scene, ...args); };
        if (phone) { hp.camera.fov = 80; hp.camera.updateProjectionMatrix(); }
        return { frozen: hp.perfStatic, hiddenRoots: names, cameraFov: hp.camera.fov };
      }, p.touch);
    }
    await g.cleanUI();
    if (await g.pg.locator('#rotateHint').isVisible()) await g.pg.locator('#rotateDismiss').click({timeout:5000});
    await g.pg.addStyleTag({ content: '#coach-overlay,.v2-origin-layer,.lean-coach,.resident-coach,dialog.demo-dialog{display:none!important}' });
    const identity = await g.pg.evaluate(() => { const hp = window.__hp, gl = hp.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return { tier: hp.tier, gpu: hp.gpu, renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER), viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, rendererDpr: hp.renderer.getPixelRatio(), buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], ua: navigator.userAgent, touch: navigator.maxTouchPoints }; });
    result.identity = identity; persist();
    if (identity.tier !== p.tier || !/Apple/.test(identity.gpu + identity.renderer) || !/Metal/.test(identity.renderer) || /SwiftShader|software|llvmpipe/i.test(identity.renderer)) throw Error('native Apple Metal/tier required');
    if (online) await grid(VIEWS[0], side);
    await settle();
    return identity;
  }
  async function closeBoot() { if (g) { result.boots.push({ identity: result.identity, errors: g.errors.slice(), responses: g.failedResponses.slice(), requests: g.networkRequests.map(u => new URL(u).pathname) }); await g.close(); g = null; } else if (earlyBrowser) await earlyBrowser.close(); earlyBrowser = null; persist(); }
  async function settle() {
    // Wait for the public asset-fetch log to remain flat for three seconds.
    let stable = Date.now(), last = '';
    for (let n = 0; n < 180; n++) {
      const now = await g.pg.evaluate(() => JSON.stringify({ fetches: typeof window.__hp.assetFetchLog === 'function' ? window.__hp.assetFetchLog().length : window.__hp.assetFetchLog?.length, loaded: [...window.__nqoeRigs.values()].filter(r => r.rig.group.parent && r.rig.n1Status().loading).length }));
      if (now !== last) { stable = Date.now(); last = now; }
      if (Date.now() - stable >= 3000 && JSON.parse(now).loaded === 0) break;
      if (n === 179) throw Error('modelLoads never flat'); await g.pg.waitForTimeout(250);
    }
    await g.pg.waitForTimeout(1800);
  }
  async function measure(meta) {
    return g.pg.evaluate(async meta => {
      const hp = window.__hp, stats = hp.gfx.stats, start = performance.now(), first = stats.sample()?.id ?? 0;
      while ((stats.sample()?.id ?? 0) - first < 60) await new Promise(r => requestAnimationFrame(r));
      const sample = stats.window(performance.now() - start), before = performance.now(); let bytes = stats.bytes();
      while (bytes.pending) {
        for (let i = 0; i < 32 && bytes.pending; i++) bytes = stats.bytes();
        if (bytes.pending) await new Promise(r => requestAnimationFrame(r));
        if (performance.now() - before > 180000) throw Error('memory scan timeout');
      }
      const nq = [...window.__nqoeRigs.values()].filter(r=>r.rig.group.parent&&r.rig.costumeOverride()?.startsWith('nq_')).map(r=>({key:r.rig.costumeOverride(),gender:r.rig.gender,visible:r.rig.group.visible,status:r.rig.n1Status()}));
      return { ...meta, tier: hp.tier, gpu: hp.gpu, frames: sample.n, frame_p95: sample.frameP95, calls: sample.callsP95.total, tris: sample.trisP95.total, programs: sample.programs, gpuMem: bytes.texMiB + bytes.geoMiB + bytes.rtMiB, textures: hp.renderer.info.memory.textures, bytes, window: sample, nq };
    }, {...meta,hostLoad:os.loadavg()[0],ncpu:os.cpus().length});
  }
  async function shot(name) {
    checkDeadline();
    if (await g.pg.locator('#rotateHint').isVisible()) throw Error('portrait prompt obscures the actor; native photo not certifiable');
    const file = path.join(opts.out, name + '.png'); await g.pg.screenshot({ path: file, timeout: 30000 }); const pixels = pixelStats(file);
    if (!(pixels.std > 2 && pixels.colors > 32)) throw Error('blank/uniform capture ' + name);
    const state = await g.pg.evaluate(() => { const hp=window.__hp,indoor=[...window.__nqoeRigs.values()].find(r=>r.rig.group.name==='nq-player'&&r.rig.group.parent);return { hour: hp.dayNight.t * 24, room: hp.nq?.state().cell, local: hp.player.n1Status(), costume: hp.player.costumeOverride(), position:hp.player.group.position.toArray(), indoor:indoor?{status:indoor.rig.n1Status(),costume:indoor.rig.costumeOverride(),position:indoor.rig.group.position.toArray()}:null }; });
    const row = { file, pixels, identity: result.identity, state }; result.shots.push(row); persist(); return file;
  }
  async function selectOutfit(combo) {
    checkDeadline();
    await g.pg.evaluate(async ({ gender, key, look }) => {
      const hp = window.__hp; hp.player.setGender(gender);
      const { outfitControl } = await import('/js/nq/role/outfit.js');
      const control = outfitControl(); if (!control) throw Error('D2 selector unavailable'); control.setLook(look); control.setPreference(true);
      await hp.player.ready;
      if(control.look()!==look)throw Error('D2 selector did not accept the requested look');
      if (!hp.player.n1Status().override?.active) throw Error('outfit failed');
    }, combo);
    await g.pg.waitForTimeout(600);
  }
  async function scopePixels(combo) {
    const manifestFile = opts.inputs && path.join(opts.inputs, 'jobs-out/NQOCQ2/publish/NQOCQ2_MANIFEST.json');
    // Colour/UV rasterization must not stall the in-process WS server.
    const worker = new Worker(new URL(import.meta.url), {workerData:{nqoeScope:{root:opts.root,tier:p.tier,...combo,manifestFile}}});
    const measured = await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{void worker.terminate();reject(Error('scope pixel worker timeout'));},120000);
      worker.once('message',data=>{clearTimeout(timer);data.error?reject(Error(data.error)):resolve(data.value);});
      worker.once('error',error=>{clearTimeout(timer);reject(error);});
      worker.once('exit',code=>{if(code){clearTimeout(timer);reject(Error('scope pixel worker exit '+code));}});
    });
    const extras = await g.pg.evaluate(() => { const root=window.__hp.player.group,shown=name=>{let object=root.getObjectByName(name);if(!object)return false;for(;object;object=object.parent)if(!object.visible)return false;return true;};return {cap:shown('nq-mortarboard'),tassel:shown('nq-tassel'),bow:shown('nq-bow')}; });
    return {...measured,extras};
  }
  async function camera(angle = 0, close = null) {
    await g.pg.evaluate(({ angle, close }) => {
      const hp = window.__hp, indoor = hp.nq.state().indoor;
      const row = indoor ? [...window.__nqoeRigs.values()].find(r => r.rig.group.name === 'nq-player' && r.rig.group.parent) : window.__nqoeRigs.get(hp.player.group);
      const root = row?.rig.group; if (!root) throw Error('actor not observable'); root.updateMatrixWorld(true);
      const cam = new hp.THREE.PerspectiveCamera(40, innerWidth / innerHeight, .03, 10000);
      window.__nqoeFrameCamera = () => {
        root.updateWorldMatrix(true, false);
        const center = root.getWorldPosition(new hp.THREE.Vector3()); center.y += close === 'cloth' ? .55 : close ? 1.3 : .88;
        const distance = close ? 1.5 : 3, yaw = root.rotation.y + angle;
        cam.position.copy(center).add(new hp.THREE.Vector3(Math.sin(yaw) * distance, close ? .02 : .15, Math.cos(yaw) * distance)); cam.lookAt(center); cam.updateMatrixWorld();
      };
      window.__nqoeFrameCamera();
      window.__nqoeDetail = cam;
      if (!window.__nqoeOriginalRender) {
        const render = hp.renderer.render; window.__nqoeOriginalRender = render;
        hp.renderer.render = function(scene, camera, ...args) { const actorScene = scene === hp.scene || scene.getObjectByName('nq-player'); if (actorScene && window.__nqoeDetail) window.__nqoeFrameCamera?.(); return render.call(this, scene, actorScene && window.__nqoeDetail ? window.__nqoeDetail : camera, ...args); };
      }
    }, { angle, close });
    await g.pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  async function trace(label, duration, captures = false) {
    const files = [], cloth = [], capturesMeta = [], chunks = 3, started = Date.now();
    let phaseDuration = duration;
    if (captures && /-(Wave|SitDown|Stand)$/.test(label)) {
      const remaining = await g.pg.evaluate(wanted => { const hp=window.__hp,row=hp.nq.state().indoor?[...window.__nqoeRigs.values()].find(r=>r.rig.group.name==='nq-player'&&r.rig.group.parent):window.__nqoeRigs.get(hp.player.group),action=row?.mixer()?._actions.find(a=>a.isRunning()&&a.getClip().name===wanted);return action?(action.getClip().duration-action.time)/Math.abs(action.getEffectiveTimeScale()||1)*1000:null; }, label.split('-').at(-1));
      if (!(remaining > 0)) throw Error('one-shot action unavailable for phase sheet: ' + label);
      phaseDuration = Math.min(duration, remaining);
    }
    const sampleFrames = async duration => g.pg.evaluate(async ({ duration, joints }) => {
        const frames = [], stop = performance.now() + duration; window.__nqoeCollecting = true; window.__nqoeCycles = {}; let lastAction;
        while (window.__nqoeCollecting && performance.now() < stop) {
          await new Promise(r => requestAnimationFrame(r)); const hp = window.__hp, indoor = hp.nq.state().indoor;
          const row = indoor ? [...window.__nqoeRigs.values()].find(r => r.rig.group.name === 'nq-player' && r.rig.group.parent) : window.__nqoeRigs.get(hp.player.group);
          if (!row) throw Error('live rig unavailable'); const rig = row.rig, mixer = row.mixer(), root = rig.group; root.updateMatrixWorld(true);
          const positions = {}, quaternions = {}; for (const name of joints) { const bone = root.getObjectByName(name); if (bone) { positions[name] = bone.getWorldPosition(new hp.THREE.Vector3()).toArray(); quaternions[name] = bone.quaternion.toArray(); } }
          const active = mixer?._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > .001).map(a => ({ name: a.getClip().name, time: a.time, duration: a.getClip().duration, weight: a.getEffectiveWeight() })) ?? [];
          const status = rig.n1Status(), hips = positions.Hips; const action=active.find(a=>a.name===status.clip); if(action){if(lastAction?.name===action.name&&action.time<lastAction.time-.01)window.__nqoeCycles[action.name]=(window.__nqoeCycles[action.name]??0)+1;lastAction=action;}
          const floor = indoor ? hp.nq.state().room?.player?.y ?? 0 : hp.gh(root.position.x, root.position.z);
          let left, right;
          root.traverseVisible(mesh => {
            if (!mesh.isSkinnedMesh || mesh.userData.n2OriginalGeometry) return;
            const geometry = mesh.geometry, p = geometry.attributes.position;
            window.__nqoeSoles ??= new WeakMap(); let soles = window.__nqoeSoles.get(geometry);
            if (!soles) {
              soles = []; const si = geometry.attributes.skinIndex, sw = geometry.attributes.skinWeight;
              for (let i = 0; i < p.count; i++) { let lw = 0, rw = 0; for (let k = 0; k < 4; k++) { const name = mesh.skeleton.bones[si.getComponent(i, k)]?.name ?? '', w = sw.getComponent(i, k); if (/Left(?:Foot|Toe)/.test(name)) lw += w; if (/Right(?:Foot|Toe)/.test(name)) rw += w; } if (lw > .5 || rw > .5) soles.push([i, lw > rw ? 'left' : 'right']); }
              window.__nqoeSoles.set(geometry, soles);
            }
            const point = new hp.THREE.Vector3(); for (const [i, side] of soles) { point.fromBufferAttribute(p, i); mesh.applyBoneTransform(i, point); mesh.localToWorld(point); if (side === 'left' ? !left || point.y < left[1] : !right || point.y < right[1]) { if (side === 'left') left = point.toArray(); else right = point.toArray(); } }
          });
          frames.push({ at: performance.now(), clip: status.clip, lod: status.lod, crossfade: active.filter(a => a.weight > .01).length > 1, active, positions, quaternions, hips, root: root.position.toArray(), floor, left, right });
        }
        return frames;
      }, { duration, joints: policy.JOINTS });

    let collectionError; const collecting = sampleFrames(duration+40000).catch(error=>{collectionError=error;return[];});
    try {
    for (let i = 0; i < chunks; i++) {
      checkDeadline();
      const target = phaseDuration * (captures ? (label.endsWith('-Wave') ? [.02,.25,.55][i] : [.05,.4,.75][i]) : (i+1)/chunks);
      await g.pg.waitForTimeout(Math.max(0,target-(Date.now()-started)));
      if (opts.mode === 'drape' && /-(Walk|Run|Sit)$/.test(label)) {
        cloth.push(await drapeSample(label)); await camera(.6, 'cloth'); files.push(await shot(label + '-' + i + '-cloth-2x'));
      }
      if (captures) for (const [side, angle] of [['front', 0], ['side', Math.PI / 2]]) {
        await camera(angle);
        const observed = await g.pg.evaluate(() => { const hp = window.__hp, indoor = hp.nq.state().indoor, row = indoor ? [...window.__nqoeRigs.values()].find(r => r.rig.group.name === 'nq-player' && r.rig.group.parent) : window.__nqoeRigs.get(hp.player.group); return { clip: row.rig.n1Status().clip, actions: row.mixer()?._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > .01).map(a => ({ name: a.getClip().name, time: a.time, duration: a.getClip().duration })) }; });
        const file = await shot(label + '-' + i + '-' + side); files.push(file); capturesMeta.push({ side, phase: i, file, ...observed });
      }
    }
    await g.pg.waitForTimeout(Math.max(0,duration-(Date.now()-started)));
    if(/-(Wave|SitDown|Stand)$/.test(label))await g.pg.waitForFunction(wanted=>{
      const hp=window.__hp,row=hp.nq.state().indoor?[...window.__nqoeRigs.values()].find(r=>r.rig.group.name==='nq-player'&&r.rig.group.parent):window.__nqoeRigs.get(hp.player.group);
      return row?.rig.n1Status().clip!==wanted;
    },label.split('-').at(-1),{timeout:20000});
    if(label.endsWith('-Phone')||label.endsWith('-Sit'))await g.pg.waitForFunction(clip=>(window.__nqoeCycles?.[clip]??0)>=1,label.split('-').at(-1),{timeout:30000});
    } finally {await g.pg.evaluate(()=>{window.__nqoeCollecting=false;}).catch(()=>{});}
    const phases=await collecting;if(collectionError)throw collectionError;
    return { label, frames: phases, files, cloth, captures: capturesMeta };
  }
  async function drapeSample(label) {
    return g.pg.evaluate(label => {
      const hp = window.__hp, T = hp.THREE, indoor = hp.nq.state().indoor;
      const row = indoor ? [...window.__nqoeRigs.values()].find(r => r.rig.group.name === 'nq-player' && r.rig.group.parent) : window.__nqoeRigs.get(hp.player.group);
      const root = row.rig.group; root.updateMatrixWorld(true); const samples = [];
      root.traverseVisible(mesh => {
        if (!mesh.isSkinnedMesh || mesh.userData.n2OriginalGeometry) return;
        const g = mesh.geometry, pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
        if (!pos || !si || !sw) return;
        const point = i => new T.Vector3().fromBufferAttribute(pos, i), bones = {};
        const restToLocal=new T.Matrix4().copy(mesh.bindMatrix).invert();
        mesh.skeleton.bones.forEach((b, i) => { bones[b.name] = new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(mesh.skeleton.boneInverses[i]).invert()).applyMatrix4(restToLocal); });
        if (!bones.Hips) return; let height = 0; for (let i = 0; i < pos.count; i++) height = Math.max(height, pos.getY(i));
        const aodai = row.rig.costumeOverride() === 'nq_le', mask = new Uint8Array(pos.count), legs = new Uint8Array(pos.count);
        const capsule = (v, a, b) => { const d = b.clone().sub(a), t = Math.max(0, Math.min(1, v.clone().sub(a).dot(d) / d.lengthSq())); return v.distanceTo(a.clone().addScaledVector(d, t)); };
        for (let i = 0; i < pos.count; i++) {
          let arm = 0, leg = 0; for (let k = 0; k < 4; k++) { const n = mesh.skeleton.bones[si.getComponent(i, k)]?.name ?? '', w = sw.getComponent(i, k); if (/Arm|Hand/.test(n)) arm += w; if (/UpLeg|^(?:Left|Right)Leg$/.test(n)) leg += w; }
          const v = point(i), outside = ['Left', 'Right'].every(s => capsule(v, bones[s + 'UpLeg'], bones[s + 'Leg']) > height * .043 && capsule(v, bones[s + 'Leg'], bones[s + 'Foot']) > height * .043);
          if (arm <= .25 && v.y >= height * (aodai ? .13 : .20) && v.y < bones.Hips.y && (Math.abs(v.x - bones.Hips.x) < height * .035 || outside)) mask[i] = 1;
          if (leg > .6 && !mask[i] && v.y < bones.Hips.y - .02) legs[i] = 1;
        }
        const triangles = [], legTriangles = [], edgeMap = new Map(), idx = g.index;
        for (let i = 0; i < (idx?.count ?? pos.count); i += 3) {
          const ids = [0, 1, 2].map(k => idx ? idx.getX(i + k) : i + k);
          if (ids.every(i => mask[i])) triangles.push(ids);
          if (ids.every(i => legs[i])) legTriangles.push(ids);
          for (let k = 0; k < 3; k++) { const a = ids[k], b = ids[(k + 1) % 3]; if (!mask[a] || !mask[b]) continue; const key = [a, b].sort((a, b) => a - b).join(','); if (!edgeMap.has(key)) { const length = point(a).applyMatrix4(mesh.matrixWorld).distanceTo(point(b).applyMatrix4(mesh.matrixWorld)); if (length > 1e-6) edgeMap.set(key, { a, b, length }); } }
        }
        const posed = new Map(), skin = i => { if (!posed.has(i)) { const p = point(i); mesh.applyBoneTransform(i, p); mesh.localToWorld(p); posed.set(i, p); } return posed.get(i); };
        let maxRatio = 0; for (const e of edgeMap.values()) maxRatio = Math.max(maxRatio, skin(e.a).distanceTo(skin(e.b)) / e.length);
        // Exact intersections between disjoint skinned cloth and leg triangles.
        // A spatial grid bounds comparisons. No capsule proxy is used as a pass.
        const cell = .05, grid = new Map(), coords = ids => { const box = new T.Box3().setFromPoints(ids.map(skin)); return { lo: box.min.toArray().map(v => Math.floor(v / cell)), hi: box.max.toArray().map(v => Math.floor(v / cell)) }; };
        const cells = (box, fn) => { for (let x = box.lo[0]; x <= box.hi[0]; x++) for (let y = box.lo[1]; y <= box.hi[1]; y++) for (let z = box.lo[2]; z <= box.hi[2]; z++) fn(`${x},${y},${z}`); };
        triangles.forEach((ids, i) => cells(coords(ids), key => { if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); }));
        let comparisons = 0, intersections = 0; const intersect = (a, b) => {
          for (const ids of [a, b]) { const other = ids === a ? b : a; for (let k = 0; k < 3; k++) { const from = skin(ids[k]), to = skin(ids[(k + 1) % 3]), dir = to.clone().sub(from), length = dir.length(); if (length < 1e-6) continue; const hit = new T.Ray(from, dir.divideScalar(length)).intersectTriangle(skin(other[0]), skin(other[1]), skin(other[2]), false, new T.Vector3()); if (hit && hit.distanceTo(from) > .001 && hit.distanceTo(from) < length - .001) return true; } } return false;
        };
        for (const ids of legTriangles) {
          const candidates = new Set(); cells(coords(ids), key => { for (const i of grid.get(key) ?? []) candidates.add(i); });
          for (const i of candidates) { comparisons++; if (comparisons > 2000000) throw Error('cloth intersection budget exceeded'); if (intersect(ids, triangles[i])) intersections++; }
        }
        samples.push({ vertices: pos.count, clothVertices: mask.reduce((s, v) => s + v, 0), edges: edgeMap.size, clothTriangles: triangles.length, legTriangles: legTriangles.length, comparisons, maxRatio, intersections, pass: edgeMap.size > 0 && legTriangles.length > 0 && maxRatio <= 1.5 && intersections === 0 });
      });
      return { label, clip: row.rig.n1Status().clip, samples, pass: samples.length > 0 && samples.every(s => s.pass) };
    }, label);
  }
  try {
    const config = path.join(opts.root, '.nqoe-inputs.json');
    if (fs.existsSync(config)) { const local = JSON.parse(fs.readFileSync(config)); opts.inputs ??= local.directory; opts.stopAt ??= local.stopAt; }
    result.stopAt = opts.stopAt;
    checkDeadline();
    if (!opts.inputs) throw Error('--inputs or MAC_ATTACH_DIR required for read-only published receipts');
    const manifestBytes = fs.readFileSync(path.join(opts.inputs, 'jobs-out/NQOCQ2/publish/NQOCQ2_MANIFEST.json'));
    const manifest = JSON.parse(manifestBytes), published = JSON.parse(fs.readFileSync(path.join(opts.inputs, 'jobs-out/NQOCQ2/publish/PUBLISHED.json'))), approval = JSON.parse(fs.readFileSync(path.join(opts.inputs, 'jobs-out/NQOCQ2F/OWNER_APPROVAL.json')));
    const source = fs.readFileSync(path.join(opts.root, 'js/assets.js'), 'utf8');
    result.clientPin = source.match(/^export const ASSETS_SHA = '([a-f0-9]{40})';$/m)?.[1];
    if (result.clientPin !== S) throw Error('capture root must register the published S');
    const literals = source.match(/^export const NQ_FILES = \[([^\]\n]+)\];$/m)?.[1];
    const files = [...(literals ?? '').matchAll(/'(assets\/n2\/nq_[^']+\.glb)'/g)].map(m => m[1]).sort();
    if (JSON.stringify(files) !== JSON.stringify(policy.NQ_PATHS.slice().sort())) throw Error('capture root must register eight exact NQ_FILES');
    const rows = policy.ALL_PATHS.map(relative => { const bytes = fs.readFileSync(path.join(opts.root, relative)); return { path: relative, bytes: bytes.length, sha256: policy.sha256(bytes) }; });
    result.inputs = policy.pinVerdict({manifest,manifestSha256:policy.sha256(manifestBytes),published,approval,rows,diff:manifest.files.map(f=>({status:'A',path:f.path})),sourcePin:'0120be106238e95d8db230ce960061a1defa15ec',assetsSha:S});
    result.inputs.scope = 'Q2 bundle/expectedParent to S only; global P0..S publication scope is separately gated in A0 pin.json';
    result.sourceFiles = rows; persist();
    if (!result.inputs.pass) throw Error('capture input mismatch: ' + result.inputs.errors.join('; '));
    host = await staticServer(opts.root);
    if (opts.mode === 'perf' || opts.mode === 'wear') {
      const { bootTestServer } = await import('../../../server/test/helpers/client.mjs');
      const { connectPlayer, clk } = await import('../../../server/test/core_util.mjs');
      const { S2C } = await import('../../../js/shared/protocol.js');
      server = await bootTestServer({ INVITE_REQUIRED: 'false', NQ_LOOK_ENABLED: 'true', ALLOWED_ORIGINS: 'http://127.0.0.1:*', QUEST3_ENABLED: 'false' });
      for (const combo of LOOKS) { const auth = await account(combo.gender), actor = await connectPlayer(server, 'KhachPho', { auth }); await actor.c.op(S2C.SNAPSHOT, 5000); actors.push({ ...actor, auth, x: -6, z: 43 }); }
      heartbeat = setInterval(() => { for (const a of actors) if (!a.c.closed) a.c.state({ clientMs: clk(), x: a.x, z: a.z, y: 2, yaw: 0, vx: 0, vz: 0, state: a.mode ?? 0, corrEpoch: server.app.get('sessions').byAccount.get(a.auth.account.id)?.corrEpoch ?? 0 }); }, 100);
    }
    if (opts.mode === 'perf') {
      if (opts.probe) {
        await boot('B'); await selectOutfit(LOOKS[0]); await camera(.6); await shot('probe');
        result.local = await g.pg.evaluate(() => ({ status: window.__hp.player.n1Status(), override: window.__hp.player.costumeOverride() }));
        result.remote = await g.pg.evaluate(ids => ids.map(id => ({ id, ...window.__hp.net.avatars().nqOf(id) })), actors.map(a => a.welcome.netId));
        if (!result.local.status.override.active || result.remote.some(r => !r.dressed)) throw Error('local+remote probe failed');
      } else {
        const started = Date.now();
        for (const side of ['A', 'B']) {
          for (const a of actors) await look(a, side === 'A' ? 'none' : LOOKS[actors.indexOf(a)].look);
          await boot(side); const startup = await measure({ side, phase: 'fresh-boot', profile: p.profile, viewport: `${p.width}x${p.height}@${p.dpr}`, S, extraTemplates: side === 'B' ? 8 : 0 }); result.rows.push(startup); persist(); if(side==='A')await closeBoot();
        }
        for (const view of VIEWS) for (const slot of abba(opts.pairs)) {
          await grid(view, slot.side); await settle();
          const gate = policy.errorVerdict({ errors: g.errors, responses: g.failedResponses, requests: g.networkRequests.map(u => new URL(u).pathname), tier: p.tier });
      const row = await measure({ ...slot, view: view.id, phase: 'ABBA', profile: p.profile, viewport: `${p.width}x${p.height}@${p.dpr}`, S, extraTemplates: slot.side === 'B' ? 8 : 0, errors: gate.errors.length }); result.rows.push(row); persist();
          console.log(`NQOE_PERF profile=${p.profile} view=${view.id} pair=${slot.pair} order=${slot.order} side=${slot.side} p95=${row.frame_p95} calls=${row.calls}`);
        }
        if (Date.now() - started < 400000) await g.pg.waitForTimeout(400000 - (Date.now() - started));
        result.elapsedSeconds = (Date.now() - started) / 1000; result.verdict = policy.perfVerdict(result.rows.filter(r => r.phase === 'ABBA'), p.profile, { pairs: opts.pairs });
        const fields = ['phase', 'profile', 'tier', 'gpu', 'viewport', 'S', 'view', 'pair', 'order', 'side', 'frames', 'frame_p95', 'gpuMem', 'calls', 'tris', 'programs', 'textures', 'extraTemplates', 'hostLoad', 'ncpu', 'errors'];
        fs.writeFileSync(path.join(opts.out, 'perf.csv'), fields.join(',') + '\n' + result.rows.map(r => fields.map(k => JSON.stringify(r[k] ?? '')).join(',')).join('\n') + '\n');
      }
    } else {
      await boot('A', opts.mode === 'wear');
      for (const combo of LOOKS.filter(c => opts.mode !== 'drape' || c.key === 'cn' || c.key === 'le' && c.gender === 'female')) {
        await selectOutfit(combo); await teleportLocal({x:-239,z:310});
        const id = `${combo.key}_${combo.gender}_${p.profile}`, row = { ...combo, id, traces: [], scope: { pass: false, reason: 'manual pixel/approved-concept review required; no inferred PASS' } }; result.rows.push(row); persist();
        if (opts.mode === 'wear') {
          try { row.scope = await scopePixels(combo); } catch (error) { row.scope = { pass: false, error: error.message }; } persist();
          for (const place of [{ id: 'street', x: 600, z: 49 }, { id: 'yard', x: -239, z: 281 }]) {
            await teleportLocal(place);
            for (const time of [10, 21]) for (const [side, angle] of [['front', 0], ['right', -Math.PI / 2], ['left', Math.PI / 2], ['back', Math.PI]]) { await g.pg.evaluate(time => window.__hp.setTime(time / 24), time); await camera(angle); await shot(`${id}-${place.id}-${time}-${side}`); const actual = result.shots.at(-1).state.hour; if (Math.abs(actual - time) > .1) result.failures.push(`clock mismatch ${id}: requested ${time}, actual ${actual}`); }
          }
          await g.pg.evaluate(() => window.__hp.setTime(10 / 24));
          for (const [part, angle] of [['tag', 0], ['logo', -Math.PI / 2]]) { await camera(angle, part); await shot(`${id}-${part}-2x`); }
          const indoor = await g.pg.evaluate(() => window.__hp.nq.qa.enter('nq_lop_hoc')); row.indoor = indoor;
          if (indoor) { await camera(.6); await shot(`${id}-room`); await g.pg.evaluate(() => window.__hp.nq.qa.leave()); }
          const bikePosition=await g.pg.evaluate(()=>{const bike=window.__hp.vehicles.find(v=>v.type==='motorbike');return bike?{x:bike.pos.x,z:bike.pos.z}:null;});
          if(bikePosition)await teleportLocal(bikePosition);
          row.mount = await g.pg.evaluate(() => { const hp = window.__hp, bike = hp.vehicles.find(v => v.type === 'motorbike'); if (!bike) return false; hp.mount(bike); return !!hp.vehicle(); });
          if (row.mount) { await camera(.6); await shot(`${id}-mounted`); await teleportLocal({x:600,z:49}); await camera(.6); await shot(`${id}-dismount`); }
        } else {
          const captures = opts.mode === 'anim', allFiles = [];
          if (captures) {
            const { readGlb } = await import('../../lib/glb_io.mjs');
            const { runtimeMotionMetrics } = await import('../../char/nqo/runtime_motion.mjs');
            const file = path.join(opts.root, p.tier === 1 ? 'assets_lite' : 'assets', 'n2', `nq_${combo.key}_${combo.gender}.glb`), bytes = fs.readFileSync(file);
            row.offline = { facts: policy.glbFacts(bytes, { lite: p.tier === 1 }), ...(await runtimeMotionMetrics(readGlb(bytes))) };
            row.offlineGate = Object.entries(row.offline.motion).map(([clip, m]) => ({ clip, pass: m.finite && m.minFeetSurfaceM >= -.02 && m.maxLowestFootM <= .03 && (!['Idle', 'Walk', 'Run', 'Sit', 'Phone'].includes(clip) || m.loopSeamDeg <= 3 && m.hipsHorizontalDriftM <= .02), ...m })); persist();
          }
          const outdoorSequence = [
            ['Idle', 3000], ['Walk', 4000, () => g.pg.keyboard.down('KeyW'), () => g.pg.keyboard.up('KeyW')],
            ['Run', 4000, async () => { await g.pg.keyboard.down('ShiftLeft'); await g.pg.keyboard.down('KeyW'); }, async () => { await g.pg.keyboard.up('KeyW'); await g.pg.keyboard.up('ShiftLeft'); }],
            ['Wave', 2000, async () => {
              // Use the same gesture button event as a player, including solo.
              await g.pg.evaluate(async () => { const wheel = await import('/js/ui/wheel.js'); void wheel; document.querySelector('[data-emote="1"]')?.click(); });
              const started = await g.pg.evaluate(() => window.__hp.player.n1Status().clip === 'Wave');
              if (!started) await g.pg.evaluate(() => window.__hp.player.playEmote(1));
            }],
            ['Phone', 10400, async () => { await g.pg.keyboard.press('KeyP'); await g.pg.waitForFunction(() => window.__hp.player.n1Status().clip === 'Phone', null, {timeout:5000}); row.phoneInput = 'real KeyP'; await g.pg.evaluate(() => { document.getElementById('phone').style.opacity = '0'; }); }, () => g.pg.evaluate(async () => { (await import('/js/phone/registry.js')).closePhone(); document.getElementById('phone').style.opacity = ''; })]
          ];
          for (const [clip, duration, before, after] of outdoorSequence.filter(([clip])=>captures||['Walk','Run'].includes(clip))) {
            await g.pg.waitForTimeout(500); await before?.(); const traceRow = await trace(id + '-' + clip, duration, captures); await after?.(); row.traces.push(traceRow); allFiles.push(...traceRow.files); persist();
          }
          row.classroom = await g.pg.evaluate(() => window.__hp.nq.qa.enter('nq_lop_hoc'));
          if (row.classroom) {
            row.seat = JSON.parse(fs.readFileSync(path.join(opts.root, 'content/nq/rooms/lop_hoc.json'))).seats.find(s => s.id === 'seat_01');
            await g.pg.evaluate(() => window.__hp.nq.qa.walkTo('sit:seat_01')); await g.pg.evaluate(() => window.__hp.nq.qa.act('sit:seat_01'));
            for (const [clip, duration] of [['SitDown', 4900], ['Sit', 11000], ['Stand', 6400]].filter(([clip])=>captures||clip!=='Stand')) {
              if (clip === 'Stand') await g.pg.evaluate(() => window.__hp.nq.qa.act('stand'));
              const traceRow = await trace(id + '-' + clip, duration, captures); row.traces.push(traceRow); allFiles.push(...traceRow.files); persist();
            }
            await g.pg.evaluate(() => window.__hp.nq.qa.leave());
          }
          row.cityBench = captures ? await g.pg.evaluate(() => window.__hp.seatQA.sit(0)) : null;
          if (row.cityBench) { row.benchTrace = await trace(id + '-bench', 6000); await g.pg.evaluate(() => window.__hp.seatQA.sit(null)); }
          if (captures) { row.sheet = path.join(opts.out, `${id}.png`); await sheet(allFiles, row.sheet); row.sheetCells = allFiles.length; }
          row.metrics = row.traces.map(t => {
            const clip = t.label.split('-').at(-1), frames = t.frames.filter(f => f.clip === clip), steady = frames.filter(f => !f.crossfade);
            return { clip, observed: [...new Set(t.frames.map(f => f.clip))], frames: frames.length,
              activeMatches: frames.length > 0 && frames.every(f => f.active.some(a => a.name === clip)),
              ground: policy.groundGapVerdict(steady.map(f => Math.min(f.left?.[1] ?? NaN, f.right?.[1] ?? NaN) - f.floor)),
              slide: ['Walk', 'Run'].includes(clip) ? policy.slideVerdict(steady, clip) : null,
              pop: policy.popVerdict(steady), seam: row.offline?.motion[clip] ? { pass: row.offline.motion[clip].loopSeamDeg <= 3, maxDegrees: row.offline.motion[clip].loopSeamDeg } : null,
              sit: clip === 'Sit' && row.seat && steady.length ? policy.sitGapVerdict({ hips: steady.at(-1).hips[1], seat: row.seat.y, feet: steady.flatMap(f => [f.left?.[1] - f.floor, f.right?.[1] - f.floor]) }) : null,
              wave: clip === 'Wave' ? { pass: frames.some(f => Math.max(f.positions.RightHand?.[1], f.positions.LeftHand?.[1]) > f.positions.Head?.[1] - .1) } : null,
              phone: clip === 'Phone' ? { fraction: frames.filter(f => Math.min(...['RightHand', 'LeftHand'].map(side => Math.hypot(...f.positions[side].map((v, i) => v - f.positions.Head[i])))) <= .2).length / Math.max(1, frames.length) } : null };
          });
          if (opts.mode === 'drape') { const samples = row.traces.flatMap(t => t.cloth); row.drape = { pass: samples.length === 9 && samples.every(s => s.pass), samples }; }
          row.sheetPhasesMatch = row.traces.every(t => t.captures.every(c => c.clip === t.label.split('-').at(-1)));
          row.animPass = row.sheetCells === 48 && row.sheetPhasesMatch && row.offlineGate?.every(r => r.pass) && row.metrics.every(m => m.activeMatches && m.pop.pass && (!m.slide || m.slide.pass) && (!m.sit || m.sit.pass) && (!['Idle', 'Walk', 'Run', 'Sit', 'Phone'].includes(m.clip) || m.ground.pass && m.seam?.pass) && (!m.wave || m.wave.pass) && (!m.phone || m.phone.fraction >= .5));
        }
        persist();
      }
      if (opts.mode === 'wear') {
        result.remote = [];
        await g.pg.evaluate(async () => { if (window.__hp.nq.state().indoor) await window.__hp.nq.qa.leave(); window.__nqoeDetail = null; });
        const { MODE } = await import('../../../js/shared/constants.js');
        for (const view of VIEWS) {
          await grid(view, 'B'); await settle();
          const row = { view: view.id, mode: 'standing', looks: await g.pg.evaluate(ids => ids.map(id => ({ id, ...window.__hp.net.avatars().nqOf(id), ...window.__hp.net.avatars().positions().find(p => p.netId === id) })), actors.map(a => a.welcome.netId)) };
          row.file = await shot(`remote-${view.id}`); result.remote.push(row); persist();
        }
        await grid(VIEWS[0], 'B');
        for (const a of actors) { a.mode = MODE.MOTO; const s = server.app.get('sessions').byAccount.get(a.auth.account.id); s.v.reset(a.x, a.z, MODE.MOTO, performance.timeOrigin + performance.now()); }
        await g.pg.waitForTimeout(1600);
        result.remote.push({ view: 'square', mode: 'mounted', file: await shot('remote-mounted'), looks: await g.pg.evaluate(ids => ids.map(id => ({ id, ...window.__hp.net.avatars().nqOf(id) })), actors.map(a => a.welcome.netId)) }); persist();
      }
    }
  } catch (error) {
    result.failures.push(error.message); if (g) await shot('failure').catch(() => {}); console.error('NQOE_CAPTURE_FAIL ' + error.message);
  } finally {
    clearInterval(heartbeat); await closeBoot();
    result.guestClose = actors.map(a => ({ id: a.welcome.netId, closed: a.c.closed }));
    for (const actor of actors) await actor.c.close().catch(() => {});
    await server?.app.stop(); await host?.close();
    result.finishedAt = new Date().toISOString();
    if (opts.mode === 'drape') result.drape = result.rows.length === 3 && result.rows.every(r => r.drape?.pass) ? 'FULL' : 'BODY_ONLY_NEEDED ' + result.rows.filter(r => !r.drape?.pass).map(r => r.id).join(',');
    result.errorGates = result.boots.map(b => policy.errorVerdict({ errors: b.errors, responses: b.responses, requests: b.requests, tier: p.tier }));
    const stagePass = opts.probe ? true : opts.mode === 'anim' ? result.rows.length === 8 && result.rows.every(r => r.animPass) : opts.mode === 'drape' ? result.drape === 'FULL' : opts.mode === 'wear' ? result.rows.length === 8 && result.rows.every(r => r.scope.pass && r.indoor && r.mount) : result.verdict?.pass === true;
    result.pass = !result.failures.length && result.errorGates.every(r => r.pass) && stagePass;
    persist();
  }
  return result;
}

if (!isMainThread && workerData?.nqoeScope) {
  try { parentPort.postMessage({value:await measureScopePixels(workerData.nqoeScope)}); }
  catch(error) { parentPort.postMessage({error:error.message}); }
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { const result = await runCertification(parseOptions(process.argv.slice(2))); console.log(`NQOE_CAPTURE mode=${result.mode} profile=${result.profile} shots=${result.shots.length} pass=${Number(result.pass)}`); process.exitCode = result.pass ? 0 : 1; }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
