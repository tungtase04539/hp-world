import { HPW_LOCAL_MAC, HPW_CODEX_X20, HPW_CODEX_CX } from './env.mjs';
// Shared routing facts. Importing this module performs no IO or process actions.
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_CAPACITY = Object.freeze({version: 1, vps1: {slots: 5, budgetMB: 29696}, vps2: {slots: 18, budgetMB: 113664}, laptop: {slots: 2}, host: {slots: 4, overflowSlots: 3}, mac: {slots: 1}});
export function capacity(pd, env = process.env) {
  let cfg = DEFAULT_CAPACITY;
  const file = path.join(pd, 'lanes_capacity.json');
  if (fs.existsSync(file)) {
    cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const lane of ['vps1', 'vps2', 'laptop', 'host', 'mac']) {
      if (!Number.isSafeInteger(cfg[lane]?.slots) || cfg[lane].slots < 1) throw new Error(`Invalid capacity: ${lane}`);
    }
    if (cfg.version !== 1 || cfg.mac.slots !== 1) throw new Error('Invalid capacity version/Mac limit');
    for (const lane of ['vps1', 'vps2']) if (!Number.isSafeInteger(cfg[lane].budgetMB) || cfg[lane].budgetMB < 1) throw new Error(`Invalid RAM budget: ${lane}`);
    if (!Number.isSafeInteger(cfg.host.overflowSlots) || cfg.host.overflowSlots < 1) throw new Error('Invalid overflow capacity');
  }
  cfg = structuredClone(cfg);
  for (const [key, lane, field] of [['MAX_JOBS','host','slots'], ['HOST_CX','host','overflowSlots'], ['MAX_LAPTOP','laptop','slots']]) {
    if (env[key] !== undefined) {
      if (!/^[1-9]\d*$/.test(env[key])) throw new Error(`Invalid ${key}`);
      cfg[lane][field] = Number(env[key]);
    }
  }
  return cfg;
}
export const macEnabled = pd => HPW_LOCAL_MAC !== '1' && fs.existsSync(path.join(pd, 'mac.enabled'));
export function metadata(text) {
  const result = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(CODEX|REQUIRES|GPU|ID)=(?:'([^']*)'|"([^"$`\\]*)"|([^\s#]*))(?:\s*(?:#.*)?)$/);
    if (m) result[m[1]] = m[2] ?? m[3] ?? m[4];
  }
  return result;
}
export const macOnly = text => {
  const j = typeof text === 'string' ? metadata(text) : text;
  return j.CODEX === 'mac' || /(^|[,\s])(blender|gpu|safari|webkit)(?=[,\s]|$)/i.test(j.REQUIRES || '');
};
export const localJob = (text, enabled) => !(enabled && macOnly(text));
export function hostLoad(files, read, enabled) {
  return files.filter(f => /\.(job|running)$/.test(f) && localJob(read(f), enabled) && (f.endsWith('.running') || (!/^AFTER='\^DEPS_OK/m.test(read(f)) && !/^CODEX=x20/m.test(read(f))))).length;
}
export const localLane = (text, enabled) => !localJob(text, enabled) ? 'mac' : metadata(text).CODEX === 'x20' ? 'x20' : '9Router';
export function essentialDaemons(enabled) {
  const names = ['vpssync.sh','vpssync2.sh','hostq.sh','overflow.mjs','fillq.mjs','depsd.mjs','advwatch.mjs','x20_pace.mjs','specq.mjs','q9watch.mjs','stallwatch.mjs','dailyretro.mjs','twinpick.mjs','approach_ok.sh','balwatch.sh','lowcredit.mjs','noibo_ci.mjs','gpusmoke.mjs','twinauto.mjs', ...(enabled ? ['macq.mjs'] : [])];
  return HPW_LOCAL_MAC === '1' ? names.filter(name => (name !== 'x20_pace.mjs' || fs.existsSync(HPW_CODEX_X20)) && (name !== 'q9watch.mjs' || fs.existsSync(HPW_CODEX_CX))) : names;
}
export function checkMac(pd, exec, bad, exists = fs.existsSync) {
  if (HPW_LOCAL_MAC === '1') return;
  if (!exists(path.join(pd, 'mac.enabled'))) return;
  const kit = path.resolve(pd, '..', 'mac-kit');
  if (!exists(path.join(kit, 'macq.config.json'))) { bad.push('mac: missing macq.config.json'); return; }
  try {
    const out = exec(process.execPath, [path.join(kit, 'macq.mjs'), 'selfcheck', '--config', path.join(kit, 'macq.config.json')], {encoding:'utf8', windowsHide:true, timeout:120000});
    const result = JSON.parse(out.trim().split(/\r?\n/).at(-1));
    if (typeof result.ok !== 'boolean' || !Array.isArray(result.issues)) throw new Error('invalid selfcheck response');
    if (!result.ok) bad.push(...result.issues.map(s => `mac: ${s}`));
  } catch (e) { bad.push(`mac: selfcheck failed (${String(e.message).slice(0,180)})`); }
}
