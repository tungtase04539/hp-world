import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {startSharedSession} from './fixtures/nx08/bootstrap.mjs';
import {PW_URL} from '../../tools/qa/pw.mjs';

const fakeOwner = new URL('./fixtures/nx08/fake_owner.mjs', import.meta.url).href;
const executable = fileURLToPath(new URL('./fixtures/nx08/chrome-pipe.sh', import.meta.url));
const pipe = new URL('./fixtures/nx08/pipe.mjs', import.meta.url).href;
const pwFile = PW_URL.startsWith('file:') ? fileURLToPath(PW_URL) : path.resolve(PW_URL);
const installedPW = pathToFileURL(fs.existsSync(pwFile) ? pwFile : '/usr/local/lib/node_modules/playwright-core/index.mjs').href;
const base = process.env.NX08_OUT || process.env.OUT || os.tmpdir();
fs.mkdirSync(base, {recursive:true});
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

async function withOwner(name, prepare, check) {
  const dir = fs.mkdtempSync(path.join(path.resolve(base), 'cifix63-' + name + '-'));
  const owner = path.join(dir, 'owner.mjs');
  const settings = await prepare({dir, owner});
  const values = {NX08_OUT:dir, NX08_GAME_SHOT:owner, NX08_SESSION:undefined, PW_PATH:undefined, PW_REAL_PATH:undefined, ...settings};
  const previous = new Map(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  let stop;
  try {
    stop = await startSharedSession();
    const sessionFile = process.env.NX08_SESSION;
    const session = read(sessionFile);
    assert.equal(session.command[1], owner, 'the owned startup must run the supplied owner');
    assert.ok(fs.existsSync(path.join(path.dirname(sessionFile), 'READY')));
    await check({dir, session, out:path.dirname(sessionFile)});
    await stop();
    await stop();
    const stopped = read(path.join(path.dirname(sessionFile), 'session-stop.json'));
    assert.deepEqual(stopped.live, []);
    assert.deepEqual(stopped.errors, []);
  } finally {
    try { await stop?.(); }
    finally {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
    }
  }
}

test('CIFIX63 owner args pass real Playwright launch validation before the native adapter', {timeout:20000}, async () => {
  await withOwner('launch', async ({dir, owner}) => {
    const capture = path.join(dir, 'launch-args.json');
    const hook = path.join(dir, 'launch-probe.mjs');
    // Use the committed launcher even when the output mount is noexec. Replace
    // its Node adapter with a capture only; no Chromium process is started.
    const probe = `import fs from 'node:fs';fs.writeFileSync(${JSON.stringify(capture)},JSON.stringify({args:process.argv.slice(2),profile:process.env.NX08_PROFILE_DIR}));`;
    fs.writeFileSync(hook, `
      import {registerHooks} from 'node:module';
      registerHooks({load(url,context,next){
        if(url===${JSON.stringify(pipe)})return {format:'module',source:${JSON.stringify(probe)},shortCircuit:true};
        return next(url,context);
      }});
    `);
    fs.writeFileSync(owner, `
      import fs from 'node:fs';
      import assert from 'node:assert/strict';
      const {chromium} = await import(${JSON.stringify(installedPW)});
      const args = [];
      for (let i=2;i<process.argv.length;i++) if (process.argv[i]==='--chrome-arg') args.push(process.argv[++i]);
      let failure;
      try { await chromium.launch({executablePath:${JSON.stringify(executable)},args,headless:true,timeout:5000}); }
      catch (error) { failure=error; }
      assert.ok(fs.existsSync(${JSON.stringify(capture)}),'Playwright must reach the Node executable: '+failure?.message);
      await import(${JSON.stringify(fakeOwner)});
    `);
    return {PW_PATH:installedPW,NODE_OPTIONS:(process.env.NODE_OPTIONS || '') + ' --import=' + pathToFileURL(hook).href};
  }, async ({dir, session}) => {
    const launched = read(path.join(dir, 'launch-args.json'));
    assert.equal(launched.profile, session.profileDir);
    assert.ok(launched.args.includes('--remote-debugging-port=0'));
    assert.ok(launched.args.some(arg => arg.startsWith('--user-data-dir=')), 'Playwright supplies its own profile to the executable');
    assert.ok(!session.command.some(arg => arg.startsWith('--user-data-dir')), 'the private profile travels through NX08_PROFILE_DIR');
    assert.equal(session.real, installedPW, 'an explicit Playwright module stays authoritative');
    assert.ok(Number(new URL(session.cdpURL).port) > 0);
  });
});

test('CIFIX63 owner resolves its installed Playwright when the checkout has no QA dependency', {timeout:20000}, async () => {
  await withOwner('dependency', async ({dir, owner}) => {
    const dependency = path.join(dir, 'node_modules', 'playwright-core');
    fs.mkdirSync(dependency, {recursive:true});
    fs.writeFileSync(path.join(dependency, 'package.json'), JSON.stringify({name:'playwright-core',main:'index.mjs'}));
    fs.writeFileSync(path.join(dependency, 'index.mjs'), `export * from ${JSON.stringify(installedPW)};`);
    fs.writeFileSync(owner, `await import(${JSON.stringify(fakeOwner)});`);
    const hook = path.join(dir, 'missing-checkout-pw.mjs');
    fs.writeFileSync(hook, `
      import {registerHooks} from 'node:module';
      registerHooks({load(url,context,next){
        if(url.endsWith('/tools/qa/pw.mjs'))return {format:'module',source:${JSON.stringify('export const PW_URL = ' + JSON.stringify(pathToFileURL(path.join(dir, 'missing-checkout', 'index.mjs')).href) + ';')},shortCircuit:true};
        return next(url,context);
      }});
    `);
    return {NODE_OPTIONS:(process.env.NODE_OPTIONS || '') + ' --import=' + pathToFileURL(hook).href};
  }, async ({dir, session}) => {
    const expected = pathToFileURL(path.join(dir, 'node_modules', 'playwright-core', 'index.mjs')).href;
    assert.equal(session.real, expected);
    const {chromium} = await import(session.real);
    assert.equal(typeof chromium.launch, 'function');
    assert.equal(session.sessionCount, 1);
  });
});
