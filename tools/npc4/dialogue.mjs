import fs from 'node:fs';
const vi={
 P1:['Bánh đa vừa chín đây, ăn gì chưa?','Ít hành à? Để tôi nhớ nhá.','Bát còn nóng, cầm từ từ thôi.','Mưa rồi, kéo ghế vào đây ngồi.'],
 P2:['Gói của bạn đây, kiểm lại nhá.','Đợi mình dựng xe một chút.','May quá, đến trước cơn mưa rồi.','Đường kia đông, mình vòng lối này.'],
 P3:['Đứng nép bên này, tôi bê qua đã.','Nặng phết đấy, cùng giữ một tay nào.','Nghỉ tí, uống ngụm nước đã.','Xong chuyến này là về ăn cơm.'],
 P4:['Ra đây hóng gió cùng tôi nào.','Cứ chậm thôi, có vội gì đâu.','Sáng nay mát, đi một vòng nhể.','Ghế còn chỗ, ngồi nghỉ đã.'],
 P5:['Tan học rồi, đi cùng bọn mình không?','Đợi tí, mình cất quyển vở đã.','Ra ghế ngồi chill một lát nhé.','Mai có bài nhóm, nhớ mang giấy nhá.'],
 P6:['Ngồi đây nghe một đoạn nhé.','Dây hơi chùng, đợi mình chỉnh tí.','Đoạn này mình vừa nghĩ ra sáng nay.','Gió to quá, giữ hộ tờ giấy nhá.']
};
const f='content/npc4/dialogue.json',d=JSON.parse(fs.readFileSync(f));
for(const [id,lines] of Object.entries(vi))lines.forEach((line,i)=>d.characters[id][i].vi=line);
fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');
