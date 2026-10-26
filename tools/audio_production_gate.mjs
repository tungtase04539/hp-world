import fs from 'node:fs';

export const APPROVAL_FILE = 'content/audio/production_approval.json';
export const NPC_ROLES = Object.freeze(['V05', 'V06', 'V07', 'V08', 'V13', 'V14']);

export function approvalComplete(catalog, approval) {
  if (!approval || approval.schema !== 1 || approval.enabled !== true) return false;
  if (!approval.approver || !approval.approvedAt) return false;
  const voiceEntries = (catalog.entries || []).filter((entry) => entry.kind === 'voice');
  const roles = new Set(approval.approvedRoles || []);
  const ids = new Set(approval.approvedIds || []);
  if (approval.scope === 'all') return voiceEntries.length > 0;
  if (approval.scope === 'roles') return voiceEntries.length > 0 && voiceEntries.every((entry) => roles.has(entry.role));
  if (approval.scope === 'ids') return voiceEntries.length > 0 && voiceEntries.every((entry) => ids.has(entry.id));
  return false;
}

export function assertProductionState(catalog, approval) {
  if (catalog.production === true && !approvalComplete(catalog, approval)) {
    throw new Error('Audio production=true requires complete owner approval in content/audio/production_approval.json');
  }
  if (catalog.production !== true && approval?.enabled === true && approvalComplete(catalog, approval)) {
    throw new Error('Owner approval is complete but manifest production is still false; enable both atomically');
  }
  return true;
}

export function readApproval(root = new URL('../', import.meta.url)) {
  const file = new URL(APPROVAL_FILE, root);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
