// Deliberately leave owned resources on failure/abort to exercise the supervisor.
import fs from 'node:fs';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
const scratch = process.env.NX86_SCRATCH;
if (!scratch || !path.basename(scratch).startsWith('nx86-process-')) throw Error('Owned scratch required');
const repo = path.join(scratch, 'failure-repo');
fs.mkdirSync(repo);
const init = spawnSync('git', ['init', '-b', 'fixture', repo], {timeout:5000, encoding:'utf8'});
if (init.status !== 0) throw Error(init.stderr);
const {acquireGpu} = await import('../../../mac-kit/mac_gpulock.mjs');
const release = await acquireGpu('lifecycle failure fixture', 1000);
const background = spawn(process.execPath, ['-e', "console.log(process.pid);setInterval(()=>{},1000);setTimeout(()=>process.exit(9),20000);"],
  {detached:true, stdio:['ignore','pipe','ignore']});
await once(background.stdout, 'data');
background.stdout.destroy();
release.track(background.pid);
console.log(JSON.stringify({ready:true, parent:process.pid, descendant:background.pid, lease:release.lockDir, repo}));
const mode = process.argv[2];
if (mode === 'failure') process.exit(7);
if (mode === 'abort') process.kill(process.ppid, 'SIGTERM');
if (!['abort','deadline'].includes(mode)) throw Error('Unknown lifecycle mode');
setInterval(()=>{},1000);
setTimeout(()=>process.exit(9),20000);
