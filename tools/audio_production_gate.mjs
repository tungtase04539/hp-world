import fs from 'node:fs';

export const APPROVAL_FILE = 'content/audio/production_approval.json';
export const NPC_ROLES = Object.freeze(['V05', 'V06', 'V07', 'V08', 'V13', 'V14']);
export const AUDIO_KINDS = Object.freeze(['music', 'voice', 'sfx', 'ambience']);

export function approvalComplete(catalog, approval) {
  if (!approval || approval.schema !== 1 || approval.enabled !== true) return false;
  if (!approval.approver || !approval.approvedAt) return false;
  const entries = catalog.entries || [];
  const voiceEntries = entries.filter((entry) => entry.kind === 'voice');
  const roles = new Set(approval.approvedRoles || []);
  const ids = new Set(approval.approvedIds || []);
  const voiceOk = approval.scope === 'all' ? voiceEntries.length > 0
    : approval.scope === 'roles' ? voiceEntries.length > 0 && voiceEntries.every((entry) => roles.has(entry.role))
    : approval.scope === 'ids' ? voiceEntries.length > 0 && voiceEntries.every((entry) => ids.has(entry.id)) : false;
  if (!voiceOk) return false;
  const approvedKinds = new Set(approval.approvedKinds || []);
  return AUDIO_KINDS.every((kind) => !entries.some((entry) => entry.kind === kind) || approvedKinds.has(kind));
}

export function approvedKinds(approval, catalog) {
  if (!approvalComplete(catalog, approval)) return new Set();
  return new Set(approval.approvedKinds || []);
}

export function enabledKinds(catalog, approval) {
  if (!approvalComplete(catalog, approval) || catalog.production !== true) return new Set();
  const approved = new Set(approval.approvedKinds || []);
  const enabled = new Set(catalog.enabledKinds || catalog.approvedKinds || [...approved]);
  for (const kind of enabled) if (!AUDIO_KINDS.includes(kind) || !approved.has(kind)) throw new Error(`Audio enabledKinds contains unapproved kind: ${kind}`);
  return enabled;
}

export function enabledRoles(catalog, approval) {
  if (!approvalComplete(catalog, approval) || catalog.production !== true) return new Set();
  const approved = new Set(approval.approvedRoles || []);
  const enabled = new Set(catalog.enabledRoles || [...approved]);
  for (const role of enabled) {
    if (!NPC_ROLES.includes(role) || !approved.has(role)) throw new Error(`Audio enabledRoles contains unapproved role: ${role}`);
  }
  return enabled;
}

export function assertProductionState(catalog, approval) {
  if (catalog.production === true && !approvalComplete(catalog, approval)) {
    throw new Error('Audio production=true requires complete owner approval in content/audio/production_approval.json');
  }
  if (catalog.production !== true && approval?.enabled === true && approvalComplete(catalog, approval)) {
    throw new Error('Owner approval is complete but manifest production is still false; enable both atomically');
  }
  if (catalog.production === true) enabledKinds(catalog, approval);
  if (catalog.production === true) enabledRoles(catalog, approval);
  return true;
}

export function readApproval(root = new URL('../', import.meta.url)) {
  const file = new URL(APPROVAL_FILE, root);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
