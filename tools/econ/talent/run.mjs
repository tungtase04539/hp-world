import fs from 'node:fs';
import path from 'node:path';
import {buildMatrix,simulateTalent} from './model.mjs';
const out=process.argv[2];
if(!out)throw Error('Explicit output directory required; historical ECON reports are read-only.');
fs.mkdirSync(out,{recursive:true});
const matrix=buildMatrix();
fs.writeFileSync(path.join(out,'tal-bal-matrix.json'),JSON.stringify(matrix,null,2)+'\n');
const mark=(run,prefix)=>[0,1,2,3].map(i=>run.milestones[prefix+i]??'>14').join('/');
const lines=['# TAL-BAL — 24 kịch bản hợp đồng', '',
  'Seed25; 14 ngày; TUT60 phút +15k lúc hoàn tất, truyện180 phút, đi lại5 phút/ngày; respec30k khi đã học nút (ngày2)/ready ngày9. Cây0 không xin respec. Mức peak là chiến lược học khi đủ điểm/mốc. Chưa nghiệm thu service thật.', '',
  '| Phút/ngày | Vai | Nguồn (chi thật) | Sink | Ví chi thật | Ví tiết kiệm | XP/điểm | Xe mua 0/1/2/3 | Đủ tiền trang phục (tiết kiệm) |',
  '|---|---|---:|---:|---:|---:|---|---|---|'];
for(const s of matrix.scenarios) {
  const paid=s.lanes.peak_spend,save=s.lanes.peak_save;
  lines.push(`| ${s.minutes} | ${s.role} | ${paid.totals.source} | ${paid.totals.sink} | ${paid.totals.wallet} | ${save.totals.wallet} | ${paid.totals.xp}/${paid.totals.points} | ${mark(paid,'bought_vehicle')} | ${save.milestones.afford_outfit??'>14'} |`);
}
lines.push('',`p50 ví chi thật của24 kịch bản: ${matrix.scenarioP50}. Đây không phải phân vị người chơi thật.`, '',
  'Nguồn/sink đầy đủ và mốc của cả6 mức zero/entry/middle/late/peak/two_peaks nằm JSON cùng thư mục. Không dùng giá/cap điều chỉnh; vốn150k chỉ ghi một lần. Tour/thuyền/diễn chưa có adapter trả lương nên dùng bao dưới không trả tiền cho phần thay nghề. Mốc đỉnh là tiến độ đầu buổi, có thể chậm hơn XP cuối buổi một ngày.');
fs.writeFileSync(path.join(out,'tal-bal-scenarios.md'),lines.join('\n')+'\n');
for(const minutes of [30,120,240])fs.writeFileSync(path.join(out,`tal-bal-ledger-${minutes}.json`),
  JSON.stringify(simulateTalent({minutes,stage:'two_peaks',role:'craft',tutorial:true,respec:true,spend:true}),null,2)+'\n');
console.log(JSON.stringify({scenarios:matrix.scenarios.length,sensitivity:matrix.sensitivity.length,scenarioP50:matrix.scenarioP50,integrationAccepted:false}));
