// Finite, owned nohup processes. No daemon is launched by importing this module.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as E from './env.mjs';
import { procs } from './sys.mjs';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function daemonPlan({ work = E.HPW_WORK, scriptPD = E.HPW_SCRIPT_PD, exists = fs.existsSync } = {}) {
  const root = path.dirname(scriptPD), bash = E.HPW_BASH;
  const entries = [
    ['depsd', 'depsd.mjs'], ['stallwatch', 'stallwatch.mjs'], ['specq', 'specq.mjs'],
    ['overflow', 'box/overflow.mjs'], ['fillq', 'box/fillq.mjs'], ['twinauto', 'box/twinauto.mjs'],
    ['dailyretro', 'dailyretro.mjs'], ['noibo_ci', 'noibo_ci.mjs'], ['gpusmoke', 'gpusmoke.mjs'],
    ['hostq', 'jobs/hostq.sh'], ['vpssync', 'box/vpssync.sh'], ['vpssync2', 'box/vpssync2.sh'],
    ['boxq', 'box/boxq.sh'], ['balwatch', 'box/balwatch.sh'], ['lowcredit', 'box/lowcredit.mjs'],
    ['maintwatch', 'box/maintwatch.mjs'], ['approach_ok', 'approach_ok.sh'],
    ['advwatch', '../advreview/advwatch.mjs'], ['twinpick', '../advreview/twinpick.mjs'],
  ];
  // Optional legacy accounts keep their monitors only after owner provisioning.
  if (exists(E.HPW_CODEX_X20)) entries.push(['x20_pace', 'x20_pace.mjs']);
  if (exists(E.HPW_CODEX_CX)) entries.push(['q9watch', 'q9watch.mjs']);
  return entries.map(([name, relative]) => {
    const file = path.resolve(scriptPD, relative);
    return { name, cwd: root, command: file.endsWith('.sh') ? bash : process.execPath, args: [file], work };
  }).concat(process.platform === 'darwin' ? [{name: 'caffeinate', cwd: root, command: '/usr/bin/caffeinate', args: ['-ims'], work}] : []);
}
export const sameProcess = (record, current) => !!current && record.pid === current.pid && record.started === current.started && record.command === current.command;
export async function control(action, { dry = E.HPW_DRY_RUN, plan = daemonPlan(), pd = E.HPW_PD } = {}) {
  if (!['start','stop'].includes(action)) throw new Error('Use daemonctl.mjs start|stop [--dry]');
  if (dry) { for (const item of plan) console.log(`${action.toUpperCase()}_DRY ${item.name}`); return; }
  const run = path.join(pd, 'run'), logs = path.join(pd, 'logs'), guard = path.join(run, 'control.lockdir');
  fs.mkdirSync(run, {recursive: true}); fs.mkdirSync(logs, {recursive: true});
  fs.mkdirSync(guard); // Never age-delete a controller lock or operate concurrently.
  try {
    if (action === 'stop') {
      for (const file of fs.readdirSync(run).filter(n => n.endsWith('.pid.json'))) {
        const target = path.join(run, file), owner = JSON.parse(fs.readFileSync(target, 'utf8'));
        const current = procs().find(p => p.pid === owner.pid);
        if (!current) { fs.unlinkSync(target); continue; }
        if (!sameProcess(owner, current)) throw new Error(`PID identity changed: ${file}`);
        process.kill(-owner.pid, 'SIGTERM');
        for (let i=0;i<100 && procs().some(p=>sameProcess(owner,p));i++) await sleep(100);
        if (procs().some(p=>sameProcess(owner,p))) process.kill(-owner.pid, 'SIGKILL');
        fs.unlinkSync(target); console.log(`STOPPED ${owner.name}`);
      }
      return;
    }
    for (const item of plan) {
      const target = path.join(run, `${item.name}.pid.json`);
      if (fs.existsSync(target)) {
        const owner = JSON.parse(fs.readFileSync(target, 'utf8'));
        if (procs().some(p=>sameProcess(owner,p))) { console.log(`RUNNING ${item.name}`); continue; }
        if (procs().some(p=>p.pid===owner.pid)) throw new Error(`PID identity changed: ${item.name}`);
        fs.unlinkSync(target);
      }
      if (item.args[0]?.endsWith('.mjs') || item.args[0]?.endsWith('.sh')) {
        if (procs().some(p=>p.command.includes(item.args[0]))) throw new Error(`Unmanaged daemon already running: ${item.name}`);
      }
      const fd=fs.openSync(path.join(logs,`${item.name}.log`),'a',0o600);
      const child=spawn('nohup',['timeout','--signal=TERM','--kill-after=10s','86400s',item.command,...item.args],{
        cwd:item.cwd, detached:true, stdio:['ignore',fd,fd], env:process.env,
      });
      fs.closeSync(fd);
      await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
      await sleep(100);
      const identity=procs().find(p=>p.pid===child.pid);
      child.unref();
      if (!identity) throw new Error(`Daemon exited at startup: ${item.name}; inspect phaseD/logs`);
      fs.writeFileSync(target,JSON.stringify({...identity,name:item.name})+'\n',{flag:'wx',mode:0o600});
      console.log(`STARTED ${item.name}`);
    }
  } finally { fs.rmdirSync(guard); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await control(process.argv[2]).catch(e=>{console.error(`daemonctl: ${e.message}`);process.exitCode=1;});
}
