// ds_probe.mjs — đo đặc tính DeepSeek để giao việc đúng: tốc độ (token/s), song song, cache, flash vs pro, thinking on/off.
// node tools/ai/ds_probe.mjs → C:/Users/Admin/hp-world-work/deepseek/probe.json
import fs from 'fs';
import { chat } from './ds_min.mjs';

const OUT = 'C:/Users/Admin/hp-world-work/deepseek/probe.json';
const TASK = 'Viết một hàm JavaScript thuần debounce(fn, ms, {leading, trailing, maxWait}) đầy đủ, có JSDoc tiếng Việt, kèm 6 test node:test. Chỉ in mã.';
const t = () => performance.now();
async function timed(o) { const t0 = t(); const r = await chat(o); const ms = t() - t0; const out = r.usage?.completion_tokens || 0; return { ms: Math.round(ms), out, reasoning: r.usage?.completion_tokens_details?.reasoning_tokens || 0, tps: +(out / (ms / 1000)).toFixed(1), usd: +r.usd.toFixed(5), hit: r.usage?.prompt_cache_hit_tokens || 0, chars: r.text.length }; }

const res = {};
// 1. tốc độ theo cấu hình
for (const [k, o] of Object.entries({
  flash_nothink: { model: 'deepseek-flash', thinking: false },
  flash_think: { model: 'deepseek-flash', thinking: true },
  // pro_think (deepseek-v4-pro) đã bỏ: chủ dự án chỉ cho dùng Flash (số đo cũ 18/10 ở PHOI_HOP §1.1).
})) {
  try { res[k] = await timed({ ...o, messages: [{ role: 'user', content: TASK }], maxTokens: 64000, tag: `probe:${k}` }); } catch (e) { res[k] = { error: e.message.slice(0, 200) }; }
}
// 2. song song: 1 vs 16 lời gọi ngắn cùng lúc
{
  const one = () => timed({ model: 'deepseek-flash', thinking: false, messages: [{ role: 'user', content: 'Liệt kê 30 tên món ăn Hải Phòng, mỗi dòng một tên.' }], maxTokens: 2000, tag: 'probe:par' });
  const t0 = t(); const single = await one(); const t1 = t();
  const many = await Promise.all(Array.from({ length: 16 }, one)); const t2 = t();
  res.parallel = { single_ms: Math.round(t1 - t0), sixteen_wall_ms: Math.round(t2 - t1), per_call_ms_avg: Math.round(many.reduce((s, x) => s + x.ms, 0) / 16) };
}
// 3. cache: cùng tiền tố ~120k token gửi 2 lần
{
  const prefix = fs.readFileSync('C:/Users/Admin/hp-world/docs/ai/DS_HIEU_APP.md', 'utf8').repeat(2);
  const ask = (q) => timed({ model: 'deepseek-flash', thinking: false, messages: [{ role: 'user', content: prefix }, { role: 'user', content: q }], maxTokens: 500, tag: 'probe:cache' });
  const a = await ask('Một câu: app này là gì?'); const b = await ask('Một câu: máy chủ chạy ở đâu?');
  res.cache = { first: a, second: b };
}
fs.mkdirSync('C:/Users/Admin/hp-world-work/deepseek', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(res, null, 2));
console.log(JSON.stringify(res));
