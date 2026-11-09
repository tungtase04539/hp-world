// Standalone CI owns one session; callers with a session keep ownership of it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {envSkip} from '../../../helpers/env_gate.mjs';

const bridge = fileURLToPath(new URL('./bridge.mjs', import.meta.url));
let shared;
const inputError = (member, error) => Error('NX08_SESSION/' + member + ': ' + error.message + '; ' +
  (envSkip('NX08_SESSION', {missing:[member], owner:'NX08', hint:'supply readable live session metadata and the committed NX08 bridge'}) || 'ENV NX08_SESSION: invalid explicit live input (owner NX08)'));
const localFile = value => {
  if (typeof value !== 'string' || !value) throw Error('required local file path');
  const file = value.startsWith('file:') ? fileURLToPath(value) : value;
  if (!path.isAbsolute(file) || !fs.lstatSync(file).isFile()) throw Error('required absolute regular file: ' + file);
  return file;
};
async function validateSession(sessionFile, reuse = false) {
  let session;
  try { session = JSON.parse(fs.readFileSync(localFile(sessionFile), 'utf8')); }
  catch (error) { throw inputError('session.json', error); }
  for (const member of ['real', 'clientLog', 'ownerLog']) {
    try { localFile(session[member]); } catch (error) { throw inputError(member, error); }
  }
  try {
    if (path.resolve(localFile(session.real)) === bridge) throw Error('real Playwright path points at bridge');
    if (!Number.isSafeInteger(session.ownerPid) || session.ownerPid <= 1 || session.sessionCount !== 1) throw Error('one live ownerPid/sessionCount required');
    process.kill(session.ownerPid, 0);
    const start = Date.parse(session.startedAt);
    if (!Number.isFinite(start) || !Number.isFinite(session.deadlineSeconds) || session.deadlineSeconds <= 0 || session.deadlineSeconds > 9600 || Date.now() >= start + session.deadlineSeconds * 1000) throw Error('expired or invalid session deadline');
  } catch (error) { throw inputError('owner', error); }
  if (reuse) {
    for (const [key, wanted] of [['PW_PATH', bridge], ['PW_REAL_PATH', localFile(session.real)]]) {
      if (process.env[key] === undefined) continue;
      try { if (path.resolve(localFile(process.env[key])) !== wanted) throw Error('does not match session/committed bridge'); }
      catch (error) { throw inputError(key, error); }
    }
  }
  try {
    const url = new URL(session.cdpURL);
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || !url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('CDP must be a loopback HTTP origin');
    const response = await fetch(new URL('/json/version', url), {signal:AbortSignal.timeout(5000), redirect:'error'});
    if (!response.ok) throw Error('CDP version HTTP ' + response.status);
    const health = await response.json(), socket = new URL(health.webSocketDebuggerUrl);
    if (socket.protocol !== 'ws:' || socket.host !== url.host) throw Error('CDP websocket does not match owner origin');
  } catch (error) { throw inputError('cdpURL', error); }
  return session;
}

export async function startSharedSession() {
  if (shared) return shared;
  shared = beginSession();
  try { return await shared; }
  catch (error) { shared = undefined; throw error; }
}
async function beginSession() {
  const previous = new Map();
  const setEnv = (key, value) => { previous.set(key, process.env[key]); process.env[key] = value; };
  const restore = () => {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    shared = undefined;
  };
  const install = (session, sessionFile, out) => {
    for (const [key, value] of Object.entries({
      PW_REAL_PATH: session.real, PW_PATH: bridge,
      CHROME_PATH: process.env.CHROME_PATH || '/usr/bin/chromium',
      NX08_SESSION: sessionFile, NX08_OUT: out,
      G9_PHONE_OUT: process.env.G9_PHONE_OUT || path.join(out, 'g9-final'),
      G17BF_EVIDENCE: process.env.G17BF_EVIDENCE || path.join(out, 'cups-final'),
      G17B_EVIDENCE: process.env.G17B_EVIDENCE || path.join(out, 'cups-actions-final'),
    })) setEnv(key, value);
  };
  if (process.env.NX08_SESSION !== undefined) {
    const sessionFile = process.env.NX08_SESSION;
    const session = await validateSession(sessionFile, true);
    install(session, sessionFile, path.dirname(sessionFile));
    let stopped = false;
    return async () => { if (!stopped) { stopped = true; restore(); } };
  }

  const ownedTemp = process.env.NX08_OUT === undefined;
  let out;
  if (ownedTemp) out = fs.mkdtempSync(path.join(os.tmpdir(), 'nx08-contract-'));
  else {
    if (!process.env.NX08_OUT.trim()) throw Error('NX08_OUT: empty output directory');
    fs.mkdirSync(process.env.NX08_OUT, {recursive:true});
    out = fs.mkdtempSync(path.join(path.resolve(process.env.NX08_OUT), 'contract-'));
  }
  const env = {...process.env, NX08_OUT:out};
  delete env.NODE_TEST_CONTEXT;
  let child, fd;
  try {
    fd = fs.openSync(path.join(out, 'bootstrap.log'), 'w');
    child = spawn(process.execPath, [fileURLToPath(new URL('./session.mjs', import.meta.url))], {
      cwd:fileURLToPath(new URL('../../../../', import.meta.url)),
      env, detached:true, stdio:['ignore', fd, fd],
    });
  } catch (error) {
    if (ownedTemp) fs.rmSync(out, {recursive:true, force:true});
    throw error;
  } finally { if (fd !== undefined) fs.closeSync(fd); }
  let exitInfo, spawnError;
  const exited = new Promise(resolve => {
    child.once('error', error => { spawnError = error; exitInfo = {error:error.message}; resolve(); });
    child.once('exit', (code, signal) => { exitInfo = {code, signal}; resolve(); });
  });
  const waitForExit = async ms => {
    let timer;
    try {
      return await Promise.race([exited.then(() => true), new Promise(resolve => {
        timer = setTimeout(() => resolve(false), ms);
      })]);
    } finally { clearTimeout(timer); }
  };
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    try {
      fs.writeFileSync(path.join(out, 'FINISH'), 'standalone contract finished\n');
      if (!await waitForExit(15000)) {
        // session.mjs normally stops its detached game-shot group in finally.
        const sessionFile = path.join(out, 'session.json');
        let ownerPid;
        try { ownerPid = JSON.parse(fs.readFileSync(sessionFile, 'utf8')).ownerPid; } catch {}
        for (const signal of ['SIGTERM', 'SIGKILL']) {
          if (Number.isSafeInteger(ownerPid) && ownerPid > 1) try { process.kill(-ownerPid, signal); } catch {}
          if (child.pid > 1) try { process.kill(-child.pid, signal); } catch {}
          if (await waitForExit(3000)) break;
        }
        if (!exitInfo) throw Error('NX08 session shutdown deadline: ' + out);
      }
    } finally {
      restore();
      if (ownedTemp) fs.rmSync(out, {recursive:true, force:true});
    }
  };
  try {
    const ready = path.join(out, 'READY');
    for (const deadline = Date.now() + 65000; !fs.existsSync(ready);) {
      if (exitInfo) throw spawnError || Error('NX08 session startup failed: ' + JSON.stringify(exitInfo) + '; see ' + out);
      if (Date.now() >= deadline) throw Error('NX08 session startup deadline: ' + out);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const sessionFile = path.join(out, 'session.json');
    install(await validateSession(sessionFile), sessionFile, out);
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
