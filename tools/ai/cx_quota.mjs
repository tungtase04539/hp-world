#!/usr/bin/env node
// cx_quota.mjs — xem hạn mức các tài khoản Codex trong 9Router cục bộ (GET http://localhost:20127/api/hp/quota, chỉ localhost).
// Dùng: node tools/ai/cx_quota.mjs [--json] [--force]   (không in email/token; tài khoản hiện bằng 8 ký tự id)
export async function cxQuota(force = false) {
  const r = await fetch('http://localhost:20127/api/hp/quota' + (force ? '?force=1' : ''), { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('quota HTTP ' + r.status);
  const d = await r.json();
  // 26/10: tài khoản bị thu hồi token (401 invalidated oauth token) trả testStatus 'unavailable' + session/weekly null — trước đây bị tính là KHOẺ 100% ⇒ coi là lỗi.
  const acc = (d.accounts || []).map((a) => ({ id: String(a.id).slice(0, 8), err: a.error || (a.testStatus === 'unavailable' ? 'unavailable' : (!a.session && !a.weekly) ? 'no_usage' : null), lim: !!a.limitReached,   // 13/11: lim từng nằm SAU chú thích nên không có tác dụng — 27/10: testStatus 'unavailable' của 9Router còn dính sau khi chạm trần 5h (429) đã reset — có số liệu hạn mức thì tin số liệu
    s: a.session ? a.session.used : null, sReset: a.session?.resetAt || null, w: a.weekly ? a.weekly.used : null, wReset: a.weekly?.resetAt || null }));
  const healthy = acc.filter((a) => !a.err && !a.lim && (a.s ?? 0) < 95 && (a.w ?? 0) < 98);
  return { at: d.at, accounts: acc, healthy: healthy.length, sessionLeft: healthy.reduce((t, a) => t + (100 - (a.s ?? 0)), 0) };
}
if (process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('tools/ai/cx_quota.mjs')) {
  const q = await cxQuota(process.argv.includes('--force'));
  if (process.argv.includes('--json')) console.log(JSON.stringify(q));
  else { for (const a of q.accounts) console.log(`${a.id}  5h ${a.s ?? '?'}%  tuần ${a.w ?? '?'}%${a.lim ? '  HẾT' : ''}${a.err ? '  lỗi: ' + a.err : ''}`); console.log(`khoẻ: ${q.healthy}/${q.accounts.length} — còn tổng ${q.sessionLeft}% hạn mức 5h`); }
}
