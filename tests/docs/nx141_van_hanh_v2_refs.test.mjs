import assert from 'node:assert/strict';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RUNBOOK = 'docs/multiplayer/VAN_HANH_V2.md';
const BLOCK = /```json nx141-references-v1\s*\n([\s\S]*?)\n```/;
const inventories = new Map();

function withoutComments(text) {
  let output = '', state = 'code', escaped = false;
  for (let index = 0; index < text.length; index++) {
    const current = text[index], next = text[index + 1];
    if (state === 'line') {
      if (current === '\n') { state = 'code'; output += current; } else output += ' ';
    } else if (state === 'block') {
      if (current === '*' && next === '/') { output += '  '; index++; state = 'code'; }
      else output += current === '\n' ? '\n' : ' ';
    } else if (state !== 'code') {
      output += current;
      if (escaped) escaped = false;
      else if (current === '\\') escaped = true;
      else if (current === state) state = 'code';
    } else if (current === "'" || current === '"' || current === '`') {
      state = current; output += current;
    } else if (current === '/' && next === '/') {
      state = 'line'; output += '  '; index++;
    } else if (current === '/' && next === '*') {
      state = 'block'; output += '  '; index++;
    } else output += current;
  }
  return output;
}

function tokens(text) {
  const expression = /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`)|([A-Za-z_$][\w$]*)|([^\s])/g;
  return [...withoutComments(text).matchAll(expression)].map(match => match[1]
    ? { type: 'string', value: match[1].slice(1, -1) }
    : { type: match[2] ? 'identifier' : 'punctuation', value: match[2] || match[3] });
}

function registeredRoutes(text, receiver) {
  const items = tokens(text), routes = new Set();
  for (let index = 0; index < items.length; index++) {
    const prefix = receiver.split('.');
    let cursor = index;
    for (let part = 0; part < prefix.length; part++) {
      if (items[cursor++]?.value !== prefix[part]) { cursor = -1; break; }
      if (part < prefix.length - 1 && items[cursor++]?.value !== '.') { cursor = -1; break; }
    }
    if (cursor < 0 || items[cursor++]?.value !== '.') continue;
    const method = items[cursor++]?.value;
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method) || items[cursor++]?.value !== '(') continue;
    const literal = items[cursor];
    if (literal?.type === 'string' && literal.value.startsWith('/')) routes.add(`${method.toUpperCase()} ${literal.value}`);
  }
  return routes;
}

function innerAdminRoutes(text) {
  const source = withoutComments(text);
  assert.match(source, /const\s+r\s*=\s*createRouter\s*\(/, 'inner admin router declaration');
  assert.match(source, /app\.admin\.use\s*\([\s\S]*?await\s+r\.handle\s*\(/, 'inner admin router mount');
  return registeredRoutes(text, 'r');
}

async function getInventory(root) {
  const key = await fs.realpath(root);
  let inventory = inventories.get(key);
  if (!inventory) {
    inventory = (async () => {
      const { bootTestServer } = await import('../../server/test/helpers/client.mjs');
      const server = await bootTestServer({
        INVITE_REQUIRED: 'false', HP_VOICE_ENABLED: 'false', STORAGE_DRIVER: 'supabase',
        SUPABASE_CONFIG_FILE: '/nonexistent/nx141-config', SUPABASE_SERVICE_ROLE_FILE: '/nonexistent/nx141-key',
        SUPABASE_STORAGE_S3_FILE: '/nonexistent/nx141-storage',
      });
      try {
        const inner = innerAdminRoutes(await fs.readFile(path.join(key, 'server/src/admin/index.js'), 'utf8'));
        const outerAdmin = new Set(server.app.admin.routes);
        return { public: new Set(server.app.http.routes), admin: new Set([...outerAdmin, ...inner]), inner, outerAdmin };
      } finally {
        await server.app.stop('nx141 reference inventory');
      }
    })();
    inventories.set(key, inventory);
  }
  try { return await inventory; }
  catch (error) {
    // A waiter for an old rejection must not evict a later successful retry.
    if (inventories.get(key) === inventory) inventories.delete(key);
    throw error;
  }
}

function envDeclarations(text) {
  const items = tokens(text), found = new Set();
  for (let index = 0; index + 4 < items.length; index++) {
    if (items[index].value === 'g' && items[index + 1].value === '.' &&
        items[index + 2].type === 'identifier' &&
        items[index + 3].value === '(' && items[index + 4].type === 'string') found.add(items[index + 4].value);
  }
  return found;
}

function optionDeclarations(text) {
  const items = tokens(text), flags = new Set();
  for (let index = 0; index + 2 < items.length; index++) {
    if (items[index].value !== 'o') continue;
    if (items[index + 1].value === '.' && items[index + 2].type === 'identifier') flags.add(items[index + 2].value);
    if (items[index + 1].value === '[' && items[index + 2].type === 'string' && items[index + 3]?.value === ']') flags.add(items[index + 2].value);
  }
  return flags;
}

function actionDeclarations(text, property) {
  const items = tokens(text), actions = new Set();
  for (let index = 0; index < items.length; index++) {
    if (items[index].value !== '[') continue;
    let cursor = index + 1;
    const values = [];
    while (items[cursor]?.type === 'string') {
      values.push(items[cursor++].value);
      if (items[cursor]?.value !== ',') break;
      cursor++;
    }
    const suffix = [']', '.', 'includes', '(', ...property, ')'];
    if (values.length && suffix.every((value, offset) => items[cursor + offset]?.value === value)) {
      for (const value of values) actions.add(value);
    }
  }
  return actions;
}

function hasAuditDefault(text) {
  const items = tokens(text), prefix = ['args', '.', 'unshift', '('];
  return items.some((item, index) => prefix.every((value, offset) => items[index + offset]?.value === value) &&
    items[index + 4]?.type === 'string' && items[index + 4]?.value === 'audit' && items[index + 5]?.value === ')');
}

async function checkedFile(root, relative, description) {
  assert.equal(typeof relative, 'string', `${description}: path must be a string`);
  assert.ok(relative && !relative.includes('\\') && !relative.includes('\0') &&
    !path.posix.isAbsolute(relative) && path.posix.normalize(relative) === relative &&
    !relative.split('/').some(part => part === '..' || part === '.'), `${description}: invalid in-repo path ${relative}`);
  const base = await fs.realpath(root);
  let real;
  try { real = await fs.realpath(path.join(base, relative)); }
  catch { assert.fail(`${description}: missing repo path ${relative}`); }
  assert.ok(real.startsWith(base + path.sep), `${description}: path escapes repository ${relative}`);
  const info = await fs.stat(real);
  assert.ok(info.isFile(), `${description}: not a file ${relative}`);
  return fs.readFile(real, 'utf8');
}

function parseManifest(text) {
  const blocks = [...text.matchAll(new RegExp(BLOCK.source, 'g'))];
  assert.equal(blocks.length, 1, 'exactly one nx141-references-v1 block required');
  const manifest = JSON.parse(blocks[0][1]);
  assert.equal(manifest.version, 1, 'manifest version');
  assert.ok(Array.isArray(manifest.references) && manifest.references.length, 'manifest references required');
  return { manifest, body: text.replace(BLOCK, '') };
}

function checkCommand(ref, source, common) {
  const argv = ref.argv;
  assert.ok(Array.isArray(argv) && argv.every(item => typeof item === 'string' && item && !/\s/.test(item)), `${ref.id}: argv must be an array of single arguments`);
  assert.equal(argv[0], 'node', `${ref.id}: executable`);
  assert.equal(argv[1], ref.source, `${ref.id}: script does not match source`);
  const mainStart = source.indexOf('if(isMain(import.meta.url))');
  assert.ok(mainStart >= 0, `${ref.id}: missing CLI entry point`);
  const cli = source.slice(mainStart);
  assert.match(cli, /cliArgs\s*\(/, `${ref.id}: missing argv parser`);
  const direct = actionDeclarations(cli, ['o', '.', 'action']);
  const indirect = actionDeclarations(source, ['action']);
  let allowedActions;
  if (direct.size) allowedActions = direct;
  else if (/rollback\([^\n]*o\.action/.test(cli) && indirect.size) allowedActions = indirect;
  else if (hasAuditDefault(cli)) allowedActions = new Set(['audit']);
  else assert.fail(`${ref.id}: no declared CLI subcommand`);
  assert.ok(allowedActions.has(argv[2]), `${ref.id}: undeclared CLI subcommand ${argv[2]}`);
  const flags = optionDeclarations(cli);
  assert.match(common, /export function cliArgs\(/, `${ref.id}: shared CLI parser`);
  const booleanList = common.match(/\[([^\]]+)\]\.includes\(key\)/);
  assert.ok(booleanList, `${ref.id}: boolean option declaration`);
  const booleans = new Set([...booleanList[1].matchAll(/'([^']+)'/g)].map(match => match[1]));
  for (let index = 3; index < argv.length; index++) {
    const option = argv[index];
    assert.match(option, /^--[a-z][a-z0-9-]*$/, `${ref.id}: invalid option ${option}`);
    const name = option.slice(2);
    assert.ok(flags.has(name), `${ref.id}: undeclared CLI option ${option}`);
    if (!booleans.has(name)) {
      index++;
      assert.ok(index < argv.length && !argv[index].startsWith('--'), `${ref.id}: missing value for ${option}`);
    }
  }
  assert.ok(argv.includes('--config'), `${ref.id}: --config is required by the parser`);
}

export async function checkRunbookReferences(text, { root }) {
  const { manifest, body } = parseManifest(text);
  await fs.access(process.execPath, constants.X_OK);
  const ids = new Set(), paths = new Set(), envs = new Set(), routes = new Set(), commands = new Set(), valueIds = new Map();
  const cache = new Map();
  const read = async (relative, label) => {
    if (!cache.has(relative)) cache.set(relative, await checkedFile(root, relative, label));
    return cache.get(relative);
  };
  for (const ref of manifest.references) {
    assert.match(ref.id || '', /^[a-z][a-z0-9-]*$/, 'invalid reference id');
    assert.ok(!ids.has(ref.id), `duplicate reference id ${ref.id}`); ids.add(ref.id);
    assert.ok(typeof ref.anchor === 'string' && ref.anchor.length, `${ref.id}: anchor required`);
    const source = await read(ref.source, ref.id);
    let anchor;
    try { anchor = new RegExp(ref.anchor, 'm'); }
    catch { assert.fail(`${ref.id}: invalid regex anchor`); }
    assert.match(source, anchor, `${ref.id}: anchor not found in ${ref.source}`);
    if (ref.kind === 'path') {
      assert.equal(ref.path, ref.source, `${ref.id}: path source mismatch`);
      paths.add(ref.path);
    } else if (ref.kind === 'env') {
      assert.equal(ref.source, 'server/src/config.js', `${ref.id}: env source`);
      const actualEnvs = envDeclarations(source);
      assert.ok(actualEnvs.has(ref.key), `${ref.id}: undeclared env ${ref.key}`);
      envs.add(ref.key);
      valueIds.set(ref.key, ref.id);
    } else if (ref.kind === 'route') {
      assert.ok(['public', 'admin'].includes(ref.surface), `${ref.id}: route surface`);
      const route = `${ref.method} ${ref.route}`;
      const declarations = registeredRoutes(source, ref.surface === 'admin' ? 'app.admin' : 'app.http');
      if (ref.surface === 'admin' && ref.source === 'server/src/admin/index.js') {
        for (const inner of registeredRoutes(source, 'r')) declarations.add(inner);
      }
      if (ref.source === 'server/src/main.js') {
        for (const mainRoute of registeredRoutes(source, ref.surface === 'admin' ? 'adminHttp' : 'http')) declarations.add(mainRoute);
      }
      assert.ok(declarations.has(route), `${ref.id}: unregistered ${ref.surface} route ${route}: route not declared by ${ref.source}`);
      routes.add(route);
      valueIds.set(route, ref.id);
    } else if (ref.kind === 'command') {
      const common = withoutComments(await read('server/ops/prod/lib.mjs', 'CLI parser'));
      checkCommand(ref, withoutComments(source), common);
      commands.add(ref.argv.join(' '));
      valueIds.set(ref.argv.join(' '), ref.id);
    } else assert.fail(`${ref.id}: unknown reference kind ${ref.kind}`);
  }
  const byId = new Map(manifest.references.map(ref => [ref.id, ref]));
  const cited = new Set();
  for (const match of body.matchAll(/\[([^\]\n]+)\]\(([^)\n]+)\)/g)) {
    const [, id, target] = match;
    assert.ok(!target.startsWith('/') && !target.includes('\\') && !target.includes(':') && !target.includes('#'), `invalid inline repo link ${target}`);
    const resolved = path.posix.normalize(path.posix.join('docs/multiplayer', target));
    const ref = byId.get(id);
    assert.ok(ref && paths.has(resolved) && ref.source === resolved, `unmanifested inline repo link ${id}: ${target}`);
    cited.add(id);
  }
  for (const ref of manifest.references) {
    assert.ok(paths.has(ref.source), `${ref.id}: source has no path reference ${ref.source}`);
    assert.ok(cited.has(ref.id), `${ref.id}: reference id is not linked in text`);
  }
  const used = new Set();
  for (const match of body.matchAll(/`([^`\n]+)`/g)) {
    const span = match[1];
    assert.ok(commands.has(span) || routes.has(span) || paths.has(span) || envs.has(span), `unmanifested inline operational reference ${span}`);
    if (valueIds.has(span)) {
      const line = body.slice(body.lastIndexOf('\n', match.index) + 1, body.indexOf('\n', match.index) < 0 ? body.length : body.indexOf('\n', match.index));
      assert.ok(line.includes(`[${valueIds.get(span)}](`), `inline reference has no matching id ${span}`);
      used.add(span);
    }
  }
  for (const value of valueIds.keys()) assert.ok(used.has(value), `manifested operational reference not shown inline ${value}`);
  const plain = body.replace(/\[[^\]\n]+\]\([^)\n]+\)/g, '').replace(/`[^`\n]+`/g, '');
  assert.ok(!/\b(?:server|docs|js|tests|tools)\/[\w./-]+/.test(plain), 'unmanifested plain repo path');
  assert.ok(!/\b[A-Z][A-Z0-9]*_[A-Z][A-Z0-9_]*\b/.test(plain), 'unmanifested plain environment-like identifier');
  if (routes.size) {
    const routeInventory = await getInventory(root);
    for (const ref of manifest.references.filter(ref => ref.kind === 'route')) {
      const route = `${ref.method} ${ref.route}`;
      assert.ok(routeInventory[ref.surface].has(route), `${ref.id}: unregistered ${ref.surface} route ${route}`);
    }
  }
  return { count: manifest.references.length };
}

function mutate(text, change) {
  return text.replace(BLOCK, (block, json) => {
    const manifest = JSON.parse(json);
    change(manifest.references);
    return `\`\`\`json nx141-references-v1\n${JSON.stringify(manifest, null, 2)}\n\`\`\``;
  });
}

test('NX141 reference contracts and independent negative controls', async t => {
    const inventory = await getInventory(ROOT);
    assert.ok(inventory.inner.has('POST /admin/api/reports/:id/action'), 'inner admin positive control');
    assert.ok(!inventory.outerAdmin.has('POST /admin/api/reports/:id/action'), 'inner route is not an outer registration');
    assert.ok(inventory.outerAdmin.has('GET /feedback-images/:id'), 'conditional unprefixed admin route positive control');
    assert.ok(!inventory.admin.has('GET /admin/feedback-images/:id'), 'no guessed admin prefix');
    let text;
    try { text = await fs.readFile(path.join(ROOT, RUNBOOK), 'utf8'); }
    catch (error) { assert.fail(`runbook required on production base: ${RUNBOOK} (${error.code})`); }
    let good = false;
    await t.test('all references resolve against declared code', async () => {
      assert.ok((await checkRunbookReferences(text, { root: ROOT })).count > 0);
      good = true;
    });
    if (!good) return;
    const reject = async (name, poisoned, pattern) => t.test(name, async () => {
      await assert.rejects(checkRunbookReferences(poisoned, { root: ROOT }), pattern);
    });
    await reject('injected missing repo path', mutate(text, refs => { const ref = refs.find(item => item.kind === 'path'); ref.source = ref.path = 'docs/multiplayer/nx141-injected-missing.md'; }), /missing repo path/);
    await reject('injected unknown env', mutate(text, refs => { refs.find(item => item.kind === 'env').key = 'NX141_UNKNOWN_ENV'; }), /undeclared env NX141_UNKNOWN_ENV/);
    await reject('injected nonexistent admin endpoint', mutate(text, refs => { refs.find(item => item.kind === 'route' && item.surface === 'admin').route = '/admin/api/nx141-injected'; }), /unregistered admin route/);
    await reject('injected wrong HTTP method', mutate(text, refs => { refs.find(item => item.kind === 'route' && item.surface === 'admin').method = 'DELETE'; }), /unregistered admin route/);
    await reject('injected bogus CLI subcommand', mutate(text, refs => { refs.find(item => item.kind === 'command').argv[2] = 'nx141-bogus'; }), /undeclared CLI subcommand/);
    await reject('injected bogus CLI flag', mutate(text, refs => { refs.find(item => item.kind === 'command').argv.push('--nx141-bogus'); }), /undeclared CLI option/);
    await reject('injected unmanifested inline repo path', text + '\n`docs/multiplayer/nx141-unmanifested.md`\n', /unmanifested inline operational reference/);
    await reject('injected unmanifested inline repo link', text + '\n[bogus](../../server/src/nx141-unmanifested.js)\n', /unmanifested inline repo link/);
    await reject('injected unmanifested inline command', text + '\n`node server/ops/prod/backup.mjs run --config CONFIG.json`\n', /unmanifested inline operational reference/);
    await reject('injected invalid anchor regex', mutate(text, refs => { refs[0].anchor = '('; }), /invalid regex anchor/);
    await reject('injected nonmatching anchor', mutate(text, refs => { refs[0].anchor = '^nx141-impossible-anchor$'; }), /anchor not found/);
    await reject('injected traversal', mutate(text, refs => { const ref = refs.find(item => item.kind === 'path'); ref.source = ref.path = '../outside'; }), /invalid in-repo path/);
    await reject('injected unprefixed feedback route with guessed admin prefix', mutate(text, refs => { refs.find(item => item.kind === 'route' && item.surface === 'admin').route = '/admin/feedback-images/:id'; }), /unregistered admin route/);
    await t.test('comments and quoted text do not declare env, CLI options or routes', () => {
      assert.deepEqual([...envDeclarations("// g.bool('INJECTED_KEY', true)\nconst s=\"g.bool('FAKE_KEY', true)\"; g.int('REAL_KEY', 1);")], ['REAL_KEY']);
      assert.deepEqual([...optionDeclarations("// o.bogus\nconst s='o.fake'; o.config; o['dry-run'];")], ['config', 'dry-run']);
      assert.deepEqual([...registeredRoutes("// r.post('/fake', fn)\nconst s=\"r.post('/fake2', fn)\"; r.get('/real', fn);", 'r')], ['GET /real']);
      assert.deepEqual([...actionDeclarations("// ['fake'].includes(o.action)\nconst s=\"['fake2'].includes(o.action)\"; ['plan','run'].includes(o.action);", ['o', '.', 'action'])], ['plan', 'run']);
    });
});
