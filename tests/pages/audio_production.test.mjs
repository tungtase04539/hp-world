import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { buildPages, planBuild } from '../../tools/build_pages.mjs';

test('Pages ships held-role audio from its own pin and rejects incomplete approval or corrupt metadata', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-audio-pages-'));
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(repo);
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (file, value) => {
    const dest = path.join(repo, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, value);
  };
  try {
    git('init', '-q');
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'user.name', 'test');
    git('config', 'core.autocrlf', 'false');
    const glb = Buffer.alloc(64);
    glb.writeUInt32LE(0x46546c67); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(64, 8);
    const audio = Buffer.from([0x4f, 0x67, 0x67, 0x53, 0xff, 0xfe, 0x80, 0x00]);
    for (const root of ['assets', 'assets_lite']) {
      write(`${root}/a.glb`, glb);
      write(`${root}/audio/voice/a.ogg`, Buffer.from('old audio fixture'));
    }
    git('add', '-A'); git('commit', '-qm', 'storage');
    const storageSha = git('rev-parse', 'HEAD');
    for (const root of ['assets', 'assets_lite']) write(`${root}/audio/voice/a.ogg`, audio);
    git('add', '-A'); git('commit', '-qm', 'replacement audio');
    const audioStorageSha = git('rev-parse', 'HEAD');
    git('rm', '-rq', 'assets', 'assets_lite');
    write('index.html', '<script type="module" src="js/main.js"></script>');
    write('js/main.js', "import './assets.js'; import './world.js';");
    write('js/world.js', "export const W = ['assets/a.glb'];");
    write('js/vehicles.js', 'export const V = 1;');
    write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
    write('js/assets.js', `import './glbparts.js'; const ASSETS_SHA = '${storageSha}'; const OVERSIZE = new Set([]); export const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb')); export const U = [ASSETS_SHA, OVERSIZE];`);
    const variant = root => ({ path: `${root}/audio/voice/a.ogg`, bytes: audio.length, sha256: createHash('sha256').update(audio).digest('hex') });
    const catalog = { schema: 1, storageSha: audioStorageSha, production: true, enabledRoles: [], entries: [{ id: 'a', kind: 'voice', role: 'V05', full: variant('assets'), lite: variant('assets_lite') }] };
    const approval = { schema: 1, enabled: true, scope: 'roles', approvedRoles: ['V05'], approvedKinds: ['voice'], approver: 'owner', approvedAt: '2026-10-27' };
    const saveCatalog = () => {
      write('content/audio/manifest.json', JSON.stringify(catalog));
      write('js/audio_catalog.js', `export const catalog = ${JSON.stringify(catalog)};`);
    };
    saveCatalog(); write('content/audio/production_approval.json', JSON.stringify(approval));
    git('add', '-A'); git('commit', '-qm', 'approved code');
    const manifest = { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }] };
    const out = path.join(dir, 'dist');
    const built = buildPages({ repo, out, manifest });
    const recordings = built.plan.filter(e => e.kind === 'audio');
    assert.equal(recordings.length, 2);
    for (const e of recordings) assert.deepEqual(fs.readFileSync(path.join(out, e.path)), audio);
    approval.approvedRoles = [];
    write('content/audio/production_approval.json', JSON.stringify(approval));
    // Uncommitted changes cannot revoke or grant the immutable build's approval.
    assert.deepEqual(planBuild({ repo, manifest }).errors, []);
    git('add', '-A'); git('commit', '-qm', 'incomplete approval');
    assert.ok(planBuild({ repo, manifest }).errors.some(e => /complete owner approval/.test(e)));
    approval.approvedRoles = ['V05'];
    catalog.storageSha = '0'.repeat(40);
    saveCatalog(); write('content/audio/production_approval.json', JSON.stringify(approval));
    git('add', '-A'); git('commit', '-qm', 'missing audio storage pin');
    assert.ok(planBuild({ repo, manifest }).errors.some(e => /Audio storageSha .* không có ở local/.test(e)));
    catalog.storageSha = audioStorageSha;
    catalog.entries[0].full.sha256 = '0'.repeat(64);
    saveCatalog(); write('content/audio/production_approval.json', JSON.stringify(approval));
    git('add', '-A'); git('commit', '-qm', 'bad audio hash');
    assert.ok(planBuild({ repo, manifest }).errors.includes('Audio hash mismatch: assets/audio/voice/a.ogg'));
  } finally {
    if (path.dirname(path.resolve(dir)) !== path.resolve(os.tmpdir())) throw new Error('Unexpected fixture cleanup path');
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
