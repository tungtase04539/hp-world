import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { approvalComplete, assertProductionState, enabledRoles } from '../tools/audio_production_gate.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../content/audio/manifest.json', import.meta.url), 'utf8'));
const approval = JSON.parse(fs.readFileSync(new URL('../content/audio/production_approval.json', import.meta.url), 'utf8'));

// 27/10/2026: chủ dự án nghe 6 giọng và duyệt "Cứ bật full đi" ⇒ production chỉ hợp lệ khi đủ duyệt (người + ngày + đủ 6 vai).
test('NPC audio production state matches complete owner approval', () => {
  assert.equal(manifest.production, approvalComplete(manifest, approval));
  if (manifest.production) assert.equal(approval.enabled, true);
  assert.doesNotThrow(() => assertProductionState(manifest, approval));
});

test('partial role approval cannot enable the global production manifest', () => {
  const partial = { ...approval, enabled: true, scope: 'roles', approvedRoles: ['V05'], approver: 'owner', approvedAt: '2026-10-27' };
  assert.equal(approvalComplete(manifest, partial), false);
  assert.throws(() => assertProductionState({ ...manifest, production: true }, partial), /complete owner approval/);
});

test('all role approval is accepted only with approver and date', () => {
  const full = { ...approval, enabled: true, scope: 'roles', approvedRoles: ['V05', 'V06', 'V07', 'V08', 'V13', 'V14'], approver: 'owner', approvedAt: '2026-10-27' };
  assert.equal(approvalComplete(manifest, full), true);
  assert.doesNotThrow(() => assertProductionState({ ...manifest, production: true }, full));
});
test('enabled roles may be a reviewed subset of approved roles', () => {
  const subset = { ...manifest, enabledRoles: ['V05','V06','V07','V08'] };
  assert.deepEqual([...enabledRoles(subset, approval)], ['V05','V06','V07','V08']);
  assert.throws(() => enabledRoles({ ...manifest, enabledRoles: ['V13','V99'] }, approval), /unapproved role/);
});
