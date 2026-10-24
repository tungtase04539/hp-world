// oa_image.mjs — tạo ảnh 2D (concept nhân vật/đồ, texture, ảnh giao diện) bằng OpenAI Images API, key của chủ dự án (23/10/2026).
//   node tools/ai/oa_image.mjs --prompt "<mô tả>" | --prompt-file <tệp> [--model gpt-image-2.5-sunburst] [--size 1536x1024]
//        [--quality high] [--n 1] [--out <thư mục>] [--tag tên] [--background transparent]
// In MỘT dòng JSON {ok, files, usage, model}. Ảnh → --out (mặc định C:/Users/Admin/hp-world-work/openai/img/).
// An toàn + bản quyền (luật chủ dự án 21/10/2026):
//  - Key ở C:/Users/Admin/.openai/key (ngoài repo, KHÔNG in, KHÔNG commit).
//  - Câu lệnh KHÔNG được nhắc tên game/thương hiệu/người thật/phong cách tác giả (lá chắn BANNED dưới đây + guardText bí mật).
//  - Sổ C:/Users/Admin/hp-world-work/openai/spend.jsonl ghi model, cỡ, usage, câu lệnh (hồ sơ nguồn gốc ảnh); trần số ảnh/ngày --cap (mặc định 60).
import { reserve, settle, ceiling, cost } from './oa_image_budget.mjs';
import { randomUUID } from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { guardText } from './ds_min.mjs';

const KEY_FILE = 'C:/Users/Admin/.openai/key';
const WORK = 'C:/Users/Admin/hp-world-work/openai';
const LEDGER = path.join(WORK, 'spend.jsonl');
export const BANNED = /\b(mu online|naraka|bladepoint|genshin|honkai|zelda|fortnite|pubg|free ?fire|valorant|league of legends|lol skin|overwatch|final fantasy|disney|pixar|marvel|ghibli|nintendo|pok[eé]mon|nike|adidas|gucci|louis vuitton|supreme|chanel|starbucks|coca[- ]?cola|in the style of)\b/i;

function arg(n, d) { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }
export function imagesToday() {
  if (!fs.existsSync(LEDGER)) return 0;
  const day = new Date().toISOString().slice(0, 10);
  return fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).reduce((s, l) => { try { const j = JSON.parse(l); return s + (j.at.startsWith(day) ? (j.n || 0) : 0); } catch { return s; } }, 0);
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  const prompt0 = arg('prompt-file') ? fs.readFileSync(arg('prompt-file'), 'utf8') : arg('prompt');
  if (!prompt0) { console.error('oa_image: thiếu --prompt / --prompt-file'); process.exit(2); }
  if (BANNED.test(prompt0)) { console.error(`oa_image: câu lệnh nhắc tên game/thương hiệu/phong cách có bản quyền ("${prompt0.match(BANNED)[0]}") — TỪ CHỐI`); process.exit(3); }
  let prompt;
  try { prompt = guardText(prompt0, 'oa_image'); } catch (e) { console.error(`oa_image: ${e.message}`); process.exit(3); }
  const n = Number(arg('n', '1')), cap = Number(arg('cap', '60'));
  if (imagesToday() + n > cap) { console.error(`oa_image: vượt trần ${cap} ảnh/ngày — TỪ CHỐI`); process.exit(4); }
  const model = arg('model', 'gpt-image-2.5-sunburst');
  const body = { model, prompt, n, size: arg('size', '1536x1024'), quality: arg('quality', 'high') };
  if (arg('background')) body.background = arg('background');
  const reservation = randomUUID();
  await reserve(reservation, ceiling(body, false) * n, { mode: 'standard', prompt });
  const key = fs.readFileSync(KEY_FILE, 'utf8').trim();
  const t0 = Date.now();
  const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  const out = arg('out', path.join(WORK, 'img'));
  fs.mkdirSync(out, { recursive: true });
  const tag = arg('tag', 'img').replace(/[^\w.-]/g, '_');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const files = [];
  (j.data || []).forEach((d, i) => { if (d.b64_json) { const f = path.join(out, `${stamp}-${tag}-${i}.png`); fs.writeFileSync(f, Buffer.from(d.b64_json, 'base64')); files.push(f); } });
  fs.mkdirSync(WORK, { recursive: true });
  fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), tag, model, size: body.size, quality: body.quality, n: files.length, usage: j.usage || null, ms: Date.now() - t0, status: r.status, prompt, reservation, usd: j.usage ? cost(j.usage) : 0 }) + '\n');
  if (j.usage || !r.ok) await settle(reservation);
  const ok = r.ok && files.length > 0;
  console.log(JSON.stringify({ ok, files, usage: j.usage || null, model, ms: Date.now() - t0, ...(ok ? {} : { status: r.status, error: j.error ? (j.error.message || '').slice(0, 300) : null }) }));
  process.exitCode = ok ? 0 : 1;
}
