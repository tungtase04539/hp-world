import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
export const root = path.resolve(import.meta.dirname, '../..');
export const privateDir = 'C:/Users/Admin/.cloudflare';
export function credentials() { return JSON.parse(fs.readFileSync(`${privateDir}/api_token.json`, 'utf8').replace(/^\uFEFF/, '')); }
export async function api(route, method = 'GET', body) {
  const c = credentials();
  const r = await fetch(`https://api.cloudflare.com/client/v4${route}`, { method, headers: { Authorization: `Bearer ${c.apiToken}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (!r.ok || j.success === false) { const e = new Error(`Cloudflare ${method} ${route}: HTTP ${r.status}; codes ${(j.errors || []).map(x => x.code).join(',')}`); e.status = r.status; e.codes = (j.errors || []).map(x => x.code); throw e; }
  return j.result;
}
export async function zone() { const z = (await api('/zones?name=phocang.app'))[0]; if (!z || z.status !== 'active' || z.account.id !== credentials().accountId) throw new Error('Expected active phocang.app in configured account'); return z; }
// Resolve the current Admin SID without exposing any credential in argv or output.
export function privateWrite(file, data) {
  if (process.platform === 'win32') {
    const sid = execFileSync('powershell.exe', ['-NoProfile', '-Command', '[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value'], { encoding: 'utf8' }).trim();
    if (!fs.existsSync(file)) fs.closeSync(fs.openSync(file, 'wx', 0o600));
    execFileSync('icacls.exe', [file, '/inheritance:r', '/grant:r', `*${sid}:F`], { stdio: 'ignore' });
  }
  fs.writeFileSync(file, data, { mode: 0o600 });
}
export function appendEnv(key, value) {
  if (!/^[A-Z_]+$/.test(key) || /[\r\n]/.test(value)) throw new Error('Invalid env field');
  const file = path.join(root, 'server/.env');
  // Inspect only the target key; never parse, rewrite, or print other secrets.
  const exists = fs.existsSync(file) && fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => new RegExp(`^${key}=`).test(l));
  if (exists?.length) {
    if (exists.length !== 1 || exists[0] !== `${key}=${value}`) throw new Error(`Existing ${key} differs; preserved`);
    return;
  }
  fs.appendFileSync(file, `\n${key}=${value}\n`, { mode: 0o600 });
}
export function fail(e) { console.error(e.message.startsWith('Cloudflare ') ? e.message : 'Operation failed (sensitive details suppressed).'); process.exitCode = 1; }
