import fs from 'node:fs';
import { AUDIO_KINDS, NPC_ROLES } from './audio_production_gate.mjs';

const root = new URL('../', import.meta.url);
const manifestFile = new URL('content/audio/manifest.json', root);
const approvalFile = new URL('content/audio/production_approval.json', root);
const catalogFile = new URL('js/audio_catalog.js', root);
const args = process.argv.slice(2);
const enable = args.includes('--enable');
const disable = args.includes('--disable');
const enableKind = args.find((arg) => arg.startsWith('--enable-kind='))?.slice('--enable-kind='.length);
const disableKind = args.find((arg) => arg.startsWith('--disable-kind='))?.slice('--disable-kind='.length);
const rolesArg = args.find((arg) => arg.startsWith('--roles='))?.slice('--roles='.length);
const enableRole = args.find((arg) => arg.startsWith('--enable-role='))?.slice('--enable-role='.length);
const disableRole = args.find((arg) => arg.startsWith('--disable-role='))?.slice('--disable-role='.length);
const approver = args.find((arg) => arg.startsWith('--approver='))?.slice('--approver='.length);
const approvedAt = args.find((arg) => arg.startsWith('--date='))?.slice('--date='.length);
const roleSwitches = [enableRole ? 1 : 0, disableRole ? 1 : 0].reduce((a,b)=>a+b,0);
const kindSwitches = [enableKind ? 1 : 0, disableKind ? 1 : 0].reduce((a,b)=>a+b,0);
if ((enable ? 1 : 0) + (disable ? 1 : 0) + kindSwitches + roleSwitches !== 1) throw new Error('Use exactly one global, category, or role switch');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const approval = JSON.parse(fs.readFileSync(approvalFile, 'utf8'));
if (enableRole || disableRole) {
  const role = enableRole || disableRole;
  if (!NPC_ROLES.includes(role)) throw new Error(`Unknown NPC role: ${role}`);
  if (!manifest.production || !approval.enabled) throw new Error('Enable global audio production before changing a role');
  const approved = new Set(approval.approvedRoles || []);
  if (!approved.has(role)) throw new Error(`NPC role is not owner-approved: ${role}`);
  const enabledRoles = new Set(manifest.enabledRoles || [...approved]);
  if (enableRole) enabledRoles.add(role); else enabledRoles.delete(role);
  manifest.enabledRoles = NPC_ROLES.filter((entry) => enabledRoles.has(entry));
} else if (enableKind || disableKind) {
  const kind = enableKind || disableKind;
  if (!AUDIO_KINDS.includes(kind)) throw new Error(`Unknown audio kind: ${kind}`);
  if (!manifest.production || !approval.enabled) throw new Error('Enable global audio production before changing a category');
  const approved = new Set(approval.approvedKinds || []);
  if (!approved.has(kind)) throw new Error(`Audio kind is not owner-approved: ${kind}`);
  const enabledKinds = new Set(manifest.enabledKinds || manifest.approvedKinds || [...approved]);
  if (enableKind) enabledKinds.add(kind); else enabledKinds.delete(kind);
  manifest.enabledKinds = AUDIO_KINDS.filter((entry) => enabledKinds.has(entry));
} else if (disable) {
  manifest.production = false;
  approval.enabled = false;
  approval.approvedRoles = [];
  approval.approvedIds = [];
  approval.approver = '';
  approval.approvedAt = '';
  manifest.enabledKinds = [];
  manifest.enabledRoles = [];
} else {
  const roles = (rolesArg || '').split(',').map((role) => role.trim()).filter(Boolean);
  if (!approver || !approvedAt) throw new Error('Enable requires --approver="..." and --date=YYYY-MM-DD');
  if (roles.length !== NPC_ROLES.length || roles.some((role) => !NPC_ROLES.includes(role)) || new Set(roles).size !== NPC_ROLES.length) {
    throw new Error(`Enable requires all NPC roles: ${NPC_ROLES.join(',')}`);
  }
  approval.enabled = true;
  approval.scope = 'roles';
  approval.approvedRoles = NPC_ROLES.slice();
  approval.approvedIds = [];
  approval.approver = approver;
  approval.approvedAt = approvedAt;
  manifest.production = true;
  manifest.enabledKinds = AUDIO_KINDS.filter((kind) => (approval.approvedKinds || AUDIO_KINDS).includes(kind));
  manifest.enabledRoles = NPC_ROLES.slice();
}
fs.writeFileSync(approvalFile, `${JSON.stringify(approval, null, 2)}\n`);
fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
// Keep the generated runtime catalog in lockstep without rerunning the offline package job.
if (fs.existsSync(catalogFile)) {
  const source = fs.readFileSync(catalogFile, 'utf8');
  const match = source.match(/export const catalog = ([\s\S]*);\s*$/);
  if (!match) throw new Error('Generated audio catalog has no catalog export');
  const catalog = JSON.parse(match[1]);
  catalog.production = manifest.production;
  catalog.enabledKinds = manifest.enabledKinds || [];
  catalog.enabledRoles = manifest.enabledRoles || [];
  fs.writeFileSync(catalogFile, `${source.slice(0, match.index)}export const catalog = ${JSON.stringify(catalog)};\n`);
}
console.log(`${disable ? 'Disabled' : 'Enabled'} audio production; manifest.production=${manifest.production}`);
