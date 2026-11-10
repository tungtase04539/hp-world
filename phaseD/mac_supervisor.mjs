import { HPW_LOCAL_MAC } from './env.mjs';
// Called by stallwatch; the mac.enabled gate is checked BEFORE any side effect.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {macEnabled} from './ops2_lane.mjs';

export function superviseMac(pd, commandLines, start = spawn) {
  if (HPW_LOCAL_MAC === '1') return {disabled: true};
  if (!macEnabled(pd)) return {started:false, disabled:true};
  if (commandLines === null) return {started:false, issue:'mac: process inventory unavailable'};
  if (/macq\.mjs["']?\s+loop\b/.test(commandLines)) return {started:false};
  const kit = path.resolve(pd,'..','mac-kit');
  if (!fs.existsSync(path.join(kit,'macq.config.json'))) return {started:false, issue:'mac: missing macq.config.json'};
  const child = start('bash', [path.join(kit,'macq.sh')], {cwd:kit, detached:true, stdio:'ignore', windowsHide:true});
  child.on('error', () => {}); child.unref();
  return {started:true}; // macq's own lock fences concurrent watchdogs; loop exits within 24h.
}
