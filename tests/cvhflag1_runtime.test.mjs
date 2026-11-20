import { envSkip, gitHas } from './helpers/env_gate.mjs';
await import('./net/register.mjs');
const { default: test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
const { register } = await import('node:module');
const root = fileURLToPath(new URL('../', import.meta.url));
const self = fileURLToPath(import.meta.url);

if (process.argv.includes('--probe')) {
  location.search = '?qa=1&cvh2=' + process.env.CVHFLAG1_STATE;
  const { fullWorld, production } = await import('../tools/qa/cvhkhu2/fixture.mjs');
  register('./cvhflag1_base_loader.mjs', import.meta.url, { data: { base: process.env.CVHFLAG1_BASE } });
  const registry = await production('js/lm/registry.js');
  const { CVHKHU_SITE } = await production('js/lm/cvhkhu_site.js');
  const { scene, world } = await fullWorld();
  const legacy = { palace: 0, youth: 0 };
  scene.traverse(mesh => {
    if (mesh.name === 'lm_viettiep') legacy.palace++;
    if (mesh.isMesh && mesh.geometry.type === 'BoxGeometry'
      && mesh.geometry.parameters.width === 54 && mesh.geometry.parameters.height === 15) legacy.youth++;
  });
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  const start = source.indexOf('    // sân trường: vài cây bàng/xà cừ lớn');
  const end = source.indexOf('\n  }\n', start);
  assert.ok(start >= 0 && end > start);
  const loop = source.slice(source.indexOf('\n', start) + 1, end);
  const planted = [];
  Function('lmActiveList','lmOBB','lmAt','_lmHash','P','world','veg','addCollider',loop)(
    registry.lmActiveList,()=>({hu:10,hv:10}),()=>[0,0],()=>.5,[],
    {landmarkHit:()=>false},{plant:(...row)=>planted.push(row)},()=>{});
  const {outsideTreeHash}=await import('../tools/qa/centralstrip/tree_hash.mjs');
  const protectedTrees=world.trees.recs.filter(r=>r.x<850||r.x>1130||r.z<730||r.z>1140);
  const data = { protectedTrees:{count:protectedTrees.length,hash:outsideTreeHash(protectedTrees)}, modules: Object.keys(registry.LM_MODULES), active: registry.lmActiveList().map(([name]) => name),
    budgets: registry.LM_BUDGETS, caps: registry.LM_TOTAL_BUDGETS, site: CVHKHU_SITE,
    built: Object.fromEntries(Object.entries(world.lmProc.built).map(([name, row]) => [name, { tris: row.tris, calls: row.meshes }])),
    planned: Object.keys(world.lmProc.planned), legacy,
    oldCollider: world.colliders.filter(c => c.r === 30 && c.x === 947 && c.z === 803).length,
    nqLegacyTrees: planted,
    error: world.lmProc.error, complete: world.lmProc.complete };
  console.log('CVHFLAG1_STATE ' + JSON.stringify(data));
} else {
  const CVH_BASE = '91689cc15035e99b9f5904c36eb91436f99330b6';
  const cvhBaseSkip = envSkip('cvhflag1-base', { missing: gitHas(CVH_BASE + '^{commit}') ? [] : ['git commit ' + CVH_BASE], owner: 'CVHFLAG1', hint: 'needs a checkout with full noibo history' });
  test('CVHFLAG1: only exact release-1 CVH bodies and the flag change production bytes', { skip: cvhBaseSkip }, async () => {
    const { readFileSync } = await import('node:fs');
    const { execFileSync } = await import('node:child_process');
    const { beforeCvhFlagWorld, beforeCvhFlagRegistry } = await import('./cvhflag1_oracles.mjs');
    for (const [file, normalize] of [['js/world.js', beforeCvhFlagWorld], ['js/lm/registry.js', beforeCvhFlagRegistry]]) {
      const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
      const base = execFileSync('git', ['show', CVH_BASE + ':' + file],
        { cwd: root, encoding: 'utf8', timeout: 20000, maxBuffer: 8 << 20 });
      assert.equal(normalize(source), base, 'all outside-CVH bytes unchanged: ' + file);
      assert.throws(() => normalize(file==='js/world.js'?source.replace('if (!CVH2_ON)', 'if (CVH2_ON)'):source.replace('CVH2_ON ? {', 'false ? {')), { code: 'ERR_ASSERTION' });
    }
  });
  test('CVHFLAG1: default OFF and strict URL override', async () => {
    const { CVH2_LIVE, cvh2Enabled } = await import('../js/lm/cvh2_flag.js');
    assert.equal(CVH2_LIVE, false);
    for (const search of ['', '?cvh2=0', '?cvh2=true', '?cvh2=2', '?cvh2=1&cvh2=0', '?cvh2=1&cvh2=1'])
      assert.equal(cvh2Enabled(search), false, search);
    assert.equal(cvh2Enabled('?cvh2=1'), true);
  });
  test('CVHFLAG1: OFF also excludes CVH through only and dummy QA selectors', async () => {
    for (const flag of ['', 'all', 'only:viettiep,cvhkhu,gear_kiosk', 'dummy:viettiep', 'dummy2:cvhkhu']) {
      location.search = '?qa=1&cvh2=0&lmproc=' + flag;
      const registry = await import('../js/lm/registry.js?cvhflag1=' + encodeURIComponent(flag));
      assert.ok(!registry.lmActiveList().some(([name]) => ['viettiep', 'cvhkhu'].includes(name)), flag);
      assert.ok(registry.lmActiveList().some(([name]) => name === 'gear_kiosk'), flag);
    }
  });
  const states=new Map();
  for (const tier of [1, 3]) for (const live of [false, true]) test(`CVHFLAG1 T${tier} live=${live}: installed world and isolated budget`, () => {
    const child = spawnSync(process.execPath, [self, '--probe'], { cwd: root,
      env: { ...process.env, HP_TIER: String(tier), CVHFLAG1_STATE: live ? '1' : '0' },
      encoding: 'utf8', timeout: 150000, maxBuffer: 24 << 20 });
    assert.equal(child.status, 0, child.stdout + child.stderr);
    const prefix = 'CVHFLAG1_STATE ', line = child.stdout.split('\n').find(s => s.startsWith(prefix));
    assert.ok(line, child.stdout);
    const data = JSON.parse(line.slice(prefix.length));
    for (const name of ['viettiep', 'cvhkhu']) {
      assert.equal(data.modules.includes(name), live, name + ' registry');
      assert.equal(data.active.includes(name), live, name + ' activation');
      assert.equal(data.planned.includes(name), live, name + ' plan');
      assert.equal(Object.hasOwn(data.built, name), live, name + ' draws');
      assert.equal(Object.hasOwn(data.budgets, name), live, name + ' budget');
    }
    assert.equal(data.site !== null, live, 'replacement land claim');
    assert.equal(data.legacy.palace > 0, !live);
    assert.equal(data.legacy.youth, live ? 0 : 1);
    assert.equal(data.oldCollider, live ? 0 : 1);
    assert.deepEqual(data.built.gear_kiosk, { tris: tier === 3 ? 616 : 88, calls: 4 });
    assert.deepEqual(data.nqLegacyTrees, [], 'six retired Ngô Quyền trees stay suppressed');
    assert.deepEqual(data.caps, { 3: 340000, 1: 142000 });
    assert.equal(data.error, undefined); assert.equal(data.complete, true);
    states.set(tier+':'+live,data);
    const total = Object.values(data.built).reduce((n, row) => n + row.tris, 0);
    // NQEND1 A+B: subtract only +213 T1 / +383 T3; the inherited ledger's
    // pre-existing discrepancy on ff5fc93b1 stays visible, byte-for-byte in the assertion.
    // D6CORE1: owner 20/11: D6 corridor section and central stair; subtract its measured +578/+812 only.
    assert.equal(total-(tier===3?383:213)-(tier===3?2212:2370)-(tier===3?812:578),tier===3?(live?308813:298725):(live?131168:123540),'exact installed per-state ledger');
    assert.ok(total < data.caps[tier]);
    console.log(prefix + JSON.stringify({ tier, live, total, legacy: data.legacy, kiosk: data.built.gear_kiosk }));
  });
  test('CVHFLAG1: both states preserve every other LM budget, geometry and tree outside CVH',()=>{
    for(const tier of [1,3]){
      const off=states.get(tier+':false'),on=states.get(tier+':true');
      assert.ok(off&&on,'both world probes completed');
      assert.deepEqual(off.protectedTrees,on.protectedTrees);
      const outside=object=>Object.fromEntries(Object.entries(object).filter(([name])=>!['viettiep','cvhkhu'].includes(name)));
      assert.deepEqual(off.built,outside(on.built));
      assert.deepEqual(off.budgets,outside(on.budgets));
    }
  });
}

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
