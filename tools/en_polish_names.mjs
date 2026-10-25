// Keep Vietnamese place names intact in English player-facing copy.
import fs from 'node:fs';

const files = [
  'js/i18n.js', 'js/i18n_dot1.js', 'js/i18n_dot2.js', 'js/i18n_dot3q.js',
  'js/landmarks.js', 'js/npcs.js', 'js/guide.js', 'js/demo_content.js',
  'js/demo_content_online.js', 'js/ui/story3.js', 'js/ui/onboarding3.js',
  'js/brand.js', 'js/club_app.js', 'js/demo_feedback.js', 'js/dot3q.js',
  'js/map2/index.js', 'js/shared/badges.js', 'js/shared/club.js',
  'js/ui/photo4.js', 'js/ui/platform.js', 'js/ui/tutorial3_practice.js',
  'js/ui/wardrobe.js',
];
const names = [
  ['Hai Phong', 'Hải Phòng'], ['Hoang Van Thu', 'Hoàng Văn Thụ'],
  ['Tam Bac', 'Tam Bạc'], ['Le Chan', 'Lê Chân'], ['Ben Binh', 'Bến Bính'],
  ['Ben Nghieng', 'Bến Nghiêng'], ['Cam river', 'sông Cấm'],
  ['Sat Market', 'Chợ Sắt'], ['Sat market', 'Chợ Sắt'],
  ['Nghe temple', 'đền Nghè'], ['Cat Ba', 'Cát Bà'], ['Do Son', 'Đồ Sơn'],
  ['Hon Dau', 'Hòn Dấu'], ['Lan Ha', 'Lan Hạ'], ['Bao Dai', 'Bảo Đại'],
  ['An Bien', 'An Biên'], ['Phuc Lam', 'Phúc Lâm'], ['Quan Lon Tuan Tranh', 'Quan Lớn Tuần Tranh'],
  ['Pho Cang', 'Phố Cảng'], ['Ngo Quyen', 'Ngô Quyền'], ['Tran Phu', 'Trần Phú'],
  ['Du Hang', 'Dư Hàng'], ['Tam Ky', 'Tam Kỳ'], ['Hang Kenh', 'Hàng Kênh'],
  ['Nha Ken', 'Nhà Kèn'], ['Viet Tiep', 'Việt Tiệp'], ['Binh Bridge', 'Cầu Bính'],
  ['Nghe Temple', 'Đền Nghè'], ['Cam River', 'sông Cấm'],
];
let count = 0;
for (const file of files) {
  let source = fs.readFileSync(file, 'utf8');
  for (const [oldName, newName] of names) {
    const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(escaped, 'g');
    const hits = source.match(pattern)?.length || 0;
    if (process.argv.includes('--fix') && hits) source = source.replace(pattern, newName);
    else if (hits) console.error(`${file}: ${hits} × ${oldName}`);
    count += hits;
  }
  if (process.argv.includes('--fix')) fs.writeFileSync(file, source);
}
console.log(`${count} unaccented place-name occurrences${process.argv.includes('--fix') ? ' corrected' : ''}`);
if (count && !process.argv.includes('--fix')) process.exitCode = 1;
