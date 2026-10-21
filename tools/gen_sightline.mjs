// gen_sightline.mjs — Đợt 6 W6-A: TẦM NHÌN THÔNG theo ảnh Street View → tools/pano_loop/sightline_open.json
// (đầu vào của tools/process_buildings.mjs bước 9c3). Chạy từ GỐC repo: node tools/gen_sightline.mjs
// Nguồn: audit/sightline_v1/_index.json (tools/ai/ds_sightline.mjs — DeepSeek vision đọc 536 view mà tools/qa/pano_blockers.mjs
// đo thấy game có vật chắn < 8 m ở dải giữa ±20°: ảnh thật có vật đó không, ảnh thật thông tới đâu). Chỉ lấy view mà:
//   tin cậy ≥ 0,5; vật chắn KHÔNG có ("no"/"partly") trong ảnh thật; ảnh thật thông xa hơn vật chắn game ≥ 3 m; và (nhà SINH,
//   hoặc "no" + thông xa hơn ≥ 5 m, hoặc ảnh thật "open" tin cậy ≥ 0,6, hoặc vật chắn game dí < 4,5 m);
//   bỏ cầu (camera trên mặt cầu: tia −3° chạm chính mặt cầu — giả dương của đầu dò) và nhà ô dựng tay (cellKept: world.js);
//   bỏ thêm những view Opus đã xem ảnh và thấy vật chắn game là ĐÚNG/khó (EXCLUDE, lý do ghi kèm).
// Mỗi mục: {id, x, z, h (la bàn), clear (m — bán kính hình quạt cần thông), d (vật chắn game), kind, flags, ground (đất trống
// ảnh thật thấy ở dải giữa), hoard (Opus thấy rào/bạt quây trong ảnh → nhà SINH bị bỏ được thay bằng RÀO TÔN mặt trước), why}.
import fs from 'fs';

const IDX = JSON.parse(fs.readFileSync('audit/sightline_v1/_index.json', 'utf8')).views;
// Opus xem ảnh ghép (21/10/2026): vật chắn của game có thật / camera lệch GPS / đã có ngõ trong game
const EXCLUDE = {
  pano_161_h180: 'game đã có ngõ ở giữa; vật chắn chỉ ở mép dải',
  pano_345_h090: 'ngân hàng có lối xe chui qua (nhà vẫn có thật)',
  pano_363_h270: 'nhà góc có thật ở mép trái',
  pano_375_h090: 'dãy nhà thật ~10 m, lối nhỏ bên cạnh',
  pano_431_h045: 'quán cà phê thật ở mép trái',
  pano_434_h090: 'nhà thật bên trái, phố mở chéo phải',
  pano_009_h135: 'chữ HẢI PHÒNG đặt tay (không phải nhà)',
  pano_001_h315: 'ảnh thật hỏng (trang lỗi)',
  pano_535_h090: 'ảnh thật tối',
  // lượt 1 (Opus xem REAL | TRƯỚC | SAU): dọn chắn nhưng phía sau KHÔNG khớp ảnh → tệ hơn/không lợi
  pano_383_h000: 'sau nhà là bãi nhựa trống, ảnh thật là vườn cây rậm + sạp (DS 34→18) — cần cây, không phải dọn',
  pano_499_h225: 'camera game đứng trên vỉa sát dãy nhà (lệch phố), dọn lộ tường kế tiếp + mẩu cột',
  pano_499_h270: 'như h225',
  pano_229_h090: 'dãy cửa hàng thật ~11 m: bỏ lô SINH 6,6 m để lộ KHE trống giữa dãy nhìn từ h135 (ảnh: dãy liền)',
};
// rào tôn thay nhà SINH bị bỏ: chỉ khi Opus thấy rào/bạt quây THẬT ở mép vỉa trong ảnh (pano_445_h180 cũng là công trường nhưng
// ảnh thấy khe đất trống mở, không quây → không rào)
const HOARD_OK = { pano_132_h180: 'bạt quây công trường sát mép vỉa' };
const out = [], skipped = {};
const skip = (k) => { skipped[k] = (skipped[k] || 0) + 1; };
for (const v of IDX) {
  if (EXCLUDE[v.id]) { skip('opus_exclude'); continue; }
  if (v.place === 'bridge' || /^bridge_group/.test(v.name)) { skip('bridge'); continue; }
  if (v.kind === 'cellKept' || v.kind === 'prop') { skip(v.kind); continue; }
  if (v.confidence < 0.5) { skip('low_conf'); continue; }
  if (v.gameBlockerInReal === 'yes') { skip('blocker_real'); continue; }
  if (!(v.realNearDistM >= v.d + 3)) { skip('not_farther'); continue; }
  const synth = /SYNTH/.test(v.flags || '');
  const ok = synth || (v.gameBlockerInReal === 'no' && v.realNearDistM >= v.d + 5) || (v.realCentre === 'open' && v.confidence >= 0.6) || v.d < 4.5;
  if (!ok) { skip('weak'); continue; }
  const h = +v.id.split('_h')[1];
  // bán kính thông: tới trước vật thật gần nhất 2 m, không quá vật chắn game + 6 m, trần 15 m (hình quạt ±14° chỉ dọn GẦN camera
  // — nhà hai bên phố hẹp ở xa vẫn nằm trong quạt nếu R lớn)
  const clear = +Math.min(v.realNearDistM - 2, v.d + 6, 15).toFixed(1);
  out.push({ id: v.id, x: v.x, z: v.z, h, clear, d: v.d, kind: v.kind, flags: v.flags || '', ground: v.realOpenGround, hoard: !!HOARD_OK[v.id], why: `${v.realCentre} ${v.realNearDistM}m ${v.gameBlockerInReal} ${v.place}` });
}
out.sort((a, b) => (a.id < b.id ? -1 : 1));
fs.writeFileSync('tools/pano_loop/sightline_open.json', JSON.stringify({ v: 1, note: 'SINH bởi tools/gen_sightline.mjs từ audit/sightline_v1 — không sửa tay', views: out }, null, 0).replace(/\},\{/g, '},\n{'));
console.log(JSON.stringify({ views: out.length, skipped }));
