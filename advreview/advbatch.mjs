import * as HPW from '../phaseD/env.mjs';
// advbatch.mjs — chạy advreview.mjs cho mọi args/*.json theo thứ tự tên tệp, tối đa N lượt song song (gộp noibo vẫn tuần tự nhờ
// khoá noibo.lockdir trong bước Apply). Bỏ qua tag đã có state/<tag>.done. Ghi state/<tag>.done|.fail và dòng ADV_* vào final_gate.log.
//   node advbatch.mjs [--n 3]
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const D = `${HPW.HPW_WORK}/advreview`, ST = `${D}/state`, L = `${HPW.HPW_WORK}/phaseD/final_gate.log`;
const N = Number(process.argv[process.argv.indexOf('--n') + 1]) || 3;
fs.mkdirSync(ST, { recursive: true });
const hm = () => new Date().toTimeString().slice(0, 5);
const queue = fs.readdirSync(`${D}/args`).filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ f, tag: JSON.parse(fs.readFileSync(`${D}/args/${f}`, 'utf8')).tag }))
  .filter((x) => !fs.existsSync(`${ST}/${x.tag}.done`) && !fs.existsSync(`${ST}/${x.tag}.running`));
let active = 0;
const next = () => {
  while (active < N && queue.length) {
    const { f, tag } = queue.shift(); active++;
    fs.writeFileSync(`${ST}/${tag}.running`, hm());
    fs.appendFileSync(L, `ADV_START ${tag} ${hm()}\n`);
    const out = fs.openSync(`${ST}/${tag}.out`, 'w');
    const p = spawn('node', [`${D}/advreview.mjs`, '--args', `${D}/args/${f}`], { cwd: D, stdio: ['ignore', out, out], windowsHide: true });
    p.on('close', (code) => {
      fs.rmSync(`${ST}/${tag}.running`, { force: true });
      fs.writeFileSync(`${ST}/${tag}.${code === 0 ? 'done' : 'fail'}`, `${hm()} rc=${code}`);
      let cost = '?'; try { cost = JSON.parse(fs.readFileSync(`${ST}/${tag}.out`, 'utf8').slice(fs.readFileSync(`${ST}/${tag}.out`, 'utf8').indexOf('{'))).cost; } catch {}
      fs.appendFileSync(L, `ADV_DONE ${tag} rc=${code} cost=${cost} ${hm()}\n`);
      active--; next(); if (!active && !queue.length) fs.appendFileSync(L, `ADV_BATCH_EMPTY ${hm()}\n`);
    });
  }
};
next();
