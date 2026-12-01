import * as HPW from '../env.mjs';
// memfloor.mjs — nâng --memory/NEED_MB của mọi việc CHƯA chạy (--assets lite + --deps) lên sàn MEM_FLOOR_MB của specq, ở laptop.
// 06/11 (§8e #31). Chạy: node memfloor.mjs [--dry]. Bản trên VPS: memfloor_vps.sh (cùng luật, sed tại chỗ).
import fs from 'node:fs';
import { MEM_FLOOR_MB } from '../specq.mjs';
const PD = HPW.HPW_PD, dry = process.argv.includes('--dry');
const DIRS = ['box/queue-vps', 'box/queue-vps2', 'box/queue2', 'jobs/queue'];
let n = 0;
for (const d of DIRS) for (const f of fs.readdirSync(`${PD}/${d}`).filter((x) => /\.(job|sent)$/.test(x))) {
  const base = f.replace(/\.(job|sent)$/, ''); if (fs.existsSync(`${PD}/${d}/${base}.done`)) continue;   // đã chạy xong
  const p = `${PD}/${d}/${f}`, s = fs.readFileSync(p, 'utf8');
  if (!/--assets lite/.test(s) || !/--deps/.test(s)) continue;
  const mm = s.match(/--memory (\d+)(g|m)?\b/i), mb = mm ? (mm[2] && mm[2].toLowerCase() === 'g' ? +mm[1] * 1024 : +mm[1]) : 0;
  let t = s;
  if (mb && mb < MEM_FLOOR_MB) t = t.replace(/--memory \d+(g|m)?\b/i, `--memory ${MEM_FLOOR_MB}m`);
  t = t.replace(/^NEED_MB=(\d+)$/m, (x, v) => (+v < MEM_FLOOR_MB ? `NEED_MB=${MEM_FLOOR_MB}` : x));
  if (t !== s) { n++; if (!dry) fs.writeFileSync(p, t); }
}
console.log(`${dry ? '[dry] ' : ''}nâng sàn bộ nhớ: ${n} tệp (sàn ${MEM_FLOOR_MB} MB)`);
