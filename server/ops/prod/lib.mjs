// OPS1 has no deploy/start capability. All subprocesses cross this boundary.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { AsyncLocalStorage } from 'node:async_hooks';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { checkBackupLocation } from '../../scripts/backup-location.mjs';
import { appendOpsEvent, opsEvent } from '../../src/ops-journal.js';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const VERSION = 'OPS1/1';
export const SET_RE = /^\d{8}T\d{9}Z$/;
export const TAG_RE = /^hpworld-game:rollback-known-good-[a-f0-9]{12}$/;
const operationContext = new AsyncLocalStorage();
export const NAME_RE = /^hp-ops1-[a-z0-9-]+$/;
const absolute = p => typeof p === 'string' && (path.isAbsolute(p) || path.win32.isAbsolute(p));
export const stamp = (now = Date.now()) => new Date(now).toISOString().replace(/[-:.]/g, '');
export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (e.code === 'ENOENT' && arguments.length > 1) return fallback; throw new Error('Invalid or unreadable JSON file'); } }
export function atomicJson(file, value, { bom = false } = {}) {
 fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
 const tmp = file + '.' + crypto.randomUUID() + '.tmp';
 const fd = fs.openSync(tmp, 'wx', 0o600);
 try { fs.writeFileSync(fd, (bom ? '\uFEFF' : '') + JSON.stringify(value, null, 2) + '\n'); fs.fsyncSync(fd); }
 finally { fs.closeSync(fd); }
 try { fs.renameSync(tmp, file); } finally { fs.rmSync(tmp, { force: true }); }
 // Windows does not support fsync on directory handles.
 if (process.platform !== 'win32') { const d = fs.openSync(path.dirname(file), 'r'); try { fs.fsyncSync(d); } finally { fs.closeSync(d); } }
}
export function journal(c, kind, now = Date.now()) { appendOpsEvent(c.journal, opsEvent(kind, { at: now })); }
export function operationLocked(c, open = fs.openSync) {
 try { const fd = open(c.operationLock, 'r+'); fs.closeSync(fd); return false; }
 catch (e) { if (e.code === 'ENOENT') return false; if (['EBUSY','EPERM','EACCES'].includes(e.code)) return true; throw new Error('Cannot check operation lock'); }
}
export async function withOperation(c, name, fn, { dryRun = false, locked = operationLocked, lockKey = 'ops1' } = {}) {
 if (locked(c)) { if (!dryRun) { atomicJson(path.join(c.stateDir, name + '-attempt.json'), { at: new Date().toISOString(), state: 'skipped_operation_lock' }); journal(c, 'ops'); } return { state: 'skipped_operation_lock' }; }
 if (dryRun) return operationContext.run({c,locked},fn);
 if(!/^[a-z0-9-]+$/.test(lockKey))throw new Error('Invalid operation lock name');
 fs.mkdirSync(c.stateDir, { recursive: true, mode: 0o700 });
 const lock = path.join(c.stateDir, lockKey + '-exclusive.lock');
 let fd;
 try { fd = fs.openSync(lock, 'wx', 0o600); } catch (e) { if (e.code === 'EEXIST') return { state: 'skipped_ops1_lock' }; throw e; }
 try { fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() })); fs.fsyncSync(fd); return await operationContext.run({c,locked},fn); }
 finally { fs.closeSync(fd); fs.rmSync(lock, { force: true }); }
}
const pathKeys = ['prodRoot','repo','opsExport','nodePath','stagingDir','scratchDir','stateDir','releaseState','operationLock','serving','journal','dbUrlFile','keyFile','caFile','storageConfigFile','storageKeyFile','healthUrlFile','pgBinDir'];
const allowedKeys = new Set(['version','targets','keep','loopSeconds','cooldownSeconds','hourlyCap',...pathKeys]);
export function loadConfig(file, { fixture = false } = {}) {
 const full = path.resolve(file);
 if (!fixture && !path.relative(ROOT, full).startsWith('..') && !path.isAbsolute(path.relative(ROOT, full))) throw new Error('Config must be outside the repository');
 const c = readJson(full);
 const inspectValues=value=>{if(typeof value==='string'&&(/:\/\/|\beyJ[A-Za-z0-9_-]+\.|-----BEGIN|(?:password|token|secret)\s*=/i.test(value)))throw new Error('Inline credential-like values forbidden');if(value&&typeof value==='object')for(const v of Object.values(value))inspectValues(v);};inspectValues(c);
 for (const k of Object.keys(c)) if (!allowedKeys.has(k)) throw new Error('Unknown config field; use secret file paths only');
 if (c.version !== 1 || !Array.isArray(c.targets)) throw new Error('Config version/targets invalid');
 for (const k of pathKeys) {
  if (k === 'pgBinDir' && c[k] == null) continue;
  if (typeof c[k] !== 'string' || /[\r\n\0]/.test(c[k]) || /:\/\/|\beyJ[A-Za-z0-9_-]+\.|-----BEGIN|(?:password|token|secret)=/i.test(c[k])) throw new Error('Config requires file paths; inline secrets forbidden');
  if (fixture && !absolute(c[k])) c[k] = path.resolve(path.dirname(full), c[k]);
  if (!absolute(c[k])) throw new Error('Config paths must be absolute');
 }
 if(!fixture){const relative=path.relative(c.repo,full);if(relative===''||relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw new Error('Config must be outside the repository');}
 c.keep ??= 14; c.loopSeconds ??= 60; c.cooldownSeconds ??= 1800; c.hourlyCap ??= 4;
 for (const [k,min,max] of [['keep',1,365],['loopSeconds',10,600],['cooldownSeconds',1,86400],['hourlyCap',1,60]]) if (!Number.isInteger(c[k]) || c[k]<min || c[k]>max) throw new Error('Invalid numeric config limit');
 const ids = new Set();
 for (const t of c.targets) {
  if (!/^[a-z][a-z0-9-]{0,31}$/.test(t.id) || ids.has(t.id)) throw new Error('Invalid or duplicate target id'); ids.add(t.id);
  if (!['dir','ssh'].includes(t.kind)) throw new Error('Invalid target kind');
  const keys = t.kind === 'dir' ? ['id','kind','path','offMachine'] : ['id','kind','host','user','port','keyPath','knownHostsFile','path'];
  if (Object.keys(t).some(k => !keys.includes(k))) throw new Error('Unknown target field');
  if (t.kind === 'dir') {
   if (fixture && !absolute(t.path)) t.path = path.resolve(path.dirname(full), t.path);
   if (!absolute(t.path) || /[\r\n\0]/.test(t.path) || (t.offMachine != null && t.offMachine !== 'onedrive')) throw new Error('Invalid directory target');
  } else {
   if (!/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(t.host) || !/^[a-z_][a-z0-9_-]*$/i.test(t.user) || !Number.isInteger(t.port) || t.port < 1 || t.port > 65535 || !/^\/[A-Za-z0-9_./-]+$/.test(t.path) || t.path.split('/').includes('..') || t.path === '/') throw new Error('Invalid SSH target');
   for (const k of ['keyPath','knownHostsFile']) { if (fixture && !absolute(t[k])) t[k] = path.resolve(path.dirname(full),t[k]); if (!absolute(t[k]) || /[\r\n\0]/.test(t[k])) throw new Error('SSH requires key and known-hosts file paths'); }
  }
 }
 return c;
}
function volume(p) {
 if (/^[A-Za-z]:[\\/]/.test(p)) return p.slice(0,2).toLowerCase();
 let q = path.resolve(p); while (!fs.existsSync(q)) q = path.dirname(q);
 return fs.statSync(q).dev;
}
export function validateLocations(c) {
 const secrets=[c.keyFile,c.dbUrlFile,c.storageKeyFile,c.storageConfigFile,...c.targets.filter(t=>t.kind==='ssh').map(t=>t.keyPath)];
 for(const destination of [c.stagingDir,c.scratchDir,...c.targets.filter(t=>t.kind==='dir').map(t=>t.path)])for(const secret of secrets)checkBackupLocation(secret,destination);
 for(const dir of [c.stagingDir,c.scratchDir])if(path.resolve(dir)===path.resolve(c.prodRoot)||path.resolve(dir)===path.resolve(c.stateDir))throw new Error('Dedicated staging and scratch directories required');
 for (const t of c.targets) {
  if (t.kind === 'dir') {
   checkBackupLocation(c.keyFile,t.path);
   if (volume(t.path) === volume(c.prodRoot) && t.offMachine !== 'onedrive') throw new Error('Target shares production volume; OneDrive sync declaration required');
  } else if (t.path.includes('.ssh') || t.path === '/tmp') throw new Error('Use a dedicated remote ciphertext directory');
 }
 if (!c.targets.length) throw new Error('No off-machine target configured');
}
const never = /phocang-prod|supabase_(?:studio|pg_meta|rest|kong|db)_bot-ai-demo|gosu-testdb|hp-box-/i;
export function assertSafeDocker(args, { cleanupName } = {}) {
 if (!Array.isArray(args) || args.some(a => typeof a !== 'string' || /[\0\r\n]/.test(a))) throw new Error('Unsafe Docker argv');
 const [verb,sub] = args;
 const read = ['ps','inspect','version','port'].includes(verb) || verb === 'logs' && args.includes('--tail') || verb === 'image' && ['ls','inspect'].includes(sub);
 if (read) {
  if (args.some(a => ['prune','--volumes','--privileged'].includes(a))) throw new Error('Unsafe Docker read');
  return args;
 }
 if (args.some(a => never.test(a))) throw new Error('Docker mutation references protected resource');
 if (args.some(a => ['prune','system','volume','network','down','--volumes'].includes(a))) throw new Error('Forbidden Docker operation');
 if (verb === 'save') { if (args.length !== 2 || !TAG_RE.test(sub)) throw new Error('Only OPS1 rollback tags can be saved'); return args; }
 if (verb === 'tag' || verb === 'image' && sub === 'tag') {
  const v = verb === 'image' ? args.slice(2) : args.slice(1);
  if (v.length !== 2 || !/^(?:sha256:)?[a-f0-9]{12,64}$/.test(v[0]) || !TAG_RE.test(v[1])) throw new Error('Unsafe rollback tag'); return args;
 }
 // Loading a tar can replace arbitrary tags; use the documented SHA-checked recovery, not unattended load.
 if (verb === 'load') throw new Error('Unattended docker load forbidden: archive tags require offline inspection');
 if (['rm','stop'].includes(verb)) {
  const names = args.slice(1).filter(a => !a.startsWith('-'));
  if (names.length !== 1 || !NAME_RE.test(names[0]) || args.slice(1).some(a => a.startsWith('-') && !['-f','-v'].includes(a))) throw new Error('Unsafe container mutation');
  if (args.includes('-v') && !(verb === 'rm' && cleanupName === names[0])) throw new Error('Volume removal only for label-checked OPS1 drill cleanup');
  return args;
 }
 if (verb !== 'run') throw new Error('Docker verb is not allowed');
 let name, image, i=1;
 const bool = new Set(['--rm','-i','-d','--read-only']);
 const valued = new Set(['--name','--label','--pull','-p','--publish','--memory','--cpus','-e','--network','--entrypoint','--mount','--tmpfs']);
 for (; i<args.length; i++) {
  const a = args[i]; if (!a.startsWith('-')) { image=a; i++; break; }
  if (bool.has(a)) continue;
  if (!valued.has(a) || i+1>=args.length) throw new Error('Unsafe Docker run flag');
  const v=args[++i];
  if (a==='--name') { if (name) throw new Error('Duplicate Docker name'); name=v; }
  if (['-p','--publish'].includes(a) && (!/^127\.0\.0\.1::[1-9][0-9]{0,4}$/.test(v)||Number(v.split('::')[1])>65535)) throw new Error('Publish requires loopback ephemeral port');
  if (a==='--memory'&&v!=='512m'||a==='--cpus'&&v!=='1')throw new Error('Drill resources must be bounded to 512m and one CPU');
  if (a==='--pull' && v!=='never') throw new Error('Pull forbidden');
  if (a==='--network' && !['none','host'].includes(v)) throw new Error('Unsafe Docker network');
  if (a==='--entrypoint' && v!=='node') throw new Error('Unsafe entrypoint');
  if (a==='--label' && v!=='hp.ops1=drill' && v!=='hp.ops1=client' && v!=='hp.ops1=verify') throw new Error('Unsafe label');
  if (a==='--tmpfs' && v!=='/var/lib/postgresql/data:rw,noexec,nosuid,size=384m') throw new Error('Only memory-backed drill PGDATA allowed');
  if (a==='--mount' && !/^type=bind,source=[^,]+,target=\/ca\.crt,readonly$/.test(v)) throw new Error('Only a read-only CA mount allowed');
  if (a==='-e' && !['PGPASSWORD','PGSSLMODE=verify-full','PGSSLROOTCERT=/ca.crt','POSTGRES_HOST_AUTH_METHOD=trust'].includes(v)) throw new Error('Unsafe Docker environment');
 }
 if (!NAME_RE.test(name || '') || args[args.indexOf('--pull')+1] !== 'never') throw new Error('OPS1 name and --pull never required');
 if (image !== 'postgres:17' && !TAG_RE.test(image || '')) throw new Error('Unapproved Docker image');
 if (image === 'postgres:17' && args.length > i && !['pg_dump','pg_restore','pg_isready'].includes(args[i])) throw new Error('Unapproved PostgreSQL command');
 if(image==='postgres:17'&&i===args.length){
  if(!args.includes('-d')||args.includes('--network')||!args.includes('--tmpfs')||!args.includes('-p')&&!args.includes('--publish')||!args.includes('--memory')||!args.includes('--cpus'))throw new Error('Database container requires bounded memory, tmpfs and explicit loopback publishing');
 }
 if(image==='postgres:17'&&args[i]==='pg_restore'){
  const tail=args.slice(i+1),h=tail.indexOf('-h');
  if(h>=0&&!['127.0.0.1','localhost','host.docker.internal'].includes(tail[h+1]))throw new Error('Restore client can only use local drill');
  if(tail.some(a=>/^-h.+|^-d.+/.test(a)||/^--(?:host|dbname|use-list)(?:=|$)/.test(a)||/^(?:postgres|postgresql):/.test(a)||/\b(?:host|port|user|password)=/.test(a)))throw new Error('Restore connection override forbidden');
 }
 if (TAG_RE.test(image || '') && (!args.includes('--read-only') || args[args.indexOf('--network')+1] !== 'none' || args[args.indexOf('--entrypoint')+1] !== 'node')) throw new Error('Rollback inspection must be isolated');
 return args;
}
export function createRunner({ dryRun = false, fake, print = line => console.log(line) } = {}) {
 const records=[];
 const run=async (cmd,args=[],opts={}) => {
  assertOperationAvailable();
  if (path.win32.basename(cmd).replace(/\.exe$/i,'').toLowerCase() === 'docker') assertSafeDocker(args,opts);
  const shown=args.map((a,i)=>opts.secretArgs?.includes(i)?'<secret-file-value>':a);
  records.push({cmd,args:shown}); print(JSON.stringify({cmd,args:shown,...(opts.gzipFile?{gzipFile:opts.gzipFile}:{}),...(opts.stdin?{stdin:'<memory-only>'}:{})}));
  if (dryRun) return {stdout:'',code:0};
  if (fake) return fake(cmd,args,opts);
  return new Promise((resolve,reject)=>{
   const child=spawn(cmd,args,{shell:false,windowsHide:true,env:opts.env||process.env,cwd:opts.cwd,stdio:['pipe','pipe','pipe']});
   let stdout=[], bytes=0, failed=false;
   const fail=()=>{if (!failed) { failed=true; child.kill(); child.stdout.destroy(); child.stdin.destroy(); reject(new Error('Command failed (output suppressed)')); }};
   const timer=setTimeout(fail,opts.timeoutMs||300000); timer.unref();
   child.on('error',fail); child.stderr.resume(); child.stdin.on('error',()=>{});
   let output=Promise.resolve();
   if (opts.gzipFile) output=pipeline(child.stdout,createGzip(),fs.createWriteStream(opts.gzipFile,{flags:'wx',mode:0o600}));
   else if (opts.output) output=pipeline(child.stdout,opts.output);
   else child.stdout.on('data',b=>{bytes+=b.length; if(bytes>(opts.maxBytes||64*1024*1024)) fail(); else stdout.push(b);});
   output.catch(fail);
   child.on('close',async code=>{clearTimeout(timer); try { await output; if(code!==0 || failed) return fail(); resolve({stdout:Buffer.concat(stdout).toString('utf8'),code}); } catch { fail(); }});
   child.stdin.end(opts.stdin);
  });
 };
 run.records=records; run.dryRun=dryRun; return run;
}
export function cliArgs(argv=process.argv.slice(2)) {
 const o={action:argv[0]};
 for(let i=1;i<argv.length;i++){const a=argv[i];if(!a.startsWith('--'))throw new Error('Expected option'); const key=a.slice(2);o[key]=['dry-run','json','docker','apply','replace','fixture'].includes(key)?true:argv[++i];}
 if(!o.config)throw new Error('--config required'); return o;
}
export function isMain(url){return !!process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(url);}
export async function main(fn){try{await fn();}catch{console.error('OPS1 failed; check config, permissions and sanitized state. No game start or production write is supported.');process.exitCode=1;}}
export const stateFile=(c,name)=>path.join(c.stateDir,name+'.json');
export function fresh(iso,age,now){const t=Date.parse(iso);return Number.isFinite(t)&&t<=now+60000&&now-t<=age;}

export function assertFixtureMode(options,dryRun){if(options.fixture&&!dryRun)throw new Error('Fixture config is allowed only for read-only audit or dry-run');}

export function assertOperationAvailable(){const current=operationContext.getStore();if(current&&current.locked(current.c))throw new Error('Production operation lock appeared; stop OPS1 before next external action');}
