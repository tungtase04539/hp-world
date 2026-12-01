import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/;
export const SHA_RE = /^[a-f0-9]{40}$/;
export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export const readJSON = file => JSON.parse(fs.readFileSync(file, 'utf8'));
export const alive = pid => { if (!Number.isInteger(pid) || pid < 1) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export function atomicJSON(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}
export function validId(id) { if (!ID_RE.test(id) || id.includes('..')) throw new Error('Invalid job ID'); return id; }
export function relativeFile(name) {
  if (typeof name !== 'string' || !name || name.length > 400 || name.includes('\\') || name.includes(':') || name.startsWith('/') || name.includes('\0') || name.split('/').some(s => !s || s === '.' || s === '..'))
    throw new Error('Unsafe relative path');
  if (/(^|\/)(\.git|\.ssh|\.keys|\.anthropic|\.claude[^/]*|\.codex[^/]*|\.env[^/]*|server\/data)(\/|$)|(^|\/)[^/]*(?:id_ed25519|id_rsa|console_key|credentials|auth\.json)[^/]*$/i.test(name))
    throw new Error('Credential/private path refused');
  return name;
}
// Reject links in EVERY component, including an existing output directory.
export function safePath(root, relative, { missing = false } = {}) {
  relativeFile(relative);
  const base = path.resolve(root), target = path.resolve(base, ...relative.split('/'));
  if (!target.startsWith(base + path.sep)) throw new Error('Path escaped root');
  let current = path.parse(base).root;
  for (const part of path.relative(current, target).split(path.sep)) {
    current = path.join(current, part);
    try { if (fs.lstatSync(current).isSymbolicLink()) throw new Error('Symlink/junction refused'); }
    catch (e) { if (!(missing && e.code === 'ENOENT')) throw e; }
  }
  return target;
}
export function plainFile(file) {
  const st = fs.lstatSync(file);
  if (!st.isFile() || st.isSymbolicLink()) throw new Error('Only ordinary files are accepted');
  return st;
}
export function validateRequest(request) {
  validId(request.id);
  if (!SHA_RE.test(request.baseSha) || !/^[a-f0-9]{64}$/.test(request.specSha)) throw new Error('Invalid pinned base/spec digest');
  if (!Number.isInteger(request.timeoutMin) || request.timeoutMin < 1 || request.timeoutMin > 1440) throw new Error('TIMEOUT must be 1..1440 minutes');
  if (![0, 1].includes(request.gpu) || ![0, 1].includes(request.keepAudit)) throw new Error('Invalid GPU/KEEP_AUDIT');
  if (!/^[a-z0-9][a-z0-9.-]+$/.test(request.model)) throw new Error('Use a direct account model, without provider syntax');
  for (const a of request.attachments || []) relativeFile(a);
  return request;
}
export function parseHostJob(text) {
  const result = {};
  const known = new Set(['ID','BASE','TIMEOUT','NEED_MB','GPU','AFTER','KEEP_AUDIT','MODEL','CODEX','REQUIRES','MAC_ATTACH']);
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([A-Z_]+)=(?:'([^']*)'|"([^"$`\\]*)"|([^\s'"$`\\;|&<>()]*))(?:\s+#.*)?$/);
    if (!m || !known.has(m[1])) throw new Error(`Unsupported .job assignment: ${line.slice(0, 80)}`);
    result[m[1]] = m[2] ?? m[3] ?? m[4]; // Last assignment wins, like hostq's source.
  }
  validId(result.ID);
  if (!result.BASE || result.BASE.startsWith('-') || /[\s~^:{}\\]/.test(result.BASE)) throw new Error('Invalid BASE');
  for (const key of ['TIMEOUT','NEED_MB']) if (!/^\d+$/.test(result[key] || '')) throw new Error(`Missing/invalid ${key}`);
  for (const key of ['GPU','KEEP_AUDIT']) if (result[key] !== undefined && !/^[01]$/.test(result[key])) throw new Error(`Invalid ${key}`);
  return result;
}
export const isMacJob = job => job.CODEX === 'mac' || /(^|[, ])(blender|safari|webkit|gpu)([, ]|$)/i.test(job.REQUIRES || '');
export const needsGpu = job => job.GPU === '1' || /(^|[, ])(blender|safari|webkit|gpu)([, ]|$)/i.test(job.REQUIRES || '');
export function reportStatus(text) {
  const last = String(text).trimEnd().split(/\r?\n/).at(-1) || '';
  if (!/^STATUS: (GO|NO-GO: .+)$/.test(last)) throw new Error('Report must end with STATUS: GO or STATUS: NO-GO: <reason>');
  return last;
}
export function rewriteTask(text, request, remote) {
  const replace = (from, to) => { text = text.split(from).join(to); text = text.split(from.replaceAll('/', '\\')).join(to); };
  for (const rel of [...(request.attachments || [])].sort((a,b) => b.length - a.length))
    replace(`${request.laptopWork}/${rel}`, `${remote.inputs}/${rel}`);
  replace(`${request.laptopWork}/phaseD/jobs/wt/${request.id}`, remote.cwd);
  replace(`${request.laptopWork}/jobs-out/${request.id}`, remote.out);
  replace(request.laptopWork, remote.work);
  replace(request.laptopRepo, remote.cwd);
  return text;
}
