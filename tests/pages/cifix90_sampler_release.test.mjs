await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {default: path} = await import('node:path');
const {pathToFileURL} = await import('node:url');
const {fixture} = await import('./fixtures/czp2/repo.mjs');

const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const ledgerPath = 'docs/gfx/sampler_budget.json';
const runtimePath = 'js/gfx/sampler_budget_data.js';
const ledger = JSON.parse(read(ledgerPath));
const policy = JSON.parse(read('tools/pages_manifest.json'));
const missingEdges = plan => plan.errors.filter(error => error.includes('không có trong bản dựng'));

function packaged(t, caps = read('js/gfx/caps.js')) {
  const files = {
    'js/main.js': "export {samplerNeed,pickKitBanks} from './gfx/caps.js';",
    'js/gfx/caps.js': caps,
    [ledgerPath]: read(ledgerPath),
  };
  if (fs.existsSync(new URL(runtimePath, root))) files[runtimePath] = read(runtimePath);
  const repo = fixture(t, files, {include: policy.include, exclude: policy.exclude, deny: policy.deny});
  return {...repo, release: repo.plan()};
}

test('CIFIX90 packaged sampler admission loads and preserves every measured budget', async t => {
  const repo = packaged(t);
  assert.ok(repo.git('ls-files', ledgerPath), 'the internal ledger exists in the source commit');
  assert.ok(!repo.release.plan.some(entry => entry.path.startsWith('docs/')), 'internal docs stay unshipped');
  assert.deepEqual(missingEdges(repo.release), []);
  assert.ok(repo.release.plan.some(entry => entry.path === runtimePath), 'the generated runtime table ships');

  // Import the transformed, packaged modules, not the source-tree modules.
  for (const entry of repo.release.plan.filter(entry => entry.path.startsWith('js/'))) {
    repo.write('release/' + entry.path, entry.content);
  }
  const caps = await import(pathToFileURL(path.join(repo.repo, 'release/js/main.js')).href);
  for (const [key, families] of Object.entries(ledger.variants)) {
    const flags = key === 'off' ? [] : key.split(',');
    for (const [family, profiles] of Object.entries(families)) {
      for (const [profile, banks] of Object.entries(profiles)) {
        for (const [bank, expected] of Object.entries(banks)) {
          const options = {banks: Number(bank), patches: flags};
          const label = [key, family, profile, bank].join('/');
          assert.deepEqual(caps.samplerNeed(family, profile, options), expected, label);
          const extra = flags.includes('light') ? ledger.atlasSavings[family][profile] : {};
          const withoutAtlas = Object.fromEntries(Object.entries(expected).map(([stage, count]) =>
            [stage, count + (extra[stage] ?? 0)]));
          assert.deepEqual(caps.samplerNeed(family, profile, {...options, patches: {flags, atlas: false}}),
            withoutAtlas, label + '/without-atlas');
        }
      }
    }
    for (const profile of Object.keys(families.card)) {
      for (let frag = 0; frag <= 32; frag++) {
        for (const [vert, combined] of [[16, 32], [0, 32], [16, 0]]) {
          const expected = [4, 2, 1].find(bank => {
            const row = families.card[profile][bank];
            return row.fragment <= frag - ledger.headroom && row.vertex <= vert && row.combined <= combined;
          }) ?? 0;
          assert.equal(caps.pickKitBanks({frag, vert, combined}, profile, flags), expected,
            [key, profile, frag, vert, combined].join('/'));
        }
      }
    }
  }
  assert.deepEqual(caps.samplerNeed('card', 'T3'), ledger.programs.card.T3[4]);
  assert.deepEqual(caps.samplerNeed('card', 'T3', {patches: false}), ledger.variants.off.card.T3[4]);
  assert.throws(() => caps.samplerNeed('unbudgeted', 'T3'), /Unbudgeted sampler program/);
  const {renderSamplerBudget} = await import('../../tools/gfx/gen_sampler_budget.mjs');
  assert.equal(read(runtimePath), renderSamplerBudget(ledger), 'generated data stays synchronized with the measured ledger');
});

test('CIFIX90 Pages still refuses a capability module that imports internal docs', t => {
  const caps = read('js/gfx/caps.js').replace(/import budget from [^;]+;/,
    "import budget from '../../docs/gfx/sampler_budget.json' with {type:'json'};");
  const repo = packaged(t, caps);
  assert.ok(missingEdges(repo.release).some(error => error.startsWith('js/gfx/caps.js → ')
    && error.includes(ledgerPath)), 'the original missing dependency remains a hard error');
  assert.ok(!repo.release.plan.some(entry => entry.path.startsWith('docs/')), 'no documentation allowlist exception');
});
