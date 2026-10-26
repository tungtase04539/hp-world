import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { approvalComplete, assertProductionState } from '../tools/audio_production_gate.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../content/audio/manifest.json', import.meta.url), 'utf8'));
const approval = JSON.parse(fs.readFileSync(new URL('../content/audio/production_approval.json', import.meta.url), 'utf8'));

test('NPC audio remains disabled until owner approval is complete', () => {
  assert.equal(manifest.production, false);
  assert.equal(approval.enabled, false);
  assert.equal(approvalComplete(manifest, approval), false);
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
