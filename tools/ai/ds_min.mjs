// ds_min.mjs — client DeepSeek tối giản (chat, streaming) + lá chắn dữ liệu cơ bản. Không phụ thuộc npm.
// Key: env DEEPSEEK_API_KEY hoặc C:/Users/Admin/.deepseek/key — KHÔNG BAO GIỜ in/log/commit key.
// Mọi văn bản gửi đi qua guardText(); tệp đọc qua guardPath(). Ghi chi phí (không ghi nội dung) vào
// C:/Users/Admin/hp-world-work/deepseek/usage.jsonl. Xem docs/ai/DEEPSEEK_SPEC.md.
import fs from 'fs';
import path from 'path';
import { isPeak, waitOffPeak } from './ds_offpeak.mjs';

const KEY_FILE = 'C:/Users/Admin/.deepseek/key';
const LOG_DIR = 'C:/Users/Admin/hp-world-work/deepseek';
const API = 'https://api.deepseek.com/chat/completions';
// giá USD / 1M token (đọc 18/10/2026): [cache hit, cache miss, output] cho thấp điểm; cao điểm ×2
const PRICE = { 'deepseek-flash': [0.003, 0.15, 0.6], 'deepseek-v4-pro': [0.022, 0.66, 1.98] };

function key() {
  const k = (process.env.DEEPSEEK_API_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8') : '')).trim();
  if (!k) throw new Error('thiếu DeepSeek key (C:/Users/Admin/.deepseek/key)');
  return k;
}

// ---- lá chắn ----
const DENY_PATH = [/(^|\/)\.env(\.(?!example$)|$)/i, /^server\/data\//i, /\.deepseek/i, /\.(pem|key|p12|pfx)$/i, /(^|\/)id_(rsa|ed25519)/i,
  /server\/data\/ma-moi/i, /backups?\//i, /\.(dump|sql\.gz)$/i, /node_modules\//i, /(^|\/)\.git\//i, /server\/test\/fixtures\//i];
const SECRETS = [
  [/sk-[A-Za-z0-9]{20,}/g, 'khoá sk-'],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, 'JWT'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, 'private key'],
  [/\b(ADMIN_TOKEN|JWT_PRIVATE_KEY|TICKET_HMAC_KEY|DB_PASSWORD|TUNNEL_TOKEN|TELEGRAM_BOT_TOKEN|PEPPER)\s*[=:]\s*['"]?[A-Za-z0-9+/_=-]{16,}/g, 'gán bí mật'],
  [/\b(?!ab-cd-ef)[a-z]+(?:-[a-z]+){2,}\.trycloudflare\.com/g, 'địa chỉ tunnel thật'],
];
// che (không chặn cả tệp): địa chỉ mạng nội bộ trong tài liệu/test là ví dụ, nhưng không gửi IP thật của nhà
const REDACT = [[/\b192\.168\.\d{1,3}\.\d{1,3}\b/g, '192.168.x.x'], [/\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, '10.x.x.x']];
export function guardPath(rel) {
  const p = rel.replace(/\\/g, '/');
  for (const re of DENY_PATH) if (re.test(p)) return `chặn đường dẫn ${p}`;
  return null;
}
export function guardText(text, where = '') {
  for (const [re, rep] of REDACT) text = text.replace(re, rep);
  const hits = [];
  for (const [re, name] of SECRETS) { re.lastIndex = 0; if (re.test(text)) hits.push(name); }
  if (hits.length) throw new Error(`lá chắn: phát hiện ${hits.join(', ')} trong ${where} — KHÔNG gửi`);
  return text;
}

// ---- ảnh (vision) ----
// Nội dung tin có thể là chuỗi HOẶC mảng phần kiểu OpenAI: {type:'text', text} | {type:'image_url', image_url:{url:'data:image/jpeg;base64,…'}}.
// Lá chắn CHỈ quét phần chữ (base64 của ảnh không phải văn bản; quét nó vừa tốn vừa có thể báo nhầm). Ảnh chỉ nhận data: URL
// jpeg/png/webp (không cho URL http — tránh DeepSeek tự tải thứ ta không thấy). Nội dung ẢNH là trách nhiệm người gọi: chỉ gửi
// ảnh chụp game / ảnh Street View công khai, KHÔNG gửi ảnh chụp màn hình có bí mật hay dữ liệu người chơi.
const IMG_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
export function imagePart(file) {
  const g = guardPath(file); if (g) throw new Error(`lá chắn: ${g}`);
  const mime = IMG_MIME[path.extname(file).toLowerCase()];
  if (!mime) throw new Error(`imagePart: chỉ nhận .jpg/.png/.webp, nhận ${file}`);
  return { type: 'image_url', image_url: { url: `data:${mime};base64,${fs.readFileSync(file).toString('base64')}` } };
}
export function messageText(m) {
  if (typeof m.content === 'string') return m.content;
  if (!Array.isArray(m.content)) return JSON.stringify(m.content ?? '');
  const out = [];
  for (const part of m.content) {
    if (typeof part === 'string') out.push(part);
    else if (part?.type === 'text') out.push(String(part.text ?? ''));
    else if (part?.type === 'image_url') {
      const url = String(part.image_url?.url ?? '');
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) throw new Error('lá chắn: phần ảnh phải là data:image/(jpeg|png|webp);base64 — không nhận URL ngoài');
    } else out.push(JSON.stringify(part));   // phần lạ: quét như văn bản
  }
  return out.join('\n');
}

const peak = isPeak;   // cao điểm: 01–04 và 06–10 UTC, thứ Hai–Sáu (tools/ai/ds_offpeak.mjs)
function cost(model, u) {
  const p = PRICE[model] || PRICE['deepseek-flash'], m = peak() ? 2 : 1;
  const hit = u.prompt_cache_hit_tokens || 0, miss = u.prompt_cache_miss_tokens ?? Math.max(0, (u.prompt_tokens || 0) - hit);
  return m * (hit * p[0] + miss * p[1] + (u.completion_tokens || 0) * p[2]) / 1e6;
}

// chat({messages, model, json, maxTokens, thinking, tag}) → {text, reasoning, usage, usd}
// CHỈ deepseek-flash (DeepSeek-V4.1-Flash; chủ dự án chốt 19/10). Mô hình khác → ném lỗi, trừ khi chủ dự án đặt HPW_OWNER_ALLOW_PRO=1.
export async function chat({ messages, model = 'deepseek-flash', json = false, maxTokens = 96000, thinking = true, tag = '' }) {
  if (model !== 'deepseek-flash' && process.env.HPW_OWNER_ALLOW_PRO !== '1') throw new Error(`ds_min: chỉ dùng deepseek-flash (DeepSeek-V4.1-Flash); nhận "${model}" — chủ dự án cấm bản khác`);
  for (const m of messages) guardText(messageText(m), `tin ${m.role} ${tag}`);
  const body = { model, messages, stream: true, stream_options: { include_usage: true }, max_tokens: maxTokens };
  if (json) body.response_format = { type: 'json_object' };
  if (!thinking) body.thinking = { type: 'disabled' };
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await waitOffPeak((m) => console.error(m));   // sau lá chắn (lỗi lá chắn ném ngay, không chờ); trước MỖI lần gọi mạng
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 30 * 60 * 1000);
      const res = await fetch(API, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key()}` }, body: JSON.stringify(body) });
      if (!res.ok) { const t = (await res.text()).slice(0, 300); clearTimeout(to); if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status} ${t}`); throw Object.assign(new Error(`HTTP ${res.status} ${t}`), { fatal: true }); }
      let text = '', reasoning = '', usage = null, buf = '';
      const dec = new TextDecoder();
      for await (const chunk of res.body) {
        buf += dec.decode(chunk, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const d = line.slice(5).trim(); if (d === '[DONE]') continue;
          let j; try { j = JSON.parse(d); } catch { continue; }
          const dl = j.choices?.[0]?.delta || {};
          if (dl.content) text += dl.content;
          if (dl.reasoning_content) reasoning += dl.reasoning_content;
          if (j.usage) usage = j.usage;
        }
      }
      clearTimeout(to);
      const usd = usage ? cost(model, usage) : 0;
      fs.mkdirSync(LOG_DIR, { recursive: true });
      fs.appendFileSync(path.join(LOG_DIR, 'usage.jsonl'), JSON.stringify({ at: new Date().toISOString(), tag, model, peak: peak(), usage, usd: +usd.toFixed(5) }) + '\n');
      // BẪY (18/10): chế độ suy luận có thể tiêu HẾT max_tokens vào reasoning → nội dung rỗng. Báo lỗi rõ thay vì trả rỗng.
      if (!text.trim() && usage?.completion_tokens >= maxTokens) throw Object.assign(new Error(`DeepSeek dùng hết ${maxTokens} token cho suy luận, chưa viết nội dung — tăng maxTokens hoặc thinking:false`), { fatal: true });
      return { text, reasoning, usage, usd };
    } catch (e) {
      lastErr = e; if (e.fatal) throw e;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
    }
  }
  throw lastErr;
}

// CLI nhỏ: node tools/ai/ds_min.mjs ping
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')) && process.argv[2] === 'ping') {
  const r = await chat({ messages: [{ role: 'user', content: 'Trả lời đúng một từ: "ok".' }], thinking: false, maxTokens: 20, tag: 'ping' });
  console.log(JSON.stringify({ reply: r.text.trim(), usage: r.usage, usd: r.usd }));
}
