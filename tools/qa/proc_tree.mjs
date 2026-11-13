import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const columns = 'pid=,ppid=,pgid=,rss=,stat=,lstart=,command=';
const gone = error => ['ENOENT', 'ESRCH', 'EACCES'].includes(error.code);
const defaultIO = {readdir: fs.readdirSync, readFile: fs.readFileSync, exec: execFileSync};
const execOptions = () => ({encoding: 'utf8', timeout: 10000, maxBuffer: 64 << 20,
  env: {...process.env, LC_ALL: 'C', LANG: 'C'}});

export function parseProcStat(pid, text) {
  if (!['number', 'string'].includes(typeof pid) || !Number.isSafeInteger(Number(pid)) || Number(pid) <= 0 || typeof text !== 'string') return null;
  const end = text.lastIndexOf(')');
  if (end < 0 || !text.startsWith(`${pid} (`)) return null;
  const f = text.slice(end + 1).trim().split(/\s+/);
  if (f.length < 22 || !/^[A-Za-z]$/.test(f[0]) ||
      ![f[1], f[2], f[19], f[21]].every(value => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)))) return null;
  return {pid: Number(pid), ppid: Number(f[1]), pgid: Number(f[2]), state: f[0],
    start: f[19], rssKiB: Number(f[21]) * 4, command: ''};
}

export function parsePs(text) {
  const rows = new Map();
  if (typeof text !== 'string') return rows;
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+([A-Za-z]\S*)\s+((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})(?:\s+(.*?))?\s*$/);
    if (!match) continue;
    const [, pid, ppid, pgid, rss, state, start, command = ''] = match;
    if (![pid, ppid, pgid, rss].every(value => Number.isSafeInteger(Number(value))) || Number(pid) <= 0) continue;
    rows.set(Number(pid), {pid: Number(pid), ppid: Number(ppid), pgid: Number(pgid),
      state: state[0], start: start.split(/\s+/).join(' '), rssKiB: Number(rss), command});
  }
  return rows;
}

function linuxInfo(pid, command, io) {
  try {
    const row = parseProcStat(pid, io.readFile(`/proc/${pid}/stat`, 'utf8'));
    if (row && command) row.command = io.readFile(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ');
    return row;
  } catch (error) { if (['ENOENT', 'ESRCH'].includes(error.code)) return null; throw error; }
}

export function listProcesses({command = false, platform = process.platform, io = defaultIO} = {}) {
  io = {...defaultIO, ...io};
  if (platform === 'linux') {
    const rows = new Map();
    for (const name of io.readdir('/proc')) if (/^\d+$/.test(name)) {
      try {
        const row = linuxInfo(Number(name), command, io);
        if (row) rows.set(row.pid, row);
      } catch (error) { if (!gone(error)) throw error; }
    }
    if (!rows.size) throw new Error('Process listing returned no valid proc rows');
    return rows;
  }
  if (platform === 'darwin') {
    const rows = parsePs(io.exec('/bin/ps', ['-axo', columns], execOptions()));
    if (!rows.size) throw new Error('Process listing returned no valid ps rows');
    if (!command) for (const row of rows.values()) row.command = '';
    return rows;
  }
  if (platform === 'win32') {
    const query = "@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,@{n='start';e={if($_.CreationDate){$_.CreationDate.ToUniversalTime().ToString('o')}else{''}}},WorkingSetSize,CommandLine) | ConvertTo-Json -Compress";
    const raw = io.exec('powershell.exe', ['-NoProfile', '-Command', query], execOptions()).trim();
    if (!raw) throw new Error('Process listing returned no CIM data');
    const data = JSON.parse(raw), rows = new Map();
    for (const p of Array.isArray(data) ? data : [data]) {
      if (!p || !Number.isSafeInteger(Number(p.ProcessId)) || !Number.isSafeInteger(Number(p.ParentProcessId))) throw new Error('Invalid CIM process row');
      const pid = Number(p.ProcessId);
      rows.set(pid, {pid, ppid: Number(p.ParentProcessId), pgid: null, state: 'R', start: p.start,
        rssKiB: Number(p.WorkingSetSize || 0) / 1024, command: command ? (p.CommandLine || '') : ''});
    }
    if (!rows.size) throw new Error('Process listing returned no CIM rows');
    return rows;
  }
  throw new Error(`Unsupported process platform: ${platform}`);
}

export function descendants(root, rows = listProcesses(), {group = true} = {}) {
  const selected = new Set([root]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows.values()) if (!selected.has(row.pid) &&
      (selected.has(row.ppid) || (group && row.pgid === root))) {
      selected.add(row.pid); changed = true;
    }
  }
  return new Map([...rows].filter(([pid]) => selected.has(pid)));
}

export function processInfo(pid, {command = false, platform = process.platform, io = defaultIO} = {}) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return null;
  io = {...defaultIO, ...io};
  if (platform === 'linux') return linuxInfo(pid, command, io);
  if (platform === 'darwin') {
    let text;
    try { text = io.exec('/bin/ps', ['-o', columns, '-p', String(pid)], execOptions()); }
    catch (error) {
      if (error.status === 1 && String(error.stdout ?? '').trim() === '') return null;
      throw error;
    }
    const row = parsePs(text).get(pid) ?? null;
    if (!row && String(text).trim()) throw new Error('Invalid single-process ps row');
    if (row && !command) row.command = '';
    return row;
  }
  return listProcesses({command, platform, io}).get(pid) ?? null;
}

// Only pass a private detached group created by this invocation. This fallback
// never lists processes, so telemetry failure cannot prevent group teardown.
export async function terminateProcessGroup(pid) {
  if (process.platform === 'win32' || !Number.isSafeInteger(pid) || pid <= 1) return;
  const signal = value => {
    try { process.kill(-pid, value); return true; }
    catch (error) { if (error.code === 'ESRCH') return false; throw error; }
  };
  const deadline = performance.now() + 2000;
  if (!signal('SIGTERM')) return;
  while (performance.now() < deadline) {
    if (!signal(0)) return;
    await new Promise(resolve => setTimeout(resolve, Math.min(20, Math.max(1, deadline - performance.now()))));
  }
  signal('SIGKILL');
}
