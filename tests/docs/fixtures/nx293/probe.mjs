import fs from 'node:fs/promises';
import path from 'node:path';

const sandbox = process.env.NX293_SANDBOX;
const scenario = process.env.NX293_SCENARIO;
const state = globalThis[Symbol.for('nx293.inventory')] = { boots: 0, active: 0 };
const adminSource = "const r = createRouter(); r.post('/nx293-inner', handler); app.admin.use(async req => await r.handle(req));";

async function makeRoot(name, minimal = false) {
  const root = path.join(sandbox, name);
  const files = { 'docs/note.md': '# NX293 note\n' };
  if (!minimal) Object.assign(files, {
    'server/ops/prod/lib.mjs': "export function cliArgs() { if (['json'].includes(key)) {} }",
    'server/ops/prod/action.mjs': "if(isMain(import.meta.url)){ const o = cliArgs(); ['plan'].includes(o.action); o.config; o.json; }",
    'server/src/config.js': "g.str('NX293_ENV', 'value');",
    'server/src/routes.js': "app.http.get('/nx293-ready', handler); app.http.get('/nx293-unregistered', handler);",
    'server/src/admin/index.js': adminSource,
  });
  for (const [relative, text] of Object.entries(files)) {
    const file = path.join(root, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text);
  }
  return root;
}

const pathRef = (id, source) => ({ id, kind: 'path', path: source, source, anchor: '.' });
const routeRef = { id: 'ready-route', kind: 'route', source: 'server/src/routes.js', anchor: '.',
  surface: 'public', method: 'GET', route: '/nx293-ready' };
const routeRefs = () => [pathRef('routes-source', routeRef.source), { ...routeRef }];

function document(refs) {
  const lines = refs.map(ref => {
    const link = `[${ref.id}](${path.posix.relative('docs/multiplayer', ref.source)})`;
    const value = ref.kind === 'env' ? ref.key : ref.kind === 'command' ? ref.argv.join(' ')
      : ref.kind === 'route' ? `${ref.method} ${ref.route}` : ref.path;
    return `${link} \`${value}\``;
  });
  return lines.join('\n') + '\n```json nx141-references-v1\n' + JSON.stringify({ version: 1, references: refs }) + '\n```\n';
}

const { checkRunbookReferences } = await import('../../nx141_van_hanh_v2_refs.test.mjs');
const root = await makeRoot('first', scenario === 'path-only');
const attempt = async (refs, selectedRoot = root, text = document(refs)) => {
  try { return { value: await checkRunbookReferences(text, { root: selectedRoot }) }; }
  catch (error) { return { error: error.message }; }
};
let result;
if (scenario === 'path-only') {
  result = await attempt([pathRef('note', 'docs/note.md')]);
} else if (scenario === 'concurrent') {
  state.gate = Promise.withResolvers();
  const pending = Array.from({ length: 4 }, () => checkRunbookReferences(document(routeRefs()), { root }));
  while (!state.boots) await new Promise(resolve => setTimeout(resolve, 1));
  state.gate.resolve();
  const values = await Promise.all(pending);
  values.push(await checkRunbookReferences(document(routeRefs()), { root }));
  result = { values };
} else if (scenario === 'roots') {
  const alias = path.join(sandbox, 'alias');
  await fs.symlink(root, alias, 'dir');
  const second = await makeRoot('second');
  const values = await Promise.all([root, alias, second].map(root => checkRunbookReferences(document(routeRefs()), { root })));
  result = { values };
} else if (scenario === 'retry') {
  state.failBoot = true;
  result = { outcomes: [await attempt(routeRefs()), await attempt(routeRefs()), await attempt(routeRefs())] };
} else if (['malformed-admin', 'admin-gather', 'public-gather'].includes(scenario)) {
  if (scenario === 'malformed-admin') await fs.writeFile(path.join(root, 'server/src/admin/index.js'), '// no admin router');
  else state.failGather = scenario === 'admin-gather' ? 'admin' : 'public';
  const first = await attempt(routeRefs());
  await fs.writeFile(path.join(root, 'server/src/admin/index.js'), adminSource);
  state.failGather = null;
  result = { outcomes: [first, await attempt(routeRefs())] };
} else if (scenario === 'unregistered-route') {
  const refs = routeRefs();
  refs[1].route = '/nx293-unregistered';
  result = await attempt(refs);
} else {
  let refs = [pathRef('note', 'docs/note.md')];
  if (scenario === 'missing-path') refs[0].source = refs[0].path = 'docs/missing.md';
  else if (scenario === 'missing-anchor') refs[0].anchor = '^missing anchor$';
  else if (scenario === 'invalid-anchor') refs[0].anchor = '(';
  else if (scenario === 'duplicate-id') refs.push({ ...refs[0] });
  else if (scenario === 'invalid-id') refs[0].id = 'INVALID';
  else if (scenario === 'traversal') refs[0].source = refs[0].path = '../outside';
  else if (scenario === 'escaped-source') {
    await fs.writeFile(path.join(sandbox, 'outside.md'), 'outside');
    await fs.symlink(path.join(sandbox, 'outside.md'), path.join(root, 'docs/escape.md'));
    refs[0].source = refs[0].path = 'docs/escape.md';
  } else if (scenario === 'unknown-env') refs = [...routeRefs(), pathRef('config', 'server/src/config.js'),
    { id: 'environment', kind: 'env', source: 'server/src/config.js', anchor: '.', key: 'NX293_UNKNOWN_ENV' }];
  else if (scenario === 'bad-command' || scenario === 'bad-flag') refs = [...routeRefs(), pathRef('command-source', 'server/ops/prod/action.mjs'),
    { id: 'command', kind: 'command', source: 'server/ops/prod/action.mjs', anchor: '.',
      argv: ['node', 'server/ops/prod/action.mjs', scenario === 'bad-command' ? 'bogus' : 'plan', '--config', 'CONFIG.json',
        ...(scenario === 'bad-flag' ? ['--bogus'] : [])] }];
  else if (scenario === 'undeclared-route') { refs = routeRefs(); refs[1].method = 'DELETE'; }
  else if (!['manifest-shape', 'unlinked-id', 'unmanifested-inline'].includes(scenario)) throw new Error('unknown NX293 scenario');
  // Put the cheap defect after a valid route where possible, to catch a
  // per-reference lazy boot that starts before the entire cheap pass finishes.
  if (!refs.some(ref => ref.kind === 'route')) refs = [...routeRefs(), ...refs];
  let text = document(refs);
  if (scenario === 'manifest-shape') text = document([]);
  if (scenario === 'unlinked-id') text = text.replace('[note](../note.md)', 'note');
  if (scenario === 'unmanifested-inline') text += '\n`docs/unmanifested.md`\n';
  result = await attempt(refs, root, text);
}
console.log('NX293_RESULT ' + JSON.stringify({ ...result, active: state.active }));
