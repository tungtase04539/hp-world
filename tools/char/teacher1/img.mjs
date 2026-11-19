// TEACHER1 — ảnh concept cô giáo áo dài (GPT Image) cho Meshy. Việc riêng, trần riêng 4 USD + trần chung
// openai/global_cap_usd.txt (oa_image.mjs còn trần thử nghiệm 40 USD cũ đã hết từ đợt xoá người 14/11).
//   node img.mjs gen  --prompt-file f --out dir --tag t [--size 1024x1536] [--quality high]
//   node img.mjs edit --prompt-file f --in a.png[,b.png] --out dir --tag t [--size 1024x1536]
// Key chỉ đọc từ tệp, không in. Mỗi lệnh ghi sổ chung spend.jsonl (câu lệnh = hồ sơ nguồn gốc ảnh).
import fs from 'node:fs';
import path from 'node:path';
import { BANNED } from '../../ai/oa_image.mjs';
import { guardText } from '../../ai/ds_min.mjs';
const WORK = 'C:/Users/Admin/hp-world-work/openai', LEDGER = WORK + '/spend.jsonl', CAPF = WORK + '/global_cap_usd.txt';
const LOCAL = 'C:/Users/Admin/hp-world-work/char/teacher1/image_spend.jsonl', LOCAL_CAP = 4, BOUND = 0.4;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const costOf = u => u ? ((u.output_tokens || 0) * 30 + (u.input_tokens || 0) * 10) / 1e6 : BOUND;
const globalCost = u => u ? ((u.output_tokens || 0) * 30 + ((u.input_tokens_details && u.input_tokens_details.text_tokens) || u.input_tokens || 0) * 5) / 1e6 : 0.045;
const lines = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return {}; } }) : [];
const mode = process.argv[2];
const prompt0 = fs.readFileSync(arg('prompt-file'), 'utf8').trim();
if (BANNED.test(prompt0)) throw Error('Câu lệnh nhắc tên bị cấm');
const prompt = guardText(prompt0, 'teacher1_img');
const localSpent = lines(LOCAL).reduce((s, r) => s + (r.usd ?? BOUND), 0);
const globalSpent = lines(LEDGER).reduce((s, r) => s + globalCost(r.usage), 0);
const cap = Number(fs.readFileSync(CAPF, 'utf8').trim());
if (!Number.isFinite(cap) || globalSpent + BOUND > cap) throw Error('Vượt trần chung ảnh');
if (localSpent + BOUND > LOCAL_CAP) throw Error('Vượt trần riêng TEACHER1 4 USD');
const model = arg('model', 'gpt-image-2.5-sunburst'), size = arg('size', '1024x1536'), quality = arg('quality', 'high');
const key = fs.readFileSync('C:/Users/Admin/.openai/key', 'utf8').trim();
const out = arg('out'), tag = arg('tag', 'img').replace(/[^\w.-]/g, '_');
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now();
let r;
if (mode === 'gen') {
  r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ model, prompt, n: 1, size, quality }) });
} else if (mode === 'edit') {
  const fd = new FormData();
  fd.append('model', model); fd.append('prompt', prompt); fd.append('n', '1'); fd.append('size', size); fd.append('quality', quality);
  const ins = arg('in').split(',');
  for (const f of ins) fd.append(ins.length > 1 ? 'image[]' : 'image', new Blob([fs.readFileSync(f)], { type: 'image/png' }), path.basename(f));
  r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: fd });
} else throw Error('gen|edit');
const j = await r.json().catch(() => ({}));
const b64 = j.data?.[0]?.b64_json;
const file = b64 ? path.join(out, tag + '.png') : null;
if (file) fs.writeFileSync(file, Buffer.from(b64, 'base64'));
const usd = r.ok && j.usage ? costOf(j.usage) : r.ok ? BOUND : 0;
const row = { at: new Date().toISOString(), tag: 'teacher1:' + tag, mode, model, size, quality, n: file ? 1 : 0, usage: j.usage || null, usd, ms: Date.now() - t0, status: r.status, prompt, ...(mode === 'edit' ? { source: arg('in') } : {}) };
fs.appendFileSync(LOCAL, JSON.stringify(row) + '\n');
fs.appendFileSync(LEDGER, JSON.stringify(row) + '\n');
console.log(JSON.stringify({ ok: !!file, file, usd, usage: j.usage || null, ms: row.ms, ...(file ? {} : { status: r.status, error: (j.error?.message || '').slice(0, 300) }) }));
process.exitCode = file ? 0 : 1;
