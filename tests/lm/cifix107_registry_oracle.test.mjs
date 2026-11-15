await import('../net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { parse, walk } = await import('../../tools/gfx/patch_audit.mjs');

// Replay the real NX142 assertions, replacing only their import boundary so
// negative controls can inspect bad registries without editing production files.
const source = readFileSync(new URL('./nx142_wave3_register.test.mjs', import.meta.url), 'utf8');
const ast = parse(source);
const constants = ast.body.filter(node => node.type === 'VariableDeclaration'
  && node.declarations.some(declaration => ['OLD', 'KEYS'].includes(declaration.id.name)));
const probe = ast.body.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'flagsProbe');
assert.equal(constants.length, 2);
assert.ok(probe?.async);
let body = source.slice(probe.start, probe.end);
const imports = [];
walk(probe, node => { if (node.type === 'ImportExpression') imports.push(node.start - probe.start); });
assert.equal(imports.length, 2);
for (const start of imports.sort((a, b) => b - a)) body = body.slice(0, start) + 'load' + body.slice(start + 'import'.length);
const definitions = constants.map(node => source.slice(node.start, node.end)).join('\n');

async function registryFor(flag) {
  location.search = '?qa=1&lmproc=' + flag;
  return import('../../js/lm/registry.js?cifix107=' + encodeURIComponent(flag));
}

function check(flag, registry) {
  const load = async specifier => {
    if (specifier === '../../js/lm/registry.js') return registry;
    assert.equal(specifier, '../net/register.mjs');
    return import('../net/register.mjs');
  };
  return Function('assert', 'load', 'option', 'location', definitions + '\n' + body + '\nreturn flagsProbe;')(
    assert, load, (key, fallback) => key === 'flag' ? flag : fallback, { search: '' },
  )();
}

const optIn = ['ubnd', 'rap78', 'thcsnq', 'thcstp', 'bvviettiep'];
const only = 'only:' + optIn.join(',') + ',unknown';
for (const flag of ['', 'all', 'off', 'dummy', only, ...optIn.flatMap(key => ['dummy:' + key, 'dummy2:' + key])]) {
  test('CIFIX107 NX142 oracle accepts approved Ho An Bien membership: ' + (flag || 'default'), async () => {
    await check(flag, await registryFor(flag));
  });
}

test('CIFIX107 NX142 oracle rejects missing or extra registrations', async () => {
  const registry = await registryFor('');
  await check('', registry);
  for (const missing of ['hoanbien', 'nhaken', 'baotang', ...optIn]) {
    const modules = { ...registry.LM_MODULES };
    delete modules[missing];
    await assert.rejects(check('', { ...registry, LM_MODULES: modules,
      lmActiveList: () => registry.lmActiveList().filter(([key]) => key !== missing) }), { code: 'ERR_ASSERTION' });
  }
  await assert.rejects(check('', { ...registry, LM_MODULES: { ...registry.LM_MODULES, unknown: 'unknown.js' } }), { code: 'ERR_ASSERTION' });
});

test('CIFIX107 NX142 oracle rejects missing, duplicate or opt-in default activations', async () => {
  for (const flag of ['', 'all', 'dummy']) {
    const registry = await registryFor(flag), active = registry.lmActiveList();
    await check(flag, registry);
    for (const changed of [active.filter(([key]) => key !== 'hoanbien'), [...active, ['hoanbien', 'hoanbien.js']],
      ...optIn.map(key => [...active, [key, key + '.js']])]) {
      await assert.rejects(check(flag, { ...registry, lmActiveList: () => changed }), { code: 'ERR_ASSERTION' });
    }
  }
});

test('CIFIX107 NX142 oracle keeps off and only exclusions exact', async () => {
  for (const flag of ['off', only]) {
    const registry = await registryFor(flag);
    await check(flag, registry);
    await assert.rejects(check(flag, { ...registry,
      lmActiveList: () => [...registry.lmActiveList(), ['hoanbien', 'hoanbien.js']] }), { code: 'ERR_ASSERTION' });
  }
});

test('CIFIX107 NX142 oracle keeps the frozen five-module opt-in policy', async () => {
  const registry = await registryFor('');
  await check('', registry);
  for (const changed of [optIn.slice(), Object.freeze(optIn.slice(1)), Object.freeze([...optIn, 'hoanbien'])]) {
    await assert.rejects(check('', { ...registry, LM_OPT_IN: changed }), { code: 'ERR_ASSERTION' });
  }
});

test('CIFIX107 NX142 oracle still requires the exhibition dummy substitution', async () => {
  const registry = await registryFor('dummy');
  await check('dummy', registry);
  await assert.rejects(check('dummy', { ...registry,
    lmActiveList: () => registry.lmActiveList().map(([key, file]) => [key, key === 'trienlam' ? 'trienlam.js' : file]) }),
  { code: 'ERR_ASSERTION' });
});
