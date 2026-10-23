// tools/qa/lm_compare.mjs — CHỤP SO 3 PHÍA cho builder địa danh ĐỢT 2 (thay GLB Meshy bằng js/lm/): GLB cũ (?lmproc=off) | THỦ TỤC |
// ẢNH THẬT (pano gần nhất, cắt đúng FOV game như pano_pair.py) — cùng vị trí/hướng/FOV. Thêm 4 góc "cam" quanh công trình (không có
// ảnh thật) để xem khối/mái. Ảnh thật chỉ ĐỐI CHIẾU NỘI BỘ (audit/), không phát hành.
// usage: node tools/qa/lm_compare.mjs --port 9101 --name nhatho --survey C:/…/lm2_survey.json --out <dir>
//        [--proc-qs "&lmproc=only:nhatho"] (mặc định: URL thường = các module đang bật) [--quality full] [--max 8] [--no-cam]
//        [--skip-shoot] (chỉ ghép lại từ PNG đã có) [--chunk N]
// Ra: <dir>/glb/*.png, <dir>/proc/*.png, <dir>/tri/<view>.jpg (3 khung có nhãn), <dir>/views.json, <dir>/_shoot_*.json.
// Giữ KHOÁ GPU qua shoot.mjs (HPW_GPU=dgpu|igpu); chạy dưới `gpulock.mjs run` thì tái nhập.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; }, has = (k) => A.includes('--' + k);
const NAME = opt('name'), OUT = path.resolve(opt('out', 'lm_compare_' + NAME)), PORT = opt('port', '9101');
if (!NAME || !opt('survey')) { console.error('cần --name <tên> --survey <lm2_survey.json>'); process.exit(2); }
const S = JSON.parse(fs.readFileSync(opt('survey'), 'utf8')).items[NAME];
if (!S) { console.error('không có trong survey:', NAME); process.exit(2); }
const views = S.panos.slice(0, +opt('max', 8)).map((p) => ({ id: p.id, kind: 'pano', X: p.X, Z: p.Z, h: p.h }));
if (!has('no-cam') && S.glbFit) {   // 4 góc chéo quanh tâm GLB, nhìn xuống nhẹ, xa ~1,5 × cạnh lớn
  const f = S.glbFit, d = Math.max(30, 1.5 * Math.max(S.glbBox ? S.glbBox.w : 30, S.glbBox ? S.glbBox.d : 30));
  for (let i = 0; i < 4; i++) views.push({ id: `cam_${NAME}_${i}`, kind: 'cam', x: f.cx, z: f.cz, yaw: f.th + Math.PI / 4 + i * Math.PI / 2, pitch: 0.32, dist: d });
}
fs.mkdirSync(OUT, { recursive: true });
const VF = path.join(OUT, 'views.json');
fs.writeFileSync(VF, JSON.stringify(views, null, 1));
if (!has('skip-shoot')) {
  for (const [sub, qs] of [['glb', '&lmproc=off'], ['proc', opt('proc-qs', '')]]) {
    const args = [path.join(HERE, 'shoot.mjs'), '--port', PORT, '--out', path.join(OUT, sub), '--views', VF, '--quality', opt('quality', 'full'),
      '--w', '1280', '--h', '634', '--traffic', 'off', ...(qs ? ['--qs', qs] : []), ...(opt('chunk') ? ['--chunk', opt('chunk')] : [])];
    console.error(`[lm_compare] chụp ${sub} (${qs || 'URL thường'}) — ${views.length} view`);
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 << 20 });
    fs.writeFileSync(path.join(OUT, `_shoot_${sub}.json`), r.stdout || '');
    if (r.status) { console.error(r.stderr.slice(-2000)); process.exit(r.status); }
    try { const j = JSON.parse(r.stdout); console.error(`[lm_compare] ${sub}: lỗi JS ${j.errors ? j.errors.length : '?'} · tier ${j.tier} · ${j.gpu}`); } catch (e) { /* in thô */ }
  }
}
const py = spawnSync('python', ['-I', path.join(HERE, 'lm_triptych.py'), OUT, NAME], { encoding: 'utf8' });
process.stdout.write(py.stdout || ''); if (py.status) { console.error(py.stderr); process.exit(py.status); }
