// NX122: explicit local target; this file never imports/runs world.js in Node.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import test from 'node:test';
import { pathHas } from '../helpers/env_gate.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const BASE = 'fcb924dff986e4effc1dc5da382b11ef19b4ef07';
const sha = x => createHash('sha256').update(x).digest('hex');
const SOURCE = {
  buildUBND: { start: '  function buildUBND(x, z, rot) {', end: '\n  // Cung Văn hoá Lao động', hash: '4d43c6335ce27e5b092798a76c2ef8163c513a9cc41fdef22707a1422f24fc05' },
  inline: { start: '  // UBND TP / Hôtel de Ville — DỰNG LẠI procedural', end: '\n  // Rạp Tháng Tám — DỰNG LẠI', hash: 'fcb92e3db29c814f3c288ce1d1790d9e6b626e21f418b313644cdb3a262bdb7d' },
};
// GBFXc only gave the two UBND speckle painters private RNG streams.
// Keep the dispatch pins above for --probe-base; the legacy geometry is unchanged.
// Exact old/new hashes and the three-line review are in docs/CIFIX29_REPORT.md.
const INTEGRATED_SOURCE = {
  ...SOURCE,
  buildUBND: { ...SOURCE.buildUBND, end: '\n  // CVHFLAG1: nguyên nhánh release 1, chỉ gọi khi bản dựng lại OFF.', hash: '7e85614de7a552799c1f59e0f2bb1975af0e975d3e80dc0439d02b1355b4d9be' },
};
// Filled from the single pre-production Chromium probe, never a Node world stub.
const LEGACY = {
  "3": {
    "triangles": 5500,
    "meshes": 53,
    "materialDraws": 58,
    "inventory": {
      "main": 1,
      "lm_ubnd": 4,
      "basin": 1,
      "pool": 1,
      "tier": 1,
      "bed": 2,
      "rim": 2,
      "pole": 9,
      "flag": 9,
      "lm_ubnd_lawn": 1,
      "lm_ubnd_fence": 2
    },
    "breakdown": {
      "main": {
        "roots": 1,
        "triangles": 266,
        "meshes": 21,
        "materialDraws": 26
      },
      "lm_ubnd": {
        "roots": 4,
        "triangles": 80,
        "meshes": 4,
        "materialDraws": 4
      },
      "basin": {
        "roots": 1,
        "triangles": 112,
        "meshes": 1,
        "materialDraws": 1
      },
      "pool": {
        "roots": 1,
        "triangles": 112,
        "meshes": 1,
        "materialDraws": 1
      },
      "tier": {
        "roots": 1,
        "triangles": 48,
        "meshes": 1,
        "materialDraws": 1
      },
      "bed": {
        "roots": 2,
        "triangles": 192,
        "meshes": 2,
        "materialDraws": 2
      },
      "rim": {
        "roots": 2,
        "triangles": 96,
        "meshes": 2,
        "materialDraws": 2
      },
      "pole": {
        "roots": 9,
        "triangles": 216,
        "meshes": 9,
        "materialDraws": 9
      },
      "flag": {
        "roots": 9,
        "triangles": 18,
        "meshes": 9,
        "materialDraws": 9
      },
      "lm_ubnd_lawn": {
        "roots": 1,
        "triangles": 4,
        "meshes": 1,
        "materialDraws": 1
      },
      "lm_ubnd_fence": {
        "roots": 2,
        "triangles": 4356,
        "meshes": 2,
        "materialDraws": 2
      }
    },
    "masses": 6,
    "retainedTreeColliders": 8
  },
  "1": {
    "triangles": 5500,
    "meshes": 53,
    "materialDraws": 58,
    "inventory": {
      "main": 1,
      "lm_ubnd": 4,
      "basin": 1,
      "pool": 1,
      "tier": 1,
      "bed": 2,
      "rim": 2,
      "pole": 9,
      "flag": 9,
      "lm_ubnd_lawn": 1,
      "lm_ubnd_fence": 2
    },
    "breakdown": {
      "main": {
        "roots": 1,
        "triangles": 266,
        "meshes": 21,
        "materialDraws": 26
      },
      "lm_ubnd": {
        "roots": 4,
        "triangles": 80,
        "meshes": 4,
        "materialDraws": 4
      },
      "basin": {
        "roots": 1,
        "triangles": 112,
        "meshes": 1,
        "materialDraws": 1
      },
      "pool": {
        "roots": 1,
        "triangles": 112,
        "meshes": 1,
        "materialDraws": 1
      },
      "tier": {
        "roots": 1,
        "triangles": 48,
        "meshes": 1,
        "materialDraws": 1
      },
      "bed": {
        "roots": 2,
        "triangles": 192,
        "meshes": 2,
        "materialDraws": 2
      },
      "rim": {
        "roots": 2,
        "triangles": 96,
        "meshes": 2,
        "materialDraws": 2
      },
      "pole": {
        "roots": 9,
        "triangles": 216,
        "meshes": 9,
        "materialDraws": 9
      },
      "flag": {
        "roots": 9,
        "triangles": 18,
        "meshes": 9,
        "materialDraws": 9
      },
      "lm_ubnd_lawn": {
        "roots": 1,
        "triangles": 4,
        "meshes": 1,
        "materialDraws": 1
      },
      "lm_ubnd_fence": {
        "roots": 2,
        "triangles": 4356,
        "meshes": 2,
        "materialDraws": 2
      }
    },
    "masses": 6,
    "retainedTreeColliders": 8
  }
};

function sourceGate(expected = INTEGRATED_SOURCE) {
  // Hash the full anchored source against the reviewed literals. Ordinary
  // regression runs need no external historical Git object.
  const text = fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8').replace(/\r\n/g, '\n');
  for (const { start, end, hash } of Object.values(expected)) {
    assert.equal(text.split(start).length, 2, 'unique start anchor');
    assert.equal(text.split(end).length, 2, 'unique end anchor');
    const at = text.indexOf(start), stop = text.indexOf('\n  }\n', at) + 5;
    assert.ok(stop > at && stop <= text.indexOf(end, at), 'anchored root block terminator');
    assert.equal(sha(text.slice(at, stop)), hash, start);
  }
}

// Independent legacy oracle, derived from the two anchored base blocks above.
function legacyFrame(o, face) {
  const fv = o.vx * face[0] + o.vz * face[1] >= 0 ? 1 : -1;
  const eu = o.ux >= 0 ? 1 : -1;
  const at = (t, d) => [o.cx + o.ux * eu * t + o.vx * fv * (o.hv - d), o.cz + o.uz * eu * t + o.vz * fv * (o.hv - d)];
  return { at, eu, fv, yaw: Math.atan2(fv * o.vx, fv * o.vz), flagYaw: Math.atan2(-o.uz, o.ux) };
}

function legacyKind(obj, o, face) {
  if (['lm_ubnd', 'lm_ubnd_lawn', 'lm_ubnd_fence'].includes(obj.name)) return obj.name;
  if (obj.name || obj.userData?.noMerge) return null;
  const { at, eu, yaw, flagYaw } = legacyFrame(o, face);
  const near = (a, b) => Math.abs(a - b) < 1e-5;
  const pos = (p, y) => near(obj.position.x, p[0]) && near(obj.position.z, p[1]) && near(obj.position.y, y);
  const params = (type, want) => obj.isMesh && obj.geometry?.type === type && Object.entries(want).every(([k, v]) => obj.geometry.parameters[k] === v);
  const cyl = (top, bottom, height, n, open = false) => params('CylinderGeometry', { radiusTop: top, radiusBottom: bottom, height, radialSegments: n, openEnded: open });
  if (obj.isGroup && pos(at(-10, 28.5), 2) && near(obj.rotation.y, yaw) && obj.children.length === 21) {
    const b = obj.children[0], r = obj.children[1];
    if (b.geometry?.type === 'BoxGeometry' && b.geometry.parameters.width === 52 && b.geometry.parameters.height === 12.5 && b.geometry.parameters.depth === 17 && Array.isArray(b.material) && b.material.length === 6 && r.geometry?.type === 'CylinderGeometry' && r.geometry.parameters.radiusTop === 0.62 && r.geometry.parameters.height === 4.4) return 'main';
  }
  if (pos(at(-10, 10), 2.35) && cyl(6.5, 6.8, .7, 28)) return 'basin';
  if (pos(at(-10, 10), 2.66) && cyl(6, 6, .1, 28)) return 'pool';
  if (pos(at(-10, 10), 3.5) && cyl(1.2, 1.6, 2.4, 12)) return 'tier';
  for (const t of [-34, 14]) {
    if (pos(at(t, 10), 2.25) && cyl(5, 5.2, .5, 24)) return 'bed';
    if (pos(at(t, 10), 2.18) && cyl(5.3, 5.3, .35, 24, true)) return 'rim';
  }
  for (let t = -54; t <= 34; t += 11) {
    const p = at(t, 3.2);
    if (pos(p, 6.5) && cyl(.07, .09, 9, 6)) return 'pole';
    const q = [p[0] + .9 * o.ux * eu, p[1] + .9 * o.uz * eu];
    if (pos(q, 10.2) && near(obj.rotation.y, flagYaw) && params('PlaneGeometry', { width: 1.8, height: 1.2, widthSegments: 1, heightSegments: 1 }) && !Array.isArray(obj.material) && obj.material.side === 2 && obj.material.color.getHex() === 0xd8202a) return 'flag';
  }
  return null;
}

// Runs in Chromium, with real world geometry, before the exact freezeStatic call.
async function captureLegacy(scene, world) {
  const [{ LM_POLY }, { LM_FACE }, { obbOf }, device] = await Promise.all([
    import('/js/landmark_polys.js'), import('/js/mapdata.js'), import('/js/lm/index.js'), import('/js/device.js'),
  ]);
  const poly = LM_POLY.ubnd, o = obbOf(poly), face = LM_FACE.ubnd, { at } = legacyFrame(o, face);
  scene.updateMatrixWorld(true);
  const material = m => ({ type: m.type, color: m.color?.getHex(), side: m.side, transparent: m.transparent, opacity: m.opacity, vertexColors: m.vertexColors, map: m.map?.name || !!m.map });
  const roots = [], inventory = {}, totals = { triangles: 0, meshes: 0, materialDraws: 0 };
  for (const obj of scene.children) {
    const kind = legacyKind(obj, o, face); if (!kind) continue;
    inventory[kind] = (inventory[kind] || 0) + 1;
    const root = { kind, type: obj.type, name: obj.name, position: obj.position.toArray(), rotation: obj.rotation.toArray(), meshes: [] };
    obj.traverse(m => {
      if (!m.isMesh) return;
      const g = m.geometry, n = g.index?.count ?? g.attributes.position.count;
      const start = Math.max(0, g.drawRange.start), end = Math.min(n, start + g.drawRange.count);
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const groups = Array.isArray(m.material) ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
      const draws = groups.filter(x => Math.min(end, x.start + x.count) > Math.max(start, x.start) && mats[x.materialIndex]?.visible !== false).length;
      const triangles = Math.max(0, end - start) / 3 * (m.isInstancedMesh ? m.count : 1);
      totals.triangles += triangles; totals.meshes++; totals.materialDraws += draws;
      root.meshes.push({ name: m.name, type: g.type, parameters: g.parameters, triangles, draws, matrix: m.matrixWorld.toArray(), groups: g.groups, range: { start, end }, materials: mats.map(material), attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { itemSize: a.itemSize, array: Array.from(a.array) }])), index: g.index ? Array.from(g.index.array) : null });
    }); roots.push(root);
  }
  const circles = [ [...at(-10, 10), 6.8] ];
  for (let t = -54; t <= 34; t += 11) circles.push([...at(t, 3.2), .25]);
  const matched = (p, r) => (world.colliders || []).filter(c => Math.abs(c.x - p[0]) < .05 && Math.abs(c.z - p[1]) < .05 && Math.abs(c.r - r) < .01).map(c => ({ ...c }));
  const retained = [];
  for (let t = -59; t <= 39; t += 11) if (Math.abs(t + 10) >= 9) retained.push({ kind: 'cau', t: t + 5.5, d: 4.6, colliders: matched(at(t + 5.5, 4.6), .45) });
  for (const d of [24, 40, 56]) retained.push({ kind: 'park-if-planted', t: -73, d, colliders: matched(at(-73, d), .55) });
  const gl = document.querySelector('canvas')?.getContext('webgl2');
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  await window.__nxSaveBase({ tier: device.TIER, base: window.__nxExpectedBase, source: window.__nxExpectedSource, beforeFreeze: true, renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null, poly, face, obb: o, inventory, totals, roots, circles: circles.map(([x, z, r]) => ({ x, z, r, matched: matched([x, z], r) })), masses: world.lmMasses.filter(m => m.key === 'ubnd'), retained });
}

async function probeBase() {
  const args = process.argv.slice(2), arg = name => args[args.indexOf(name) + 1];
  assert.equal(arg('--base'), BASE, 'comparison base is immutable'); sourceGate(SOURCE);
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', timeout: 30000 });
  assert.equal(head.status, 0); assert.equal(head.stdout.trim(), BASE, 'probe runs on the dispatch base');
  for (const file of ['/opt/box/game-shot.mjs', '/usr/bin/chromium', '/usr/local/lib/node_modules/playwright-core/index.mjs']) assert.ok(pathHas(file), 'required probe environment: ' + file);
  assert.equal(fs.existsSync(path.join(ROOT, 'js/lm/ubnd.js')), false, 'legacy measurement precedes production edits');
  const out = path.resolve(arg('--out')); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'one-browser-lifetime.lock'), new Date().toISOString(), { flag: 'wx' });
  const init = `const legacyFrame=${legacyFrame}; const legacyKind=${legacyKind}; window.__nxExpectedBase=${JSON.stringify(BASE)}; window.__nxExpectedSource=${JSON.stringify(SOURCE)}; window.__hpPreFreeze=${captureLegacy};`;
  fs.writeFileSync(path.join(out, 'raw-probe.js'), init);
  const adapter = `import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {chromium as real} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
const out=${JSON.stringify(out)}, init=${JSON.stringify(init)};
let launches=0; const results=new Map();
async function prepare(page,tier){
 const errors=[];page.on('pageerror',e=>errors.push(String(e.stack||e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.exposeFunction('__nxSaveBase',data=>{if(data.tier!==tier)throw Error('wrong tier');fs.writeFileSync(out+'/tier'+tier+'.raw.json.gz',gzipSync(JSON.stringify(data)));fs.writeFileSync(out+'/tier'+tier+'.summary.json',JSON.stringify({...data,roots:data.roots.map(r=>({...r,meshes:r.meshes.map(m=>({...m,attributes:undefined,index:undefined}))})),errors},null,2));results.set(tier,data);});
 await page.route('**/js/main.js',async route=>{const r=await route.fetch();let body=await r.text();const needle='world.freezeStatic(!WEAK_GPU);';if(body.split(needle).length!==2)throw Error('NX122 exact freezeStatic needle absent/ambiguous');body=body.replace(needle,'if(window.__hpPreFreeze) await window.__hpPreFreeze(scene,world);\\n'+needle);fs.writeFileSync(out+'/main.routed.js.txt',body);await route.fulfill({response:r,body,headers:{...r.headers(),'content-type':'application/javascript','cache-control':'no-store'}});});
 await page.addInitScript({content:init});
}
export const chromium={async launch(options){
 if(++launches!==1)throw Error('second Chromium launch forbidden');
 fs.writeFileSync(out+'/launch.json',JSON.stringify(options,null,2));
 const br=await real.launch(options), newContext=br.newContext.bind(br);
 let first=true;
 br.newContext=async options=>{const ctx=await newContext({...options,serviceWorkers:'block'});const newPage=ctx.newPage.bind(ctx);
  ctx.newPage=async()=>{const pg=await newPage();if(first){first=false;const goto=pg.goto.bind(pg);pg.goto=async(url,opts)=>{
   const u=new URL(url);u.searchParams.set('qa','1');u.searchParams.set('qaTier','3');
   const t3=await newContext({viewport:{width:640,height:360},serviceWorkers:'block'});
   try{const p3=await t3.newPage();await prepare(p3,3);await p3.goto(u.href,{waitUntil:'domcontentloaded',timeout:120000});await p3.waitForFunction(()=>window.__nxProbeSaved===true,null,{timeout:480000}).catch(e=>{if(!results.has(3))throw e});}finally{await t3.close();}
   if(!results.has(3))throw Error('missing T3 capture');
   await prepare(pg,1);u.searchParams.set('qaTier','1');return goto(u.href,opts);
  };}return pg;};return ctx;};return br;
}};
`;
  // Mark capture completion in the page as well as on disk, before freeze resumes.
  const marked = adapter.replace("await page.addInitScript({content:init});", "await page.addInitScript({content:init+';const nxCapture=window.__hpPreFreeze;window.__hpPreFreeze=async(...a)=>{await nxCapture(...a);window.__nxProbeSaved=true;};'});");
  const adapterPath = path.join(out, 'playwright-adapter.mjs'); fs.writeFileSync(adapterPath, marked);
  const run = spawnSync(process.execPath, ['/opt/box/game-shot.mjs', '--root', ROOT, '--name', 'legacy', '--out', out, '--path', '/index.html?quality=lite&qa=1&aq=0&labels=0&time=10&timefreeze=1', '--shots', '1', '--frames', '0', '--settle-s', '1', '--title-shot', 'off', '--w', '640', '--h', '360', '--timeout-s', '1080', '--ready-timeout-s', '900'], { cwd: ROOT, env: { ...process.env, PW_PATH: adapterPath, CHROME_PATH: '/usr/bin/chromium' }, encoding: 'utf8', timeout: 1130000, maxBuffer: 8 << 20 });
  fs.writeFileSync(path.join(out, 'game-shot.log'), run.stdout + run.stderr + '\nEXIT ' + run.status + '\n');
  process.stdout.write(run.stdout); process.stderr.write(run.stderr);
  for (const tier of [3, 1]) {
    const data = JSON.parse(fs.readFileSync(path.join(out, 'tier' + tier + '.summary.json'), 'utf8'));
    assert.equal(data.tier, tier); assert.equal(data.beforeFreeze, true);
    for (const [kind, count] of Object.entries({ main: 1, basin: 1, pool: 1, tier: 1, bed: 2, rim: 2, pole: 9, flag: 9, lm_ubnd_lawn: 1, lm_ubnd_fence: 2 })) assert.equal(data.inventory[kind], count, kind);
    assert.ok(data.inventory.lm_ubnd > 0); assert.equal(data.circles.length, 10);
    assert.ok(data.circles.every(c => c.matched.length === 1), 'exact ten legacy colliders');
    console.log('NX122_BASE ' + JSON.stringify({ tier, ...data.totals, inventory: data.inventory, masses: data.masses.length, retainedColliders: data.retained.reduce((n, x) => n + x.colliders.length, 0) }));
  }
  assert.equal(run.status, 0, 'game-shot structural/resource result; see retained raw log');
}

function distance(x, z, poly) {
  let inside = false, d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  } return inside ? 0 : d;
}

function canvasRecorder() {
  const events = [], original = document.createElement.bind(document);
  document.createElement = name => {
    if (name !== 'canvas') return original(name);
    const id = events.length, canvas = { width: 0, height: 0, style: {}, toDataURL: () => '' };
    events.push(['canvas', id]);
    const context = new Proxy({}, {
      set(t, k, v) { events.push([id, 'set', k, v]); t[k] = v; return true; },
      get(t, k) {
        if (k in t) return t[k];
        if (k === 'measureText') return text => ({ width: String(text).length * 14, actualBoundingBoxAscent: 26, actualBoundingBoxDescent: 7 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...args) => { events.push([id, k, ...args]); return { addColorStop: (...a) => events.push([id, 'addColorStop', ...a]) }; };
        return (...args) => events.push([id, k, ...args]);
      },
    });
    canvas.getContext = () => context; return canvas;
  }; return events;
}

function legacyFixtures(THREE, o, face) {
  const { at, eu, yaw, flagYaw } = legacyFrame(o, face), result = [];
  const mat = new THREE.MeshLambertMaterial();
  const add = (kind, geometry, p, y, m = mat) => {
    const obj = new THREE.Mesh(geometry, m); obj.position.set(p[0], y, p[1]); result.push({ kind, obj }); return obj;
  };
  const main = new THREE.Group(), center = at(-10, 28.5);
  main.position.set(center[0], 2, center[1]); main.rotation.y = yaw;
  const child = (g, x, y, z, m = mat) => { const obj = new THREE.Mesh(g, m); obj.position.set(x, y, z); main.add(obj); };
  child(new THREE.BoxGeometry(52, 12.5, 17), 0, 6.25, 0, Array(6).fill(mat));
  child(new THREE.CylinderGeometry(.62, 1, 4.4, 4), 0, 14.7, 0);
  for (let i = 0; i < 8; i++) {
    const x = -26 + 52 * (i + .5) / 8; if (Math.abs(x) < 5) continue;
    child(new THREE.BoxGeometry(2.3, 2.1, 1.5), x, 12.5 + 4.4 * .42, 17 * .36);
    child(new THREE.CircleGeometry(.6, 12), x, 12.5 + 4.4 * .45, 17 * .36 + .78);
  }
  child(new THREE.BoxGeometry(9.5, 5.8, 3.4), 0, 14.9, 5.1);
  child(new THREE.CircleGeometry(1.3, 22), 0, 15.8, 6.85);
  child(new THREE.BoxGeometry(7, .9, 2.6), 0, 18.1, 5.1);
  child(new THREE.BoxGeometry(8, .45, 3.6), 0, 4.4, 10);
  for (let s = 0; s < 3; s++) child(new THREE.BoxGeometry(10 - s * 1.2, .28, 1.1), 0, .14 + s * .26, 10.7 - s * .5);
  result.push({ kind: 'main', obj: main });
  const cy = (a, b, h, n, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
  add('basin', cy(6.5, 6.8, .7, 28), at(-10, 10), 2.35);
  add('pool', cy(6, 6, .1, 28), at(-10, 10), 2.66);
  add('tier', cy(1.2, 1.6, 2.4, 12), at(-10, 10), 3.5);
  for (const t of [-34, 14]) {
    add('bed', cy(5, 5.2, .5, 24), at(t, 10), 2.25);
    add('rim', cy(5.3, 5.3, .35, 24, true), at(t, 10), 2.18);
  }
  const flag = new THREE.MeshLambertMaterial({ color: 0xd8202a, side: THREE.DoubleSide });
  for (let t = -54; t <= 34; t += 11) {
    const p = at(t, 3.2); add('pole', cy(.07, .09, 9, 6), p, 6.5);
    const m = add('flag', new THREE.PlaneGeometry(1.8, 1.2), [p[0] + .9 * o.ux * eu, p[1] + .9 * o.uz * eu], 10.2, flag); m.rotation.y = flagYaw;
  }
  return result;
}

function assertLayout(k, pend, info, THREE) {
  const layout = info.layout;
  assert.ok(layout && layout.main && layout.entrance, 'serializable layout contract');
  const { at } = legacyFrame(k.obb, k.face), worldRing = r => r.map(([x, z]) => k.toWorld(x, z));
  assert.deepEqual(layout.main.center, at(-10, 28.5));
  assert.equal(layout.main.width, 52); assert.equal(layout.main.depth, 17);
  assert.equal(layout.main.wallHeight, 12.5); assert.equal(layout.main.roofHeight, 4.4); assert.equal(layout.main.roof, 'slate');
  const expected = [
    ['west-front', -63, -36.2, 20, 37, 12.5], ['east-front', 16.2, 40, 20, 37, 12.5],
    ['west-wing', -67, -63.2, 21, 58.5, 12.5], ['rear', -63, 40, 57, 72, 12.5], ['conference', 44, 67, 20, 65.5, 18],
  ];
  assert.equal(layout.blocks.length, expected.length);
  for (const [id, t0, t1, d0, d1, h] of expected) {
    const b = layout.blocks.find(x => x.id === id); assert.ok(b, id);
    const oracle = [[t0, d1], [t1, d1], [t1, d0], [t0, d0]].map(([t, d]) => at(t, d));
    assert.equal(b.h, h);
    assert.equal(b.ring.length, 4);
    for (const p of b.ring) assert.ok(oracle.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6), id + ': actual measured base mass retained');
    assert.ok(pend.solids.some(s => s.h >= h && JSON.stringify(s.ring) === JSON.stringify(b.ring)), id + ': real collision');
  }
  assert.equal(layout.lawns.length, 2); assert.equal(layout.beds.length, 2); assert.equal(layout.flags.length, 9);
  assert.deepEqual(layout.fountain.center, at(-10, 10)); assert.equal(layout.fountain.radius, 6.8);
  assert.ok(pend.colliders.some(([x, z, r]) => Math.hypot(x - at(-10, 10)[0], z - at(-10, 10)[1]) < 1e-8 && r === 6.8));
  for (let i = 0; i < 9; i++) {
    const q = at(-54 + i * 11, 3.2), p = layout.flags[i], a = k.toLocal(...q), b = k.toLocal(...p);
    assert.ok(Math.abs(a[0] - b[0]) < 1e-8, 'flag keeps its street station');
    assert.ok(a[1] - b[1] >= -1e-8 && a[1] - b[1] <= 2.01, 'bounded inward correction for the diagonal site edge/palm');
    if (i > 0) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-8, 'other eight flags keep exact base positions');
  }
  for (const ring of [...layout.lawns, ...layout.fenceSolids]) for (const p of ring) assert.ok(distance(...p, k.poly) <= .50001, 'lawn/fence site +0.5');
  assert.ok(layout.fence.length >= 3 && layout.fenceSolids.length === layout.fence.length);
  const gate = layout.entrance.gate;
  assert.ok(Math.hypot(gate[0][0] - gate[1][0], gate[0][1] - gate[1][1]) >= 11.9, '12m gate across the polygon corner');
  const solidDistance = (p, s) => distance(p[0], p[1], s.ring);
  const checkRoute = route => {
    assert.ok(route.length >= 4);
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1];
      for (let j = 0; j <= 40; j++) {
        const t = j / 40, p = [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t];
        assert.ok(distance(...p, k.poly) <= .50001, 'circulation inside site');
        for (const s of pend.solids) assert.ok(solidDistance(p, s) > .46, 'walkable route has player clearance from solids');
        for (const [x, z, r] of pend.colliders) assert.ok(Math.hypot(p[0] - x, p[1] - z) > r + .46, 'circulation around fountain/poles');
        // Existing palms remain physical constraints too; no budget credit.
        for (let t0 = -59; t0 <= 39; t0 += 11) if (Math.abs(t0 + 10) >= 9) { const q = at(t0 + 5.5, 4.6); assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > .91, 'retained palm clearance'); }
      }
    }
  };
  assert.equal(layout.entrance.routes.length, 2); layout.entrance.routes.forEach(checkRoute);
  assert.ok(layout.entrance.width >= 3.5 && layout.entrance.height >= 3, 'useful building entrance');
  // Independent ray checks: low facade opening and its lintel must both exist.
  const entrance = layout.entrance.recess, local = k.toLocal(...entrance);
  const scene = new THREE.Scene();
  for (const B of pend.builders) {
    for (const b of B.bufs.values()) if (b.i.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setIndex(b.i);
      scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    }
  }
  scene.updateMatrixWorld(true);
  const from = k.toWorld(local[0], local[1] + 4), dir = new THREE.Vector3(-Math.sin(k.F.th), 0, -Math.cos(k.F.th));
  const ray = new THREE.Raycaster(new THREE.Vector3(from[0], k.F.y0 + 1.7, from[1]), dir, 0, 3.9);
  assert.equal(ray.intersectObjects(scene.children).length, 0, 'entrance is geometric opening, not painted door');
  ray.ray.origin.y = k.F.y0 + 4.2;
  assert.ok(ray.intersectObjects(scene.children).length > 0, 'lintel/canopy above opening');
  for (const m of scene.children) { m.geometry.dispose(); m.material.dispose(); }
}

async function tierChild() {
  const events = canvasRecorder();
  // No catch/skip: the absent production import is the required behavioral red.
  const mod = await import('../../js/lm/ubnd.js');
  const [{ makeCtx, obbOf }, { Builder, HI, material }, THREE, { LM_POLY }, { LM_FACE }, terrain, { convertLandmarkBuffers }] = await Promise.all([
    import('../../js/lm/index.js'), import('../../js/lm/kit.js'), import('three'), import('../../js/landmark_polys.js'), import('../../js/mapdata.js'), import('../../js/terrain.js'), import('../../js/gfx/lm/convert.js'),
  ]);
  const tier = Number(process.env.HP_TIER); assert.equal(HI, tier >= 2);
  assert.equal(mod.default.build, mod.build); assert.equal(typeof mod.build, 'function');
  const scene = new THREE.Scene(), world = { roadNet: null, lmMasses: [], facadeMats: [], updaters: [] };
  const deps = { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck };
  const { k, pend } = makeCtx('ubnd', { key: 'ubnd', title: 'UBND thành phố' }, deps, scene);
  assert.equal(k.poly, LM_POLY.ubnd); assert.equal(k.face, LM_FACE.ubnd);
  const info = await mod.build(k);
  assert.deepEqual(JSON.parse(JSON.stringify(info)), info, 'serializable worker metadata');
  assert.ok(pend.builders.length > 0 && pend.builders.every(B => B instanceof Builder));
  assert.ok(pend.solids.length >= 1); assert.equal(scene.children.length, 0, 'only queues geometry');
  assert.equal(world.updaters.length, 0); assert.equal(pend.plants.length, 0, 'retain existing trees');
  assert.ok(Math.sin(k.F.th) * k.face[0] + Math.cos(k.F.th) * k.face[1] > .98, 'street facade');
  assertLayout(k, pend, info, THREE);
  let tris = 0, buffers = 0, vertices = 0, maxDistance = 0;
  const hash = createHash('sha256'), raw = [];
  for (const B of pend.builders) for (const [key, b] of B.bufs) {
    if (!b.i.length) continue; buffers++; tris += b.i.length / 3;
    assert.equal(b.i.length % 3, 0); assert.equal(b.n.length, b.p.length); assert.equal(b.c.length, b.p.length); assert.equal(b.u.length, b.p.length / 3 * 2);
    for (const a of [b.p, b.n, b.c, b.u]) assert.ok(a.every(Number.isFinite), key + ': finite');
    for (const index of b.i) assert.ok(Number.isInteger(index) && index >= 0 && index < b.p.length / 3, key + ': indexed');
    for (let i = 0; i < b.n.length; i += 3) assert.ok(Math.abs(Math.hypot(...b.n.slice(i, i + 3)) - 1) < 1e-5, key + ': unit normal');
    for (let i = 0; i < b.p.length; i += 3) { const d = distance(b.p[i], b.p[i + 2], k.poly); maxDistance = Math.max(maxDistance, d); assert.ok(d <= .50001, key + ': footprint +0.5m'); vertices++; }
    const m = B.custom.get(b.mk)?.m || material(b.mk);
    const desc = { type: m.type, side: m.side, vertexColors: m.vertexColors, transparent: m.transparent, alphaTest: m.alphaTest, color: m.color?.getHex(), map: !!m.map, bk: b.bk, key };
    hash.update(JSON.stringify([b, B.f, desc])); raw.push({ ...b, key: (B.custom.has(b.mk) ? 'ubnd:' : 'kit:') + b.mk });
  }
  assert.ok(vertices > 0); assert.ok(tris <= LEGACY[tier].triangles, 'measured removed triangles only');
  for (const { ring, h } of pend.solids) {
    assert.ok(Number.isFinite(h) && h > 0 && ring.length >= 3);
    for (let i = 0; i < ring.length; i++) for (let j = 0; j <= 8; j++) { const a = ring[i], b = ring[(i + 1) % ring.length], t = j / 8; assert.ok(distance(a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, k.poly) <= .50001, 'solid inside site'); }
  }
  for (const [x, z, r] of pend.colliders) {
    assert.ok([x, z, r].every(Number.isFinite) && r > 0);
    assert.equal(distance(x, z, k.poly), 0, 'circle centre inside site');
    let clearance = Infinity;
    for (let i = 0; i < k.poly.length; i++) {
      const a = k.poly[i], b = k.poly[(i + 1) % k.poly.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      clearance = Math.min(clearance, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
    }
    assert.ok(clearance + .50001 >= r, 'entire collision disc within site +0.5m (analytic bound)');
    for (let i = 0; i < 24; i++) assert.ok(distance(x + r * Math.cos(i * Math.PI / 12), z + r * Math.sin(i * Math.PI / 12), k.poly) <= .50001, 'collider inside site');
  }
  const passthrough = convertLandmarkBuffers(raw, null); assert.equal(passthrough.buffers, raw); assert.equal(passthrough.gfx.length, 0);
  const mapping = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/gfx/lm_materials.json')));
  for (const b of raw) assert.ok(mapping.excluded[b.key] || mapping.rows[b.key] || b.key === 'ubnd:sign', 'XB9 class documented: ' + b.key);
  const { at } = legacyFrame(obbOf(k.poly), k.face), s = mod.default.suppress;
  assert.deepEqual(Object.keys(s).sort(), ['circles', 'groups', 'masses', 'names']);
  assert.equal(s.masses, 'all'); assert.deepEqual(s.names, ['lm_ubnd', 'lm_ubnd_lawn', 'lm_ubnd_fence']);
  assert.equal(typeof s.groups, 'function'); assert.equal(typeof s.circles, 'function');
  const circles = [[...at(-10, 10), 6.8]]; for (let t = -54; t <= 34; t += 11) circles.push([...at(t, 3.2), .25]);
  assert.deepEqual(s.circles(), circles); assert.deepEqual(s.circles(), circles);
  assert.equal(circles.length, 10);
  // Exact positional/constructor positives and near-miss negatives are fixtures,
  // not the legacy budget measurement. Actual scene fixtures are saved by probe.
  const fixtures = legacyFixtures(THREE, k.obb, k.face);
  assert.equal(fixtures.length, 26);
  for (const { kind, obj } of fixtures) {
    assert.equal(legacyKind(obj, k.obb, k.face), kind, 'independent base oracle: ' + kind);
    assert.equal(s.groups(obj), true, 'exact removed legacy: ' + kind);
    obj.name = 'lmp_ubnd_stucco'; assert.equal(s.groups(obj), false, 'never suppress new meshes'); obj.name = '';
    obj.position.x += .1; assert.equal(s.groups(obj), false, 'nearby object survives'); obj.position.x -= .1;
    if (obj.geometry) { const original = obj.geometry; obj.geometry = new THREE.BoxGeometry(1, 1, 1); assert.equal(s.groups(obj), false, 'constructor mismatch survives'); obj.geometry.dispose(); obj.geometry = original; }
  }
  for (const name of ['ubnd_lechan', 'lm_ubnd_extra', 'lmp_ubnd_flat', 'lm_nhaken', 'cau', 'park']) {
    const obj = fixtures[1].obj.clone(); obj.name = name; assert.equal(s.groups(obj), false); assert.equal(s.names.includes(name), false);
  }
  const tree = new THREE.Group(); tree.position.set(at(-10, 28.5)[0], 2, at(-10, 28.5)[1]); assert.equal(s.groups(tree), false);
  const queries = [];
  for (const value of [0, 7]) {
    const q = [], dep = { ...deps, world: { roadNet: { surfaceAt(x, z) { assert.ok([x, z].every(Number.isFinite)); q.push(x + ',' + z); return value; } }, lmMasses: [], facadeMats: [] } };
    const { k: kk, pend: pp } = makeCtx('ubnd', { key: 'ubnd', title: 'UBND thành phố' }, dep, null);
    const ii = await mod.build(kk); assert.deepEqual(ii.layout, info.layout); assert.deepEqual(pp.solids, pend.solids); queries.push(q);
  }
  assert.deepEqual(queries[0], queries[1], 'finite fixed road sample set fits one worker retry'); assert.ok(queries[0].length <= 128);
  const { k: metadataK, pend: metadataP } = makeCtx('ubnd', { key: 'ubnd', title: 'UBND thành phố' }, deps, null), makeBuilder = metadataK.builder;
  metadataK.builder = (...args) => { const B = makeBuilder(...args); for (const method of ['poly', 'quad', 'flatPoly', 'box', 'box2', 'prism', 'lathe', 'cyl', 'sweep', 'tube', 'loft', 'wall', 'flatPolyZ']) B[method] = function () { return this; }; return B; };
  assert.deepEqual(await mod.build(metadataK), info, 'worker metadata and actual geometry share the layout'); assert.deepEqual(metadataP.solids, pend.solids); assert.deepEqual(metadataP.colliders, pend.colliders);
  hash.update(JSON.stringify([pend.solids, pend.colliders, info]));
  let meshes = 0, materialDraws = 0, actualTris = 0;
  for (const B of pend.builders) B.flush(scene, 'lmp_ubnd');
  scene.updateMatrixWorld(true); scene.traverse(m => { if (!m.isMesh) return; meshes++; const n = m.geometry.index.count; actualTris += n / 3; materialDraws += Array.isArray(m.material) ? m.geometry.groups.filter(g => g.count > 0).length : 1; hash.update(JSON.stringify([m.matrixWorld.toArray(), m.material.type])); });
  assert.equal(actualTris, tris); assert.equal(meshes, buffers);
  assert.ok(meshes <= Math.min(7, LEGACY[tier].meshes)); assert.ok(materialDraws <= LEGACY[tier].materialDraws);
  console.log('NX122_TIER ' + JSON.stringify({ tier, tris, meshes, materialDraws, vertices, maxDistance, solids: pend.solids.length, colliders: pend.colliders.length, hash: hash.digest('hex'), canvasHash: sha(JSON.stringify(events)), canvasCommands: events.length, info }));
}

if (process.argv.includes('--probe-base')) await probeBase();
else if (process.argv.includes('--tier-child')) await tierChild();
else {
  test('NX122 immutable source anchors use LF and the reviewed GBFXc source', () => sourceGate());
  test('NX122 worker imports stay static/relative, with no per-frame work', async () => {
    const { workerImportSpecifiers } = await import('../../js/lm/idle_build.js');
    const source = fs.readFileSync(path.join(ROOT, 'js/lm/ubnd.js'), 'utf8');
    const imports = workerImportSpecifiers(source);
    assert.equal(imports.length, 6); assert.ok(imports.every(x => x.spec.startsWith('.') || x.spec === 'three'));
    assert.doesNotMatch(source, /\bimport\s*\(|\b(?:requestAnimationFrame|setInterval|setTimeout)\s*\(|Math\.random\s*\(|Date\.now\s*\(/);
    assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|eval)\s*\(/);
  });
  const results = {};
  for (const tier of [3, 1]) test('NX122 UBND real Builder, site, collisions, budgets and determinism T' + tier, () => {
    const pair = [];
    for (let n = 0; n < 2; n++) {
      const run = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', SELF, '--tier-child'], { cwd: ROOT, env: { ...process.env, HP_TIER: String(tier) }, encoding: 'utf8', timeout: 120000, maxBuffer: 8 << 20 });
      assert.equal(run.status, 0, run.stdout + run.stderr);
      const line = run.stdout.split('\n').find(x => x.startsWith('NX122_TIER ')); assert.ok(line, 'fresh child report'); pair.push(JSON.parse(line.slice(11)));
    }
    assert.equal(pair[0].hash, pair[1].hash, 'geometry/material/transforms/solids deterministic across fresh processes');
    assert.equal(pair[0].canvasHash, pair[1].canvasHash, 'draw commands only; no raster claim');
    assert.ok(pair[0].canvasCommands > 0); results[tier] = pair[0]; console.log('NX122_RESULT ' + JSON.stringify(pair[0]));
  });
  test('NX122 lower tier reduces detail without moving site/entrance', () => {
    assert.ok(results[3] && results[1], 'both fresh tiers completed');
    assert.ok(results[1].tris < results[3].tris); assert.deepEqual(results[1].info.layout, results[3].info.layout);
  });
}
