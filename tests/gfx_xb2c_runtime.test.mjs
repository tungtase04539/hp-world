import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { kitsOn, kitsSkip, kitsState, prepareKits, kitFadeStep, kitLodTarget } from '../js/gfx/kits/runtime.js';
import { KIT_DITHER_GLSL, kitDitherKeep } from '../js/gfx/kits/render_consts.js';

const repoFetch = async url => {
  try { return new Response(fs.readFileSync(fileURLToPath(url)), { status: 200 }); }
  catch { return new Response('', { status: 404 }); }
};

test('kitsOn follows the case-sensitive X0d grammar', () => {
  assert.equal(kitsOn(''), false);
  assert.equal(kitsOn('?gfx2=0'), false);
  assert.equal(kitsOn('?gfx2=KITS'), false);
  assert.equal(kitsOn('?gfx2=1'), true);
  assert.equal(kitsOn('?gfx2=kits'), true);
  assert.equal(kitsOn('?gfx2=kits,diet'), true);
  assert.equal(kitsOn('?gfx2=unknown'), false);
});

test('runtime import is inert and an off preparation skips nothing', async () => {
  const before = kitsState();
  assert.equal(before.on, false);
  assert.equal(before.profile, null);
  const ok = await prepareKits({ search: '?gfx2=0', D: { nB: 0 } });
  assert.equal(ok, false);
  assert.equal(kitsSkip({ index: 0 }), false);
  assert.equal(kitsState().on, false);
});

test('fade index zero is a permanent keep value', () => {
  assert.match(KIT_DITHER_GLSL, /if\s*\(b==0\)return true/);
  for (let level = 0; level <= 3; level += 1 / 17)
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++)
      assert.equal(kitDitherKeep(0, level, x, y, 0), true);
});

test('LOD hysteresis and the 500 ms adjacent-level fade have no gap', () => {
  assert.equal(kitLodTarget(89, 2, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(97, 0, [90, 450], 'T3'), 0);
  assert.equal(kitLodTarget(180, 1, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(400, 2, [90, 450], 'T3'), 1);
  assert.equal(kitLodTarget(200, 1, [null, 180], 'T0'), 2);
  for (let ms = 0; ms <= 500; ms += 25) {
    const level = kitFadeStep(2, 1, ms);
    assert.ok(level >= 1 && level <= 2);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const kept = [1, 2].filter(k => kitDitherKeep(k, level, x, y, 4+k));
      assert.equal(kept.length, 1, `hole at ${ms}ms/${x},${y}`);
    }
  }
  assert.equal(kitFadeStep(2, 1, 501), 1);
});

test('a failed runtime data fetch turns the session off and skips nothing', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?xb2c-fetch-failure');
  const ok = await mod.prepareKits({ search: '?gfx2=kits', D: { nB: 0, dead: new Uint8Array() }, fetch: async () => ({ ok: false, status: 503 }) });
  assert.equal(ok, false);
  assert.equal(mod.kitsState().on, false);
  assert.equal(mod.kitsSkip(0), false);
});

test('an ON session remains ON and excludes a phase-1 dead building', async () => {
  const mod = await import('../js/gfx/kits/runtime.js?xb2c-sticky-on');
  const dead = new Uint8Array(44056); dead[0] = 1;
  assert.equal(await mod.prepareKits({ search: '?gfx2=kits', D: { nB: 44056, dead }, fetch: repoFetch, headless: true }), true);
  assert.equal(mod.kitsState().on, true);
  assert.equal(mod.kitsSkip(0), false);
  let selected = -1;
  for (let i = 1; i < 2000 && selected < 0; i++) if (mod.kitsSkip(i)) selected = i;
  assert.ok(selected >= 1);
  assert.equal(await mod.prepareKits({ search: '?gfx2=0', D: { nB: 0, dead: new Uint8Array() }, fetch: repoFetch, headless: true }), true);
  assert.equal(mod.kitsState().on, true);
});

test('hooks keep one once-evaluated gate and guard runtime calls', {todo:'Live hooks reverted under the OFF identity stop rule; exact proposed hunks are in XB2c_REPORT'}, () => {
  for (const file of ['js/world.js', 'js/citygen.js']) {
    const source = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.ok(/const _KITS\s*=\s*kitsOn\(\)/.test(source), file);
    assert.equal((source.match(/from ['"]\.\/gfx\/kits\/runtime\.js['"]/g) || []).length, 1, file);
  }
  const world = fs.readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
  assert.match(world, /if\s*\(_KITS\)\s*await\s+prepareKits\(/);
  assert.match(world, /if\s*\(_KITS\)\s*kitsAttach\(/);
  assert.match(world, /if\s*\(_KITS\)\s*kitsTick\(/);
});

test('plan and catalogue SHA mismatches leave the complete legacy fabric path',async()=>{
 const {default:plan}=await import('../js/gfx/kits/plan_core_data.js');
 const {default:cards}=await import('../js/gfx/kits/cards_data.js');
 for(const what of ['plan','cards']){
  const mod=await import('../js/gfx/kits/runtime.js?sha-'+what),bad=structuredClone(what==='plan'?plan:cards);bad.sources.rb='bad';if(what==='cards')bad.sources.kitFiles.rb='bad';
  const ok=await mod.prepareKits({search:'?gfx2=kits',D:{nB:plan.count,dead:new Uint8Array(plan.count)},fetch:repoFetch,headless:true,[what]:bad});
  assert.equal(ok,false);for(let b=0;b<plan.count;b++)assert.equal(mod.kitsSkip(b),false);assert.equal(mod.kitsState().on,false);
 }
});

// OFF is a session decision: a later URL change cannot suppress legacy geometry.
test('an OFF decision remains OFF for the session',async()=>{
 const mod=await import('../js/gfx/kits/runtime.js?sticky-off');
 assert.equal(await mod.prepareKits({search:'?gfx2=0'}),false);
 assert.equal(await mod.prepareKits({search:'?gfx2=kits',fetch:()=>{throw Error('must not fetch');}}),false);
 assert.equal(mod.kitsSkip(1),false);
});
