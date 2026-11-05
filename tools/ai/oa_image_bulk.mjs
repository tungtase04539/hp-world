// oa_image_bulk.mjs — tạo ảnh SONG SONG tận dụng hạn mức tài khoản (chủ dự án 24/10/2026: "150 ảnh/phút, nên tận dụng").
//   node tools/ai/oa_image_bulk.mjs --in <prompts.jsonl> --out <thư mục> [--rpm 140] [--conc 40] [--cap-usd 40] [--model gpt-image-2.5-sunburst]
// Mỗi dòng JSONL: {"id":"...", "prompt":"...", "size":"1536x1024", "quality":"high", "background":"opaque|transparent"}.
// Bỏ qua id đã có ảnh (chạy lại an toàn). Chặn tên game/thương hiệu (BANNED của oa_image.mjs) + bí mật (guardText).
// Sổ chung C:/Users/Admin/hp-world-work/openai/spend.jsonl (câu lệnh = hồ sơ nguồn gốc). Trần chi tổng --cap-usd tính theo bảng giá
// API thường: ảnh ra $30/M token, chữ vào $5/M (gpt-image-2.5-*), cộng dồn cả sổ; vượt trần thì dừng nhận việc mới.
import fs from 'fs';
import path from 'path';
import { BANNED } from './oa_image.mjs';
import { guardText } from './ds_min.mjs';

const KEY = fs.readFileSync('C:/Users/Admin/.openai/key', 'utf8').trim();
const LEDGER = 'C:/Users/Admin/hp-world-work/openai/spend.jsonl';
function arg(n, d) { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }
const costOf = (u) => (u ? ((u.output_tokens || 0) * 30 + ((u.input_tokens_details && u.input_tokens_details.text_tokens) || u.input_tokens || 0) * 5) / 1e6 : 0.045);
// 05/11: trần CHUNG do Claude đặt (chủ dự án: "vẫn phải tiết kiệm chi phí gpt image") — luôn thắng --cap-usd của từng lần chạy.
const CAPF = 'C:/Users/Admin/hp-world-work/openai/global_cap_usd.txt', FILE_CAP = fs.existsSync(CAPF) ? Number(fs.readFileSync(CAPF, 'utf8').trim()) || Infinity : Infinity;
const spentSoFar = () => (fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).reduce((s, l) => { try { return s + costOf(JSON.parse(l).usage); } catch { return s; } }, 0) : 0);

const inFile = arg('in'), out = arg('out');
if (!inFile || !out) { console.error('oa_image_bulk: cần --in và --out'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const rpm = Number(arg('rpm', '140')), conc = Number(arg('conc', '40')), cap = Math.min(Number(arg('cap-usd', '40')), FILE_CAP), model = arg('model', 'gpt-image-2.5-sunburst');
const jobs = fs.readFileSync(inFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((j) => !fs.existsSync(path.join(out, `${j.id}.png`)));
let spent = spentSoFar(), done = 0, failed = 0, refused = 0;
const t0 = Date.now(); const starts = [];
async function slot() { for (;;) { const now = Date.now(); while (starts.length && now - starts[0] > 60000) starts.shift(); if (starts.length < rpm) { starts.push(now); return; } await new Promise((r) => setTimeout(r, 250)); } }
async function one(j) {
  if (BANNED.test(j.prompt)) { refused++; return; }
  try { guardText(j.prompt, 'oa_image_bulk'); } catch { refused++; return; }
  if (spent >= cap) { refused++; return; }
  await slot();
  for (let attempt = 1; attempt <= 3; attempt++) {
    const body = { model, prompt: j.prompt, n: 1, size: j.size || '1536x1024', quality: j.quality || 'high', ...(j.background ? { background: j.background } : {}) };
    const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + KEY }, body: JSON.stringify(body) }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: String(e) } }) }));
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.data && d.data[0] && d.data[0].b64_json) {
      fs.writeFileSync(path.join(out, `${j.id}.png`), Buffer.from(d.data[0].b64_json, 'base64'));
      spent += costOf(d.usage); done++;
      fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), tag: `bulk:${j.id}`, model, size: body.size, quality: body.quality, n: 1, usage: d.usage || null, status: r.status, prompt: j.prompt.slice(0, 2000) }) + '\n');
      return;
    }
    if (r.status === 429 || r.status >= 500 || r.status === 0) { await new Promise((res) => setTimeout(res, 2000 * attempt)); continue; }
    break;
  }
  failed++;
}
const queue = jobs.slice(); const workers = [];
for (let w = 0; w < conc; w++) workers.push((async () => { while (queue.length) await one(queue.shift()); })());
await Promise.all(workers);
console.log(JSON.stringify({ ok: failed === 0, total: jobs.length, done, failed, refused, spentUsdEst: +spent.toFixed(2), cap, min: +((Date.now() - t0) / 60000).toFixed(1), out }));
