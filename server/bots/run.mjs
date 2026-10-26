#!/usr/bin/env node
// server/bots/run.mjs — headless-bot load test for the Hải Phòng 3D game server (SPEC §3.4, ARCH §17).
//
//   node server/bots/run.mjs --scenario <smoke|ramp|hotspot|stress|reconnect|burst_reconnect|channel_overflow|killrestart|abuse|netem-lite>
//        --url http://127.0.0.1:9100 [--ws ws://127.0.0.1:9100/play] [--admin http://127.0.0.1:9101]
//        [--n N] [--dur S] [--out DIR] [--mode auto|full|ping] [--invite CODE] [--creds FILE]
//        [--workers K | --per-worker 200] [--proc fork|thread] [--seed 1] [--origin URL] [--netem-frac 0.3]
//        [--ramp S] [--drop-at S] [--drop-per-min R] [--scrape-ms 2000] [--capacity 1200] [--strict] [--quiet]
//        [--pairs 20] [--follow-at S] [--kill-at S] [--restart-after S]
//   killrestart ONLY for the test server: --server-cmd "<lệnh bật máy chủ thử>" + --url on a test port (never 9100/9101);
//   the harness spawns it, SIGKILLs it mid-run, spawns it again and waits for /healthz. Never kills anything else.
//
// GPU safety (SPEC §1.5): every run with > 300 bots or longer than 60 s must go through the GPU lock:
//   node tools/qa/gpulock.mjs run -- node server/bots/run.mjs ...      (this script warns when it is not under it)
// Output: <out>/report.json, <out>/report.md, <out>/timeseries.json (+ creds file when --creds is given).
import { fork, spawn, spawnSync } from 'node:child_process';
import WebSocket from 'ws';
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPlan, SCENARIOS, testGoogleToken } from './scenarios.mjs';
import { scrape, pick, cpuSnapshot, cpuBusyPct } from './lib/metrics.mjs';
import { mergeFinals, buildReport, buildSummary, renderMd, accept } from './lib/report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const nx = argv[i + 1];
    if (nx === undefined || nx.startsWith('--')) o[k] = true; else { o[k] = nx; i++; }
  }
  return o;
}

async function detectMode(httpUrl) {
  try {
    const r = await fetch(httpUrl + '/v1/auth/guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(5000) });
    if (r.status === 501 || r.status === 404) return 'ping';
    return 'full';
  } catch (e) {
    throw new Error(`server not reachable at ${httpUrl}: ${e.cause?.code || e.message}`);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// D2-16 killrestart — refuse BEFORE spawning or killing anything. The scenario only exists for the test server:
//  • --server-cmd is required (this process spawns, SIGKILLs and re-spawns exactly that child);
//  • --url is required and must not be the real 9100/9101 ports.
export function assertKillrestart(o, httpUrl) {
  if (!o || typeof o.serverCmd !== 'string' || !o.serverCmd.trim()) {
    throw new Error('killrestart cần --server-cmd "<lệnh bật máy chủ thử>" (harness tự bật/giết/bật lại đúng tiến trình đó; không có thì KHÔNG giết gì)');
  }
  const explicit = typeof o.url === 'string' && o.url.trim() !== '';
  let port = '';
  try { port = new URL(httpUrl).port; } catch { /* invalid URL handled by detectMode */ }
  if (!explicit || port === '9100' || port === '9101') {
    throw new Error(`killrestart chỉ chạy trên máy chủ THỬ ở cổng riêng (KHÔNG BAO GIỜ 9100/9101): truyền --url http://127.0.0.1:<cổng thử> (hiện tại: ${httpUrl})`);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('killrestart chỉ chạy ở chế độ thử (NODE_ENV != production)');
}

// Spawn / SIGKILL / re-spawn the operator's test-server command. Only ever touches OUR child (pid), never a port owner.
function createServerCtl(cmd, httpUrl, log) {
  let child = null;
  const env = { ...process.env, HPMP_TEST: '1', HPMP_TEST_GOOGLE: '1' };   // fake Google verifier (CLI gate, test only)
  const waitHealth = async (timeoutMs) => {
    const t = Date.now();
    let lastErr = '';
    while (Date.now() - t < timeoutMs) {
      try { const r = await fetch(httpUrl + '/healthz', { signal: AbortSignal.timeout(2000) }); if (r.ok) return { ok: true, ms: Date.now() - t }; lastErr = 'healthz ' + r.status; }
      catch (e) { lastErr = e.cause?.code || e.message; }
      await sleep(300);
    }
    return { ok: false, ms: Date.now() - t, error: lastErr };
  };
  const start = async () => {
    log(`[bots] killrestart: bật máy chủ thử (HPMP_TEST=1, HPMP_TEST_GOOGLE=1): ${cmd}`);
    child = spawn(cmd, { shell: true, stdio: ['ignore', 'inherit', 'inherit'], env, detached: process.platform !== 'win32', windowsHide: true });
    child.on('exit', (code, sig) => log(`[bots] killrestart: tiến trình máy chủ thử thoát ${code ?? ''} ${sig || ''}`.trim()));
    return waitHealth(90000);
  };
  const kill = async () => {
    const c = child; child = null;
    if (!c || c.exitCode != null) return;
    const exited = new Promise((r) => c.once('exit', r));
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else { try { process.kill(-c.pid, 'SIGKILL'); } catch { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
    await Promise.race([exited, sleep(10000)]);
  };
  const stopSync = () => {
    const c = child;
    if (!c || c.exitCode != null) return;
    try {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
      else process.kill(-c.pid, 'SIGKILL');
    } catch { /* gone */ }
  };
  return { start, kill, stopSync, stop: kill };
}

async function httpJson(method, url, body, token) {
  try {
    const r = await fetch(url, {
      method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000),
    });
    let j = null;
    try { j = await r.json(); } catch { /* non-JSON */ }
    return { status: r.status, body: j || {} };
  } catch (e) { return { status: 0, body: {}, error: e.cause?.code || e.message }; }
}

// D2-16 killrestart: after the run, prove the DB still holds the buddy pairs, the imported badges and the Google link.
// Done from the parent (not from a bot): every bot's LAST refresh token is in the workers' final results, and the
// parent can read the account at leisure instead of racing the 600 ms the worker waits before it reports.
async function killrestartChecks({ plan, merged, httpUrl, killInfo }) {
  const base = httpUrl.replace(/\/$/, '');
  const creds = new Map((merged.creds || []).map((c) => [c.idx, c]));
  const byIdx = new Map((merged.records || []).map((r) => [r.idx, r]));
  const pairs = plan.pairs || [];
  const durable = new Set();
  for (const p of pairs) { durable.add(p.a); durable.add(p.b); }
  const opt = await httpJson('GET', base + '/v1/auth/options');
  const googleOn = !!(opt.status === 200 && opt.body && opt.body.google);
  const kept = { friends: 0, badges: 0, google: 0 };
  const pre = { friends: 0, badges: 0, google: 0, googleSkipped: 0, googleErrors: [] };
  let checked = 0, refreshFail = 0;
  const errors = [];
  for (const idx of [...durable].sort((a, b) => a - b)) {
    const rec = byIdx.get(idx), c = creds.get(idx), spec = plan.specs[idx];
    if (rec?.friendDone) pre.friends++;
    if (rec?.prep?.badges) pre.badges++;
    if (rec?.prep?.google === true) pre.google++;
    if (rec?.prep?.google === 'skipped') pre.googleSkipped++;
    if (rec?.prep?.googleError && pre.googleErrors.length < 5) pre.googleErrors.push(String(rec.prep.googleError));
    if (!c || !c.refreshToken || !spec) { errors.push(`idx ${idx}: no refresh token`); continue; }
    const rr = await httpJson('POST', base + '/v1/auth/refresh', { refreshToken: c.refreshToken });
    if (rr.status !== 200 || !rr.body.accessToken) { refreshFail++; errors.push(`idx ${idx}: refresh ${rr.status}`); continue; }
    checked++;
    const token = rr.body.accessToken;
    const fl = await httpJson('GET', base + '/v1/friends', null, token);
    const friends = fl.status === 200 ? (fl.body.friends || []) : [];
    if (friends.length > 0 && (!Number.isInteger(rec?.friendFno) || friends.some((f) => f.fno === rec.friendFno))) kept.friends++;
    const bl = await httpJson('GET', base + '/v1/account/badges', null, token);
    if (bl.status === 200 && (bl.body.badges || []).length > 0) kept.badges++;
    if (googleOn) {
      // same per-account subject the bot used before the kill (deviceId + account id)
      const sub = spec.deviceId + '-' + (c.account ? String(c.account) : '');
      const gl = await httpJson('POST', base + '/v1/auth/google/link', { accessToken: token, idToken: testGoogleToken(sub) });
      if (gl.status === 200 && gl.body.already === true) kept.google++;   // already:true = the link survived the kill
    }
  }
  const drifts = (merged.records || []).filter((r) => Number.isFinite(r.driftM));
  const drift = {
    n: drifts.length,
    max: drifts.length ? Math.max(...drifts.map((r) => r.driftM)) : null,
    bound: drifts.length ? Math.max(...drifts.map((r) => (Number.isFinite(r.driftBoundM) ? r.driftBoundM : 0))) : null,
    over: drifts.filter((r) => !(r.driftM <= (Number.isFinite(r.driftBoundM) ? r.driftBoundM : Infinity))).length,
  };
  return {
    ok: true, kill: killInfo, googleEnabled: googleOn,
    expected: { friends: pairs.length * 2, badges: durable.size, google: googleOn ? durable.size : 0 },
    kept, pre, checked, refreshFail, drift,
    errors: errors.slice(0, 20),
  };
}

export async function runScenario(opts) {
  const o = { ...opts };
  const scenario = o.scenario || 'smoke';
  if (!SCENARIOS[scenario]) throw new Error(`unknown scenario ${scenario}; known: ${Object.keys(SCENARIOS).join(', ')}`);
  const httpUrl = String(o.url || 'http://127.0.0.1:9100').replace(/\/$/, '');
  const wsUrl = o.ws || httpUrl.replace(/^http/, 'ws') + '/play';
  const adminUrl = (o.admin || (() => { const u = new URL(httpUrl); u.port = String(+u.port + 1); return u.origin; })()).replace(/\/$/, '');
  const seed = +(o.seed ?? 1) >>> 0;
  const proc = o.proc === 'thread' ? 'thread' : 'fork';
  const log = o.quiet ? () => {} : (...a) => console.log(...a);
  // D2-16 killrestart: guard first (never kill anything), then spawn OUR test server and wait for /healthz.
  if (scenario === 'killrestart') assertKillrestart(o, httpUrl);
  const serverCtl = scenario === 'killrestart' ? createServerCtl(String(o.serverCmd), httpUrl, log) : null;
  if (serverCtl) {
    process.once('exit', () => { try { serverCtl.stopSync(); } catch { /* ignore */ } });
    const up = await serverCtl.start();
    if (!up.ok) {
      await serverCtl.stop();
      throw new Error(`killrestart: không bật được máy chủ thử ở ${httpUrl} (${up.error || 'hết giờ chờ /healthz'}) — lệnh: ${o.serverCmd}`);
    }
    log(`[bots] killrestart: máy chủ thử đã lên sau ${up.ms} ms`);
  }
  const mode = !o.mode || o.mode === 'auto' ? await detectMode(httpUrl) : o.mode;
  const plan = buildPlan(scenario, {
    n: o.n != null ? +o.n : undefined, durS: o.dur != null ? +o.dur : undefined, mode,
    rampS: o.ramp != null ? +o.ramp : undefined, dropAtS: o.dropAt != null ? +o.dropAt : undefined,
    dropPerMin: o.dropPerMin != null ? +o.dropPerMin : undefined, netemFrac: o.netemFrac != null ? +o.netemFrac : undefined,
    reconnectMaxS: o.reconnectMax != null ? +o.reconnectMax : undefined, startSpreadS: o.startSpread != null ? +o.startSpread : undefined,
    pairs: o.pairs != null ? +o.pairs : undefined, followAtS: o.followAt != null ? +o.followAt : undefined,
  });
  const sc = SCENARIOS[scenario];
  const steadyFromS = o.steadyFrom != null ? +o.steadyFrom : o.ramp != null ? +o.ramp : sc.rampS ?? sc.steadyS ?? Math.min(30, plan.durS * 0.3);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const out = path.resolve(o.out || path.join(process.cwd(), 'bot-out', `${scenario}-${stamp}`));
  fs.mkdirSync(out, { recursive: true });
  const underLock = !!process.env.HPWORLD_GPU_LOCK || !!o.gpuLock;
  if ((plan.n > 300 || plan.durS > 60) && !underLock) log(`[bots] CẢNH BÁO: ${plan.n} bot / ${plan.durS} s — SPEC §1.5 yêu cầu chạy dưới GPU lock (node tools/qa/gpulock.mjs run -- ...)`);

  // credentials cache (refresh tokens rotate on every use → written back at the end)
  let creds = {};
  if (o.creds && fs.existsSync(o.creds)) { try { creds = JSON.parse(fs.readFileSync(o.creds, 'utf8')); } catch { creds = {}; } }
  const runTag = o.deviceTag || 'hpbot';
  // D2-16 buddy pairs: the maker's hand-to-hand code is handed to the redeemer through a per-run temp file (the bots
  // may live in different worker processes); the friendship itself is created through the real HTTP flow.
  const pairDir = path.join(os.tmpdir(), 'hpbot-pairs', `${stamp}-${process.pid}`);
  for (const s of plan.specs) {
    Object.assign(s, {
      mode, httpUrl, wsUrl, gameplay: !!o.gameplay, invite: o.invite || process.env.HPMP_BOT_INVITE || null, origin: o.origin || null, tier: 2,
      deviceId: `${runTag}-${String(s.idx).padStart(6, "0")}`, creds: creds[s.idx] || null, pairDir,
    });
  }

  // workers
  const cores = os.availableParallelism();
  const perWorker = +(o.perWorker || 200);
  const nW = Math.max(1, Math.min(+(o.workers || Math.ceil(plan.n / perWorker)), Math.max(1, cores - 2), plan.n));
  const slices = Array.from({ length: nW }, () => []);
  plan.specs.forEach((s, i) => slices[i % nW].push(s));
  const workers = [];
  const latest = new Map();
  let accum = {};
  const finals = [];
  let finalsResolve;
  const finalsDone = new Promise((r) => { finalsResolve = r; });
  const onMsg = (m) => {
    if (m.type === 'tick') {
      m.at = Date.now();
      if (m.maxLoopMs > 1000) console.error(`[bots] worker ${m.workerId}: one loop() took ${m.maxLoopMs} ms · states ${JSON.stringify(m.states)}`);
      latest.set(m.workerId, m);
      for (const k in m.d) accum[k] = (accum[k] || 0) + m.d[k];
      accum.cpuMs = (accum.cpuMs || 0) + m.cpuMs;
    } else if (m.type === 'final') {
      finals.push(m);
      if (finals.length === workers.length) finalsResolve();
    } else if (m.type === 'ready') { workers[m.workerId].ready = true; workers[m.workerId].baseRss = m.baseRss; workers[m.workerId].inspectUrl = m.inspectUrl || null; }
  };
  const workerFile = path.join(HERE, 'worker.mjs');
  for (let w = 0; w < nW; w++) {
    const cfg = { workerId: w, seed, bots: slices[w], tickMs: +(o.tickMs || 20), deferredStart: !!o.serialStartup };
    if (proc === 'fork') {
      const cp = fork(workerFile, [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'], execArgv: (process.env.HPBOT_EXEC_ARGV || '').split(' ').filter(Boolean) });
      cp.on('message', onMsg);
      cp.on('exit', (code, sig) => { workers[w].exitCode = code; workers[w].exitSignal = sig; if (code !== 0 && !workers[w].finalSeen) console.error(`[bots] worker ${w} exited ${code} ${sig || ''} before its final result`); });
      cp.on('error', (e) => { if (!workers[w].finalSeen) log(`[bots] worker ${w} ipc error ${e.code || e.message}`); });
      workers.push({ id: w, send: (m) => { try { if (cp.connected) cp.send(m); } catch { /* gone */ } }, kill: () => { try { cp.kill(); } catch { /* ignore */ } }, ready: false });
      cp.send({ type: 'init', cfg });
    } else {
      const wt = new Worker(workerFile);
      wt.on('message', onMsg);
      wt.on('error', (e) => log(`[bots] worker ${w} error ${e.message}`));
      workers.push({ id: w, send: (m) => wt.postMessage(m), kill: () => wt.terminate(), ready: false });
      wt.postMessage({ type: 'init', cfg });
    }
    if (o.serialStartup) {
      const deadline = Date.now() + 30000;
      while (!workers[w].ready && workers[w].exitCode == null && Date.now() < deadline) await new Promise(r => setTimeout(r, 50));
      if (!workers[w].ready) {
        for (const worker of workers) worker.kill();
        throw new Error(`worker ${w} failed before ready; complete bot quota is required`);
      }
    }
  }
  const tReady = Date.now();
  while (!workers.every((w) => w.ready) && Date.now() - tReady < 30000) await new Promise((r) => setTimeout(r, 50));
  if (o.serialStartup) for (const worker of workers) worker.send({ type: 'start' });

  const meta = {
    scenario, startedAt: new Date().toISOString(), durS: plan.durS, n: plan.n, mode, url: httpUrl, wsUrl, adminUrl, seed,
    proc, workers: nW, cores, node: process.version, cpuModel: os.cpus()[0]?.model, totalMemGB: +(os.totalmem() / 2 ** 30).toFixed(1),
    scrapeMs: +(o.scrapeMs || 2000), steadyFromS, gpuLock: underLock, out,
    botsBaseRssMB: proc === 'fork' ? +(workers.reduce((s, w) => s + (w.baseRss || 0), 0) / 1048576).toFixed(1) : null,
  };
  log(`[bots] ${scenario}: ${plan.n} bot, ${plan.durS} s, mode=${mode}, ${nW} ${proc} worker(s) → ${httpUrl} · out ${out}`);

  // timeline
  const t0 = Date.now();
  const timers = [];
  for (const ev of plan.events) timers.push(setTimeout(() => { log(`[bots] t=${Math.round((Date.now() - t0) / 1000)}s event ${ev.kind}`); for (const w of workers) w.send({ type: 'event', ev }); }, ev.at));

  // D2-16 killrestart: SIGKILL our own test server mid-run, wait, spawn it again and wait for /healthz.
  let killInfo = null, killTimer = null, killTask = null, killFired = false, killCancelled = false;
  if (serverCtl) {
    const killAtS = o.killAt != null ? +o.killAt : 45;
    const restartAfterS = o.restartAfter != null ? +o.restartAfter : 1;
    killInfo = { atS: killAtS, restartAfterS, killMs: null, restartMs: null, restartOk: null };
    killTask = new Promise((resolve) => {
      killTimer = setTimeout(() => {
        killFired = true;
        (async () => {
          if (killCancelled) return;
          const tk = Date.now();
          log(`[bots] t=${Math.round((tk - t0) / 1000)}s killrestart: SIGKILL máy chủ thử (pid do harness bật)`);
          await serverCtl.kill();
          killInfo.killMs = Date.now() - tk;
          await sleep(Math.max(0, restartAfterS * 1000));
          if (killCancelled) return;
          const r = await serverCtl.start();
          killInfo.restartMs = r.ms; killInfo.restartOk = r.ok;
          log(`[bots] killrestart: máy chủ ${r.ok ? 'đã bật lại' : 'KHÔNG bật lại được'} sau ${r.ms} ms`);
        })().catch((e) => { killInfo.restartOk = false; killInfo.error = e.message; }).finally(resolve);
      }, Math.max(0, killAtS * 1000));
    });
    killTimer.unref?.();
  }

  // scrape loop
  const ts = [];
  let lastCpu = cpuSnapshot(), lastScrapeT = Date.now(), lastLog = 0, lastStaleLog = 0, rawFirst = null, rawLast = null;
  const parentCpu0 = process.cpuUsage();
  const doScrape = async () => {
    const s = await scrape(adminUrl, httpUrl, o.adminToken);
    if (s.m) { if (!rawFirst) rawFirst = s.m; rawLast = s.m; }
    const now = Date.now();
    const cpu = cpuSnapshot();
    const dtS = (now - lastScrapeT) / 1000;
    let live = 0, waiting = 0, connecting = 0, cpuMs = 0, rss = 0, elu = 0;
    for (const m of latest.values()) { live += m.live; waiting += m.waiting; connecting += m.connecting; cpuMs += m.cpuMs; rss += m.rss; elu += m.elu; }
    if (proc === 'thread') rss = process.memoryUsage().rss;
    const entry = {
      t: now - t0, ok: s.ok, err: s.err, health: s.health, machineCpu: cpuBusyPct(lastCpu, cpu),
      server: s.m ? pick(s.m) : null,
      bots: {
        live, waiting, connecting, cpuPct: accum.cpuMs != null ? accum.cpuMs / dtS / 10 : cpuMs / 10, rssMB: rss / 1048576, elu: latest.size ? elu / latest.size : NaN,
        rxBps: (accum.rxBytes || 0) / dtS, txBps: (accum.txBytes || 0) / dtS, msgsInPs: (accum.msgsIn || 0) / dtS,
        corrects: accum.corrects || 0, decodeErrors: accum.decodeErrors || 0, connectOk: accum.connectOk || 0, connectFail: accum.connectFail || 0,
      },
    };
    accum = {};
    lastCpu = cpu; lastScrapeT = now;
    // a worker that stopped reporting (blocked event loop) — logged once per 10 s with its last known bot states
    const stale = [...latest.values()].filter((m) => now - m.at > 5000);
    if (stale.length) {
      entry.staleWorkers = stale.map((m) => ({ id: m.workerId, silentMs: now - m.at, states: m.states }));
      if (now - lastStaleLog >= 10000) { lastStaleLog = now; console.error(`[bots] t=${Math.round(entry.t / 1000)}s worker(s) silent: ${JSON.stringify(entry.staleWorkers)}`); }
      for (const s of stale) { const w = workers[s.id]; if (w && w.inspectUrl && !w.stackTaken) { w.stackTaken = true; stallStack(w).catch((e) => console.error('[bots] stall stack failed', e.message)); } }
    }
    ts.push(entry);
    if (now - lastLog >= 10000) {
      lastLog = now;
      const sv = entry.server || {};
      log(`[bots] t=${Math.round(entry.t / 1000)}s live=${live} wait=${waiting} conn=${connecting} rx=${(entry.bots.rxBps / 1024).toFixed(0)}KB/s botsCPU=${entry.bots.cpuPct.toFixed(0)}% botsRSS=${entry.bots.rssMB.toFixed(0)}MB | srv tick p99=${fmtN(sv.tickP99)} el p99=${fmtN(sv.elP99)} cpu=${fmtN(sv.cpu)}% rss=${fmtN(sv.rss / 1048576)}MB machine=${fmtN(entry.machineCpu)}%${s.ok ? '' : ' metrics:' + s.err}`);
    }
  };
  const scrapeTimer = setInterval(() => { doScrape().catch(() => {}); }, meta.scrapeMs);
  await doScrape();
  await new Promise((r) => setTimeout(r, plan.durS * 1000));
  clearInterval(scrapeTimer);
  for (const t of timers) clearTimeout(t);
  await doScrape();
  for (const w of workers) w.send({ type: 'finish' });
  await Promise.race([finalsDone, new Promise((r) => setTimeout(r, 20000))]);
  for (const w of workers) { w.finalSeen = true; setTimeout(() => w.kill(), 1500); }
  const pc = process.cpuUsage(parentCpu0);
  meta.parentCpuPct = +(((pc.user + pc.system) / 1000 / (plan.durS * 1000)) * 100).toFixed(2);
  meta.finalsReceived = finals.length;
  if (finals.length < workers.length) {
    const got = new Set(finals.map((f) => f.workerId));
    for (const w of workers) if (!got.has(w.id)) { const m = latest.get(w.id); console.error(`[bots] worker ${w.id}: NO final result · last tick ${m ? Math.round((Date.now() - m.at) / 1000) + ' s ago, states ' + JSON.stringify(m.states) + ', maxLoopMs ' + m.maxLoopMs : 'never'}`); }
  }

  // an in-flight kill finishes its restart before the durability checks (a not-yet-fired kill is cancelled)
  if (killTimer) clearTimeout(killTimer);
  if (killFired && killTask) await Promise.race([killTask, sleep(120000)]);
  killCancelled = true;

  const merged = mergeFinals(finals);
  let post = null;
  if (serverCtl) {
    try { post = await killrestartChecks({ plan, merged, httpUrl, killInfo }); }
    catch (e) { post = { ok: false, kill: killInfo, error: e.message, kept: null, expected: null, drift: null }; log(`[bots] killrestart: kiểm dữ liệu lỗi: ${e.message}`); }
    try { await serverCtl.stop(); } catch { /* ignore */ }
  }
  const rep = buildReport({ meta, plan, merged, ts, workers, raw: { first: rawFirst, last: rawLast } });
  if (post) rep.post = post;
  rep.summary = buildSummary(rep, post);
  rep.acceptance = accept(rep, meta);
  rep.workerHealth = { expected: workers.length, finals: finals.length, exits: workers.map(w => ({ id: w.id, code: w.exitCode ?? null, signal: w.exitSignal ?? null })) };
  rep.acceptance.push({ name: 'complete worker results', value: finals.length, limit: workers.length, result: finals.length === workers.length ? 'PASS' : 'FAIL' });
  if (scenario === 'ramp' && mode === 'full') rep.acceptance.push({ name: 'complete ramp bot quota', value: rep.connect.everLive, limit: plan.n, result: rep.connect.everLive === plan.n ? 'PASS' : 'FAIL' });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(rep, null, 1));
  fs.writeFileSync(path.join(out, 'timeseries.json'), JSON.stringify(ts));
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(rep.summary, null, 1));
  fs.writeFileSync(path.join(out, 'report.md'), renderMd(rep));
  if (o.creds) {
    for (const c of merged.creds) creds[c.idx] = { ...creds[c.idx], refreshToken: c.refreshToken, deviceId: c.deviceId, account: c.account, displayName: c.displayName };
    fs.mkdirSync(path.dirname(path.resolve(o.creds)), { recursive: true });
    fs.writeFileSync(o.creds, JSON.stringify(creds));
  }
  const fails = rep.acceptance.filter((a) => a.result === 'FAIL');
  // D2-16: one machine-readable JSON line per run (even with --quiet) + <out>/summary.json
  console.log(JSON.stringify(rep.summary));
  log(`[bots] done: ${rep.acceptance.map((a) => `${a.result === 'PASS' ? 'OK' : a.result} ${a.name}`).join(' | ')}`);
  log(`[bots] report: ${path.join(out, 'report.md')}`);
  return { report: rep, out, fails };
}

// pause a stalled worker through its inspector and print where it is (HPBOT_INSPECT_STALL=1)
function stallStack(w) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(w.inspectUrl);
    let id = 0;
    const send = (method, params) => ws.send(JSON.stringify({ id: ++id, method, params }));
    const t = setTimeout(() => { try { ws.terminate(); } catch { /* ignore */ } reject(new Error('timeout')); }, 15000);
    ws.on('open', () => { send('Debugger.enable'); send('Debugger.pause'); });
    ws.on('message', (d) => {
      const m = JSON.parse(String(d));
      if (m.method === 'Debugger.paused') {
        const frames = m.params.callFrames.slice(0, 25).map((f) => `${f.functionName || '(anon)'} ${(f.url || '').split('/').slice(-2).join('/')}:${f.location.lineNumber + 1}`);
        console.error(`[bots] worker ${w.id} STALL STACK: ${frames.join(' <- ')}`);
        send('Debugger.resume');
        clearTimeout(t); setTimeout(() => { try { ws.close(); } catch { /* ignore */ } resolve(); }, 200);
      }
    });
    ws.on('error', (e) => { clearTimeout(t); reject(e); });
  });
}

function fmtN(v) { return Number.isFinite(v) ? v.toFixed(1) : '—'; }

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const o = parseArgs(process.argv.slice(2));
  if (o.rerender) {   // re-evaluate acceptance + re-render report.md from an existing report.json
    const f = path.join(o.rerender, 'report.json');
    const rep = JSON.parse(fs.readFileSync(f, 'utf8'));
    rep.acceptance = accept(rep, rep.meta);
    fs.writeFileSync(f, JSON.stringify(rep, null, 1));
    fs.writeFileSync(path.join(o.rerender, 'report.md'), renderMd(rep));
    console.log('[bots] re-rendered ' + o.rerender);
    process.exit(0);
  }
  if (o.help || o.h) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n'));
    console.log('scenarios: ' + Object.entries(SCENARIOS).map(([k, v]) => `\n  ${k} (${v.n} bot, ${v.durS} s): ${v.desc}`).join(''));
    process.exit(0);
  }
  runScenario(o).then(({ fails }) => process.exit(o.strict && fails.length ? 1 : 0), (e) => { console.error('[bots] ' + (e.stack || e.message)); process.exit(2); });
}
