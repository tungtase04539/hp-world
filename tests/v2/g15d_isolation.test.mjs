import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

test('G15d imports have no DOM/fetch/timer/registration side effects and no protocol/server/traffic dependency', () => {
  const script = [
    "globalThis.document=new Proxy({}, {get(){throw Error('import-time DOM')}});",
    "globalThis.fetch=()=>{throw Error('import-time network')};",
    "globalThis.setTimeout=()=>{throw Error('import-time timer')};",
    "globalThis.setInterval=()=>{throw Error('import-time timer')};",
    "await import('./js/v2/transit.js');",
    "console.log('G15d import isolation PASS');",
  ].join('\n');
  const r = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', '--input-type=module', '-e', script],
    { cwd: new URL('../../', import.meta.url), encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /isolation PASS/);
  const runtime = ['transit.js', 'transit_meshes.js', 'transit_ui.js'].map(file =>
    readFileSync(new URL('../../js/v2/' + file, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(runtime, /from ['"][^'"]*(?:server\/|\/traffic|\/ride\.|\/protocol)/);
  assert.doesNotMatch(runtime, /setInterval\s*\(|fetch\s*\(|localStorage|Math\.random\s*\(/);
  assert.doesNotMatch(runtime, /__hp\s*=\s*/);
});
