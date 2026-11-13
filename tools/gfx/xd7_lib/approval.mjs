import assert from 'node:assert/strict';
import {canonical, hash} from './common.mjs';

const RECORD_KEYS = ['approvedAt', 'approvedBy', 'decision', 'mapPath', 'mapSha256', 'sourceSha256'];
const exactKeys = (value, keys) => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'XD7 approval must be an object');
  assert.deepEqual(Object.keys(value).sort(), keys.slice().sort(), 'XD7 approval keys');
};
const text = value => assert.ok(typeof value === 'string' && value.trim().length > 0, 'XD7 approval text');
const date = value => assert.ok(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value), 'XD7 approval date');
const sha = value => assert.ok(typeof value === 'string' && /^[0-9a-f]{64}$/.test(value), 'XD7 approval sha256');

export function unstamp(payload) {
  const {approval, ...proposal} = payload;
  return {...proposal, approved: false};
}

function checkRecord(payload) {
  const record = payload.approval;
  exactKeys(record, RECORD_KEYS);
  date(record.approvedAt);
  for (const key of ['approvedBy', 'decision', 'mapPath']) text(record[key]);
  sha(record.mapSha256);
  sha(record.sourceSha256);
  assert.equal(hash(canonical(unstamp(payload))), record.sourceSha256, 'XD7 source sha256 differs from approved proposal');
  const {sourceSha256, ...shared} = record;
  return shared;
}

export function stamp(payload, approval, name) {
  exactKeys(approval, ['schema', 'approved', 'approvedAt', 'approvedBy', 'decision', 'map', 'payloads']);
  assert.equal(approval.schema, 'hp.xd7.approval/1');
  assert.equal(approval.approved, true);
  exactKeys(approval.map, ['path', 'sha256']);
  exactKeys(approval.payloads, ['district_mix', 'placement']);
  assert.ok(name === 'district_mix' || name === 'placement', 'XD7 payload name');
  for (const source of Object.values(approval.payloads)) sha(source);
  const proposal = unstamp(payload);
  assert.equal(hash(canonical(proposal)), approval.payloads[name], `XD7 ${name} source sha256 differs from approved proposal`);
  const stamped = {...proposal, approved: true, approval: {
    approvedAt: approval.approvedAt,
    approvedBy: approval.approvedBy,
    decision: approval.decision,
    mapPath: approval.map.path,
    mapSha256: approval.map.sha256,
    sourceSha256: approval.payloads[name],
  }};
  checkRecord(stamped);
  return stamped;
}

export function checkApproval(mix, placement) {
  assert.equal(typeof mix.approved, 'boolean', 'XD7 district mix approval must be boolean');
  assert.equal(typeof placement.approved, 'boolean', 'XD7 placement approval must be boolean');
  assert.equal(mix.approved, placement.approved, 'XD7 payload approval mismatch');
  if (!mix.approved) {
    for (const payload of [mix, placement]) assert.equal(Object.hasOwn(payload, 'approval'), false, 'XD7 unapproved proposal must not carry approval');
    return false;
  }
  assert.deepEqual(checkRecord(mix), checkRecord(placement), 'XD7 owner approval records differ');
  return true;
}
