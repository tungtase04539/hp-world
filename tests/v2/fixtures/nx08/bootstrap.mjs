// Standalone CI owns one session; callers with a session keep ownership of it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export async function startSharedSession() {
  if (process.env.NX08_SESSION) return async () => {};

  const base = process.env.NX08_OUT || (fs.existsSync('/work/evidence')
    ? '/work/evidence/nx08' : path.join(os.tmpdir(), 'hp-qa', 'nx08'));
  fs.mkdirSync(base, {recursive: true});
  const out = fs.mkdtempSync(path.join(base, 'contract-'));
  const env = {...process.env, NX08_OUT: out};
  delete env.NODE_TEST_CONTEXT;
  const fd = fs.openSync(path.join(out, 'bootstrap.log'), 'w');
  let child;
  try {
    child = spawn(process.execPath, [fileURLToPath(new URL('./session.mjs', import.meta.url))], {
      cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
      env, detached: true, stdio: ['ignore', fd, fd],
    });
  } finally {
    fs.closeSync(fd);
  }
  let exitInfo, spawnError;
  const exited = new Promise(resolve => {
    child.once('error', error => { spawnError = error; exitInfo = {error: error.message}; resolve(); });
    child.once('exit', (code, signal) => { exitInfo = {code, signal}; resolve(); });
  });
  const previous = new Map();
  const setEnv = (key, value) => { previous.set(key, process.env[key]); process.env[key] = value; };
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
        const ownerPid = fs.existsSync(sessionFile) ? JSON.parse(fs.readFileSync(sessionFile, 'utf8')).ownerPid : null;
        for (const signal of ['SIGTERM', 'SIGKILL']) {
          if (ownerPid) try { process.kill(-ownerPid, signal); } catch {}
          try { process.kill(-child.pid, signal); } catch {}
          if (await waitForExit(3000)) break;
        }
        if (!exitInfo) throw Error('NX08 session shutdown deadline: ' + out);
      }
    } finally {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key]; else process.env[key] = value;
      }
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
    const session = JSON.parse(fs.readFileSync(sessionFile, 'utf8'));
    for (const [key, value] of Object.entries({
      PW_REAL_PATH: session.real,
      PW_PATH: fileURLToPath(new URL('./bridge.mjs', import.meta.url)),
      CHROME_PATH: process.env.CHROME_PATH || '/usr/bin/chromium',
      NX08_SESSION: sessionFile, NX08_OUT: out,
      G9_PHONE_OUT: process.env.G9_PHONE_OUT || path.join(out, 'g9-final'),
      G17BF_EVIDENCE: process.env.G17BF_EVIDENCE || path.join(out, 'cups-final'),
      G17B_EVIDENCE: process.env.G17B_EVIDENCE || path.join(out, 'cups-actions-final'),
    })) setEnv(key, value);
    return stop;
  } catch (error) {
    await stop();
    throw error;
  }
}
