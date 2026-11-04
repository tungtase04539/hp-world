import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectGlbUrls, parseLmReplaces, releaseGlbUrls, releaseBanReasons, releaseBanErrors } from '../tools/asset_urls.mjs';
import { compileRules, checkOutput, planBuild } from '../tools/build_pages.mjs';

const IP = ['baotang', 'dennghe', 'dentamky', 'dinhhk', 'moto', 'phuong_a', 'phuong_c', 'phuong_d', 'quanhoa', 'thptnq', 'trienlam', 'viettiep', 'viettiep_raw'];
const LM = ['nhatho', 'buudien', 'ga', 'chuahang', 'nhnn', 'nhahat'];
const ipSource = ids => `export const IP_REMOVED = new Set([${ids.map(id => `'${id}'`).join(', ')}].map((n) => 'assets/' + n + '.glb'));`;
const policy = { ids: ['manual_ban'], fromIpRemoved: true, fromLmReplaces: true, pending: { flowerbed_a: 'A5 chưa gộp' } };
function fixture(overrides = {}) {
  const files = {
    'js/assets.js': ipSource(IP),
    'js/vehicles.js': "const vehicle = 'assets/manual_ban.glb';",
    'js/world.js': [...IP, ...LM, 'ordinary'].map(id => `'assets/${id}.glb'`).join(';') + ";const HERO_BED_FILE = 'flowerbed_a.glb';",
    'js/lm/registry.js': `throw new Error('NEVER IMPORT'); export const LM_REPLACES = {${LM.map(id => `${id}: 'assets/${id}.glb'`).join(',')}};`,
    'tools/release_ban.json': JSON.stringify(policy),
    ...overrides,
  };
  return p => { if (!(p in files)) throw new Error('Missing fixture: ' + p); return files[p]; };
}

test('release excludes all 13 IP, all 6 LM and manual ids, retaining pending flowerbed and NPC catalog', () => {
  const read = fixture({ 'content/npc4/expand.json': '{"model":"assets/npc_extra.glb"}' });
  assert.deepEqual(releaseGlbUrls(read), ['assets/flowerbed_a.glb', 'assets/npc_extra.glb', 'assets/ordinary.glb']);
  for (const id of [...IP, ...LM, 'manual_ban']) assert.ok(collectGlbUrls(read).includes(`assets/${id}.glb`), 'storage still checks ' + id);
});

test('pending does not ban; A5 can promote flowerbed to ids without silently overriding a ban', () => {
  const read = fixture({ 'tools/release_ban.json': JSON.stringify({ ...policy, ids: [...policy.ids, 'flowerbed_a'] }) });
  assert.ok(!releaseGlbUrls(read).includes('assets/flowerbed_a.glb'));
});

test('registry is parsed as text; comments cannot introduce or hide a replacement', () => {
  assert.deepEqual([...parseLmReplaces(`// assets/ghost.glb\nexport const LM_REPLACES = { /* x */ nhatho: "assets/nhatho.glb", };`) ], ['assets/nhatho.glb']);
  assert.equal(parseLmReplaces('export const LM_REPLACES = compute();'), null);
  assert.equal(parseLmReplaces('export const LM_REPLACES = { a: dynamic };'), null);
});

test('missing/invalid release policy or changed source syntax fails closed', () => {
  for (const overrides of [
    { 'tools/release_ban.json': '{}' },
    { 'tools/release_ban.json': '{' },
    { 'tools/release_ban.json': JSON.stringify({ ...policy, ids: ['../moto'] }) },
    { 'js/assets.js': 'const IP_REMOVED = somethingElse;' },
    { 'js/lm/registry.js': 'const LM_REPLACES = somethingElse;' },
  ]) assert.throws(() => releaseGlbUrls(fixture(overrides)));
  assert.throws(() => releaseGlbUrls(p => { if (p === 'tools/release_ban.json') throw Error('missing'); return fixture()(p); }), /missing/);
});

test('hard guard rejects injected files even with no loader reference: full, lite and parts', () => {
  const read = fixture({ 'js/vehicles.js': '' }), reasons = releaseBanReasons(read);
  assert.ok(!collectGlbUrls(read).includes('assets/manual_ban.glb'));
  const injected = ['assets/manual_ban.glb', 'assets_lite/manual_ban.glb', 'assets/manual_ban.glb.part0', 'assets_lite/manual_ban.glb.part12', 'ASSETS/MANUAL_BAN.GLB.PART0'];
  const rules = compileRules({ include: [{ glob: '**/*' }] });
  for (const url of injected) {
    const message = `TỪ CHỐI: ${url} bị cấm phát hành (tools/release_ban.json ids)`;
    assert.deepEqual(releaseBanErrors([url], reasons), [message]);
    assert.ok(checkOutput([{ path: url, size: 1 }], rules, reasons).includes(message));
  }
  assert.deepEqual(releaseBanErrors(['assets/flowerbed_a.glb', 'assets_lite/ordinary.glb', 'assets/manual_ban_extra.glb'], reasons), []);
  for (const id of [...IP, ...LM]) assert.match(releaseBanErrors([`assets_lite/${id}.glb.part0`], reasons)[0], /^TỪ CHỐI: .* bị cấm phát hành \(/);
});

test('build plan checks manifest-injected banned files and intentionally omitted LM literals', () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'a1-build-'));
  const write = (p, s) => { const dest = path.join(repo, p); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, s); };
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  try {
    git('init', '-q'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'A1 test');
    write('assets/ordinary.glb', 'fixture'); write('assets_lite/ordinary.glb', 'fixture');
    git('add', '.'); git('commit', '-qm', 'storage');
    const sha = git('rev-parse', 'HEAD'); git('rm', '-rq', 'assets', 'assets_lite');
    write('index.html', '<!doctype html><script type="module" src="js/world.js"></script>');
    write('js/world.js', "export const urls = ['assets/ordinary.glb', 'assets/nhatho.glb'];");
    write('js/vehicles.js', '');
    write('js/assets.js', `const ASSETS_SHA = '${sha}'; const OVERSIZE = new Set([]); ${ipSource(IP)}`);
    write('js/glbparts.js', 'export const GLB_PART_BYTES = 1024;');
    write('js/lm/registry.js', "export const LM_REPLACES = { nhatho: 'assets/nhatho.glb' };");
    write('tools/release_ban.json', JSON.stringify({ ...policy, ids: [...policy.ids, 'flowerbed_a'], pending: {} }));
    git('add', '.'); git('commit', '-qm', 'code');
    const manifest = { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'assets*/**' }] };
    const clean = planBuild({ repo, manifest });
    assert.deepEqual(clean.errors, []);
    assert.deepEqual(clean.plan.filter(e => e.kind === 'glb').map(e => e.path), ['assets/ordinary.glb', 'assets_lite/ordinary.glb']);
    for (const url of ['assets/manual_ban.glb', 'assets_lite/manual_ban.glb.part0', 'assets_lite/flowerbed_a.glb']) write(url, 'fixture');
    git('add', '.'); git('commit', '-qm', 'inject banned files without references');
    const poisoned = planBuild({ repo, manifest });
    assert.ok(poisoned.errors.includes('TỪ CHỐI: assets_lite/flowerbed_a.glb bị cấm phát hành (tools/release_ban.json ids)'));
    for (const url of ['assets/manual_ban.glb', 'assets_lite/manual_ban.glb.part0']) assert.ok(poisoned.errors.some(e => e.startsWith(`TỪ CHỐI: ${url} bị cấm phát hành (`)));

    // Legacy fixtures must not become an unguarded route when both policy and
    // registry are absent: the builder's committed bans still apply.
    git('rm', 'tools/release_ban.json', 'js/lm/registry.js');
    write('assets_lite/moto.glb.part0', 'fixture');
    git('add', '.'); git('commit', '-qm', 'legacy fixture with a copyright-banned part');
    const legacy = planBuild({ repo, manifest });
    assert.ok(legacy.errors.some(e => e.startsWith('TỪ CHỐI: assets_lite/moto.glb.part0 bị cấm phát hành (')),
      'missing policy and registry must never disable the copyright guard');
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
});

test('check_assets --release refuses an actual unlisted lite part before checking storage', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'a1-release-'));
  try {
    fs.mkdirSync(path.join(out, 'assets_lite'));
    fs.writeFileSync(path.join(out, 'assets_lite/moto.glb.part0'), 'injected');
    const cli = fileURLToPath(new URL('../tools/check_assets.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [cli, '--release', '--out', out], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /TỪ CHỐI: assets_lite\/moto\.glb\.part0 bị cấm phát hành \(/);
    assert.doesNotMatch(result.stderr, /git ls-tree thất bại/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});

test('current policy locks all copyright IDs and keeps flowerbed pending state consistent with runtime', () => {
  const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const current = JSON.parse(read('tools/release_ban.json'));
  assert.ok(current.ids.includes('flowerbed_a'));
  assert.deepEqual(current.pending, {});
  assert.deepEqual(releaseBanErrors(['assets_lite/flowerbed_a.glb'], releaseBanReasons(read)), ['TỪ CHỐI: assets_lite/flowerbed_a.glb bị cấm phát hành (tools/release_ban.json ids)']);
  for (const id of IP) assert.ok(current.ids.includes(id));
  for (const id of [...IP, ...LM]) assert.ok(!releaseGlbUrls(read).includes(`assets/${id}.glb`));
  // pending chỉ phản ánh tiến độ: còn ghi flowerbed_a thì runtime còn tải nó; khi A5 gộp (không còn tải) pending phải rỗng.
  const loaded = releaseGlbUrls(read).includes('assets/flowerbed_a.glb');
  assert.equal(Boolean(current.pending.flowerbed_a), loaded);
});
