// tools/qa/nq/nqqa2_load.mjs — lệnh REPL (nqqa2_repl.mjs): 50 bot đi trong khuôn viên THPT Ngô Quyền 3 phút với đúng lưu lượng
// HTTP của máy khách thật (look / ảnh lớp / hoa / bảng + lượt ảnh lớp 30 s một lần) và MỘT máy khách thật đứng giữa sân.
// Ghi: độ trễ từng API, mã trả lời, tick / RSS / event-loop của máy chủ (cào /metrics cổng quản trị), fps + lỗi JS máy khách.
export default async function load(ctx, { durS = 180, client = 'M', tag = 'phone' } = {}) {
  const { Q, SITE, C, P, mem, sleep } = ctx;
  const M = C[client]; const out = {}; const { cx, cz } = mem.yard;
  const { scrape, pick } = await import('../../../server/bots/lib/metrics.mjs');
  const ADMIN = `http://127.0.0.1:${Q.GAME + 1}`;
  const fam = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
  const looks = ['hs', 'hs_bow', 'hsw', 'le', 'cn', 'none'];
  for (const p of Object.values(P)) { p.pin = null; if (p.bot.plaza) { p.bot.plaza.x = cx + (Math.random() - 0.5) * 20; p.bot.plaza.z = cz + (Math.random() - 0.5) * 20; p.bot.plaza.r = 16; } }
  for (let i = Object.keys(P).length; i < 50; i++) {
    const p = await Q.makePuppet(fam[i % 10] + ' Tải' + i, { band: i % 3 ? '16-17' : '18+', idx: 100 + i, target: { x: cx + (Math.random() - 0.5) * 24, z: cz + (Math.random() - 0.5) * 24, r: 16 } });
    p.api = async (m, pth, b) => Q.http(m, pth, await p.bot._ensureAccess(), b); p.wantLook = looks[i % looks.length]; P['b' + i] = p; await sleep(60);
  }
  const bots = Object.values(P);
  for (const p of bots) if (!p.api.fixed) { p.api = async (m, pth, b) => Q.http(m, pth, await p.bot._ensureAccess(), b); p.api.fixed = true; }
  const tw = Date.now(); let inCampus = 0;
  while (Date.now() - tw < 150000) { inCampus = bots.filter((p) => p.bot.state === 'live' && Math.hypot(p.pos.x - cx, p.pos.z - cz) < 45).length; if (inCampus >= 48) break; await sleep(1000); }
  out.inCampus = inCampus; out.gatherMs = Date.now() - tw;
  out.trM = await mem.travel(M, cx, cz, { fast: false });
  await M.look(0.6, 9, 0.4);

  const stat = {}, lat = {};
  const rec = (key, status, ms) => { const k = key + ' ' + status; stat[k] = (stat[k] || 0) + 1; (lat[key] ||= []).push(ms); };
  const call = async (p, key, method, pth, body) => {
    const t = performance.now();
    try { const r = await p.api(method, pth, body); rec(key, r.status + (r.status >= 400 ? ' ' + (r.data?.error || '') : ''), performance.now() - t); return r; }
    catch (e) { rec(key, 'ERR ' + String(e.cause?.code || e.message).slice(0, 30), performance.now() - t); return null; }
  };
  const T0 = Date.now(), DUR = durS * 1000; let stop = false; const series = [];
  const tpl = { o: 'thanks', t: 'subject', w: 'joy' };
  const loops = bots.map((p, i) => (async () => {
    await sleep(Math.random() * 3000);
    await call(p, 'look POST', 'POST', '/v1/nq/look', { look: p.wantLook });
    let nextLook = 0, nextPhoto = 0, nextFlower = 0, nextBoard = 0, gave = false, posted = false, toggled = false;
    const flowerAt = T0 + 5000 + Math.random() * (DUR - 30000), boardAt = T0 + 5000 + Math.random() * (DUR - 30000), toggleAt = T0 + 5000 + Math.random() * (DUR - 30000);
    while (!stop) {
      const now = Date.now(), d = Math.hypot(p.pos.x - SITE.photo.x, p.pos.z - SITE.photo.z);
      if (now >= nextLook) { nextLook = now + 5000 + Math.random() * 4000; await call(p, 'look GET', 'GET', '/v1/nq/look'); }
      if (d <= 30 && now >= nextPhoto) { nextPhoto = now + (d <= 12 ? 1000 : 3000); await call(p, 'classphoto GET', 'GET', '/v1/nq/classphoto'); }
      if (now >= nextFlower) { nextFlower = now + 60000; await call(p, 'flowers GET', 'GET', '/v1/nq/flowers' + (i % 2 ? '?khoa=' + encodeURIComponent('2024–2027') : '')); }
      if (now >= nextBoard) { nextBoard = now + 60000; await call(p, 'board GET', 'GET', '/v1/nq/board?surface=board'); await call(p, 'board GET', 'GET', '/v1/nq/board?surface=wall'); }
      if (!gave && now >= flowerAt) { gave = true; await call(p, 'flowers POST', 'POST', '/v1/nq/flowers', { teacherId: 'nq_t0' + (1 + i % 4), khoa: i % 2 ? '2024–2027' : null }); }
      if (!posted && now >= boardAt) { posted = true; await call(p, 'board POST', 'POST', '/v1/nq/board', { surface: 'board', clientId: 'load-' + i + '-' + T0, kind: 'tpl', tpl, sig: i % 2 ? 'student' : 'alumni' }); }
      if (!toggled && now >= toggleAt) { toggled = true; await call(p, 'look POST', 'POST', '/v1/nq/look', { look: 'none' }); await sleep(2500); await call(p, 'look POST', 'POST', '/v1/nq/look', { look: p.wantLook }); }
      await sleep(250);
    }
  })());
  const photoLoop = (async () => {
    let k = 0;
    while (!stop) {
      const near = bots.map((p) => ({ p, d: Math.hypot(p.pos.x - SITE.photo.x, p.pos.z - SITE.photo.z) })).sort((a, b) => a.d - b.d);
      const host = near[k++ % 3];
      if (host.d > 5.5) { host.p.holdAt(SITE.photo.x + 1.2, SITE.photo.z + 2.2); for (const g of near.filter((x) => x !== host).slice(0, 5)) g.p.holdAt(SITE.photo.x + 1 + Math.random() * 2, SITE.photo.z + 2 + Math.random() * 2); await sleep(12000); }
      if (stop) break;
      const st = await call(host.p, 'classphoto start', 'POST', '/v1/nq/classphoto', { op: 'start', pose: 'wave' });
      const id = st?.data?.session?.id;
      if (id) {
        const guests = bots.filter((p) => p !== host.p && Math.hypot(p.pos.x - host.p.pos.x, p.pos.z - host.p.pos.z) <= 7.5).slice(0, 5);
        await Promise.all(guests.map((g) => call(g, 'classphoto join', 'POST', '/v1/nq/classphoto', { op: 'join', id, pose: 'clap' })));
        await sleep(5000); await call(host.p, 'classphoto shoot', 'POST', '/v1/nq/classphoto', { op: 'shoot', id });
        await sleep(8000); for (const g of [host.p, ...guests]) await call(g, 'classphoto leave', 'POST', '/v1/nq/classphoto', { op: 'leave', id });
      }
      await sleep(14000);
    }
  })();
  const m0 = await scrape(ADMIN, Q.HTTP), e0 = M.errors.length;
  while (Date.now() - T0 < DUR) {
    const f = await M.fps(4000);
    const sc = await scrape(ADMIN, Q.HTTP), pk = sc.ok ? pick(sc.m) : {};
    const ra = await M.pg.evaluate(() => { const r = window.__hp.net.avatars().stats(); return { count: r.count, rigs: r.rigs, n1: r.n1, raMs: +r.ms.toFixed(1) }; });
    series.push({ t: Math.round((Date.now() - T0) / 1000), fps: f.fps, worst: f.worstMs, ...ra, ccu: pk.ccu, tickP50: pk.tickP50, tickP99: pk.tickP99, lateP99: pk.tickLateP99, elP99: pk.elP99, cpu: pk.cpu, rssMB: Math.round(pk.rss / 1048576), degrade: pk.degrade });
    await sleep(4000);
  }
  stop = true; await Promise.all(loops); await photoLoop.catch(() => {});
  const m1 = await scrape(ADMIN, Q.HTTP);
  const q = (a, f) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * f))].toFixed(1); };
  out.api = Object.fromEntries(Object.entries(lat).map(([k, a]) => [k, { n: a.length, p50: q(a, 0.5), p95: q(a, 0.95), max: q(a, 1) }]));
  out.status = stat;
  const agg = (k) => { const a = series.map((s) => s[k]).filter(Number.isFinite); return a.length ? { min: Math.min(...a), avg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), max: Math.max(...a) } : null; };
  out.summary = Object.fromEntries(['fps', 'worst', 'raMs', 'rigs', 'count', 'ccu', 'tickP50', 'tickP99', 'lateP99', 'elP99', 'cpu', 'rssMB', 'degrade'].map((k) => [k, agg(k)]));
  out.rssStartMB = Math.round(pick(m0.m).rss / 1048576); out.rssEndMB = Math.round(pick(m1.m).rss / 1048576);
  out.reqTotal = Object.values(lat).reduce((s, a) => s + a.length, 0); out.reqPerS = +(out.reqTotal / durS).toFixed(1);
  out.bots = { n: bots.length, live: bots.filter((p) => p.bot.state === 'live').length, corrects: bots.reduce((s, p) => s + p.bot.r.corrects, 0), decodeErrors: bots.reduce((s, p) => s + p.bot.r.decodeErrors, 0), stats: Q.botStats() };
  out.client = { tier: M.g.tier, conn: (await M.st()).conn, jsErrors: M.errors.slice(e0).filter((e) => !/Failed to load resource/.test(e)).slice(0, 5), nq4xx: Object.entries(M.agg(T0)).filter(([k]) => / [45]\d\d/.test(k)), nqAgg: M.agg(T0) };
  out.shot = await M.shot(`load50_client_${tag}.jpg`);
  const fs = await import('fs');
  fs.writeFileSync(`${Q.OUT}/load50_${tag}.json`, JSON.stringify({ ...out, series }, null, 1));
  return out;
}
