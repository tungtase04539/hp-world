// Keep the reviewable specification table aligned with the runtime contract.
import fs from 'node:fs';
import { STEPS,CHAPTERS } from '../../js/coach/catalog.js';
const file=new URL('../../phaseD/tut/TUT_SPEC.md',import.meta.url);
const rows=STEPS.map((s,i)=>{
  const last=STEPS[i+1]?.chapter!==s.chapter,reward=last?[2000,2000,3000,3000,2000,3000][s.chapter].toLocaleString('vi-VN')+' đ/chương (TUT-B)': '0';
  return `| ${i+1}. \`${s.id}\` · ${CHAPTERS[s.chapter]} | ${s.minutes} | ${s.text} | \`${s.event}\` | ${reward}${s.id==='keys'?' + gói đồ + lễ ảnh':''} | ${s.branch}${s.online?' · online':''} |`;
});
const table='| Bước/chương | Phút | Một thao tác có ích | Sự kiện hoàn thành | Thưởng dự kiến | Phụ thuộc |\n|---|---:|---|---|---|---|\n'+rows.join('\n')+'\n';
const content=fs.readFileSync(file,'utf8').split('<!-- STEP_TABLE -->')[0]+'<!-- STEP_TABLE -->\n\n'+table;
fs.writeFileSync(file,content);
console.log(`${STEPS.length} steps · ${STEPS.reduce((n,s)=>n+s.minutes,0)} minutes`);
