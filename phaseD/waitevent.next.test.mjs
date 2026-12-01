import test from 'node:test';import assert from 'node:assert/strict';import {source} from './ops2_test_support.mjs';
test('waitevent exits after one wake without implicitly acknowledging delivery',()=>{const s=source('phaseD/waitevent.next.sh');assert.match(s,/eventbus\.mjs" watch.*--once/);assert.doesNotMatch(s,/eventbus\.mjs.* ack|echo.*waker\.off/);});
