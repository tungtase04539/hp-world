// Reproducible 21-day scenarios; reads the actual wage/quest/catalog policy.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { jobWage, jobLevel } from '../js/shared/jobs3.js';
import { TIERS, VEHICLES, CLOTHES, SPIN_PRICE } from '../js/shared/economy.js';
const root=new URL('../',import.meta.url), read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const balance=read('content/dot3q/balance.json');
const daily=read('content/dot3q/daily.json').quests,weekly=read('content/dot3q/weekly.json').quests;
const avgReward=list=>list.reduce((n,q)=>n+(q.rewards?.money??0),0)/Math.max(1,list.length);
const profiles=[{id:'it',name:'Ít',minutes:30,dailies:1,weeklies:1,spins:0},{id:'vua',name:'Vừa',minutes:120,dailies:3,weeklies:2,spins:1},{id:'cham',name:'Chăm',minutes:240,dailies:3,weeklies:2,spins:3}];
const milestoneCosts=[VEHICLES[0].price,...TIERS.slice(1).map((_,i)=>VEHICLES[0].price+TIERS.slice(1,i+2).reduce((s,t)=>s+t.price,0))];
const results=[];
for(const profile of profiles){
  let xp=0, wallet=balance.startMoney, source=balance.startMoney,sink=0,next=0, totalMinutes=0, firstOutfit=null;
  const rows=[],milestones=[];
  for(let day=1;day<=21;day++){
    let income=0, costs=0, earned=0;
    for(let m=10;m<=profile.minutes;m+=10){
      const level=jobLevel(xp),band=level>=10?10:level>=5?5:1,gross=balance.salaries.shipper[band],cost=1000;
      const net=jobWage({base:gross-cost,minutesWorked:m,earnedToday:earned,dailyCap:day<=3?balance.dailyCapFirst72h:balance.dailyCapLater});
      xp+=Math.floor(gross/1000);earned+=net;income+=net;costs+=cost;totalMinutes+=10;
      if(firstOutfit===null && balance.startMoney+source-balance.startMoney+income >= CLOTHES[0].price)firstOutfit=totalMinutes;
    }
    const questIncome=Math.floor(avgReward(daily)*profile.dailies+(day%7===0?avgReward(weekly)*profile.weeklies:0));
    // Free spin: conservative late-game duplicate = 6k. First two grants are inventory, not currency.
    const freeRefund=day>2?6000:0;
    source+=income+questIncome+freeRefund;wallet+=income+questIncome+freeRefund;
    let purchase=0;
    // Vehicle lane. Outfit affordability measured separately; never count the same money twice.
    while(next<4){const charge=next===0?VEHICLES[0].price:TIERS[next].price;if(wallet<charge)break;wallet-=charge;purchase+=charge;milestones[next]=day;next++;}
    const spins=Math.min(profile.spins,Math.floor(wallet/SPIN_PRICE));
    const spinSink=spins*(SPIN_PRICE-6000);wallet-=spinSink;sink+=purchase+spinSink;
    rows.push({day,income,questIncome,jobCost:costs,freeRefund,purchase,paidSpins:spins,spinSink,wallet,source,sink});
  }
  results.push({...profile,firstOutfitMinutes:firstOutfit,milestones,rows});
}
const report={version:1,assumptions:{days:21,job:'shipper',contractMinutes:10,startMoney:balance.startMoney,questDailyMean:avgReward(daily),questWeeklyMean:avgReward(weekly),milestoneCosts,firstOutfitPrice:CLOTHES[0].price,optionalSpins:'after vehicle purchases; assume common duplicates; 2% rare refund makes slightly more money; fresh accounts have less refund'},results};
// Owner DEMO_DECISIONS: executable acceptance for the declared medium scenario.
// This certifies the model only; route timings and actual earnings need playtest.
const medium=results.find(r=>r.id==='vua');
assert.ok(medium.firstOutfitMinutes>=120&&medium.firstOutfitMinutes<=180,'first outfit must take 2–3 job hours');
assert.equal(medium.milestones[0],1,'basic vehicle on day 1');
assert.ok(medium.milestones[1]>=3&&medium.milestones[1]<=4,'fine vehicle on days 3–4');
assert.equal(medium.milestones[2],7,'VIP on day 7');
assert.ok(medium.milestones[3]>=14&&medium.milestones[3]<=21,'prestige on days 14–21');
report.demoDecision7={status:'PASS_SIMULATION',firstOutfitMinutes:medium.firstOutfitMinutes,vehicleDays:medium.milestones};
const dir=new URL('../docs/economy/',import.meta.url);fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(new URL('simulation.json',dir),JSON.stringify(report,null,2)+'\n');
const table=['| Nhịp | Phút nghề/ngày | Bộ đầu (giờ nghề) | Thường | Khá | VIP | Đại gia | Tiền còn ngày 21 | Nguồn / tiêu 21 ngày |','|---|---:|---:|---:|---:|---:|---:|---:|---:|'];
for(const r of results){const last=r.rows.at(-1);table.push(`| ${r.name} | ${r.minutes} | ${(r.firstOutfitMinutes/60).toFixed(2)} | ${[0,1,2,3].map(i=>r.milestones[i]??'>21').join(' | ')} | ${last.wallet.toLocaleString('vi-VN')} | ${last.source.toLocaleString('vi-VN')} / ${last.sink.toLocaleString('vi-VN')} |`);}
const text=`# Mô phỏng D1 — 21 ngày\n\nSinh lại: \`node tools/economy_sim.mjs\`. Tiền là đơn vị trong game. Ngày tính theo thời gian thực Việt Nam.\n\n${table.join('\n')}\n\nXe tính theo một lộ trình mua/nâng liên tiếp; bộ đầu là khả năng mua theo nhánh tiết kiệm riêng, chưa tiêu xe/quay. Không cộng hai lộ trình vào cùng số dư. Khởi điểm ${balance.startMoney}, giá bộ đầu ${CLOTHES[0].price}.\n\nGiả định hợp đồng shipper 10 phút, chi phí 1.000, XP và mức lương đọc trực tiếp Đợt 3; có giảm lương sau 150/240 phút. Không tự thưởng tiền nhiệm vụ ngày/tuần: dữ liệu hiện chỉ có XP (${avgReward(daily)} / ${avgReward(weekly)} tiền trung bình). Tiền nhiệm vụ sẽ tự được tính khi nội dung cập nhật. Không giả định mở thêm nghề.\n\nLượt quay trả phí là lựa chọn sau mua/nâng xe: ít 0, vừa 1, chăm 3 mỗi ngày nếu đủ tiền; hoàn trùng thường 6.000. Lượt miễn phí sau hai ngày giả định trùng thường. Đồ mới không sinh tiền, nên đây hơi thiên về nguồn cao cho tài khoản mới. Hiếm trùng trả 18.000 làm nguồn cao hơn; kiểm toán base RNG và bảo hiểm nằm trong economy.test.js.\n\nNguồn = khởi điểm + lương ròng + nhiệm vụ tiền + hoàn miễn phí. Tiêu = mua/nâng + phí quay trừ hoàn; chi phí nghề đã trừ trước lương ròng, không tính hai lần. Có thể đối soát \`source - sink = wallet\` từng hàng.\n\nKhông có giao dịch người chơi, không đổi tiền thật, giá cố định và chỉ đồ trang trí: không có thị trường để giá tăng theo cung tiền. Số dư vẫn tăng nếu không tiêu, đặc biệt sau tầng cuối; KHÔNG tuyên bố nguồn/tiêu bằng nhau hay dùng mô phỏng làm bằng chứng kinh tế thật không lạm phát. Theo dõi economy_daily theo tuần, tổng nguồn/tiêu và phân vị số dư; thay giá bằng catalog version mới, không sửa quyền sở hữu/sổ cái cũ. Biểu đồ SVG dưới đây chỉ phản ánh các giả định đã nêu.\n\n![Số dư qua 21 ngày](balance.svg)\n`;
fs.writeFileSync(new URL('BALANCE.md',dir),text);
const colors=['#278e94','#b83138','#72529b'],max=Math.max(...results.flatMap(r=>r.rows.map(d=>d.wallet))),sx=d=>65+(d-1)*34,sy=v=>310-v/max*250;
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="860" height="400" viewBox="0 0 860 400" role="img" aria-label="Số dư theo ngày"><rect width="860" height="400" fill="#fff3db"/><g font-family="sans-serif" fill="#092a2e"><text x="65" y="28" font-size="20">D1 — số dư sau mua xe / nâng tầng / quay</text><path d="M65 55V310H770" fill="none" stroke="#739e9c"/><text x="20" y="65">${Math.ceil(max/1000000)}M</text><text x="35" y="313">0</text>`;
for(let d=1;d<=21;d+=4)svg+=`<text x="${sx(d)}" y="335">${d}</text>`;
results.forEach((r,i)=>{svg+=`<polyline points="${r.rows.map(d=>`${sx(d.day)},${sy(d.wallet)}`).join(' ')}" fill="none" stroke="${colors[i]}" stroke-width="3"/><text x="${65+i*230}" y="375" fill="${colors[i]}">${r.name} · ${r.minutes} phút/ngày</text>`;});
fs.writeFileSync(new URL('balance.svg',dir),svg+'</g></svg>');
for(const r of results)for(const row of r.rows)if(row.source-row.sink!==row.wallet)throw new Error('unbalanced_simulation');
console.log(table.join('\n'));
