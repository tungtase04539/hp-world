import fs from 'node:fs';
import path from 'node:path';
const dir = 'C:/Users/Admin/hp-world-work/phaseD/fix-feet-ref/after';
const before = JSON.parse(fs.readFileSync(path.join(dir, 'before_full.json')));
const after = JSON.parse(fs.readFileSync(path.join(dir, 'after_full.json')));
const names = ['asphalt', 'sidewalk', 'grass', 'lake', 'plaza', 'bridge'];
const label = { asphalt: 'Nhựa đường', sidewalk: 'Vỉa hè', grass: 'Cỏ', lake: 'Dải ven hồ', plaza: 'Quảng trường', bridge: 'Cầu' };
const rows = names.map(name => {
  const b = before.spots.find(s => s.name === name), a = after.spots.find(s => s.name === name);
  return `<section><h2>${label[name]} · ${Math.round((b?.errorM || 0) * 100)} cm → ${Math.round((a?.errorM || 0) * 100)} cm</h2><div><figure><img src="before_full_${name}.png"><figcaption>Trước</figcaption></figure><figure><img src="after_full_${name}.png"><figcaption>Sau · full</figcaption></figure><figure><img src="after_lite_${name}.png"><figcaption>Sau · lite</figcaption></figure></div></section>`;
}).join('\n');
fs.writeFileSync(path.join(dir, 'quick_review.html'), `<!doctype html><html lang="vi"><meta charset="utf-8"><title>FIX-FEET · xem nhanh</title><style>body{background:#171b20;color:#eee;font:16px system-ui;margin:24px}section{margin:32px 0}section>div{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0}img{width:100%;height:auto}figcaption{padding:6px;color:#b9d8ee}h2{margin:0 0 12px;font-size:20px}</style><h1>FIX-FEET · trước / sau cùng góc</h1>${rows}</html>`);
