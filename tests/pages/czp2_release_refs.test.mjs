await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: fs } = await import('node:fs');
const { default: os } = await import('node:os');
const { default: path } = await import('node:path');
const { execFileSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
const { planBuild } = await import('../../tools/build_pages.mjs');

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MANIFEST = JSON.parse(fs.readFileSync(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8'));
let releasePlan;

test('CZP2 HEAD release plan has no missing module edges', () => {
  releasePlan = planBuild({repo: ROOT, commit: 'HEAD', manifest: MANIFEST});
  assert.deepEqual(releasePlan.errors.filter(e => /không có trong bản dựng/.test(e)), []);
});

test('CZP2 every literal content/v2 URL in shipped v2 modules names a planned file', () => {
  const plan = releasePlan ??= planBuild({repo: ROOT, commit: 'HEAD', manifest: MANIFEST});
  const planned = new Set(plan.plan.map(e => e.path));
  const missing = [];
  let checked = 0;
  for (const file of plan.plan) {
    if (!/^js\/(?:shared\/)?v2\/.+\.js$/.test(file.path)) continue;
    for (const m of (file.content ?? '').matchAll(/new\s+URL\(\s*(['"])([^'"\n]*content\/v2\/[^'"\n]+)\1\s*,\s*import\.meta\.url\s*\)/g)) {
      checked++;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file.path), m[2].split(/[?#]/)[0]));
      if (!planned.has(target)) missing.push({from: file.path, to: target});
    }
  }
  assert.ok(checked > 0, 'the witness must inspect real shipped v2 URL expressions');
  assert.deepEqual(missing, []);
});

const cases = JSON.parse(fs.readFileSync(new URL('./fixtures/czp2/release_graph.json', import.meta.url), 'utf8'));

function fixture(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'czp2-release-'));
  t.after(() => fs.rmSync(repo, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgSign=false', ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000,
  }).trim();
  const write = (file, value) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
    fs.writeFileSync(path.join(repo, file), value);
  };
  git('init', '-q', '--initial-branch=czp2-fixture');
  git('config', 'user.name', 'CZP2 fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'core.autocrlf', 'false');
  const glb = Buffer.alloc(64);
  glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
  write('assets/a.glb', glb); write('assets_lite/a.glb', glb);
  git('add', '.'); git('commit', '-qm', 'fixture storage');
  const storage = git('rev-parse', 'HEAD');
  git('rm', '-rq', 'assets', 'assets_lite');
  write('index.html', '<!doctype html><html><head><title>Fixture</title></head><body><script type="module" src="js/main.js"></script></body></html>');
  write('js/main.js', "import './assets.js'; import './fixture/deep/entry.js';");
  write('js/assets.js', `import './glbparts.js';\nconst ASSETS_SHA = '${storage}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\nexport const U = [ASSETS_SHA, OVERSIZE];\n`);
  write('js/glbparts.js', 'export const GLB_PART_BYTES = 1000;');
  write('js/world.js', "export const models = ['assets/a.glb'];");
  write('js/vehicles.js', 'export const vehicles = [];');
  write('js/dev.js', "export const fixture = new URL('../content/unshipped.json', import.meta.url);");
  write('content/allowed.json', '{"kind":"fixture"}');
  write('content/unshipped.json', '{"kind":"unshipped"}');
  return {
    build(row) {
      write('js/fixture/deep/entry.js', row.source);
      git('add', '.'); git('commit', '-qm', row.name);
      return planBuild({repo, manifest: {
        include: [{glob: 'index.html'}, {glob: 'js/**/*.js'}, {glob: 'content/allowed.json'}],
        exclude: [{glob: 'js/dev.js', why: 'Fixture-only module; reject any reached import'}],
      }});
    },
  };
}

for (const row of cases) test(`CZP2 temp Git: ${row.name}`, t => {
  const plan = fixture(t).build(row);
  const missing = plan.errors.filter(e => /không có trong bản dựng/.test(e));
  if (row.missing) {
    assert.ok(missing.some(e => e.includes(row.missing)), JSON.stringify(plan.errors));
    assert.ok(!plan.plan.some(e => e.path === row.missing));
  } else {
    assert.deepEqual(plan.errors, []);
  }
  assert.ok(!plan.plan.some(e => e.path === 'js/dev.js'), 'the excluded module is never shipped');
});
