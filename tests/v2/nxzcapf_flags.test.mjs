import test from 'node:test';
import assert from 'node:assert/strict';
import {jobBoardScore} from '../../js/shared/v2/rep.js';
import {jobScore, relayChain} from '../../js/shared/v2/cups/rules.js';

const at = Date.parse('2026-11-01T17:00:00Z');
const options = {jobId:'giao_hang', fromMs:at, toMs:at + 86400000, sinceMs:at};
const shift = (flags, extra = {}) => ({id:'receipt', accountId:'worker', jobId:'giao_hang',
  status:'done', valid:true, quality:1.1, flags, acceptedAtMs:at, finishedAtMs:at + 1000, ...extra});
const board = {meanQuality:1.1, shiftCount:1, sampleCount:1};
const cup = {score:1.1, atMs:at + 1000, shiftId:'receipt'};
const relayOptions = {...options, members:['worker'], legs:1};

for (const flags of [[], ['daily_cap_crossed'], ['daily_soft_cap'], ['daily_cap_clamped'],
  ['daily_cap_crossed', 'daily_soft_cap', 'daily_cap_clamped', 'daily_soft_cap']]) {
  const label = JSON.stringify(flags);
  test(`NXZCAPF board counts informational receipt flags ${label}`, () => {
    const receipt = shift(Object.freeze([...flags]));
    assert.deepEqual(jobBoardScore([receipt]), board);
    assert.deepEqual(receipt.flags, flags, 'classification must preserve the durable receipt');
  });
  test(`NXZCAPF cups count informational receipt flags ${label}`, () => {
    const receipt = shift(Object.freeze([...flags]));
    assert.deepEqual(jobScore([receipt], options), cup);
    assert.deepEqual(relayChain([receipt], relayOptions), relayChain([shift([])], relayOptions));
    assert.deepEqual(receipt.flags, flags);
  });
}

for (const flags of [['afk'], ['daily_soft_cap', 'afk'], ['daily_cap_crossed', 'reaction'],
  ['daily_cap_clamped', 'unknown'], ['daily_soft_cap_extra'], [null], [1]]) {
  test(`NXZCAPF other flags still exclude shifts ${JSON.stringify(flags)}`, () => {
    const receipt = shift(Object.freeze([...flags]));
    assert.deepEqual(jobBoardScore([receipt]), {meanQuality:0, shiftCount:0, sampleCount:0});
    assert.equal(jobScore([receipt], options), null);
    assert.equal(relayChain([receipt], relayOptions).complete, false);
  });
}

test('NXZCAPF informational flags preserve quality, valid and abnormal guards', () => {
  for (const extra of [{valid:false}, {quality:.79}, {quality:1.26}, {quality:NaN}, {quality:null}]) {
    const receipt = shift(['daily_soft_cap'], extra);
    assert.equal(jobBoardScore([receipt]).shiftCount, 0);
    assert.equal(jobScore([receipt], options), null);
    assert.equal(relayChain([receipt], relayOptions).complete, false);
  }
  assert.equal(jobBoardScore([shift(['daily_cap_crossed'], {abnormal:true})]).shiftCount, 0);
  for (const extra of [{status:'accepted'}, {finishedAtMs:at}, {id:''}]) {
    assert.equal(jobScore([shift(['daily_soft_cap'], extra)], options), null);
    assert.equal(relayChain([shift(['daily_soft_cap'], extra)], relayOptions).complete, false);
  }
});

test('NXZCAPF consumers retain their existing missing and malformed flag semantics', () => {
  for (const flags of [undefined, null, false, 0, '']) {
    assert.deepEqual(jobBoardScore([shift(flags)]), board);
    assert.equal(jobScore([shift(flags)], options), null, 'cups still require an array');
  }
  for (const flags of ['daily_soft_cap', {daily_soft_cap:true}, 1]) {
    assert.equal(jobBoardScore([shift(flags)]).shiftCount, 0);
    assert.equal(jobScore([shift(flags)], options), null);
  }
  for (const flags of [Array(1), ['daily_soft_cap', ,]]) {
    assert.equal(jobBoardScore([shift(flags)]).shiftCount, 0, 'array holes are not informational flags');
    assert.equal(jobScore([shift(flags)], options), null);
  }
});
