#!/usr/bin/env node
// A separate Node process bounds the probe even if Chromium's main thread,
// rAF, provider, CDP evaluation or browser.close never returns.
import fs from 'node:fs';
import path from 'node:path';
import {spawn, execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

export function parsePsRows(text) {
  const rows = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S.*?)\s*$/);
    if (!match) continue;
    const [, pid, ppid, pgid, stat, lstart] = match;
    rows.set(Number(pid), {pid: Number(pid), parent: Number(ppid), pgid: Number(pgid), start: lstart.split(/\s+/).join(' '), state: stat[0]});
  }
  return rows;
}

function processes() {
  if (process.platform === 'win32') {
    const raw = execFileSync('powershell.exe', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,@{n='start';e={if($_.CreationDate){$_.CreationDate.ToUniversalTime().ToString('o')}else{''}}}) | ConvertTo-Json -Compress"], {encoding: 'utf8', timeout: 10000}).trim();
    const data = raw ? JSON.parse(raw) : [];
    return new Map((Array.isArray(data) ? data : [data]).map(row => [Number(row.ProcessId),
      {pid: Number(row.ProcessId), parent: Number(row.ParentProcessId), start: row.start, state: 'R'}]));
  }
  if (process.platform === 'darwin') return parsePsRows(execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,stat=,lstart='], {encoding: 'utf8', timeout: 10000, maxBuffer: 64 << 20, env: {...process.env, LC_ALL: 'C', LANG: 'C'}}));
  const rows = new Map();
  for (const pid of fs.readdirSync('/proc').filter(p => /^\d+$/.test(p))) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'), fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      rows.set(Number(pid), {pid: Number(pid), parent: Number(fields[1]), start: fields[19], state: fields[0]});
    } catch {} // Exited between directory listing and read.
  }
  return rows;
}
export {processes as listProcesses};

export async function runWithWatchdog({command = process.execPath, args, out, cwd = process.cwd(),
  timeoutMs = 7200000, idleMs = 1200000, graceMs = 5000, echo = true} = {}) {
  if (!Array.isArray(args) || !out || ![timeoutMs, idleMs, graceMs].every(v => Number.isFinite(v) && v > 0)) throw Error('Invalid watchdog options');
  if (process.platform === 'darwin') processes();
  fs.mkdirSync(out, {recursive: true});
  const record = {schema: 'hp-xb10-watchdog/1', command: [command, ...args], cwd, timeoutMs, idleMs, graceMs,
    startedAt: new Date().toISOString(), status: 'running', timedOut: false, pass: false, lastOutput: null};
  const save = () => fs.writeFileSync(path.join(out, 'watchdog.json'), JSON.stringify(record, null, 2) + '\n');
  save();
  const log = fs.openSync(path.join(out, 'probe.log'), 'w'), owned = new Map();
  const child = spawn(command, args, {cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe']});
  record.pid = child.pid;
  let lastProgress = Date.now(), finished = false, stopping = false, escalation;
  const remember = () => {
    const rows = processes(), selected = new Set([child.pid]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const row of rows.values()) if (!selected.has(row.pid) && selected.has(row.parent)) { selected.add(row.pid); changed = true; }
    }
    for (const pid of selected) if (rows.has(pid)) owned.set(pid, rows.get(pid));
    return rows;
  };
  const signalOwned = signal => {
    const rows = remember();
    for (const row of [...owned.values()].reverse()) {
      const current = rows.get(row.pid);
      if (current?.start !== row.start || current.state === 'Z') continue;
      try { process.kill(row.pid, signal); } catch (error) { if (error.code !== 'ESRCH') (record.killErrors ??= []).push(String(error)); }
    }
  };
  return new Promise(resolve => {
    const finish = code => {
      if (finished) return;
      finished = true; clearInterval(poll); clearTimeout(total); clearTimeout(escalation);
      process.removeListener('SIGINT', interrupted); process.removeListener('SIGTERM', interrupted);
      const rows = processes();
      record.survivors = [...owned.values()].filter(p => rows.get(p.pid)?.start === p.start && rows.get(p.pid).state !== 'Z').map(p => p.pid);
      Object.assign(record, {finishedAt: new Date().toISOString(), code, pass: !stopping && code === 0});
      if (!stopping) record.status = code === 0 ? 'completed' : 'failed';
      if (stopping) {
        // Preserve partial comparisons while making an interrupted run fail closed.
        const summaryPath = path.join(out, 'summary.json');
        let summary = {};
        try { summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8')); } catch {}
        summary.priorFatal = summary.fatal ?? null;
        summary.fatal = `External watchdog ${record.status}: ${record.reason}`; summary.pass = false;
        for (const key of ['parity', 'counts', 'combined']) if (summary[key]) summary[key].pass = false;
        if (summary.parity?.selfControl) summary.parity.selfControl.pass = false;
        fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + '\n');
      }
      save(); fs.closeSync(log); resolve(record);
    };
    const stop = (reason, status = 'timeout') => {
      if (finished || stopping) return;
      stopping = true; Object.assign(record, {status, reason, timedOut: status === 'timeout', stoppedAt: new Date().toISOString()}); save();
      signalOwned('SIGTERM');
      escalation = setTimeout(() => { signalOwned('SIGKILL'); finish(status === 'timeout' ? 124 : 130); }, graceMs);
    };
    const interrupted = () => stop('runner interrupted', 'interrupted');
    process.on('SIGINT', interrupted); process.on('SIGTERM', interrupted);
    const began = Date.now();
    const poll = setInterval(() => { remember(); if (Date.now() - lastProgress >= idleMs) stop('no probe output within idle deadline'); }, Math.min(1000, idleMs));
    const total = setTimeout(() => stop('total real-clock deadline'), timeoutMs);
    const output = (data, stream) => {
      if (finished) return;
      lastProgress = Date.now(); record.lastOutputAt = new Date(lastProgress).toISOString();
      record.lastOutput = data.toString().trim().split('\n').at(-1)?.slice(0, 1000) ?? null;
      record.elapsedMs = lastProgress - began;
      fs.writeSync(log, data); if (echo) stream.write(data); save();
    };
    child.stdout.on('data', data => output(data, process.stdout)); child.stderr.on('data', data => output(data, process.stderr));
    child.on('error', error => { record.error = String(error); finish(1); });
    child.on('exit', (code, signal) => { record.childExit = {code, signal}; if (!stopping) finish(code ?? 1); });
    remember(); save();
  });
}

async function main(argv) {
  const options = {}, args = [];
  for (let i = 0; i < argv.length; i++) {
    const name = {'--timeout-ms': 'timeoutMs', '--idle-ms': 'idleMs', '--grace-ms': 'graceMs'}[argv[i]];
    if (name) options[name] = Number(argv[++i]);
    else args.push(argv[i]);
  }
  const index = args.indexOf('--out');
  if (index < 0 || !args[index + 1]) throw Error('Watchdog requires probe --out');
  const result = await runWithWatchdog({...options, args: [fileURLToPath(new URL('./xb10_probe.mjs', import.meta.url)), ...args], out: path.resolve(args[index + 1])});
  console.log(JSON.stringify({watchdog: result.status, code: result.code, survivors: result.survivors}));
  process.exitCode = result.code;
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main(process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
