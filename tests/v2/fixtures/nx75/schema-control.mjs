// Inject a caller cancellation into the real G7 callback without cancelling the
// node:test case itself. Expected cancellation is asserted here, not discarded.
import test from 'node:test';
import assert from 'node:assert/strict';
import {event} from './probe-events.mjs';
import {setTimeout as delay} from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
let first = true;
export default function controlledTest(name, callback) {
  return test(name, async t => {
    if (!first) return callback(t);
    first = false;
    const controller = new AbortController();
    const context = new Proxy(t, {get(target, key) {
      if (key === 'signal') return controller.signal;
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    }});
    const pending = callback(context);
    const deadline = Date.now() + 35000;
    while (Date.now() < deadline) {
      const events = fs.existsSync(path.join(process.env.NX75_CONTROL_DIR, 'events.ndjson'))
        ? fs.readFileSync(path.join(process.env.NX75_CONTROL_DIR, 'events.ndjson'), 'utf8') : '';
      if (events.includes('startup-held')) break;
      await delay(10);
    }
    assert.ok(Date.now() < deadline, 'real G7 createDb startup must be observed');
    controller.abort(new DOMException('controlled G7 startup cancellation', 'AbortError'));
    event('schema-abort');
    fs.writeFileSync(path.join(process.env.NX75_CONTROL_DIR, 'release'), 'release\n');
    await assert.rejects(pending, {name: 'AbortError'}, 'G7 must observe cancellation after acquiring and closing the pending DB');
    event('schema-first-settled');
  });
}
