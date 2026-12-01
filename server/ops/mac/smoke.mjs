#!/usr/bin/env node
// Only disposable hpmac-* projects. No production compose or network APIs.
import fs from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { run, redact, assertProject, assertImage, UsageError, SECRET_FILE_MODE } from './lib.mjs';
import { main as srvmac, REPO } from './srvmac.mjs';

function parse(argv) {
  const o = { env: {} };
  const values = new Set(['image','project','hook','out','env']);
  const flags = new Set(['json','keep','no-bots']);
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new UsageError('smoke expects --options');
    const k = argv[i].slice(2);
    if (flags.has(k)) { if (o[k]) throw new UsageError('duplicate --' + k); o[k] = true; continue; }
    if (!values.has(k) || argv[i + 1] == null || argv[i + 1].startsWith('--')) throw new UsageError('invalid/missing --' + k);
    const v = argv[++i];
    if (k === 'env') {
      const m = /^([A-Z][A-Z0-9_]*)=([^\0\r\n]*)$/.exec(v);
      if (!m) throw new UsageError('--env requires K=V');
      if (/^(?:NODE_|IN_DOCKER$|DB_|PG|POSTGRES_|GAME_|ADMIN_|DATA_DIR$|ALLOWED_ORIGINS$|ALLOW_NO_ORIGIN$|INVITE_REQUIRED$|TRUST_PROXY$|TUNNEL_|TELEGRAM_|SUPABASE_|HPMP_BUILD$)|(?:_FILE|_DIR)$/.test(m[1])) throw new UsageError('smoke isolation setting cannot be overridden: ' + m[1]);
      o.env[m[1]] = m[2];
    } else { if (o[k]) throw new UsageError('duplicate --' + k); o[k] = v; }
  }
  assertProject(o.project ?? 'hpmac-smoke'); assertImage(o.image);
  if (o.hook && !o.hook.endsWith('.mjs')) throw new UsageError('--hook must be f.mjs');
  return o;
}

export async function reservePort() {
  const start = crypto.randomInt(20);
  for (let i = 0; i < 20; i++) {
    const port = 19140 + (start + i) % 20, server = net.createServer();
    const bound = await new Promise(resolve => { server.once('error', () => resolve(false)); server.listen({ host: '127.0.0.1', port, exclusive: true }, () => resolve(true)); });
    if (bound) return { port, release: () => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())) };
  }
  throw new Error('no free loopback smoke port in 19140-19159');
}

export function memoryBytes(text) {
  const m = /^\s*([\d.]+)\s*(B|KiB|MiB|GiB|kB|KB|MB|GB)\b/.exec(text ?? '');
  if (!m) return null;
  const units = { B:1, KiB:1024, MiB:1024**2, GiB:1024**3, kB:1000, KB:1000, MB:1e6, GB:1e9 };
  return Number(m[1]) * units[m[2]];
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const env = deps.env ?? process.env, transcript = [], now = deps.now ?? Date.now;
  const exec = (cmd, args, extra = {}) => run(cmd, args, { fake: deps.runner, transcript, cwd: REPO, env: { ...env, DOCKER_CONTEXT:'orbstack' }, ...extra });
  const must = async (cmd, args, extra) => { const r = await exec(cmd, args, extra); if (r.code !== 0) throw new Error(`${cmd} ${args[0]} failed (exit ${r.code}): ${redact(r.stderr).slice(-2000)}`); return r.stdout; };
  const result = { code:1, ok:false, transcript };
  let opts, dir, compose, composeEnv, reservation, owned = false, owner;
  const resources = async project => {
    const filter = ['--filter','label=com.docker.compose.project=' + project];
    const list = async args => (await must('docker', args)).trim().split(/\s+/).filter(Boolean);
    return { containers: await list(['ps','-aq',...filter]), volumes: await list(['volume','ls','-q',...filter]), networks: await list(['network','ls','-q',...filter]) };
  };
  const verifyOwner = async r => {
    for (const [kind, ids] of Object.entries(r)) for (const id of ids) {
      const args = kind === 'containers' ? ['inspect','--format','{{index .Config.Labels "hpmac.owner"}}',id] : [kind === 'volumes' ? 'volume' : 'network','inspect','--format','{{index .Labels "hpmac.owner"}}',id];
      if ((await must('docker',args)).trim() !== owner) throw new Error('refusing cleanup: resource belongs to another session');
    }
  };
  try {
    opts = parse(argv);
    const project = opts.project ?? 'hpmac-smoke'; result.project = project;
    const before = await resources(project);
    if (Object.values(before).some(a => a.length)) throw new Error('project already exists; refusing to adopt or remove it');
    const image = JSON.parse(await must('docker',['image','inspect','--format','{"arch":{{json .Architecture}},"revision":{{json (index .Config.Labels "org.opencontainers.image.revision")}}}',opts.image]));
    if (!['arm64','amd64'].includes(image.arch) || !/^[a-f0-9]{40}$/.test(image.revision ?? '')) throw new Error('image requires arm64/amd64 architecture and git revision label');
    const root = env.HPMAC_TMP_DIR ?? path.join(env.E ?? path.join(REPO,'server/test/fixtures/srvmac'),'tmp');
    await fs.mkdir(root,{recursive:true,mode:0o700});
    dir = await fs.mkdtemp(path.join(root,'hpmac-smoke-')); await fs.chmod(dir,0o700);
    const secrets = path.join(dir,'secrets'); await fs.mkdir(secrets,{mode:0o700});
    const { privateKey } = crypto.generateKeyPairSync('ed25519');
    const random = () => crypto.randomBytes(32).toString('base64url');
    const password = random();
    const runtime = {
      JWT_PRIVATE_KEY:privateKey.export({type:'pkcs8',format:'der'}).toString('base64'), JWT_KID:'hpmac-' + crypto.randomBytes(4).toString('hex'),
      TICKET_HMAC_KEY:random(), ADMIN_TOKEN:random(), DB_PASSWORD:password, RECOVERY_PEPPER:random(), ...opts.env,
    };
    const runtimeFile = path.join(dir,'runtime.env');
    // Compose env_file uses raw single-quoted values; reject syntax that could change the file.
    if (Object.values(runtime).some(v => /['\0\r\n]/.test(v))) throw new UsageError('unsupported --env value');
    await fs.writeFile(runtimeFile,Object.entries(runtime).map(([k,v]) => `${k}='${v}'`).join('\n') + '\n',{mode:0o600});
    for (const [name,value] of [['postgres_password',password],['game_db_url',`postgres://hp:${password}@db:5432/hp`]]) {
      const f=path.join(secrets,name); await fs.writeFile(f,value + '\n',{mode:SECRET_FILE_MODE}); await fs.chmod(f,SECRET_FILE_MODE);
    }
    reservation = await (deps.reservePort ?? reservePort)();
    owner = crypto.randomUUID();
    composeEnv = { PATH:env.PATH ?? process.env.PATH, DOCKER_CONTEXT:'orbstack', HPMAC_PROJECT:project,HPMAC_OWNER:owner,HPMAC_IMAGE:opts.image,HPMAC_PLATFORM:'linux/'+image.arch,HPMAC_PORT:String(reservation.port),HPMAC_RUNTIME_ENV:runtimeFile,HPMAC_SECRETS_DIR:secrets };
    const configFile = path.join(dir,'compose.env');
    await fs.writeFile(configFile,Object.entries(composeEnv).filter(([k])=>k.startsWith('HPMAC_')).map(([k,v])=>`${k}='${v}'`).join('\n')+'\n',{mode:0o600});
    compose = ['compose','--project-directory',REPO,'--env-file',configFile,'-p',project,'-f','server/ops/mac/compose.smoke.yml'];
    const url = `http://127.0.0.1:${reservation.port}`; result.url=url; result.platform='linux/'+image.arch; result.image=opts.image;
    await reservation.release(); reservation=null;
    const started=now(); owned=true;
    await must('docker',[...compose,'up','-d','--wait','--wait-timeout','120'],{env:composeEnv,timeoutMs:150000});
    result.bootMs=now()-started;
    if (result.bootMs>120000) throw new Error('healthy deadline exceeded (120 s)');
    const health = await (deps.healthMain ?? srvmac)(['health','--local',url,'--expect-build',image.revision.slice(0,12),'--project',project,'--json'],{...deps,env});
    result.health=health;
    if (health.code!==0 || !health.ok) throw new Error('smoke health failed');
    if (opts.hook) {
      const r=await exec(process.execPath,[path.resolve(opts.hook)],{env:{...env,HPMAC_URL:url},timeoutMs:300000});
      result.hook={code:r.code}; if (r.code!==0) throw new Error('smoke hook failed');
    }
    const botsOut=path.resolve(opts.out ?? path.join(env.E ?? dir,'bots'));
    if (!opts['no-bots']) {
      await fs.mkdir(botsOut,{recursive:true,mode:0o700});
      const r=await exec(process.execPath,['server/bots/run.mjs','--scenario','smoke','--url',url,'--origin','https://phocang.app','--n','10','--dur','60','--out',botsOut,'--admin',url,'--strict'],{timeoutMs:180000,env:{...env,DOCKER_CONTEXT:'orbstack',TMPDIR:dir,TMP:dir,TEMP:dir}});
      const rep=deps.readBotReport ? await deps.readBotReport(botsOut) : JSON.parse(await fs.readFile(path.join(botsOut,'report.json'),'utf8'));
      const errors=Object.values(rep.connect?.errors ?? {}).reduce((n,v)=>n+Number(v),0)+(rep.decode?.errors ?? 0);
      const accept=r.code===0 && Array.isArray(rep.acceptance) && rep.acceptance.length>0 && rep.acceptance.every(a=>a.result!=='FAIL') && rep.connect?.everLive===10 && errors===0;
      result.bots={accept,code:r.code,errors,everLive:rep.connect?.everLive,rtt:rep.rtt,unavailableChecks:rep.acceptance?.filter(a=>a.result==='n/a').map(a=>a.name)};
      if (!accept) throw new Error('bot smoke acceptance failed');
    } else result.bots={skipped:true,reason:'--no-bots'};
    const ids=(await must('docker',[...compose,'ps','-q','game'],{env:composeEnv})).trim();
    if (!/^[a-f0-9]{12,64}$/.test(ids)) throw new Error('expected exactly one game container');
    const stats=JSON.parse((await must('docker',['stats','--no-stream','--format','{{json .}}',ids])).trim());
    result.stats={memoryUsage:stats.MemUsage,rssBytes:memoryBytes(stats.MemUsage)};
    if (result.stats.rssBytes==null || result.stats.rssBytes>=2*1024**3) throw new Error('game memory must be observed below 2 GiB');
    // Docker stats includes cache accounting; obtain the process RSS directly as well.
    const rss=await must('docker',['exec',ids,'node','-e',"const f=require('node:fs');const pids=[1,...f.readFileSync('/proc/1/task/1/children','utf8').trim().split(/\\s+/).filter(Boolean).map(Number)];const rssKiB=pids.reduce((n,p)=>n+Number(f.readFileSync('/proc/'+p+'/status','utf8').match(/^VmRSS:\\s+(\\d+)/m)?.[1]||0),0);console.log(JSON.stringify({rssKiB,processCount:pids.length}))"]);
    const measured=JSON.parse(rss); result.stats.processRssBytes=measured.rssKiB*1024; result.stats.processCount=measured.processCount;
    if (!(result.stats.processRssBytes>0) || result.stats.processRssBytes>=2*1024**3) throw new Error('invalid or excessive process RSS');
    result.ok=true; result.code=0;
  } catch(e) {
    result.code=e instanceof UsageError?2:1; result.ok=false; result.error=redact(e.message);
    if (owned && compose) {
      try {
        const logs=await exec('docker',[...compose,'logs','--no-color','--tail','80','game'],{env:composeEnv});
        result.diagnostics=(logs.stdout+'\n'+logs.stderr).split('\n').map(redact).filter(Boolean).slice(-80);
      } catch { result.diagnostics=['unable to collect startup diagnostics']; }
    }
  }
  finally {
    if (reservation) await reservation.release().catch(()=>{});
    if (owned && !opts.keep) {
      try {
        await verifyOwner(await resources(opts.project ?? 'hpmac-smoke'));
        await must('docker',[...compose,'down','-v','--remove-orphans'],{env:composeEnv,timeoutMs:120000});
        const after=await resources(opts.project ?? 'hpmac-smoke');
        result.leftovers=Object.values(after).reduce((n,a)=>n+a.length,0);
        if (result.leftovers!==0) throw new Error('smoke resources remain');
      } catch(e) { result.ok=false; result.code=1; result.cleanupError=redact(e.message); }
    } else if (owned) { result.kept=true; result.debugDirectory=dir; }
    if (dir && !opts?.keep && !result.cleanupError) { await fs.rm(dir,{recursive:true,force:true}); result.secretsDeleted=true; }
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const result=await main(); process.stdout.write(JSON.stringify(result,null,2)+'\n'); process.exitCode=result.code;
}
