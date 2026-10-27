import fs from 'node:fs';
import { NPC_ROLES } from './audio_production_gate.mjs';

const root = new URL('../', import.meta.url);
const manifestFile = new URL('content/audio/manifest.json', root);
const approvalFile = new URL('content/audio/production_approval.json', root);
const catalogFile = new URL('js/audio_catalog.js', root);
const args = process.argv.slice(2);
const enable = args.includes('--enable');
const disable = args.includes('--disable');
const rolesArg = args.find((arg) => arg.startsWith('--roles='))?.slice('--roles='.length);
const approver = args.find((arg) => arg.startsWith('--approver='))?.slice('--approver='.length);
const approvedAt = args.find((arg) => arg.startsWith('--date='))?.slice('--date='.length);
if ((enable ? 1 : 0) + (disable ? 1 : 0) !== 1) throw new Error('Use exactly one of --enable or --disable');
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const approval = JSON.parse(fs.readFileSync(approvalFile, 'utf8'));
if (disable) {
  manifest.production = false;
  approval.enabled = false;
  approval.approvedRoles = [];
  approval.approvedIds = [];
  approval.approver = '';
  approval.approvedAt = '';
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
}
fs.writeFileSync(approvalFile, `${JSON.stringify(approval, null, 2)}\n`);
fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
// Keep the generated runtime catalog in lockstep without rerunning the offline package job.
if (fs.existsSync(catalogFile)) {
  const source = fs.readFileSync(catalogFile, 'utf8');
  const updated = source.replace(/("production":)(true|false)/, `$1${manifest.production}`);
  if (updated === source) throw new Error('Generated audio catalog has no production field');
  fs.writeFileSync(catalogFile, updated);
}
console.log(`${disable ? 'Disabled' : 'Enabled'} audio production; manifest.production=${manifest.production}`);
