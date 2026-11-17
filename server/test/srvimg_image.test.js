await import('../../tests/net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {fileURLToPath} = await import('node:url');
const {walkClosure, imageCoverage} = await import('./fixtures/srvimg/closure.mjs');
const {listMigrations} = await import('../src/db/migrate.js');
const root = fileURLToPath(new URL('../../', import.meta.url));
const manifestPath = fileURLToPath(new URL('./fixtures/srvimg/manifest.json', import.meta.url));

test('SRVIMG every server-read repo file is copied into the image', () => {
  const closure = walkClosure(root);
  assert.deepEqual(closure.unresolved, [], 'SRVIMG unresolved source walk');
  const missing = closure.files.filter(row => !row.included).map(row => row.path);
  assert.equal(missing.length, 0, 'SRVIMG image missing: ' + missing.join(', '));
  // Witnesses cover JSON, data reads, gated modules, directory-discovered
  // features, the gift validator, and the scoped Three bridge dependencies.
  for (const path of ['content/v2/economy.json', 'content/v2/gifts.json', 'content/v2/shops.json',
    'content/match4v4/quick.json', 'js/v2/flag.js', 'js/interior/special/layout.js',
    'js/interior/special/places.js', 'js/roadmarks.js', 'js/roadgraph.js', 'js/roadnet.js',
    'tools/v2/check_gifts.mjs', 'lib/three.core.js']) {
    assert.ok(closure.files.some(row => row.path === path), 'SRVIMG walk missed ' + path);
  }
});

test('SRVIMG manifest matches the tree', () => {
  let source;
  try { source = fs.readFileSync(manifestPath, 'utf8'); }
  catch (error) {
    if (error.code !== 'ENOENT' || error.path !== manifestPath) throw error;
    assert.fail('SRVIMG manifest missing');
  }
  const manifest = JSON.parse(source);
  assert.match(manifest.sha, /^[a-f0-9]{40}$/);
  assert.doesNotMatch(source, /(?:[A-Z]:[\\/]|\/(?:Users|home)\/|macstudio|Admin)/, 'SRVIMG manifest contains host identity');
  assert.equal(manifest.migrations.prodMax, 209);
  assert.ok(Number.isSafeInteger(manifest.migrations.imageMax) && manifest.migrations.imageMax >= 262);
  const migrations = listMigrations();
  for (const name of ['245_nq_board.sql', '249_match4v4.sql', '250_nq_flowers.sql', '262_shuttle2.sql'])
    assert.ok(migrations.some(row => row.name === name), name);
  assert.deepEqual(manifest.migrations.pending, migrations.filter(row => row.version > 209 && row.version <= manifest.migrations.imageMax).map(row => row.name), 'SRVIMG manifest drift');
  const protocol = fs.readFileSync(new URL('../../js/shared/protocol.js', import.meta.url), 'utf8');
  assert.equal(manifest.proto, Number(/export const PROTO_VERSION\s*=\s*(\d+)/.exec(protocol)?.[1]), 'SRVIMG manifest drift: proto');
  for (const arch of ['arm64', 'amd64']) {
    const image = manifest.images[arch];
    assert.ok(image && Object.hasOwn(image, 'id') && Object.hasOwn(image, 'size'), arch);
    // Null explicitly records a blocked build, never a successful image. A0–A4
    // remain FAIL in that case; this hermetic oracle guards tree/manifest drift.
    if (image.id === null) {
      assert.equal(image.size, null);
      assert.equal(image.status, 'GAP');
      assert.equal(image.reason, 'docker unreachable');
      if (arch === 'amd64') assert.equal(image.tarSha256, null);
    } else {
      assert.match(image.id, /^sha256:[a-f0-9]{64}$/);
      assert.ok(Number.isSafeInteger(image.size) && image.size > 0);
      if (arch === 'amd64') assert.match(image.tarSha256, /^[a-f0-9]{64}$/);
    }
  }
});

test('SRVIMG coverage requires the correct COPY destination and the final ignore rule', () => {
  const file = 'content/v2/economy.json', copy = `COPY ${file} /app/${file}\n`;
  assert.equal(imageCoverage(file, copy, `*\n!${file}\n`).included, true);
  assert.equal(imageCoverage(file, copy.replace('/app/', '/wrong/'), `*\n!${file}\n`).included, false);
  assert.equal(imageCoverage(file, copy, `*\n!${file}\ncontent/v2/\n`).included, false);
  assert.equal(imageCoverage(file, `COPY --from=deps ${file} /app/${file}\n`, `*\n!${file}\n`).included, false);
});

test('SRVIMG source walk follows JSON imports, finite reads and enabled-only imports', t => {
  const {mkdirSync, mkdtempSync, writeFileSync, rmSync} = fs;
  const tree = mkdtempSync(fileURLToPath(new URL('./fixtures/srvimg/tmp-', import.meta.url)));
  t.after(() => rmSync(tree, {recursive: true, force: true}));
  const put = (name, source) => { const target = tree + '/' + name; mkdirSync(target.slice(0, target.lastIndexOf('/')), {recursive: true}); writeFileSync(target, source); };
  put('server/src/main.js', `import fs from 'node:fs';
import base from '../../content/base.json' with {type:'json'};
const read = file => JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
for (const name of ['one','two']) read(\`content/\${name}.json\`);
const names=['three','four']; names.map(name=>read(\`content/\${name}.json\`));
fs.readdirSync(new URL('../../content/profiles/',import.meta.url)).filter(file=>/^n[0-9]+\\.json$/.test(file)).map(file=>read('content/profiles/'+file));
if (process.env.FLAG) await import('./enabled.js');
`);
  put('server/src/enabled.js', `import fs from 'node:fs'; fs.readFileSync(new URL('../../content/on.json',import.meta.url),'utf8');`);
  put('server/ops/container-main.mjs', `import '../src/main.js';`);
  const paths = [...['base','one','two','three','four','on'].map(name => 'content/' + name + '.json'), 'content/profiles/n1.json'];
  for (const name of paths) put(name, '{}');
  put('content/profiles/schema.json', '{}');
  put('server/Dockerfile', paths.map(name => `COPY ${name} /app/${name}`).join('\n'));
  put('server/Dockerfile.dockerignore', '*\n' + paths.map(name => '!' + name).join('\n'));
  const closure = walkClosure(tree);
  assert.deepEqual(closure.unresolved, []);
  assert.deepEqual(closure.files.map(row => row.path).sort(), paths.sort());
  assert.equal(closure.ok, true);
  put('server/Dockerfile.dockerignore', '*\n' + paths.filter(name => name !== 'content/on.json').map(name => '!' + name).join('\n'));
  assert.deepEqual(walkClosure(tree).files.filter(row => !row.included).map(row => row.path), ['content/on.json']);
  put('server/src/enabled.js', `import './missing.js';`);
  assert.match(walkClosure(tree).unresolved.join('\n'), /missing server\/src\/missing\.js/);
});
