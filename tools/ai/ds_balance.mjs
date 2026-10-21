// ds_balance.mjs — số dư tài khoản DeepSeek (GET /user/balance, không tốn tiền). KHÔNG in/log key.
// 21/10/2026: tài khoản hết tiền (HTTP 402 "Insufficient Balance") làm dừng mọi việc DeepSeek; vòng chờ của tác tử dùng lệnh này
// cùng `ds_offpeak.mjs ready` để chỉ chạy khi CÓ TIỀN và đang thấp điểm.
// Dùng: node tools/ai/ds_balance.mjs [minUsd=1]   → in JSON {available, usd}; exit 0 nếu còn ≥ minUsd, 1 nếu không, 2 nếu lỗi mạng/key.
import fs from 'fs';

const KEY_FILE = 'C:/Users/Admin/.deepseek/key';

export async function balance() {
  const k = (process.env.DEEPSEEK_API_KEY || (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8') : '')).trim();
  if (!k) throw new Error('thiếu DeepSeek key');
  const r = await fetch('https://api.deepseek.com/user/balance', { headers: { Authorization: `Bearer ${k}` } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const usd = (j.balance_infos || []).filter((b) => b.currency === 'USD').reduce((s, b) => s + Number(b.total_balance || 0), 0);
  return { available: !!j.is_available, usd };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/ai/ds_balance.mjs')) {
  const min = Number(process.argv[2] || 1);
  try {
    const b = await balance();
    console.log(JSON.stringify(b));
    process.exitCode = b.available && b.usd >= min ? 0 : 1;   // không process.exit(): Node trên Windows có thể crash UV_HANDLE_CLOSING khi fetch còn đóng dở
  } catch (e) {
    console.log(JSON.stringify({ error: String(e.message || e) }));
    process.exitCode = 2;
  }
}
