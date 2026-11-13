await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {default: fs} = await import('node:fs');
const {default: path} = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {execFileSync, spawnSync} = await import('node:child_process');
const {BRAND_WATCH} = await import('../../js/brands.js');

const root = fileURLToPath(new URL('../../', import.meta.url));
// Independent census of the production paths changed by SEVb (eb1d0897241).
const paths = [
  'js/npc80/index.js',
  'js/npc80/schedule.js',
  'js/phone/npc_contacts.js',
  'js/shared/v2/npc80/shelter.js',
  'js/shared/v2/npc_schedule.js',
  'js/shared/v2/story/npc_targets.js',
  'js/shared/v2/world/street_help.js',
  'js/v2/npc_meet.js',
  'js/v2/solo/food_proofs.js',
  'js/v2/solo/npc.js',
  'js/v2/solo/npc_gift.js',
  'server/src/api/npc.js',
  'server/src/game/npc_rel.js',
  'server/src/game/quest3_world.js',
  'server/src/game/v2/food_proofs.js',
];
const shelterPath = 'js/shared/v2/npc80/shelter.js';
const gitEnv = {...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null'};

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(root, '.cifix61-sevb-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const write = (file, value) => {
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, value);
  };
  const git = args => execFileSync('git', args, {cwd: dir, env: gitEnv, encoding: 'utf8', timeout: 10000});
  git(['init', '--quiet', '--initial-branch=cifix61-fixture']);
  const original = Object.fromEntries(paths.map(file => [file,
    file === shelterPath ? fs.readFileSync(path.join(root, file), 'utf8') : 'export const unchanged = true;\n',
  ]));
  for (const [file, source] of Object.entries(original)) write(file, source);
  write('js/brands.js', fs.readFileSync(path.join(root, 'js/brands.js'), 'utf8'));
  write('js/phone/rep.js', 'export const TEXT = {};\n');
  git(['add', '.']);
  git(['-c', 'user.name=CIFIX61 fixture', '-c', 'user.email=cifix61@example.invalid',
    '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'CIFIX61 guard fixture']);
  const base = git(['rev-parse', 'HEAD']).trim();

  // Run the existing guard verbatim against real Git changes in this fixture.
  // Only its historical base is mapped to our isolated fixture's base commit.
  const source = fs.readFileSync(path.join(root, 'tests/v2/sevb_shelter.test.mjs'), 'utf8');
  const start = source.indexOf("test('SEVb changed JavaScript adds no translated literal, watch token or interval'");
  assert.ok(start >= 0, 'existing SEVb source guard must remain present');
  const end = source.indexOf('\n});', start);
  assert.ok(end > start, 'existing SEVb source guard must be complete');
  const guard = source.slice(start, end + '\n});'.length);
  write('tests/v2/guard.mjs', `
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync as execGit} from 'node:child_process';
const execFileSync = (command, args, options) => {
  assert.equal(command, 'git');
  assert.equal(args[0], 'diff');
  return execGit(command, [args[0], ${JSON.stringify(base)}, ...args.slice(2)],
    {...options, cwd: ${JSON.stringify(dir)},
      env: {...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null'}});
};
const test = async (_name, run) => run();
await ${guard}
`);
  const run = () => {
    const result = spawnSync(process.execPath, [path.join(dir, 'tests/v2/guard.mjs')],
      {cwd: dir, env: gitEnv, encoding: 'utf8', timeout: 20000});
    assert.ifError(result.error);
    assert.equal(result.signal, null, result.stderr);
    return result;
  };
  return {write, git, original, run};
}

test('CIFIX61 SEVb source guard accepts the approved NX199 Vietnamese roadmap outside its scope', t => {
  const f = fixture(t);
  assert.equal(f.run().status, 0, 'clean SEVb fixture must pass');
  f.write('js/phone/rep.js', "export const TEXT = {homeZoneUndefined: {vi: 'Chưa xác định khu của nhà phố'}};\n");
  f.git(['add', 'js/phone/rep.js']);
  const result = f.run();
  assert.equal(result.status, 0, result.stderr);
});

test('CIFIX61 SEVb source guard rejects translated literals, watch tokens and intervals in every owned path', t => {
  const f = fixture(t);
  const contaminants = [
    "const unexpectedText = 'Nhà phố';\n",
    `const unexpectedBrand = ${JSON.stringify(BRAND_WATCH[0])};\n`,
    'setInterval(() => {}, 1000);\n',
  ];
  for (const file of paths) {
    for (const added of contaminants) {
      f.write(file, f.original[file] + added);
      f.git(['add', file]);
      const result = f.run();
      assert.equal(result.status, 1, `${file}: ${added}\n${result.stderr}`);
      assert.match(result.stderr, /ERR_ASSERTION/, `${file}: ${added}`);
    }
    f.write(file, f.original[file]);
    f.git(['add', file]);
  }
  assert.equal(f.run().status, 0, 'restored SEVb fixture must pass');
});

test('CIFIX61 SEVb shelter source still rejects nondeterministic calls', t => {
  const f = fixture(t);
  for (const call of ['Date.now()', 'Math.random()', 'fetch("/")', 'setTimeout(() => {}, 1)']) {
    f.write(shelterPath, f.original[shelterPath] + `\n${call};\n`);
    const result = f.run();
    assert.equal(result.status, 1, call + '\n' + result.stderr);
    assert.match(result.stderr, /ERR_ASSERTION/, call);
  }
});
