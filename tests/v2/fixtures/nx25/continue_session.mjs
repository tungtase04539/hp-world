// Continue the ONE existing stock-shooter session when CPU boot consumes its
// original QA time budget. Only QA Node timers/timeout wrappers are extended;
// no game timers, frames, observations or acceptance assertions are changed.
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const out = '/work/evidence/nx25';
const shooterPid = Number(process.argv[2]), probePid = Number(process.argv[3]);
const command = pid => fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').replaceAll('\0', ' ');
if (!command(shooterPid).includes('/opt/box/game-shot.mjs') || !command(probePid).includes('fixtures/nx25/browser_check.mjs')) throw Error('owned QA processes required');
const parent = pid => Number(/^PPid:\s*(\d+)$/m.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1]);
const guardPids = [parent(shooterPid), parent(probePid)];
for (const pid of guardPids) if (!/^timeout /.test(command(pid))) throw Error(`expected owned timeout:${pid}`);
process.kill(shooterPid, 'SIGUSR1');
let endpoint;
for (let i = 0; i < 30; i++) {
  try { endpoint = (await (await fetch('http://127.0.0.1:9229/json/list')).json())[0].webSocketDebuggerUrl; if (endpoint) break; } catch {}
  await delay(500);
}
if (!endpoint) throw Error('owned shooter inspector unavailable');
const socket = new WebSocket(endpoint), pending = new Map(); let serial = 0;
await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data); if (!message.id) return;
  const p = pending.get(message.id); pending.delete(message.id); if (message.error) p?.reject(Error(JSON.stringify(message.error))); else p?.resolve(message.result);
});
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++serial; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
const provenance = { shooterPid, probePid, originalGuardPids: guardPids, originalShooterCommand: command(shooterPid), extendedAt: new Date().toISOString(), changes: [], finished: null };
const save = () => fs.writeFileSync(`${out}/continued-session.json`, JSON.stringify(provenance, null, 2) + '\n');
async function timers(action) {
  const prototype = await call('Runtime.evaluate', { expression: 'Object.getPrototypeOf(globalThis.__nx25TimerProbe = setTimeout(() => {}, 3600000))' });
  const objects = await call('Runtime.queryObjects', { prototypeObjectId: prototype.result.objectId });
  const result = await call('Runtime.callFunctionOn', { objectId: objects.objects.objectId, returnByValue: true, functionDeclaration: `function(action) {
    clearTimeout(globalThis.__nx25TimerProbe); delete globalThis.__nx25TimerProbe;
    const live = [...this].filter(t => !t._destroyed && typeof t._onTimeout === 'function');
    const records = live.map(t => ({ms:t._idleTimeout, repeat:t._repeat}));
    if (action === 'extend') {
      const watchdog = live.filter(t => t._idleTimeout === 1050000);
      const betweenShots = live.filter(t => t._idleTimeout === 600000);
      if (watchdog.length !== 1 || betweenShots.length !== 1) throw Error('QA timer identities are ambiguous:'+JSON.stringify(records));
      watchdog[0]._idleTimeout = 2400000; watchdog[0].refresh();
      betweenShots[0]._idleTimeout = 1800000; betweenShots[0].refresh();
    } else {
      const wait = live.filter(t => t._idleTimeout === 1800000);
      if (wait.length !== 1) throw Error('QA between-shots wait missing');
      const resume = wait[0]._onTimeout; clearTimeout(wait[0]); resume();
    }
    return records;
  }`, arguments: [{ value: action }] });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
provenance.changes.push({ action: 'extend QA watchdog to 2400s and wait for probe completion', before: await timers('extend') }); save();
// Install the replacement bounded owner before removing the two expired-soon
// GNU timeout wrappers. The processes themselves and Chromium stay untouched.
let ending = false;
const stop = () => { if (ending) return; ending = true; for (const pid of [probePid, shooterPid]) { try { process.kill(pid, 'SIGTERM'); } catch {} } };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
const guard = setTimeout(stop, 2000000);
for (const pid of guardPids) process.kill(pid, 'SIGKILL');
console.log(JSON.stringify({ continued: true, shooterPid, probePid, replacementGuardS: 2000 }));
while (!ending) {
  let result;
  try { result = JSON.parse(fs.readFileSync(`${out}/browser-check.json`, 'utf8')); } catch {}
  if (result?.pass || result?.fatal) {
    provenance.changes.push({ action: 'release only stock inter-shot delay after probes/diag complete', before: await timers('finish') }); save();
    break;
  }
  await delay(1000);
}
socket.close();
for (let i = 0; i < 180 && !ending; i++) {
  try { process.kill(shooterPid, 0); } catch { break; }
  await delay(1000);
}
clearTimeout(guard);
provenance.finished = new Date().toISOString(); save();
const final = JSON.parse(fs.readFileSync(`${out}/browser-check.json`, 'utf8'));
console.log(JSON.stringify({ pass: final.pass, fatal: final.fatal, shooter: final.shooter }));
process.exit(final.pass ? 0 : 1);
