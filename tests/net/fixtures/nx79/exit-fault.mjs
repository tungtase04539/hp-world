// Regression-only runtime fault: preserve the on-disk base fixture bytes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';

registerHooks({load(url, context, next) {
  const result = next(url, context);
  let anchor, replacement;
  if (url.endsWith('/tests/net/fixtures/nx79/driver.mjs')) {
    anchor = 'execArgv: [';
    replacement = 'execArgv: [\'--import\', ' + JSON.stringify(import.meta.url) + ', ';
  } else if (url.endsWith('/tests/net/fixtures/nx79/instrument.mjs')) {
    anchor = 'if (session) {';
    replacement = `if (session) {
      if (role === 'original-worker') process.once('exit', () => {
        fs.appendFileSync(path.join(session, 'events.jsonl'), JSON.stringify({
          type: 'nx190-regression-kill', pid: process.pid, at: Date.now(), signal: 'SIGKILL'
        }) + '\\n');
        process.kill(process.pid, 'SIGKILL');
      });`;
  } else return result;
  const source = fs.readFileSync(fileURLToPath(url), 'utf8');
  assert.equal(source.split(anchor).length, 2, 'one regression fault anchor: ' + url);
  return {...result, source: source.replace(anchor, replacement)};
}});
