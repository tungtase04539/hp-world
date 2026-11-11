import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {record} from './nx83_observe.mjs';

// Hold completion, including a failed Git result, at an explicit parent barrier.
// The actual Git is always executed; no output or exit code is manufactured.
const child = spawn('git', process.argv.slice(2), {stdio: ['ignore', 'pipe', 'pipe']});
record('git-descendant', {child: child.pid, repo: process.env.NX83_REPO});
child.stdout.pipe(process.stdout); child.stderr.pipe(process.stderr);
const result = await new Promise((resolve, reject) => {
  child.once('error', reject); child.once('close', (code, signal) => resolve({code, signal}));
});
record('gate-ready', {repo: process.env.NX83_REPO, git: child.pid, ...result});
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => { clearInterval(poll); reject(new Error('NX83 completion barrier deadline')); }, 30_000);
  const poll = setInterval(() => {
    if (fs.existsSync(process.env.NX83_RELEASE)) { clearTimeout(timer); clearInterval(poll); resolve(); }
  }, 10);
});
record('gate-released', {repo: process.env.NX83_REPO});
if (result.signal) process.kill(process.pid, result.signal);
else process.exitCode = result.code;
