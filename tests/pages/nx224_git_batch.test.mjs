import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import cp from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const MiB = 1024 * 1024, BATCH_BYTES = 8 * MiB, PART_BYTES = 1000;
const DATE = '2026-01-01T00:00:00Z';
const IMPLEMENTATION = new URL('../../tools/build_pages.mjs', import.meta.url).href;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const gitEnv = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull,
  GIT_CONFIG_SYSTEM: os.devNull, GIT_AUTHOR_DATE: DATE, GIT_COMMITTER_DATE: DATE };
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_PARAMETERS']) delete gitEnv[key];

function glb(size, seed) {
  const bytes = Buffer.alloc(size);
  for (let i = 12; i < size; i++) bytes[i] = (i * 37 + seed) & 255;
  bytes.writeUInt32LE(0x46546c67, 0); bytes.writeUInt32LE(2, 4); bytes.writeUInt32LE(size, 8);
  return bytes;
}

// The oracle uses literal expected release syntax and self-made binary bytes;
// it never calls releaseText, makeHeaders, splitPlan or planBuild to derive it.
function fixture(n, boundary = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-nx224-'));
  const repo = path.join(dir, 'repo'), expected = new Map(), shipped = new Map();
  fs.mkdirSync(repo);
  const git = (...args) => cp.execFileSync('git', ['-C', repo, ...args], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000, env: gitEnv,
  }).trim();
  const write = (file, bytes) => {
    const dst = path.join(repo, ...file.split('/'));
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, bytes);
  };
  const ship = (file, source, output = source) => { write(file, source); shipped.set(file, Buffer.from(output)); };
  try {
    git('init', '-q', '--initial-branch=fixture');
    git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'fixture');
    git('config', 'commit.gpgsign', 'false'); git('config', 'core.autocrlf', 'false');
    const storage = new Map([
      ['assets/nx224_large.glb', glb(2500, 1)], ['assets_lite/nx224_large.glb', glb(84, 2)],
      ['assets/nx224_small.glb', glb(132, 3)], ['assets_lite/nx224_small.glb', glb(64, 4)],
    ]);
    for (const [file, bytes] of storage) write(file, bytes);
    git('add', '-A'); git('commit', '-qm', 'self-made storage');
    const assetsSha = git('rev-parse', 'HEAD');
    git('rm', '-rq', 'assets', 'assets_lite');
    const imports = ['assets', 'world', 'vehicles', 'glbparts'];
    ship('js/glbparts.js', `export const GLB_PART_BYTES = ${PART_BYTES};\n`, 'export const GLB_PART_BYTES=1e3;\n');
    ship('js/world.js', "export const W = ['assets/nx224_small.glb'];\n", 'export const W=["assets/nx224_small.glb"];\n');
    ship('js/vehicles.js', 'export const V = [];\n', 'export const V=[];\n');
    ship('js/assets.js', `import './glbparts.js';\nconst ASSETS_SHA = '${assetsSha}';\nconst OVERSIZE = new Set(['assets/nx224_large.glb']);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\nexport const U = [ASSETS_SHA, OVERSIZE];\n`,
      `import"./glbparts.js";const ASSETS_SHA="${assetsSha}";const OVERSIZE=new Set(["assets/nx224_large.glb"]);export const IP_REMOVED=new Set([].map(n=>"assets/"+n+".glb"));export const U=[ASSETS_SHA,OVERSIZE];\n`);
    const bins = ['assets/fonts/nx224_a.woff2', 'assets/fonts/nx224_b.woff2', 'assets/icons/nx224_a.png', 'assets/icons/nx224_b.png'];
    const sizes = boundary ? [4 * MiB, 4 * MiB, BATCH_BYTES + 1, 0] : [257, 513, 129, 1025];
    for (const [i, file] of bins.entries()) {
      const bytes = Buffer.alloc(sizes[i]);
      for (let j = 0; j < bytes.length; j++) bytes[j] = 128 + ((j * 13 + i * 29) & 127);
      ship(file, bytes);
    }
    // Six fixed text entries, four binary entries, then mixed JS/HTML/JSON.
    for (let i = 0; i < n - 10; i++) {
      const id = String(i).padStart(3, '0');
      if (i % 3 === 0) {
        imports.push(`item_${id}`);
        ship(`js/item_${id}.js`, `// self-made fixture\nexport const value_${id} = ${i};\n`, `export const value_${id}=${i};\n`);
      } else if (i % 3 === 1) {
        const html = `<!doctype html><p>fixture ${i}</p>\n`;
        ship(`pages/item_${id}.html`, '<!-- self-made fixture -->' + html, html);
      } else ship(`content/item_${id}.json`, JSON.stringify({ value: i, text: 'fixture' }) + '\n');
    }
    ship('js/main.js', imports.map(name => `import './${name}.js';`).join('\n') + '\n',
      imports.map(name => `import"./${name}.js";`).join('') + '\n');
    const index = '<!doctype html><script type="module" src="js/main.js"></script>\n';
    ship('index.html', '<!-- self-made fixture -->' + index, index);
    assert.equal(shipped.size, n);
    write('tools/pages_manifest.json', JSON.stringify({ include: [
      { glob: 'index.html' }, { glob: 'js/**/*.js' }, { glob: 'pages/**/*.html' }, { glob: 'content/**/*.json' },
      ...bins.map(glob => ({ glob })),
    ] }));
    git('add', '-A'); git('commit', '-qm', 'self-made code');
    const commit = git('rev-parse', 'HEAD');
    for (const file of [...shipped.keys()].sort()) expected.set(file, shipped.get(file));
    const splits = [];
    for (const name of ['large', 'small']) {
      const file = `assets/nx224_${name}.glb`, bytes = storage.get(file);
      if (name === 'large') {
        const parts = [];
        for (let start = 0, i = 0; start < bytes.length; start += PART_BYTES, i++) {
          const part = bytes.subarray(start, Math.min(bytes.length, start + PART_BYTES));
          const pp = `${file}.part${i}`;
          expected.set(pp, part); parts.push([pp, part.length]);
        }
        splits.push({ path: file, bytes: bytes.length, parts, sha256: hash(bytes) });
      } else expected.set(file, bytes);
      const lite = `assets_lite/nx224_${name}.glb`;
      expected.set(lite, storage.get(lite));
    }
    expected.set('version.json', Buffer.from(JSON.stringify({ sha: commit, date: DATE })));
    expected.set('_headers', Buffer.from([
      '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin',
      '  X-Frame-Options: SAMEORIGIN', '  Cross-Origin-Opener-Policy: same-origin',
      '  Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=()',
      '  X-Robots-Tag: noindex, nofollow',
      '/assets/:name', '  Cache-Control: public, max-age=0, must-revalidate',
      '/assets/fonts/*', '  Cache-Control: public, max-age=0, must-revalidate',
      '/assets/icons/*', '  Cache-Control: public, max-age=0, must-revalidate',
      '/assets_lite/:name', '  Cache-Control: public, max-age=0, must-revalidate',
      '/', '  Cache-Control: no-cache', '/index.html', '  Cache-Control: no-cache',
      '/netprobe.html', '  Cache-Control: no-cache', '/version.json', '  Cache-Control: no-store',
      '/sw.js', '  Cache-Control: no-cache', '',
    ].join('\n')));
    expected.set('404.html', Buffer.from('<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Không tìm thấy — Phố Cảng</title></head><body><h1>Không tìm thấy trang này.</h1><a href="/">Vào Phố Cảng</a></body></html>\n'));
    expected.set('robots.txt', Buffer.from('User-agent: facebookexternalhit\nUser-agent: Facebot\nUser-agent: Twitterbot\nUser-agent: TelegramBot\nUser-agent: Discordbot\nUser-agent: WhatsApp\nUser-agent: LinkedInBot\nUser-agent: Slackbot\nUser-agent: ZaloBot\nUser-agent: Zalo\nAllow: /\n\nUser-agent: *\nDisallow: /\n'));
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ repo, commit, assetsSha }));
    // Only committed input may affect the plan or output.
    write('js/assets.js', 'invalid uncommitted pin\n');
    return { dir, repo, commit, assetsSha, expected, splits };
  } catch (error) { fs.rmSync(dir, { recursive: true, force: true }); throw error; }
}

// A real preload, installed before importing production ESM. Count only the
// measured consumers, never fixture setup. Retain metadata, never raw output.
const PRELOAD = `
  import cp from 'node:child_process';
  import { syncBuiltinESMExports } from 'node:module';
  const exec = cp.execFileSync, state = globalThis.nx224 = { phase: 'import', calls: [] };
  cp.execFileSync = function(command, args, options = {}) {
    if (command !== 'git' || state.phase === 'import') return exec.call(this, command, args, options);
    const batch = args.includes('--batch');
    const call = { phase: state.phase, batch, raw: args.includes('blob'),
      bytes: 0, arrayStdio: Array.isArray(options.stdio),
      inputCount: batch ? String(options.input).trim().split('\\n').length : 0 };
    state.calls.push(call);
    const result = exec.call(this, command, args, options);
    call.bytes = result.length;
    if (batch && process.env.NX224_CORRUPT) {
      const bytes = Buffer.from(result), end = bytes.indexOf(10), mode = process.env.NX224_CORRUPT;
      if (mode === 'oid') bytes[0] = bytes[0] === 97 ? 98 : 97;
      if (mode === 'type') bytes[bytes.indexOf(' blob ') + 1] = 120;
      if (mode === 'size') bytes[end - 1] = bytes[end - 1] === 57 ? 56 : 57;
      if (mode === 'lf') bytes[bytes.length - 1] = 120;
      if (mode === 'truncate') return bytes.subarray(0, end);
      return bytes;
    }
    return result;
  };
  syncBuiltinESMExports();
`;
const WORKER = `
  import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
  const [dir, implementation, name] = process.argv.slice(1);
  const { repo, commit, assetsSha } = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json')));
  const { planBuild, buildPages } = await import(implementation), state = globalThis.nx224;
  state.phase = 'plan';
  if (process.env.NX224_CORRUPT) {
    assert.throws(() => planBuild({ repo, commit }), /blob header mismatch/);
    console.log(JSON.stringify({ corrupt: process.env.NX224_CORRUPT, calls: state.calls }));
  } else {
    const planned = planBuild({ repo, commit, date: new Date('${DATE}') });
    assert.deepEqual(planned.errors, []); assert.equal(planned.assetsSha, assetsSha);
    const planCalls = state.calls.length;
    state.phase = 'build';
    const out = path.join(dir, name), built = buildPages({ repo, commit, out });
    assert.deepEqual(built.errors, []); assert.equal(built.sha, commit);
    console.log(JSON.stringify({ planCalls, buildCalls: state.calls.length - planCalls, out, calls: state.calls }));
  }
`;

function worker(f, implementation = IMPLEMENTATION, name = 'dist', corrupt = '') {
  const env = { ...gitEnv, NX224_CORRUPT: corrupt };
  const stdout = cp.execFileSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(PRELOAD), '--input-type=module', '-e', WORKER,
    f.dir, implementation, name,
  ], { encoding: 'utf8', timeout: 120_000, maxBuffer: 4 * MiB, env, stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(stdout.trim());
}

function treeHashes(root) {
  const files = [];
  function walk(dir, prefix = '') {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix + entry.name, absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(absolute, rel + '/');
      else {
        assert.ok(entry.isFile(), rel);
        files.push([rel, normalizedHash(rel, fs.readFileSync(absolute))]);
      }
    }
  }
  walk(root); return files.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
}
function normalizedHash(file, bytes) {
  if (file === 'version.json') {
    const version = JSON.parse(bytes); delete version.date; bytes = JSON.stringify(version);
  }
  return hash(bytes);
}
function checkOutput(f, row) {
  const actual = treeHashes(row.out);
  const want = [...f.expected].map(([file, bytes]) => [file, normalizedHash(file, bytes)])
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  assert.deepEqual(actual, want, 'every output file must match the independent byte oracle');
  const marker = JSON.parse(fs.readFileSync(row.out + '.build.json'));
  assert.deepEqual(marker.files, [...f.expected].map(([file, bytes]) => [file, bytes.length]));
  assert.deepEqual(marker.split, f.splits);
  assert.equal(marker.sha, f.commit); assert.equal(marker.assetsSha, f.assetsSha); assert.equal(marker.partBytes, PART_BYTES);
  delete marker.builtAt;
  return { tree: hash(JSON.stringify(actual)), marker: hash(JSON.stringify(marker)) };
}

test('NX224 Git reads stay constant for 40/80 shipped files with exact code, binary and split outputs', t => {
  const rows = [];
  for (const n of [40, 80]) {
    const f = fixture(n);
    try {
      const row = worker(f), digests = checkOutput(f, row);
      if (process.env.NX224_COMPARE_TOOLS) {
        const url = pathToFileURL(path.join(process.env.NX224_COMPARE_TOOLS, 'build_pages.mjs')).href;
        const base = worker(f, url, 'base-dist');
        assert.deepEqual(checkOutput(f, base), digests, 'same committed fixture: base/final output and receipt equality');
        t.diagnostic('NX224_FIXTURE_EQUALITY ' + JSON.stringify({ n, ...digests, basePlan: base.planCalls, baseBuild: base.buildCalls }));
      }
      rows.push({ n, planBuild: row.planCalls, buildPages: row.buildCalls, ...digests });
      t.diagnostic('NX224_COUNTS ' + JSON.stringify(rows.at(-1)));
      assert.ok(row.calls.every(call => !call.arrayStdio), 'new reads must remain visible as consumer Git calls to NX83');
    } finally { fs.rmSync(f.dir, { recursive: true, force: true }); }
  }
  if (process.env.NX224_EVIDENCE) fs.writeFileSync(process.env.NX224_EVIDENCE, JSON.stringify(rows, null, 2) + '\n');
  const [small, large] = rows;
  assert.equal(large.planBuild, small.planBuild,
    `Git count grows with shipped files: planBuild 80 minus 40 = ${large.planBuild - small.planBuild} (expected 0)`);
  assert.equal(large.buildPages, small.buildPages, 'buildPages Git calls must also be independent of file count');
  for (const row of rows) {
    assert.ok(row.planBuild <= 32, JSON.stringify(row));
    assert.ok(row.buildPages <= row.planBuild + 8, JSON.stringify(row));
  }

  // These checks run after the failing-first growth witness. Exercise multiple
  // framed batches, a zero-byte blob, an individually oversized binary, and
  // malformed replies without exporting the internal reader or faking Git.
  const f = fixture(40, true);
  try {
    const row = worker(f); checkOutput(f, row);
    for (const phase of ['plan', 'build']) {
      const calls = row.calls.filter(call => call.phase === phase);
      const batches = calls.filter(call => call.batch);
      assert.ok(batches.length >= 3, phase + ': boundary fixture must cross batch limits');
      assert.ok(batches.every(call => call.bytes <= BATCH_BYTES), phase + ': framing counts toward the 8 MiB bound');
      assert.equal(calls.filter(call => call.raw && call.bytes > BATCH_BYTES).length, phase === 'build' ? 2 : 1,
        phase + ': the oversized binary is read alone for planning and copying');
    }
    for (const mode of ['oid', 'type', 'size', 'lf', 'truncate']) worker(f, IMPLEMENTATION, 'unused', mode);
    t.diagnostic('NX224_BOUNDARIES ' + JSON.stringify({ planBuild: row.planCalls, buildPages: row.buildCalls, corruptions: 5 }));
  } finally { fs.rmSync(f.dir, { recursive: true, force: true }); }
});
