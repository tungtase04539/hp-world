import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { makeHeaders, effectiveHeaders, releaseHeaderErrors, planBuild, buildPages } from '../../tools/build_pages.mjs';
import { envSkip, gitHas } from '../helpers/env_gate.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const REVALIDATE = 'public, max-age=0, must-revalidate';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const content = Buffer.from('content hashed audio');
const metadata = root => ({ path: root + '/audio/sfx/test.ogg', bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') });
const catalog = { entries: [{ full: metadata('assets'), lite: metadata('assets_lite') }] };
const fixture = ['assets/test.glb', 'assets/test.glb.part0', 'assets/horizon/0.bin.gz', 'assets/brand/mark.webp', 'assets/fonts/test.woff2', 'assets/nhahat_portrait.jpg', 'assets_lite/test.glb']
  .map(path => ({ path }));
fixture.push(...['full', 'lite'].map(kind => ({ ...catalog.entries[0][kind], content })));

function checkFiles(plan, text, audio) {
  assert.deepEqual(releaseHeaderErrors(text, plan, audio), []);
  for (const { path } of plan.filter(e => /^assets(?:_lite)?\//.test(e.path))) {
    assert.equal(effectiveHeaders(text, '/' + path)['cache-control'], /^assets(?:_lite)?\/audio\//.test(path) ? IMMUTABLE : REVALIDATE, path);
  }
}

test('REL1 file-derived headers cover the fixture once and preserve all non-asset rules', () => {
  const text = makeHeaders(fixture.map(e => e.path)); checkFiles(fixture, text, catalog);
  assert.equal(effectiveHeaders(text, '/assets/x/new.bin')['cache-control'], undefined, 'Unknown subdirectories use the platform default');
  for (const url of ['/', '/index.html', '/netprobe.html', '/version.json', '/sw.js'])
    assert.deepEqual(effectiveHeaders(text, url), effectiveHeaders(makeHeaders(), url), url);
  assert.equal(text.slice(0, text.indexOf('/assets/:name')), makeHeaders().slice(0, makeHeaders().indexOf('/assets/*')));
  assert.equal(text.slice(text.indexOf('\n/\n')), makeHeaders().slice(makeHeaders().indexOf('\n/\n')));
  assert.doesNotMatch(makeHeaders(), /immutable/);
});

test('REL1 real HEAD release paths each get one Cache-Control even while content refuses release', { skip: envSkip('REL1 audio storage', {
  missing: [JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8')).storageSha].filter(sha => !gitHas(sha + '^{commit}')).map(sha => `Git audio storage commit ${sha}`),
  owner: 'REL1', hint: 'restore the audio manifest storageSha object; keep the catalog-count assertions for E11',
}) }, () => {
  const p = planBuild({ repo: ROOT });
  const text = p.plan.find(e => e.path === '_headers').content;
  const audio = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${p.sha}:content/audio/manifest.json`], { encoding: 'utf8' }));
  checkFiles(p.plan, text, audio);
  assert.equal(p.plan.filter(e => /^assets\/audio\//.test(e.path)).length, 218);
  assert.equal(p.plan.filter(e => /^assets_lite\/audio\//.test(e.path)).length, 218);
  assert.ok(!p.errors.some(error => error.includes('Cache-Control')), p.errors.join('\n'));
});

test('REL1 effective headers match all rules, join duplicates, detach and distinguish segment from splat', () => {
  const text = '/*\n  X-Test: global\n/assets/*\n  Cache-Control: ' + REVALIDATE + '\n/assets/audio/*\n  Cache-Control: ' + IMMUTABLE + '\n/assets/:name\n  X-Segment: yes\n/assets/private/*\n  ! X-Test\n';
  assert.equal(effectiveHeaders(text, '/assets/audio/sfx/a.ogg')['cache-control'], REVALIDATE + ', ' + IMMUTABLE);
  assert.equal(effectiveHeaders(text, '/assets/a.glb')['x-segment'], 'yes');
  assert.equal(effectiveHeaders(text, '/assets/audio/sfx/a.ogg')['x-segment'], undefined);
  assert.equal(effectiveHeaders(text, '/assets/private/a')['x-test'], undefined);
  assert.ok(releaseHeaderErrors(text, fixture, catalog).some(error => /Cache-Control.*2 values/.test(error)));
  assert.ok(releaseHeaderErrors('/*\n  X-Test: only\n', fixture, catalog).some(error => /Cache-Control.*0 values/.test(error)));
});

test('REL1 rejects unverified audio, excessive rule count and a 2001-character header line', () => {
  const extra = [...fixture, { path: 'assets/audio/unhashed.json', content: '{}' }];
  assert.ok(releaseHeaderErrors(makeHeaders(extra.map(e => e.path)), extra, catalog).some(error => /Cache-Control.*unverified audio.*unhashed/.test(error)));
  const damaged = fixture.map(e => e.content ? { ...e, content: Buffer.alloc(content.length) } : e);
  assert.ok(releaseHeaderErrors(makeHeaders(damaged.map(e => e.path)), damaged, catalog).some(error => /Cache-Control.*audio.*sha256/.test(error)));
  const rules = Array.from({ length: 101 }, (_, i) => `/rule${i}\n  X-Test: yes`).join('\n');
  assert.ok(releaseHeaderErrors(rules, [], null).some(error => /101 rules/.test(error)));
  assert.ok(releaseHeaderErrors('/*\n' + ' '.repeat(2001), [], null).some(error => /2001 characters/.test(error)));
});

test('REL1 buildPages refuses a manifest-injected unhashed audio file without writing a build', () => {
  const owned = fs.mkdtempSync(path.join(path.resolve(os.tmpdir()), 'rel1-headers-'));
  const repo = path.join(owned, 'repo'), inert = path.join(owned, 'empty');
  const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  // os.devNull (\\.\nul) is not a usable git config path on Windows: use an empty file there.
  const emptyConfig = process.platform === 'win32' ? path.join(owned, 'empty.gitconfig') : os.devNull;
  if (process.platform === 'win32') fs.writeFileSync(emptyConfig, '');
  Object.assign(gitEnv, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: emptyConfig, GIT_CONFIG_SYSTEM: emptyConfig, GIT_TERMINAL_PROMPT: '0' });
  const git = (...args) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', `core.hooksPath=${inert}`, '-c', `init.templateDir=${inert}`, '-c', 'gc.auto=0', '-c', 'maintenance.auto=false', '-C', repo, ...args],
    { env: gitEnv, timeout: 30_000, killSignal: 'SIGKILL', encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true }); fs.writeFileSync(path.join(repo, file), text); };
  const out = path.resolve(owned, 'release');
  try {
    fs.mkdirSync(repo); fs.mkdirSync(inert);
    git('init', '-q'); git('config', 'user.email', 'rel1@example.invalid'); git('config', 'user.name', 'REL1 fixture');
    write('assets/a.glb', 'fixture'); write('assets_lite/a.glb', 'fixture'); git('add', '.'); git('commit', '-qm', 'storage');
    const sha = git('rev-parse', 'HEAD'); git('rm', '-rq', 'assets', 'assets_lite');
    write('index.html', '<script type="module" src="js/world.js"></script>');
    write('js/world.js', "export const model = 'assets/a.glb';"); write('js/vehicles.js', '');
    write('js/assets.js', `const ASSETS_SHA='${sha}';const OVERSIZE=new Set([]);export const IP_REMOVED=new Set([].map(n=>'assets/'+n+'.glb'));`);
    write('js/glbparts.js', 'export const GLB_PART_BYTES=1024;');
    write('assets/audio/unhashed.json', '{}'); git('add', '.'); git('commit', '-qm', 'injected audio');
    assert.throws(() => buildPages({ repo, out, manifest: { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'assets/audio/unhashed.json' }] } }), /TỪ CHỐI DỰNG:[\s\S]*Cache-Control.*unverified audio/);
    assert.ok(!fs.existsSync(out)); assert.ok(!fs.existsSync(out + '.build.json'));
    assert.ok(!fs.existsSync(out + '.tmp'));
    git('rm', 'assets/audio/unhashed.json');
    for (let i = 0; i < 93; i++) write(`assets/dir${i}/meta.json`, '{}');
    git('add', '.'); git('commit', '-qm', 'too many released subdirectories');
    assert.throws(() => buildPages({ repo, out, manifest: { include: [{ glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'assets/dir*/meta.json' }] } }), /TỪ CHỐI DỰNG:[\s\S]*Cache-Control.*101 rules/);
    assert.ok(!fs.existsSync(out)); assert.ok(!fs.existsSync(out + '.build.json'));
    assert.ok(!fs.existsSync(out + '.tmp'));
  } finally { fs.rmSync(owned, { recursive: true, force: true }); }
});
