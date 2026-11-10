import test from 'node:test';import assert from 'node:assert/strict';import {source} from './ops2_test_support.mjs';
test('waker delegates to durable bus and never advances the legacy ACK cursor',()=>{const s=source('phaseD/waker.next.sh');assert.match(s,/eventbus\.mjs" watch/);assert.match(s,/deadline-sec 1680/);assert.doesNotMatch(s,/>\s*\$O|echo.*waker\.off/);});
