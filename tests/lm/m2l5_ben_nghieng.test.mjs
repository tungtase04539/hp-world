await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
// Frozen dispatch oracles; this hermetic suite does not require Git history.
const BASE_CODE_SHA = Object.freeze({
  // ACTGEAR3 A, owner 17/11: the live gate kiosk extends the approved inventory; Bến Nghiêng stays off.
  "js/lm/registry.js": "dde07e6eb53a543540e6d55c49f6507b9426d90d49d208aa8b96b7013ac0582c",
  "js/lm/index.js": "6b15df7dbc710c614c970656b5bba6eb33ce2539d3359305bb5dab3f9ba6fac1"
});
const BASE_ACTIVE = Object.freeze({"":[["hoanbien","hoanbien.js"],["baotang","baotang.js"],["dennghe","dennghe.js"],["dentamky","dentamky.js"],["dinhhk","dinhhk.js"],["lechan","lechan.js"],["quanhoa","quanhoa.js"],["thptnq","thptnq.js"],["trienlam","trienlam.js"],["nhatho","nhatho.js"],["buudien","buudien.js"],["ga","ga.js"],["chuahang","chuahang.js"],["nhnn","nhnn.js"],["nhahat","nhahat.js"],["svd_lachtray","svd_lachtray.js"],["nhaken","nhaken.js"],["viettiep","viettiep.js"],["cvhkhu","cvhkhu.js"],["gear_kiosk","gear_kiosk.js"]],"?lmproc=all":[["hoanbien","hoanbien.js"],["baotang","baotang.js"],["dennghe","dennghe.js"],["dentamky","dentamky.js"],["dinhhk","dinhhk.js"],["lechan","lechan.js"],["quanhoa","quanhoa.js"],["thptnq","thptnq.js"],["trienlam","trienlam.js"],["nhatho","nhatho.js"],["buudien","buudien.js"],["ga","ga.js"],["chuahang","chuahang.js"],["nhnn","nhnn.js"],["nhahat","nhahat.js"],["svd_lachtray","svd_lachtray.js"],["nhaken","nhaken.js"],["viettiep","viettiep.js"],["cvhkhu","cvhkhu.js"],["gear_kiosk","gear_kiosk.js"]],"?lmproc=dummy":[["hoanbien","hoanbien.js"],["baotang","baotang.js"],["dennghe","dennghe.js"],["dentamky","dentamky.js"],["dinhhk","dinhhk.js"],["lechan","lechan.js"],["quanhoa","quanhoa.js"],["thptnq","thptnq.js"],["nhatho","nhatho.js"],["buudien","buudien.js"],["ga","ga.js"],["chuahang","chuahang.js"],["nhnn","nhnn.js"],["nhahat","nhahat.js"],["svd_lachtray","svd_lachtray.js"],["nhaken","nhaken.js"],["viettiep","viettiep.js"],["cvhkhu","cvhkhu.js"],["gear_kiosk","gear_kiosk.js"],["trienlam","_dummy.js"]]});
for(const list of Object.values(BASE_ACTIVE)){list.forEach(Object.freeze);Object.freeze(list);}
const MODULE = new URL('../../js/lm/ds_ben_nghieng.js', import.meta.url);
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const json = p => JSON.parse(read(p));
const near = (a, b, eps = .05) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b} (±${eps})`);
const sha = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');

async function buildProbe() {
  const T = await import('three');
  const { makeCtx } = await import('../../js/lm/index.js');
  const { initKit, material } = await import('../../js/lm/kit.js');
  let canvases = 0, ops = [];
  const original = document.createElement.bind(document);
  document.createElement = (...a) => {
    const cv = original(...a); if (a[0] !== 'canvas') return cv;
    canvases++; const get = cv.getContext.bind(cv);
    cv.getContext = (...args) => new Proxy(get(...args), {
      get(g, key) { const v = g[key]; return typeof v !== 'function' ? v : (...args) => {
        if (key === 'fillText') ops.push([key, ...args]); return v.apply(g, args);
      }; },
    }); return cv;
  };
  const before = new T.BufferGeometry().id;
  let mod;
  try { mod = await import(MODULE); }
  catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && e.url === MODULE.href) return {}; throw e; }
  const importGeometry = new T.BufferGeometry().id - before - 1;
  const importCanvases = canvases;
  const site = await import('../../js/lm/ds_ben_nghieng_site.js');
  const { validGeometryPacket } = await import('../../js/lm/idle_build.js');
  const { convertLandmarkBuffers } = await import('../../js/gfx/lm/convert.js');
  function once() {
    const world = { lmMasses: [], facadeMats: [], roadNet: null }; initKit(world);
    const { k, pend } = makeCtx('ds_ben_nghieng', mod.TARGET, { world, LAND_H: 2,
      groundHeightNoDeck() { throw Error('legacy ground must not be sampled'); } }, null);
    const info = mod.default.build(k);
    const raw = pend.builders.flatMap(B => [...B.bufs.values()].filter(b => b.i.length).map(b => ({
      ...structuredClone(b), key: (B.custom.has(b.mk) ? 'ds_ben_nghieng' : 'kit') + ':' + b.mk,
      frame: B.f, nearR: B.nearR,
    })));
    const materials = [], buffers = [], seen = new Map();
    for (const B of pend.builders) for (const b of B.bufs.values()) {
      if (!b.i.length) continue;
      const m = B.custom.get(b.mk)?.m || material(b.mk);
      let id = seen.get(m); if (id === undefined) {
        id = materials.length; seen.set(m, id);
        const saved = {}; for (const slot of ['map','emissiveMap']) if (m[slot]) { saved[slot] = m[slot]; m[slot] = null; }
        const data = m.toJSON(); Object.assign(m, saved);
        materials.push({ id, key: b.mk, json: data, textures: {} });
      }
      const p = new Float32Array(b.p), g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeBoundingSphere();
      buffers.push({ p, n: new Float32Array(b.n), c: new Float32Array(b.c), u: new Float32Array(b.u),
        i: new Uint16Array(b.i), material: id, mk: b.mk, bk: b.bk, frame: B.f, nearR: B.nearR,
        sphere: [...g.boundingSphere.center.toArray(), g.boundingSphere.radius] }); g.dispose();
    }
    const tris = raw.reduce((n,b) => n + b.i.length / 3, 0);
    const packet = { name: 'ds_ben_nghieng', buffers, materials, tris,
      plan: { solids: pend.solids, colliders: pend.colliders, plants: pend.plants, info } };
    const rows = Object.fromEntries(raw.map(b => [b.key, { pool: 'fixture', kind: 'opaque', layer: 0, typLin: [1,1,1], tile: 1 }]));
    const converted = convertLandmarkBuffers(raw, { v: 1, rows });
    const convertedValid = validGeometryPacket({ ...packet, buffers: converted.buffers, gfx: converted.gfx });
    return { layout: info.layout, raw, solids: pend.solids, colliders: pend.colliders, tris, calls: raw.length,
      packetValid: validGeometryPacket(packet), convertedValid, frame: k.F,
      atlases: [...new Set(pend.builders.flatMap(B => [...B.custom.values()].flatMap(({m}) => [m.map?.image,m.emissiveMap?.image].filter(Boolean))))].map(image=>[image.width,image.height]),
      night: world.facadeMats.length,
    };
  }
  const first = once(), second = once();
  return { ...first, deterministic: sha(first) === sha(second), importGeometry, importCanvases, ops,
    site: site.SITE, sources: site.SOURCES, name: mod.NAME,
    profile: [-6,0,2,20,40,65].map(s => [s,site.profileY(s)]),
    localPoints: first.raw.flatMap(b => Array.from({length:b.p.length/3},(_,i) => {
      const [s,l] = site.toLocal(b.p[i*3],b.p[i*3+2]); return [l,b.p[i*3+1],s];
    })),
  };
}

if (process.argv.includes('--probe-tier')) {
  process.stdout.write(JSON.stringify(await buildProbe()));
} else {
  const cache = new Map();
  function probe(tier) {
    if (!cache.has(tier)) {
      const r = spawnSync(process.execPath, [SELF,'--probe-tier',String(tier)], {
        cwd:ROOT, env:{...process.env,HP_TIER:String(tier)}, encoding:'utf8', timeout:120000, maxBuffer:32*1024*1024,
      });
      assert.equal(r.error, undefined); assert.equal(r.status, 0, r.stderr || r.stdout);
      cache.set(tier, JSON.parse(r.stdout));
    } return cache.get(tier);
  }
  test('M2L5 ramp is 6 × 40 m', () => {
    const lay = probe(3).layout;
    const r = lay?.ramp?.size ?? [NaN,NaN];
    assert.ok(Math.abs(r[0]-6)<0.05 && Math.abs(r[1]-40)<0.1, 'M2L5 ramp ' + r);
  });
  test('real buffers measure ramp, jetty, plinth, stele and sea datum at every TIER', () => {
    for(const tier of [0,1,2,3]) {
    const p = probe(tier); assert.ok(p.layout, 'new module required');
    const box = points => { assert.ok(points.length); return [0,1,2].map(i => [Math.min(...points.map(p=>p[i])), Math.max(...points.map(p=>p[i]))]); };
    const pts = p.localPoints;
    const ramp = box(pts.filter(([l,y,s]) => s>=-1e-6&&s<=40+1e-6&&Math.abs(l)<=3.001&&Math.abs(l)>=2.749));
    near(ramp[0][1]-ramp[0][0],6); near(ramp[2][1]-ramp[2][0],40);near(ramp[1][0],.9);near(ramp[1][1],4.3);
    for(const [s,levels] of [[0,[3.75,4,4.3]],[40,[.9,1.15,1.45]]])for(const y of levels)assert.ok(pts.some(v=>Math.abs(v[2]-s)<1e-7&&Math.abs(Math.abs(v[0])-3)<1e-7&&Math.abs(v[1]-y)<1e-7),'slab and kerb elevation '+s+'/'+y);
    const jetty = box(pts.filter(([l,y,s]) => s>=40-1e-6&&s<=65+1e-6&&Math.abs(l)<=2.001&&y<=1.601));
    near(jetty[0][1]-jetty[0][0],4); near(jetty[2][1]-jetty[2][0],25); near(jetty[1][1],1.6,.02); near(jetty[1][0],-1.5);
    const plinth = box(pts.filter(([l,y,s]) => s<-4&&s>-8&&y<=4.45+1e-7));
    near(plinth[0][1]-plinth[0][0],3); near(plinth[2][1]-plinth[2][0],3); near(plinth[1][0],4); near(plinth[1][1],4.45);
    const stele = box(pts.filter(([l,y,s]) => Math.abs(l-p.site.side*5.5)<.601&&Math.abs(s+6)<.151&&y>=4.45-1e-6));
    near(stele[0][1]-stele[0][0],1.2); near(stele[2][1]-stele[2][0],.3); near(stele[1][1]-stele[1][0],2);
    // Independently recover 1:8 from each real ramp top triangle, before the join.
    let slopes=0;
    for(const b of p.raw) for(let i=0;i<b.i.length;i+=3) {
      const ids=b.i.slice(i,i+3), local=ids.map(j=>{
        const dx=b.p[j*3]-p.site.backLine[0],dz=b.p[j*3+2]-p.site.backLine[1];
        return [dx*p.site.axis[0]+dz*p.site.axis[1], b.p[j*3+1],dx*p.site.axis[1]-dz*p.site.axis[0]];
      });
      const ds=Math.max(...local.map(v=>v[0]))-Math.min(...local.map(v=>v[0]));
      if(ds>2 && local.every(v=>v[0]>=-1e-6&&v[0]<=10&&Math.abs(v[2])<=3.001) && ids.every(j=>b.n[j*3+1]>.98)) {
        local.sort((a,b)=>a[0]-b[0]); near((local[0][1]-local.at(-1)[1])/ds,.125,.003);slopes++;
      }
    }
    assert.ok(slopes>=2,'measure at least two full ramp triangles');
    assert.equal(p.frame.y0,0);
    }
  });
  test('site is the nearest safe OSM sample; profileFit and transforms are reproducible', async () => {
    const p=probe(3); assert.ok(p.site);
    const c=json('docs/v2/design/D9/data/coast.json'), b=c.beaches.find(b=>b.id==='ds_beach_khu2');
    const lm=json('docs/v2/design/D9/data/landmarks.json').landmarks.find(l=>l.id==='ds_lm_ben_nghieng');
    const clearance = a => Math.min(...b.groynesProposal.map(g=>Math.abs((a[0]-g.root[0])*g.dir[1]-(a[1]-g.root[1])*g.dir[0])/Math.hypot(...g.dir)));
    const a=b.coastline.filter(a=>clearance(a)>=30).sort((a,b)=>Math.hypot(a[0]-lm.pos[0],a[1]-lm.pos[1])-Math.hypot(b[0]-lm.pos[0],b[1]-lm.pos[1]))[0];
    assert.deepEqual(p.site.anchor,a.slice(0,2)); near(p.site.axis[0],a[2]/Math.hypot(...a.slice(2)),1e-10);near(p.site.axis[1],a[3]/Math.hypot(...a.slice(2)),1e-10);
    assert.deepEqual(p.site.anchor,[11845,18964]);
    const s=await import('../../js/lm/ds_ben_nghieng_site.js');
    assert.ok(Object.isFrozen(s.SITE)&&Object.isFrozen(s.SITE.anchor)&&Object.isFrozen(s.SOURCES));
    for(const [dist,l] of [[-6,5.5],[0,0],[40,3],[65,-2]]) {const w=s.toWorld(dist,l),v=s.toLocal(...w);near(v[0],dist,1e-8);near(v[1],l,1e-8);}
    near(s.profileY(0),4,1e-10);near(s.profileY(40),1,1e-10);near(s.profileY(65),.19,1e-10);
    const g=b.groynesProposal.map(g=>({...g,d:Math.abs((a[0]-g.root[0])*g.dir[1]-(a[1]-g.root[1])*g.dir[0])/Math.hypot(...g.dir)})).sort((a,b)=>a.d-b.d)[0];
    const lateral=[p.site.axis[1],-p.site.axis[0]];
    assert.ok(p.site.side*((g.root[0]-a[0])*lateral[0]+(g.root[1]-a[1])*lateral[1])<0);
  });
  test('fresh TIER 0..3: budgets, normals, determinism, collision and worker packets', () => {
    let previous=0, collisions;
    for(const tier of [0,1,2,3]) {
      const p=probe(tier); assert.ok(p.layout,`T${tier} module required`);
      assert.ok(p.tris<=(tier>=2?8000:3000));assert.ok(p.calls<=3);assert.ok(p.tris>=previous);previous=p.tris;
      assert.equal(p.importCanvases,0);assert.equal(p.importGeometry,0);assert.equal(p.deterministic,true);
      assert.equal(p.packetValid,true);assert.equal(p.convertedValid,true);
      assert.deepEqual(p.atlases,[[tier>=2?1024:512,tier>=2?1024:512]]);
      assert.equal(p.night,1);
      for(const b of p.raw) {for(const a of [b.p,b.n,b.c,b.u])assert.ok(a.every(Number.isFinite));for(let i=0;i<b.n.length;i+=3)near(Math.hypot(...b.n.slice(i,i+3)),1,1e-6);}
      const collision={solids:p.solids,colliders:p.colliders}; if(collisions)assert.deepEqual(collision,collisions);else collisions=collision;
      assert.equal(p.solids.length,1);near(p.solids[0].h,2.45);assert.equal(p.colliders.length,6);
      assert.deepEqual(p.colliders.map(c=>c[2]).sort(),[.15,.15,.2,.2,.2,.2]);
      assert.deepEqual(p.layout.text,['BẾN NGHIÊNG','13/5/1955']);assert.equal(p.layout.text[0],p.name.vi.toUpperCase());
      assert.deepEqual([...new Set(p.ops.map(op=>op[1]))].sort(),['13/5/1955','BẾN NGHIÊNG']);
      const w=(s,l=0)=>[p.site.backLine[0]+s*p.site.axis[0]+l*p.site.axis[1],p.site.backLine[1]+s*p.site.axis[1]-l*p.site.axis[0]];
      assert.deepEqual(p.layout.signAt,w(-9,p.site.side*5.5));
      assert.deepEqual(p.layout.boatSpot.slice(0,2),w(71));
      near(p.layout.boatSpot[2],Math.atan2(...p.site.axis),1e-10);
      assert.deepEqual(p.layout.parapetGap,[w(0,-3),w(0,3)]);
      assert.deepEqual(p.layout.lampAt,[w(-1.5,-4),w(-1.5,4)]);
      assert.deepEqual([p.layout.stele.x,p.layout.stele.z],w(-6,p.site.side*5.5));
      for(const lamp of p.layout.lampAt) assert.ok(p.colliders.some(c=>Math.hypot(c[0]-lamp[0],c[1]-lamp[1])<1e-7&&c[2]===.15));
      // The solid is only the 3 m plinth/stele, leaving 4.5 m to the parapet.
      const ring=p.solids[0].ring.map(([x,z])=>{const dx=x-p.site.backLine[0],dz=z-p.site.backLine[1];return [dx*p.site.axis[0]+dz*p.site.axis[1],dx*p.site.axis[1]-dz*p.site.axis[0]];});
      near(Math.min(...ring.map(v=>v[0])),-7.5,1e-7);near(Math.max(...ring.map(v=>v[0])),-4.5,1e-7);
      near(Math.max(...ring.map(v=>v[1]))-Math.min(...ring.map(v=>v[1])),3,1e-7);
      for(const b of p.raw)for(let i=0;i<b.i.length;i+=3) {
        const [a,c,d]=b.i.slice(i,i+3).map(j=>b.p.slice(j*3,j*3+3)),u=c.map((x,j)=>x-a[j]),v=d.map((x,j)=>x-a[j]);
        const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...cross),n=b.n.slice(b.i[i]*3,b.i[i]*3+3);
        assert.ok(length>1e-9,'nondegenerate triangle');near(cross.reduce((s,x,j)=>s+x*n[j],0)/length,1,1e-6);
      }
    }
  });
  test('flags off stays at frozen BASE and no production file imports the new landmark', async () => {
    const {workerImportSpecifiers}=await import('../../js/lm/idle_build.js');
    assert.deepEqual(workerImportSpecifiers(read('js/lm/ds_ben_nghieng.js')).map(x=>x.spec).sort(),['./ds_ben_nghieng_site.js','./kit.js','three']);
    const {beforeCvhFlagRegistry}=await import('../cvhflag1_oracles.mjs');
    for(const [f,hash] of Object.entries(BASE_CODE_SHA))assert.equal(createHash('sha256').update(f==='js/lm/registry.js'?beforeCvhFlagRegistry(read(f)):read(f)).digest('hex'),hash,f);
    for(const query of ['', '?lmproc=all','?lmproc=dummy']) {
      const code=`await import('./tests/net/register.mjs');location.search=${JSON.stringify(query)};const m=await import('./js/lm/registry.js');console.log(JSON.stringify(m.lmActiveList()));`;
      const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:ROOT,encoding:'utf8',timeout:120000});assert.equal(r.status,0,r.stderr);
      assert.equal(r.stdout,JSON.stringify(BASE_ACTIVE[query].filter(([name])=>!['viettiep','cvhkhu'].includes(name)))+'\n');
    }
    const walk=dir=>fs.readdirSync(path.join(ROOT,dir),{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.posix.join(dir,entry.name)):entry.isFile()?[path.posix.join(dir,entry.name)]:[]);
    const files=[...walk('js'),'index.html','sw.js','tools/pages_manifest.json'];
    for(const f of new Set(files))if(!['js/lm/ds_ben_nghieng.js','js/lm/ds_ben_nghieng_site.js'].includes(f))assert.ok(!read(f).includes('ds_ben_nghieng'),f);
  });
  test('release content gate accepts constant title sinks and source stays paired', async () => {
    const {compileRules,parseSignBaseline,checkContent,releaseText}=await import('../../tools/build_pages.mjs');
    const {publicPlacesFromSources}=await import('../../tools/source_text_context.mjs');
    const rules=compileRules(json('tools/pages_manifest.json'));rules.signBaseline=parseSignBaseline(json('tools/pages_sign_baseline.json'));
    rules.publicPlaces=publicPlacesFromSources({landmarkSigns:read('tools/pano_loop/sign_generic.mjs'),landmarks:read('js/landmarks.js'),soIndex:read('content/v2/so_index.json')});
    for(const p of ['js/lm/ds_ben_nghieng.js','js/lm/ds_ben_nghieng_site.js']) {
      const src=read(p);assert.deepEqual(checkContent(p,releaseText(p,src).check,rules,src).errors,[]);
      // Every accented string in this new source is a literal vi/en pair.
      const paired=src.replace(/\{\s*vi:\s*(['"])[^\n]*?\1,\s*en:\s*(['"])[^\n]*?\2\s*\}/g,'{}').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g,'');
      assert.ok(!/['"][^'"\n]*[À-ỹ][^'"\n]*['"]/u.test(paired),'unpaired accented literal');
      assert.ok(!/Math\.random|setInterval|Google|Street View/.test(src));
    }
  });
}
