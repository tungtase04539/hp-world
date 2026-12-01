// TEACHER1 — cô giáo áo dài: Meshy multi-image → remesh → rig → clip thư viện. Sổ riêng, trần riêng.
//   node meshy_run.mjs <gen|remesh|rig|anim|motion|retarget|balance> [--run a1] [--views dir] [--poly 30000] [--height 1.6]
// Mỗi bước lưu handle trước khi chờ; chạy lại = nhận lại task cũ (client không bao giờ POST lại cùng tag).
import fs from 'node:fs';
import path from 'node:path';
import { makeClient, imageData } from '../../ai/meshy.mjs';
const ROOT = 'C:/Users/Admin/hp-world-work/char/teacher1/meshy';
const RUN_CAP = 200; // trần việc này (chủ dự án cho tối đa 450; số dư lúc bắt đầu 354)
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const run = arg('run', 'a1'), step = process.argv[2];
const client = makeClient({ root: ROOT });
const hfile = name => path.join(ROOT, `${run}_${name}_handle.json`);
const rfile = name => path.join(ROOT, `${run}_${name}_result.json`);
const load = f => JSON.parse(fs.readFileSync(f, 'utf8'));
async function stage(name, endpoint, params, maxCredits) {
  fs.mkdirSync(ROOT, { recursive: true });
  const handle = await client.createTask(endpoint, params, { tag: `${run}_${name}`, maxCredits, runCap: RUN_CAP });
  fs.writeFileSync(hfile(name), JSON.stringify(handle));
  const task = await client.waitTask(handle, { timeoutMs: 3600000, pollMs: 10000 });
  fs.writeFileSync(rfile(name), JSON.stringify({ id: task.id, status: task.status, consumed_credits: task.consumed_credits ?? null, files: task.files }, null, 1));
  console.log(JSON.stringify({ step: name, id: task.id, status: task.status, credits: task.consumed_credits ?? null, files: (task.files || []).map(f => typeof f === 'string' ? f : f.file ?? f) }));
  return task;
}
if (step === 'balance') console.log(JSON.stringify({ ...(await client.balance()), ledger: client.state().used }));
else if (step === 'gen') {
  const dir = arg('views');
  const order = ['front', 'back', 'left', 'right'].map(v => path.join(dir, v + '.png')).filter(f => fs.existsSync(f));
  if (order.length < 3 || !order[0].endsWith('front.png')) throw Error('Cần front.png + ít nhất 2 góc');
  await stage('gen', '/openapi/v1/multi-image-to-3d', { image_urls: order.map(imageData), ai_model: 'meshy-7.1', geometry_resolution: '2k', should_texture: true, enable_pbr: true, texture_resolution: '4k', should_remesh: false, pose_mode: 'a-pose', image_enhancement: false }, 40);
} else if (step === 'remesh') {
  await stage('remesh' + arg('poly', '30000'), '/openapi/v1/remesh', { input_task_id: load(hfile('gen')).id, topology: 'triangle', target_polycount: Number(arg('poly', '30000')), target_formats: ['glb'] }, 5);
} else if (step === 'rig') {
  await stage('rig', '/openapi/v1/rigging', { input_task_id: load(hfile('remesh' + arg('poly', '30000'))).id, height_meters: Number(arg('height', '1.6')) }, 5);
} else if (step === 'anim') {
  const ids = arg('ids', '0,25,41,278,290,56').split(',').map(Number);
  await stage('anim' + arg('set', ''), '/openapi/v1/animations', { rig_task_id: load(hfile('rig')).id, action_ids: ids }, 3 * ids.length);
} else if (step === 'motion') {
  // Clip nhận hoa: thư viện không có động tác đưa hai tay nhận đồ ở tầm ngực ⇒ Text to Motion (prime) rồi gán vào rig.
  await stage('motion_' + arg('name', 'receive'), '/openapi/v1/text-to-motion', { mode: 'prime', duration: Number(arg('duration', '6')), prompt: fs.readFileSync(arg('prompt-file'), 'utf8').trim() }, 10);
} else if (step === 'retarget') {
  await stage('retarget_' + arg('name', 'receive'), '/openapi/v1/animations', { rig_task_id: load(hfile('rig')).id, motion_task_id: load(path.join(ROOT, `${arg('motion-run', run)}_motion_${arg('name', 'receive')}_handle.json`)).id }, 3);
} else throw Error('gen|remesh|rig|anim|motion|retarget|balance');
