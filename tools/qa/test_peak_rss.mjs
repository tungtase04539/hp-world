import fs from 'node:fs';
import path from 'node:path';
import {constants} from 'node:os';
import {spawn, spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';

export const TEST_RSS_SCHEMA = 'hp-test-rss/1';
const TAIL_BYTES = 64 * 1024;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const identity = p => `${p.pid}:${p.start}`;
const living = p => !p.state.startsWith('Z') && !p.state.startsWith('X');
const transient = error => ['ENOENT', 'ESRCH', 'EACCES', 'EPERM'].includes(error.code);

// The launcher waits at an IPC barrier, then replaces itself with the command.
// Sampling includes its startup RSS but no additional long-lived Node process.
// The requested executable cannot start before the monitor releases it.
const LAUNCHER = `
import fs from 'node:fs';
import path from 'node:path';
const config = JSON.parse(process.argv[1]);
let started = false;
const send = message => { if (process.connected) process.send(message); };
process.on('message', message => {
  if (message !== 'go' || started) return;
  started = true;
  try {
    if (typeof process.execve !== 'function') throw new Error('process.execve requires a supported Node runtime');
    const name = config.command[0];
    const candidates = name.includes('/') ? [path.resolve(name)]
      : (process.env.PATH || '').split(path.delimiter).map(dir => path.resolve(dir, name));
    const executable = candidates.find(file => {
      try { fs.accessSync(file, fs.constants.X_OK); return fs.statSync(file).isFile(); } catch { return false; }
    });
    if (!executable) throw new Error('ENOENT: command not found: ' + name);
    process.execve(executable, config.command, process.env);
  } catch (error) { send({type: 'error', error: (error.code || '') + ': ' + error.message}); }
});
send({type: 'ready'});
`;

// Preserve diagnostic text while removing host paths. Only the top-level
// command array retains the exact invocation, including any absolute arguments.
function scrub(text) {
  const shorten = value => {
    const suffix = /(:\d+(?::\d+)?)$/.exec(value)?.[0] || '';
    const clean = suffix ? value.slice(0, -suffix.length) : value;
    const relative = clean.startsWith(process.cwd() + path.sep) ? path.relative(process.cwd(), clean) : path.basename(clean);
    return `<path>/${relative}${suffix}`;
  };
  return String(text).replace(/file:\/\/\/[^\s<>"'`|()[\]{};,\\]+/g, value => shorten(value.slice(7)))
    .replaceAll(process.cwd(), '<cwd>')
    .replace(/(?<![\w:/>.])\/(?:[^\s<>"'`|()[\]{};,\\]+\/?)+/g, shorten);
}
function safeReport(value, key = '') {
  if (key === 'command' && Array.isArray(value)) return value;
  if (typeof value === 'string') return scrub(value);
  if (Array.isArray(value)) return value.map(item => safeReport(item));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, safeReport(v, k)]));
  return value;
}
function atomicWrite(out, value) {
  const tmp = out + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify(safeReport(value), null, 2) + '\n');
    fs.renameSync(tmp, out);
  } catch (error) {
    try { fs.unlinkSync(tmp); } catch {}
    throw error;
  }
}
function tail() {
  let buffer = Buffer.alloc(0), bytes = 0;
  return {
    append(chunk) {
      bytes += chunk.length;
      buffer = chunk.length >= TAIL_BYTES ? chunk.subarray(chunk.length - TAIL_BYTES)
        : Buffer.concat([buffer, chunk]).subarray(-TAIL_BYTES);
    },
    get text() {
      let text = buffer.toString('utf8');
      while (Buffer.byteLength(text) > TAIL_BYTES) text = text.slice(1);
      // Scrubbing can expand a short absolute path; enforce the cap afterwards.
      text = scrub(text);
      while (Buffer.byteLength(text) > TAIL_BYTES) text = text.slice(1);
      return text;
    },
    get truncated() { return bytes > TAIL_BYTES; },
  };
}

function checkedSpawn(file, args, acceptable = [0]) {
  const result = spawnSync(file, args, {encoding: 'utf8', timeout: 5000, maxBuffer: 16 * 1024 * 1024,
    env: {...process.env, LC_ALL: 'C'}});
  if (result.error) throw result.error;
  if (!acceptable.includes(result.status) || result.status !== 0 && result.stderr.trim()) throw new Error(`${path.basename(file)} exited ${result.status}: ${result.stderr.trim()}`);
  return result.stdout;
}
function processReader(platform) {
  let pageSize;
  if (platform === 'linux') {
    pageSize = Number(checkedSpawn('getconf', ['PAGESIZE']).trim());
    if (!Number.isSafeInteger(pageSize) || pageSize <= 0) throw new Error('invalid Linux page size');
  }
  const linuxRow = pid => {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const end = stat.lastIndexOf(')'), fields = stat.slice(end + 2).trim().split(/\s+/);
    return {pid: Number(pid), ppid: +fields[1], pgid: +fields[2], state: fields[0], start: fields[19],
      rss: +fields[21] * pageSize, command: stat.slice(stat.indexOf('(') + 1, end).slice(0, 160)};
  };
  const darwinRows = args => checkedSpawn('ps', args, args[0] === '-A' ? [0] : [0, 1]).split('\n').filter(Boolean).map(line => {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\w{3}\s+\w{3}\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s*$/.exec(line);
    if (!match) throw new Error('unrecognized ps process row');
    return {pid: +match[1], ppid: +match[2], pgid: +match[3], rss: +match[4] * 1024,
      state: match[5], start: match[6].replace(/\s+/g, ' '), command: `process ${match[1]}`};
  });
  // Executable paths are expensive to fetch for every host process. Query
  // commands only for newly owned identities, after the inexpensive census.
  const format = 'pid=,ppid=,pgid=,rss=,state=,lstart=';
  return {
    all() {
      if (platform === 'darwin') return darwinRows(['-A', '-o', format]);
      const rows = [];
      for (const name of fs.readdirSync('/proc')) {
        if (!/^\d+$/.test(name)) continue;
        try { rows.push(linuxRow(name)); } catch (error) { if (!transient(error)) throw error; }
      }
      return rows;
    },
    known(pids) {
      if (!pids.length) return [];
      if (platform === 'darwin') return darwinRows(['-p', pids.join(','), '-o', format]);
      return pids.flatMap(pid => { try { return [linuxRow(pid)]; } catch (error) { if (!transient(error)) throw error; return []; } });
    },
    commands(rows) {
      const commands = new Map();
      if (!rows.length) return commands;
      if (platform === 'darwin') {
        for (const line of checkedSpawn('ps', ['-ww', '-p', rows.map(p => p.pid).join(','), '-o', 'pid=,args='], [0, 1]).split('\n')) {
          const match = /^\s*(\d+)\s+(.*)$/.exec(line);
          if (match) commands.set(+match[1], scrub(match[2]).slice(0, 160));
        }
      } else {
        for (const row of rows) {
          try { commands.set(row.pid, scrub(fs.readFileSync(`/proc/${row.pid}/cmdline`, 'utf8').replaceAll('\0', ' ').trim()).slice(0, 160)); }
          catch (error) { if (!transient(error)) throw error; }
        }
      }
      return commands;
    },
  };
}

function cgroupReader(platform) {
  if (platform !== 'linux') return null;
  const unescape = s => s.replace(/\\([0-7]{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8)));
  try {
    const group = fs.readFileSync('/proc/self/cgroup', 'utf8').split('\n').find(line => line.startsWith('0::'))?.slice(3);
    if (group === undefined) return null;
    const mounts = fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n');
    let directory;
    for (const line of mounts) {
      const [left, right = ''] = line.split(' - ');
      if (!right.startsWith('cgroup2 ')) continue;
      const fields = left.split(' '), root = unescape(fields[3]), mount = unescape(fields[4]);
      if (group === root || group.startsWith(root === '/' ? '/' : root + '/')) {
        const relative = path.posix.relative(root, group);
        if (relative.startsWith('..')) continue;
        directory = path.join(mount, relative);
        break;
      }
    }
    if (!directory) return null;
    const number = name => {
      try { const value = fs.readFileSync(path.join(directory, name), 'utf8').trim(); return /^\d+$/.test(value) ? Number(value) : null; }
      catch { return null; }
    };
    const events = () => {
      try {
        const values = Object.fromEntries(fs.readFileSync(path.join(directory, 'memory.events'), 'utf8').trim().split('\n').map(line => line.split(/\s+/)));
        return {oom: values.oom === undefined ? null : Number(values.oom), oom_kill: values.oom_kill === undefined ? null : Number(values.oom_kill)};
      } catch { return null; }
    };
    const before = {scope: 'tool-own-cgroup-shared', memoryPeakBytesBefore: number('memory.peak'),
      memoryPeakBytesAfter: null, memoryCurrentMaxBytes: number('memory.current'), eventsBefore: events(), eventsAfter: null};
    if (before.memoryPeakBytesBefore === null && before.memoryCurrentMaxBytes === null && before.eventsBefore === null) return null;
    return {
      sample() { const current = number('memory.current'); if (current !== null) before.memoryCurrentMaxBytes = Math.max(before.memoryCurrentMaxBytes ?? 0, current); },
      finish() { before.memoryPeakBytesAfter = number('memory.peak'); before.eventsAfter = events(); return before; },
    };
  } catch { return null; }
}

function emptyReport(options, platform) {
  return {schema: TEST_RSS_SCHEMA, label: options.label ?? null, command: options.command ?? [],
    exit: {code: null, signal: null}, timedOut: false, wallMs: 0, intervalMs: options.intervalMs ?? 50,
    samples: {count: 0, medianGapMs: null, maxGapMs: null, firstAtMs: null, lastAtMs: null}, gaps: [],
    treePeakBytes: 0, treePeakAtMs: 0, peakPid: null, perPidPeaks: [], rusageChildMaxBytes: null,
    rusage: null, cgroup: null, survivors: [], platform, node: process.version,
    measure: {source: 'process-tree-sample', unit: 'bytes', value: 0},
    stdout: '', stderr: '', stdoutTruncated: false, stderrTruncated: false};
}

async function measure(options, platform) {
  const report = emptyReport(options, platform), started = performance.now();
  const now = () => performance.now() - started;
  const stdout = tail(), stderr = tail(), owned = new Map(), gaps = [];
  const reader = processReader(platform), cgroup = cgroupReader(platform);
  let gate, gateExited = false, ready = false, released = false, result, failure, interrupt, cleaning = false;
  let lastSample, lastOwned = [], groupOpen = true;
  const onInt = () => { interrupt ||= 'SIGINT'; };
  const onTerm = () => { interrupt ||= 'SIGTERM'; };
  process.on('SIGINT', onInt); process.on('SIGTERM', onTerm);
  function sample() {
    const rows = reader.all(), at = now(), current = new Map(rows.map(row => [row.pid, row]));
    const selected = new Map();
    for (const row of rows) {
      if (owned.has(identity(row)) || (gate && groupOpen && row.pgid === gate.pid)) selected.set(row.pid, row);
    }
    // Only a currently live parent with the recorded start identity can own a
    // new descendant. Once seen, a detached descendant stays owned after setsid.
    for (let size = -1; size !== selected.size;) {
      size = selected.size;
      for (const row of rows) if (selected.has(row.ppid) && current.get(row.ppid) === selected.get(row.ppid)) selected.set(row.pid, row);
    }
    if (gate && owned.size && !rows.some(row => row.pgid === gate.pid)) groupOpen = false;
    const newlyOwned = [...selected.values()].filter(row => !owned.has(identity(row)) && row.pid !== gate?.pid);
    const commands = reader.commands(newlyOwned);
    for (const row of selected.values()) {
      const key = identity(row), previous = owned.get(key);
      const command = (row.pid === gate?.pid && released ? scrub(options.command.join(' ')).slice(0, 160) : previous?.command)
        || (row.pid === gate?.pid ? `${path.basename(process.execPath)} (rss launcher)` : commands.get(row.pid)) || row.command;
      const peak = Math.max(previous?.peakBytes ?? 0, row.rss);
      owned.set(key, {...row, command, peakBytes: peak, peakAtMs: peak > (previous?.peakBytes ?? 0) ? at : previous?.peakAtMs ?? at});
      row.command = command;
    }
    lastOwned = [...selected.values()].filter(living);
    const bytes = lastOwned.reduce((sum, row) => sum + row.rss, 0);
    if (bytes > report.treePeakBytes) {
      report.treePeakBytes = bytes; report.treePeakAtMs = at;
      const peak = [...lastOwned].sort((a, b) => b.rss - a.rss || a.pid - b.pid)[0];
      report.peakPid = peak ? {pid: peak.pid, ppid: peak.ppid, start: peak.start, command: peak.command, rssBytes: peak.rss} : null;
    }
    if (lastSample !== undefined) {
      const gapMs = at - lastSample;
      gaps.push(gapMs);
      if (gapMs > 4 * options.intervalMs) report.gaps.push({atMs: at, gapMs});
    }
    report.samples.count++;
    report.samples.firstAtMs ??= at;
    report.samples.lastAtMs = at;
    lastSample = at;
    cgroup?.sample();
    return lastOwned;
  }
  const aliveKnown = () => reader.known([...new Set([...owned.values()].map(p => p.pid))]).filter(p => living(p) && owned.has(identity(p)));
  function signalOwned(signal, rows) {
    // A process group ID is safe only while one of its recorded identities is
    // still present. Never kill a recycled PID merely because its number fits.
    if (gate && rows.some(row => row.pgid === gate.pid)) {
      try { process.kill(-gate.pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
    for (const row of rows) {
      try { process.kill(row.pid, signal); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  let useTime = false;
  try {
    sample();
    useTime = !!options.rusage && fs.existsSync('/usr/bin/time');
    const command = useTime ? ['/usr/bin/time', platform === 'darwin' ? '-l' : '-v', ...options.command] : options.command;
    gate = spawn(process.execPath, ['--input-type=module', '-e', LAUNCHER, JSON.stringify({command})], {
      detached: true, shell: false, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    gate.stdout.on('data', chunk => stdout.append(chunk));
    gate.stderr.on('data', chunk => stderr.append(chunk));
    gate.on('error', error => { failure ||= error; });
    gate.on('message', message => {
      if (message.type === 'ready') ready = true;
      else if (message.type === 'error') failure ||= new Error(message.error);
    });
    gate.on('exit', (code, signal) => {
      gateExited = true;
      if (released) result = {code, signal};
      else if (!cleaning && !interrupt && !failure) failure = new Error('launcher exited before command release');
    });
    while (!result && !failure && !interrupt) {
      const cycle = performance.now();
      sample();
      if (!released && now() >= 30000) { failure = new Error('launcher did not reach the sampling barrier within 30 seconds'); break; }
      if (ready && !released) {
        report.launchAtMs = now();
        gate.send('go'); released = true;
      }
      if (released && now() - report.launchAtMs >= options.deadlineS * 1000) { report.timedOut = true; break; }
      await pause(Math.max(1, options.intervalMs - (performance.now() - cycle)));
    }
    if (result) report.exit = result;
  } catch (error) {
    failure ||= error;
  } finally {
    cleaning = true;
    const cleanupAt = now();
    if (gate?.pid) {
      try {
        const cleanupSample = () => {
          try { return sample(); }
          catch (error) {
            failure ||= error;
            report.samplingErrors ??= [];
            report.samplingErrors.push({atMs: now(), error: error.message});
            return aliveKnown();
          }
        };
        // Keep discovering descendants during the grace period as well.
        // A broken global census must not bypass TERM or the two-second grace.
        signalOwned('SIGTERM', cleanupSample());
        const graceEnd = performance.now() + 2000;
        while (performance.now() < graceEnd) {
          await pause(Math.min(options.intervalMs, Math.max(1, graceEnd - performance.now())));
          signalOwned('SIGTERM', cleanupSample());
        }
        signalOwned('SIGKILL', aliveKnown());
        const verifyEnd = performance.now() + 2000;
        let survivors = aliveKnown();
        while (survivors.length && performance.now() < verifyEnd) {
          await pause(25);
          signalOwned('SIGKILL', cleanupSample());
          survivors = aliveKnown();
        }
        report.survivors = survivors.map(p => ({pid: p.pid, ppid: p.ppid, start: p.start, command: owned.get(identity(p)).command}));
        if (report.survivors.length) failure ||= new Error('owned processes survived cleanup');
      } catch (error) {
        failure ||= error;
        // A failed census must still attempt cleanup using individual identity
        // reads. A failed verification records uncertainty as a tool error.
        try {
          signalOwned('SIGKILL', aliveKnown());
          await pause(50);
          report.survivors = aliveKnown().map(p => ({pid: p.pid, start: p.start, command: p.command}));
        } catch (verificationError) {
          report.cleanupError = String(verificationError.message);
          report.survivors = [...owned.values()].filter(living).map(p => ({pid: p.pid, start: p.start, command: p.command, unverified: true}));
        }
      }
      // Drain queued pipe events even when the command exited before its launcher.
      if (!gateExited) await Promise.race([new Promise(resolve => gate.once('close', resolve)), pause(100)]);
      // An explicitly unobservable orphan can retain an inherited pipe. It
      // must not keep the monitor alive after owned identities are verified.
      gate.stdout.destroy(); gate.stderr.destroy();
    }
    report.cleanupMs = now() - cleanupAt;
    process.removeListener('SIGINT', onInt); process.removeListener('SIGTERM', onTerm);
  }
  report.stdout = stdout.text; report.stderr = stderr.text;
  report.stdoutTruncated = stdout.truncated; report.stderrTruncated = stderr.truncated;
  if (useTime) {
    const expression = platform === 'darwin' ? /^\s*(\d+)\s+maximum resident set size\s*$/gm
      : /^\s*Maximum resident set size \(kbytes\):\s*(\d+)\s*$/gm;
    const matches = [...report.stderr.matchAll(expression)];
    if (matches.length) {
      const value = Number(matches.at(-1)[1]), unit = platform === 'darwin' ? 'bytes' : 'KiB';
      report.rusage = {source: platform === 'darwin' ? 'darwin-time-l' : 'gnu-time-v', unit, value};
      report.rusageChildMaxBytes = value * (unit === 'KiB' ? 1024 : 1);
    } else if (!report.timedOut && !interrupt && !failure) failure = new Error('time wrapper did not report an explicit maximum RSS');
  }
  if (options.rusage && !useTime) report.rusageUnavailable = 'time executable absent';
  report.cgroup = cgroup?.finish() ?? null;
  if (result) report.exit = result;
  if (!result && (interrupt || report.timedOut)) report.exit = {code: null, signal: 'SIGTERM'};
  if (failure) report.error = failure.message;
  if (interrupt) report.interruptedBy = interrupt;
  const sorted = gaps.toSorted((a, b) => a - b), mid = Math.floor(sorted.length / 2);
  report.samples.medianGapMs = sorted.length ? sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2 : null;
  report.samples.maxGapMs = sorted.at(-1) ?? null;
  report.perPidPeaks = [...owned.values()].filter(p => p.peakBytes > 0)
    .sort((a, b) => b.peakBytes - a.peakBytes || a.pid - b.pid).slice(0, 10)
    .map(p => ({pid: p.pid, ppid: p.ppid, start: p.start, command: p.command.slice(0, 160), peakBytes: p.peakBytes, peakAtMs: p.peakAtMs}));
  report.wallMs = now(); report.measure.value = report.treePeakBytes;
  const exitCode = failure ? 2 : report.timedOut ? 124 : interrupt ? interrupt === 'SIGINT' ? 130 : 143
    : result?.code ?? (result?.signal ? 128 + (constants.signals[result.signal] ?? 0) : 1);
  return {report, exitCode};
}

function tapDetails(report) {
  const text = report.stdout + '\n' + report.stderr;
  const testCounts = Object.fromEntries([...text.matchAll(/^(?:#|\u2139) (tests|suites|pass|fail|cancelled|skipped|todo) (\d+)\s*$/gm)].map(([, name, value]) => [name, Number(value)]));
  const skips = [...text.matchAll(/^\s*ok \d+ - (.*?) # SKIP(?: (.*))?$/gm)].map(([, name, reason]) => ({name, reason: reason || ''}));
  for (const [, name, reason] of text.matchAll(/^\s*\uFE63 (.*?)(?: \([\d.]+ms\))? # (?:SKIP(?: |$))?(.*)$/gm)) skips.push({name, reason: reason || ''});
  return {testCounts, skips};
}
const cell = value => String(value ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');

/** Pure, deterministic ranking. Input reports and their nested objects stay intact. */
function shortCommand(command) {
  if (typeof command !== 'string') return command;
  const words = command.split(/\s+/).filter(Boolean);
  const exe = (words.shift() ?? '').split(/[\/]/).pop();
  const target = words.find(word => !word.startsWith('-'));
  return target ? `${exe} ${target.length > 60 ? `${target.slice(0, 57)}...` : target}` : exe;
}

export function summarize(reports) {
  for (const report of reports) {
    if (report.schema !== TEST_RSS_SCHEMA || !Number.isSafeInteger(report.treePeakBytes) || report.treePeakBytes < 0) throw new Error('invalid RSS report');
  }
  const rankings = reports.toSorted((a, b) => b.treePeakBytes - a.treePeakBytes || String(a.label).localeCompare(String(b.label)))
    .map((report, i) => ({rank: i + 1, label: report.label, command: structuredClone(report.command),
      treePeakBytes: report.treePeakBytes, treePeakMiB: report.treePeakBytes / 1024 / 1024,
      peakPid: structuredClone(report.peakPid), rusageChildMaxBytes: report.rusageChildMaxBytes,
      wallMs: report.wallMs, exit: structuredClone(report.exit), timedOut: report.timedOut, ...tapDetails(report)}));
  const markdown = ['| Rank | File / label | Tree MiB | Peak PID command | Rusage MiB | Wall s | Exit | Tests / skips |',
    '| ---: | --- | ---: | --- | ---: | ---: | --- | --- |',
    ...rankings.map(row => `| ${row.rank} | ${cell(row.label)} | ${row.treePeakMiB.toFixed(2)} | ${cell(shortCommand(row.peakPid?.command))} | ${row.rusageChildMaxBytes === null ? 'null' : (row.rusageChildMaxBytes / 1024 / 1024).toFixed(2)} | ${(row.wallMs / 1000).toFixed(2)} | ${cell(row.exit.code ?? row.exit.signal)} | ${row.testCounts.tests ?? '?'} / ${row.testCounts.skipped ?? '?'} |`)].join('\n');
  return {schema: 'hp-test-rss-summary/1', rankings, markdown};
}

function parseArgs(args) {
  const options = {intervalMs: 50, deadlineS: 600};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') { options.command = args.slice(i + 1); break; }
    if (arg === '--rusage') { options.rusage = true; continue; }
    const keys = {'--out': 'out', '--label': 'label', '--interval-ms': 'intervalMs', '--deadline-s': 'deadlineS', '--summarize': 'directory'};
    if (!keys[arg] || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`invalid or missing option: ${arg}`);
    options[keys[arg]] = args[++i];
  }
  if (!options.out) throw new Error('--out is required');
  for (const key of ['intervalMs', 'deadlineS']) {
    options[key] = Number(options[key]);
    if (!Number.isFinite(options[key]) || options[key] <= 0 || options[key] > 2147483) throw new Error(`invalid ${key}`);
  }
  if (options.directory && options.command || !options.directory && !options.command?.length) throw new Error('use --summarize <dir> or -- <command> [args...]');
  return options;
}

// Exported to exercise the unsupported-platform path without a Windows host.
export async function runCli(args = process.argv.slice(2), platform = process.platform) {
  let options;
  try {
    if (!['darwin', 'linux'].includes(platform)) throw new Error('unsupported platform');
    options = parseArgs(args);
    if (options.directory) {
      const reports = fs.readdirSync(options.directory).filter(name => name.endsWith('.json'))
        .map(name => JSON.parse(fs.readFileSync(path.join(options.directory, name), 'utf8')))
        .filter(report => report.schema === TEST_RSS_SCHEMA);
      const summary = summarize(reports);
      atomicWrite(options.out, summary);
      // Markdown is also embedded in the JSON: no sidecar write is needed.
      console.log(summary.markdown);
      return 0;
    }
    const {report, exitCode} = await measure(options, platform);
    atomicWrite(options.out, report);
    if (report.error) console.error(scrub(report.error));
    return exitCode;
  } catch (error) {
    console.error(scrub(error.message));
    const outIndex = args.indexOf('--out'), out = options?.out ?? (outIndex >= 0 ? args[outIndex + 1] : null);
    if (out) {
      try { atomicWrite(out, {...emptyReport(options ?? {}, platform), error: error.message}); }
      catch (writeError) { console.error(scrub(writeError.message)); }
    }
    return 2;
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  process.exitCode = await runCli();
}
