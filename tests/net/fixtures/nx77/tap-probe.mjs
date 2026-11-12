import test from 'node:test';
import assert from 'node:assert/strict';
for(let line=1;line<=70;line++)console.log(`NX188 diagnostic line ${line}`);
test('NX188 failing child alpha',()=>assert.fail('NX188 deliberate assertion alpha'));
test('NX188 failing child beta',()=>assert.fail('NX188 deliberate assertion beta'));
