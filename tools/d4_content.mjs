// Original, bilingual D4 content. Run once to regenerate the reviewed catalog.
import fs from 'node:fs';
const dir = new URL('../content/dot3q/', import.meta.url);
const read = n => JSON.parse(fs.readFileSync(new URL(n + '.json', dir), 'utf8'));
const write = (n, d) => fs.writeFileSync(new URL(n + '.json', dir), JSON.stringify(d, null, 2) + '\n');
const L = (vi, en) => ({ vi, en });
const target = landmarkId => ({ landmarkId, radiusM: 4 });
const npc = npcId => ({ npcId, radiusM: 4 });
const step = (id, kind, to, vi, en) => ({ id, kind, target: to, text: L(vi, en) });
const quest = (id, kind, title, summary, giver, steps, extra = {}) => ({ id, version: 2, kind, status: 'reviewed', phase: 'personal', title, summary, giver: { npcId: giver }, requires: {}, repeat: { mode: kind === 'daily' ? 'daily' : kind === 'weekly' ? 'weekly' : 'once' }, steps, rewards: {}, deskFallback: true, ...extra });

// Each chapter follows one keepsake through three different misunderstandings.
// Neighborhoods are story settings, not current administrative boundary data.
const scenes = [
  [4,1,'Hàng Kênh','nghiem_buu','dinhhk','Chiếc cúc trong phong bì','The button in the envelope',
   'Phong bì kẹp ở trang 7 cứ kêu lách cách. Bác Nghiêm bảo chắc ai gửi nhầm đồ. Mở ra mới thấy một chiếc cúc áo xanh, chỉ còn vướng sợi chỉ vàng.',
   'The envelope on page 7 rattles. Mr. Nghiem suspects a packing mistake. Inside is a blue button with a yellow thread.',
   'Bác định bỏ nó vào hộp đồ thất lạc. Nhưng bên ngoài có hình đèn cửa sổ, cùng nét đáy còn hở. Người gửi có viết thêm: đừng tìm áo giống hệt, tìm chỗ có người biết khâu.',
   'He was going to file it as lost property. The envelope bears the unfinished window lamp and a note: look for someone who can sew, not a matching coat.',
   'Đến bảng tin Đình Hàng Kênh, xem mảnh giấy ghi cách luồn chỉ; không vào khu thờ tự.',
   'At the public board outside Dinh Hang Kenh, read the threading note. Stay outside the worship area.',
   'À, cúc không rơi từ áo nào cả. Người ta gửi mẫu cho buổi vá áo ở đầu ngõ. Bác cứ lo trả lại đúng chủ, hóa ra chủ muốn cho hàng xóm dùng chung.',
   'The button was a sample for a neighborhood mending afternoon. Its owner wanted to share it, rather than have it returned.',
   'Cất cúc vào túi giấy, ghi “ai cần cứ hỏi”. Bác để cuộn chỉ bên cạnh, thế là người tới sau khỏi phải tìm. Trang 7 giữ cả vết chỉ rút, không tẩy đi nữa.',
   'Keep it in a paper pouch marked “ask if you need one.” He leaves thread beside it. Page 7 keeps its little thread mark.'],
  [4,2,'Hàng Kênh','nghiem_buu','dinhhk','Sợi chỉ không cùng màu','A different thread',
   'Bác Nghiêm đã tìm được chỉ xanh, nhưng tờ mẫu lại ghi chỉ vàng. “Khâu thế lộ hết, hay là mình chờ cuộn đúng màu?” Bác đặt hai cuộn xuống, chưa dám gửi.',
   'Mr. Nghiem found blue thread, yet the sample asks for yellow. He wonders whether to wait for a matching spool.',
   'Trong sổ có hình tay áo bé, đường khâu xiêu một đoạn. Bác tưởng người khâu vụng. Cơ mà cạnh đó còn một bàn tay khác giữ vải, nét vẽ nhỏ hơn hẳn.',
   'The sketch shows a crooked seam and a second, smaller hand holding the cloth. Perhaps the seam was made together.',
   'Mang mẫu chỉ tới bảng tin Đình Hàng Kênh, đối chiếu nét vẽ hai bàn tay rồi quay lại báo.',
   'Carry the thread sample to the public board, compare the two hands in the sketch, then report back.',
   'Thì ra chỉ vàng để người mới tập nhìn rõ mũi khâu. Khâu tháo ra được, làm sai cũng sửa được. Bác già rồi mà cứ muốn mọi thứ thẳng ngay từ đầu.',
   'Yellow thread lets a beginner see each stitch. It can be undone and tried again. He had expected it to be perfect at once.',
   'Bác ghi thêm: ngồi cạnh nhau rồi khâu, đừng vội. Bác gửi cả hai cuộn, ai thích màu nào thì lấy. Trang sổ hôm nay có một đường chỉ vàng đi qua hình cửa sổ.',
   'He sends both spools with a note to sit together and take time. A yellow stitch crosses the window sketch.'],
  [4,3,'Hàng Kênh','nghiem_buu','dinhhk','Áo vá để mặc tiếp','A coat to wear again',
   'Phong bì cuối có lời nhờ chụp chiếc cúc. Bác Nghiêm vuốt áo cho phẳng: “Chụp mặt mới thôi nhỉ, chỗ vá quay vào trong?” Bác sợ người nhận thấy ngại.',
   'The last envelope asks for a picture of the button. Mr. Nghiem wonders whether the repaired patch should be hidden.',
   'Trang 8 còn trắng ở chỗ đáng ra có bức ảnh. Dưới cùng ghi một câu rất thường: áo vẫn mặc được, đừng mua vội. Bác đọc hai lần rồi để yên chiếc áo trên ghế.',
   'Page 8 has an empty picture space and a simple note: the coat still works; there is no hurry to buy another.',
   'Ra bảng tin Đình Hàng Kênh, xem cả mặt cúc lẫn đường vá; có thể đọc bảng thay chụp ảnh.',
   'Observe both button and seam at the public board; reading the board can replace taking a picture.',
   'Bên góc giấy có tên mũi khâu đầu tiên của một người mới học. Chỗ vá không phải điều cần giấu. Chính nó mới là chuyện người gửi muốn nhớ.',
   'The corner names a beginner’s first stitch. The patch is the part its owner wants to remember.',
   'Bác kẹp ảnh cả đường vá vào sổ. “Ừ, thế này mới đúng cái áo của nhà mình.” Trang sau nhắc chiếc cốc mẻ ở quán ven hồ. Mình mang câu chuyện sang đó nhé.',
   'He files a picture including the seam. The next page mentions a chipped cup by the lake. There is another story to visit.'],
  [5,1,'Tam Bạc','yen_tra','lake','Chiếc cốc quay vào trong','The cup facing inward',
   'Yến kê chiếc cốc mẻ dưới chân khay, còn bộ cốc mới xếp ngay ngắn. “Cái này cũ rồi, mình giữ làm chặn giấy thôi.” Mép cốc có vệt sơn hình cửa sổ.',
   'Yen uses a chipped cup as a paperweight beside the new set. A tiny painted window sits on its rim.',
   'Trang 9 vẽ đúng chiếc cốc ấy nhưng quai quay ra ngoài. Yến nhớ có người hay ngồi đây, chỉ xin nước ấm. Hôm nay người ấy chưa ghé, khay trà cứ thấy thiếu gì.',
   'Page 9 shows that cup with its handle facing out. A regular used to ask for warm water. The tray feels incomplete today.',
   'Đi tới bảng ven hồ Tam Bạc, tìm nét vẽ quai cốc; đọc lời nhắn dưới tranh.',
   'At the lake board, find the drawn cup handle and read the note beneath it.',
   'Dòng nhắn không đòi cất cốc cũ lên cao. Nó nhờ để quai ra ngoài cho người tay yếu dễ cầm. Yến tưởng khách thích đồ đẹp, hóa ra họ cần đồ dễ dùng.',
   'The note asks for an accessible handle for someone with a weak grip. Yen had focused on appearance rather than ease of use.',
   'Cốc mẻ chỉ để cắm bút nhé, uống bằng chiếc nguyên. Yến xoay quai cả khay ra ngoài. “Vibe bàn này dễ ngồi hơn rồi đấy.” Trang sổ có thêm hình chiếc bút.',
   'The chipped cup stays a pen holder; drinks use sound cups. Yen turns the other handles outward. The page gains a pen sketch.'],
  [5,2,'Tam Bạc','yen_tra','lake','Một chỗ khô trên bàn','A dry place on the table',
   'Gió hồ lật tờ giấy dưới cốc. Yến chặn lại bằng cả khay, làm góc giấy ướt một khoanh. “Ôi, thế là phải viết lại từ đầu à?” Chữ cuối vẫn còn đọc được.',
   'A lake breeze lifts the note. Yen catches it with the tray, leaving a wet ring on the corner. The final words remain legible.',
   'Mình có thể tìm tờ sạch thay vào, hoặc hong tờ cũ rồi ghi chú. Yến muốn tờ nào cũng phẳng đẹp. Cơ mà những trang trước đều còn nếp gấp của người từng cầm.',
   'We could replace the sheet or dry it and add a note. Yen wants perfect pages, yet the earlier ones keep their readers’ folds.',
   'Nhặt tờ lót ở bảng ven hồ, đọc phần chữ nằm ngoài vệt nước rồi mang lại bàn tin.',
   'Pick up the liner at the lake board, read outside the water mark and bring it back to the desk.',
   'Khoanh nước chỉ đúng chỗ chiếc cốc từng đứng. Xóa nó đi thì câu “chừa chỗ này cho người đến muộn” lại chẳng biết chỉ vào đâu. Giữ được cả vết lẫn lời mới đủ.',
   'The ring marks the place once held by the cup. Without it, “leave this spot for a late arrival” would lose its meaning.',
   'Yến hong giấy trên tấm bìa khô rồi kẹp vào sổ. Trên bàn chừa một góc trống, không đặt biển giữ chỗ. “Ai ghé cũng ngồi được, thế cho dễ.”',
   'Yen dries the sheet on cardboard and leaves a clear place at the table, open to anyone who drops by.'],
  [5,3,'Tam Bạc','yen_tra','lake','Cốc không cần thành bộ','Cups need not match',
   'Yến mượn ba chiếc cốc để vẽ trang 10. Mỗi chiếc một kiểu, bày vào cứ lệch nhau. “Hay mình vẽ cùng màu cho gọn?” Yến cầm bút mà còn ngập ngừng.',
   'Yen borrows three different cups to draw page 10 and considers giving them one color so the picture looks tidier.',
   'Chiếc cao có quai rộng, chiếc thấp có đáy chắc, chiếc còn lại chỉ để cắm thìa. Bày thẳng hàng đẹp thật, nhưng ai cần dùng lại phải với qua cả khay.',
   'One has a broad handle, another a stable base, and the last holds spoons. A neat row would make them awkward to reach.',
   'Xem ba hình cốc ở bảng ven hồ; chọn cách xếp thuận tay qua lời nhắn, không phải đợi tối.',
   'Observe the three cup sketches at the lake board and read the practical arrangement; no evening wait is required.',
   'Mặt sau tờ mẫu ghi tên người đã cho mượn từng chiếc. Màu khác nhau để họ nhận lại đúng đồ. Yến bật cười: “Mình chăm chút quá, suýt làm người ta tìm mãi.”',
   'The reverse lists each lender. Different colors help them find their cups again. Yen laughs at almost making that harder.',
   'Mình giữ nguyên ba màu, chừa lối để tay. Yến rót thêm nước ấm rồi đưa trang 10. Trang 11 có dây buộc bó hoa, hẹn ở Cầu Đất; không cần mua gì mang theo.',
   'We keep all three colors and leave room for hands. Page 11 points toward a flower tie in Cau Dat; there is nothing to buy.'],
  [6,1,'Cầu Đất','thao_hoa','quanhoa','Dây buộc còn thừa','The spare flower tie',
   'Thảo cắt dây buộc hoa, đoạn thừa rơi lên trang 11. “Ngắn thế này buộc gì nữa nhỉ?” Đầu dây có nút nhỏ, giống chấm đèn trong những trang sổ trước.',
   'Thao drops a short spare flower tie onto page 11. A knot at its end resembles the lamp dot in the earlier pages.',
   'Thảo đang gom dây dài cho bảng lời nhắn. Mẩu ngắn tưởng chẳng giúp được gì. Nhưng có tờ thiệp nhỏ cứ trượt qua khe, buộc dây dài lại che hết chữ.',
   'Thao is collecting long ties for a message board. A tiny card slips through its gap, while a long tie would cover its words.',
   'Tìm mẩu dây tại bảng Quán Hoa; nhặt và xem nút buộc đơn, không ngắt hoa hay trèo lên quầy.',
   'Pick up the spare tie at the Quan Hoa board and inspect its simple knot; leave flowers and stalls untouched.',
   'Dây ngắn vừa đủ giữ thiệp nhỏ mà vẫn mở ra đọc được. Không phải thứ nào cũng cần dài, mới hay nhiều. Thảo thử kéo nhẹ, tờ thiệp nằm yên thật.',
   'The short tie holds the small card and still lets it open. Thao gives it a gentle tug; the card stays put.',
   'Thảo gói riêng mấy đoạn ngắn, ghi rõ dùng buộc thiệp. Cuốn sổ hôm nay thêm một túi giấy bé. “Cứ tưởng đồ thừa, hóa ra thiếu đúng nó.”',
   'Thao keeps the short ties in a labeled paper pouch. The book gains a tiny pocket for the thing that seemed spare.'],
  [6,2,'Cầu Đất','thao_hoa','quanhoa','Tờ thiệp để trống tên','The unsigned card',
   'Tấm thiệp buộc xong, mục tên vẫn để trống. Thảo lo người nhận chẳng biết cảm ơn ai. “Mình hỏi một vòng nhé?” Cuốn sổ chỉ có hình chiếc đèn, không có tên.',
   'The card is tied, but unsigned. Thao wants its recipient to know whom to thank. The book offers a lamp sketch rather than a name.',
   'Có lời nhắn nhờ để ở nơi nhiều người cùng đọc. Thảo tưởng phải tìm được tác giả mới treo được thiệp. Trong lúc chờ, bảng vẫn trống mất một góc.',
   'The note asks for a place where anyone can read it. Thao thinks the author must be found first, leaving one board corner empty.',
   'Mang thiệp tới bảng Quán Hoa; đối chiếu lời “ai đi qua cũng đọc được”, rồi trở lại bàn tin.',
   'Take the card to the Quan Hoa board, read its invitation to passersby, then return to the desk.',
   'Mặt trong ghi: hôm nào rảnh, bạn viết tiếp một dòng. Người gửi chừa tên để người sau không ngại góp lời. Thảo gật đầu, thôi không đi hỏi quanh nữa.',
   'Inside it says: add a line when you have time. The empty name gives the next person room to join in.',
   'Thảo treo thiệp ngang tầm mắt, buộc lỏng để mở dễ. Mình ký “người ghé qua” trong sổ. Dòng tiếp theo để trắng, có người đến sau sẽ viết, chẳng cần thúc.',
   'Thao hangs it within easy reach. We sign “a passerby” in the book and leave the next line for someone else.'],
  [6,3,'Cầu Đất','thao_hoa','quanhoa','Đèn ở trang cuối','A lamp on the last page',
   'Trang cuối chỉ còn nét đáy bên phải của chiếc đèn. Thảo đặt bút xuống: “Giờ nối vào là xong nhỉ?” Những trang trước đủ cúc, cốc, dây mà hình đèn vẫn hở.',
   'Only the lower right line of the lamp remains on the last page. Thao wonders whether connecting it will finish the whole book.',
   'Mình đã đi một vòng cùng những chuyện rất nhỏ. Có áo để mặc tiếp, chỗ ngồi không cần đặt trước, tờ thiệp ai cũng mở được. Nét hở ấy lúc nào cũng ở phía lối vào.',
   'The journey brought a coat to wear again, an open seat and a readable card. The missing line always faces the entrance.',
   'Quan sát hình cửa sổ ở bảng Quán Hoa. Đọc bảng thay ảnh nếu muốn, rồi trở lại chọn nét cuối.',
   'Observe the window sketch at the Quan Hoa board, using the reading alternative if preferred, then choose the last line.',
   'Dòng cuối bảo: đừng vẽ kín cửa, để người sau còn ghé. Thảo nhìn lại rồi cười: “Ừ nhỉ. Mình cứ nghĩ khép hết mới là xong.” Cây bút vẫn còn đủ mực.',
   'The last note asks us to leave the doorway open for the next visitor. Thao had assumed finishing meant closing every line.',
   'Mình vẽ ánh đèn ra ngoài, giữ nguyên lối hở. Thảo cất sổ ở bàn tin, cạnh một tờ giấy sạch. “Đi chơi tiếp đi, lúc nào mỏi chân lại ghé.” Phố vẫn còn chỗ ngồi.',
   'We draw light spilling outward and keep the gap. Thao leaves the book beside a fresh sheet. There is always a place to return to.'],
];
const main = read('main'); main.quests = main.quests.filter(q => /^story\.[1-3]\.[1-3]$/.test(q.id));
for (const q of main.quests) {
  q.version = 3; q.deskFallback = true; q.pacing={minMinutes:5,maxMinutes:10};
  q.steps=q.steps.filter(s=>!s.id.startsWith('d4_'));
  const added={
    'story.1.1':step('d4_compare','deliver',npc('nghiem_buu'),'Mang trang giấy sang bác Nghiêm đối chiếu dấu gấp rồi về báo cô Mận. Bác giữ bản chép, bạn mang câu trả lời về ga.','Take the page to Mr. Nghiem to compare its fold, then report to Ms. Man. He keeps a copy; bring his answer back to the station.'),
    'story.1.2':step('d4_sample','collect',target('cathedral'),'Ghé bảng công cộng trước Nhà thờ lớn lấy bản chép dấu gấp cô Mận gửi nhờ. Mang về bác Nghiêm so với phong bì; giữ lối vào thông thoáng.','Collect Ms. Man’s fold copy at the public board outside the cathedral. Return it to Mr. Nghiem to compare the envelope, keeping the entrance clear.'),
    'story.1.3':step('d4_copy','photo',target('cathedral'),'Ghé bảng công cộng trước Nhà thờ lớn xem bản sao dấu đèn Thảo gửi. Đọc bảng cũng được; về kể lại chữ nào cần viết rõ hơn.','View Thao’s lamp copy at the public board outside the cathedral. Reading counts too; return and say which words need to be clearer.'),
    'story.2.1':step('d4_seat','collect',target('market'),'Ghé bảng Chợ Sắt lấy sơ đồ chỗ ngồi bác Lộc nhờ giữ. Mang về so với hình ghế trong sổ; giữ lối chợ thông thoáng.','Collect the seating sketch at the market board for Mr. Loc. Compare it with the book’s bench sketch and keep the market path clear.'),
    'story.2.2':step('d4_label','deliver',target('cathedral'),'Mang bản chép lời nhắn trong giỏ tới bảng công cộng trước Nhà thờ lớn. Đặt đúng ngăn rồi về báo bác Trúc, không giao cho người qua đường.','Take the basket note copy to the public board outside the cathedral. Leave it in its marked slot, then report to Ms. Truc.'),
  }[q.id];
  if(added)q.steps.splice(q.steps.findIndex(s=>s.id==='closing'),0,added);
  for (const s of q.steps) if (s.kind === 'wait') { s.maxWaitS = 120; s.skippable = true; s.hint = L('Chờ tối đa 2 phút thật, hoặc chọn đọc lời nhắn để đi tiếp ngay.', 'Wait at most two real minutes, or read the note to continue now.'); }
}
const dialogues = read('dialogues'); dialogues.dialogues = dialogues.dialogues.filter(d => !/^dialogue\.[4-6]_/.test(d.id));
for (const s of scenes) {
  const [ch,sc,ward,who,originalLandmark,title,enTitle,hook,enHook,setup,enSetup,originalAction,originalEnAction,turn,enTurn,warm,enWarm] = s;
  // The keepsakes remain at their neighborhood desk. Only their paper copies
  // travel to another public board, giving each scene an actual walking errand.
  const lm = ch === 5 ? 'cathedral' : ch === 6 ? 'station' : originalLandmark;
  const action = ch === 5 ? 'Tới bảng tin công cộng trước Nhà thờ lớn, xem bản sao hình cốc Yến gửi; giữ lối vào thông thoáng. Đọc bảng thay ảnh cũng được.' : ch === 6 ? 'Tới bảng tin ga Hải Phòng, xem bản sao thiệp Thảo gửi cho khách mới. Nhặt mẫu hoặc đọc bảng thay ảnh theo bước đang hiện.' : originalAction;
  const enAction = ch === 5 ? 'Visit the public board outside the cathedral for Yen’s cup sketch. Keep the entrance clear. Reading can replace a photo.' : ch === 6 ? 'Visit the Hai Phong station board for Thao’s card copy for new arrivals. Collect the sample or read the board as the current step asks.' : originalEnAction;
  const id = `story.${ch}.${sc}`, dId = `dialogue.${ch}_${sc}`;
  const actionKind = sc === 1 ? 'collect' : sc === 2 ? 'deliver' : 'photo';
  const steps = [step('opening','talk',npc(who),'Ghé bàn tin, nghe chuyện trang sổ tiếp theo.','Visit the desk and hear about the next page.'),step('search',actionKind,target(lm),action,enAction),step('closing','talk',npc(who),'Quay lại bàn tin, đọc mặt sau rồi chọn cách giữ kỷ vật.','Return, read the reverse and choose how to keep the keepsake.')];
  main.quests.push(quest(id,'main',L(title,enTitle),L(`${ward} · ${title}. Theo nét đèn trong cuốn sổ.`,`${ward} · ${enTitle}. Follow the lamp in the book.`),who,steps,{dialogueId:dId,requires:{questDone:sc===1?`story.${ch-1}.3`:`story.${ch}.${sc-1}`},neighborhood:ward,pacing:{minMinutes:5,maxMinutes:10}}));
  const option = (id, vi, en, next) => ({id,text:L(vi,en),...(next?{next}:{})});
  const node = (id,vi,en,options) => ({id,speakerId:who,...(['start','object','reveal','settle'].includes(id)?{narration:true}:{}),text:L(vi,en),options});
  dialogues.dialogues.push({id:dId,version:1,entry:'start',facts:[{label:'HU_CAU',text:L('Nhân vật, kỷ vật và lời nhắn đều tự sáng tác.','Characters, keepsakes and notes are original fiction.')}],nodes:[
    node('start',hook,enHook,[option('look','Cho mình xem kỹ một chút nhé.','May I take a closer look?','object'),option('ask','Chuyện này bắt đầu từ đâu?','How did this start?','memory'),option('report','Mình quay lại đọc lời nhắn.','I am back to read the note.','reveal')]),
    node('object',setup,enSetup,[option('consider','Mình thử đọc cả mặt sau nhé.','Let us read the reverse too.','task')]),
    node('memory','Cuốn sổ qua tay mấy người rồi. Có người để nguyên nếp gấp, có người kẹp thêm giấy. Mình chỉ biết đoạn ở đây, bạn cứ hỏi chỗ nào chưa rõ nhé.','Several people have held the book, keeping its folds or adding a sheet. I know this part; ask if anything is unclear.',[option('continue','Mình xem dấu nhỏ trước đã.','Let us check the little mark first.','object')]),
    node('task',action.replace('Yến gửi','mình gửi').replace('Thảo gửi','mình gửi'),enAction.replace('Yen’s','my').replace('Thao’s','my'),[option('go','Mình đi rồi quay lại nhé.','I will go and come back.'),option('hint','Chỉ mình chỗ cần xem với.','Where should I look?','hint')]),
    node('hint','Ngay bảng tin công cộng thôi, đừng vào nhà hay lục đồ của ai. Nếu mình đang nghỉ ca thì để sẵn lời nhắn ở đó, bạn đọc rồi làm tiếp được.','Use the public board, leaving homes and belongings alone. Outside my shift, my written note is there so you can continue.',[option('understood','Rõ rồi, mình đi xem.','Understood. I will take a look.')]),
    node('reveal',turn,enTurn,[option('keep','Giữ cả dấu cũ nhé, nó có chuyện riêng.','Keep the old mark; it has its own story.','reply_a'),option('explain','Thêm lời ghi chú cho người tới sau nhé.','Add a note for the next visitor.','reply_b')]),
    node('reply_a','Ừ, mình giữ lại. Cũ một chút có sao đâu, miễn vẫn dùng được. Bạn giúp kê nó ngay ngắn thôi, đừng làm mất dấu vừa tìm thấy.','Yes, let us keep it. A little wear is fine if it still works. Set it neatly without losing the mark we found.',[option('settle_a','Mình đặt gọn ở đây.','I will set it here.','settle')]),
    node('reply_b','Được đấy. Mình viết vừa đủ hiểu thôi, chừa chỗ cho người sau góp thêm. Có gì chưa chắc thì ghi là chưa biết, khỏi đoán hộ người ta.','Good idea. Write enough to help and leave room for the next person. We can say when we do not know instead of guessing for someone.',[option('settle_b','Mình chừa một dòng trống.','I will leave a line open.','settle')]),
    node('settle',warm,enWarm,[option('done','Ừ, lúc nào tiện mình lại ghé.','Yes, I will drop by again.')]),
  ]});
}
write('main',main); write('dialogues',dialogues);

const places = [
 ['station','man_ga','Cầu Đất','Mẩu vé gấp làm dấu sách','A folded ticket bookmark','Gấp tờ vé mẫu thành dấu sách, rồi đưa lại bàn tin.','Fold the sample ticket into a bookmark and return it.'],
 ['postoffice','nghiem_buu','Máy Tơ','Phong bì chưa dán','The unsealed envelope','Đọc lời nhắn, gấp nắp phong bì để người sau mở dễ.','Read the note and fold the flap so the next reader can open it.'],
 ['quanhoa','thao_hoa','Gia Viên','Bó hoa bằng giấy nháp','Scrap-paper flowers','Xem mẫu hoa giấy ở bảng, giữ lại mặt trắng để viết lời nhắn.','Inspect the paper flower and keep its blank side for a note.'],
 ['lake','yen_tra','Tam Bạc','Ghế khô cạnh hiên','A dry seat by the awning','Xem chỗ đặt ghế dưới bảng tin, đọc lời mời ngồi nghỉ.','Inspect the seat by the board and read its invitation to rest.'],
 ['market','truc_so','Phan Bội Châu','Chiếc cân không cần hàng','A scale without goods','Đọc mẩu giấy chỉ cách gói hàng, không cân hay mua đồ thật.','Read the wrapping instructions without weighing or buying goods.'],
 ['cathedral','phuc_anh','Hoàng Văn Thụ','Góc ảnh chừa lối đi','A picture with room to pass','Đọc bảng ở điểm công cộng, chọn góc ảnh không chắn cửa.','Read the public board and choose a view clear of the entrance.'],
 ['museum','nghiem_buu','Minh Khai','Tấm bìa đỡ góc sổ','A cover supporting the page','Nhặt tấm bìa mẫu ở bảng tin, mang về lót trang sổ.','Collect the sample cover at the board and return it to support the book.'],
 ['bridge','binh_giao','Thượng Lý','Dây giày buộc lại','A shoelace retied','Đọc lời nhắn ở mốc chân cầu; ngồi nghỉ ở chỗ an toàn rồi quay lại.','Read the note at the public bridge marker and return along the safe route.'],
 ['port','binh_giao','Vạn Mỹ','Nhãn túi quay ra ngoài','A visible bag label','Tìm nhãn túi mẫu ở bảng công cộng, không vào khu cảng làm việc.','Find the sample label at the public board; stay outside working port areas.'],
 ['dennghe','thao_hoa','An Biên','Túi giấy giữ khô','A dry paper pouch','Đọc cách gấp túi ở bảng công cộng bên ngoài, giữ lối vào thông thoáng.','Read the pouch fold at the outside public board and keep the entrance clear.'],
 ['dinhhk','nghiem_buu','Hàng Kênh','Cúc áo có sợi chỉ vàng','A button with yellow thread','Nhặt mẫu cúc ở bảng, quay về hỏi chuyện buổi vá áo.','Collect the sample button at the board and ask about the mending afternoon.'],
 ['chuahang','truc_so','Dư Hàng','Tờ giấy làm quạt','A paper fan','Xem nếp gấp quạt ở bảng công cộng bên ngoài rồi mang mẫu về.','Inspect the fan fold at the outside public board and return the sample.'],
];
const side = {quests:places.map(([lm,who,ward,title,enTitle,action,enAction],i)=>quest(`side.d4.${i+1}`,'side',L(title,enTitle),L(`${ward} · Một việc nhỏ, có người chờ để cùng làm.`,`${ward} · A small errand to share.`),who,[step('opening','talk',npc(who),'Có món này, bạn xem giúp mình nhé.','Could you help me look at this?'),step('search','collect',target(lm),action,enAction),step('closing','deliver',npc(who),'Mang mẫu về bàn tin; giữ nguyên nếp gấp để người sau biết cách làm.','Return the sample to the desk, keeping its fold for the next visitor.')],{neighborhood:ward}))};
// Preserve already persisted side IDs as valid definitions.
const oldSide = read('side'); oldSide.quests = oldSide.quests.filter(q=>!q.id.startsWith('side.d4.')); oldSide.quests.forEach(q=>{q.version = 2;q.deskFallback=true;q.steps=q.steps.map(s=>s.kind==='interact'?{...s,kind:'talk'}:s);});
write('side',{quests:[...oldSide.quests,...side.quests]});
const tasks = [
 ['Sửa nhãn hướng','Fix the direction label','Đọc mũi tên trên nhãn rồi hỏi người trực cho chắc.','Read the label arrow or confirm with the attendant.'],
 ['Giữ giấy khỏi gió','Keep a page from blowing away','Xem góc gấp trên bảng hoặc hỏi cách kẹp giấy.','Inspect the fold or ask how to clip the page.'],
 ['Một chỗ cho người ghé','Room for a visitor','Xem sơ đồ chỗ ngồi trên bảng hoặc hỏi người trực.','Read the seating diagram or ask the attendant.'],
];
const daily = {quests: Array.from({length:30},(_,i)=>{const [lm,who,ward]=places[i%12], [title,enTitle,action,enAction]=tasks[Math.floor(i/12)]; const s=step('one_way','goto',target(lm),action,enAction);s.anyOf=[step('walk','goto',target(lm),'Tới mốc công cộng, đọc mẫu trên bảng.','Visit the public marker and read the sample.'),step('ask','talk',npc(who),'Hỏi ở bàn tin, hoặc đọc lời nhắn nếu ngoài ca.','Ask at the desk, or read its note outside the shift.')];return quest(`daily.d4.${i+1}`,'daily',L(`${title} · ${ward}`,`${enTitle} · ${ward}`),L('Chọn đi xem hoặc hỏi bàn tin. Dự kiến 3–8 phút; không cần mua đồ.', 'Choose a visit or a desk question. Planned 3–8 minutes; no purchase needed.'),who,[s],{neighborhood:ward,pacing:{minMinutes:3,maxMinutes:8},rewards:{money:1500}});})};
write('daily',daily);
write('weekly',{quests:Array.from({length:8},(_,i)=>{const a=places[i],b=places[(i+1)%12];return quest(`weekly.d4.${i+1}`,'weekly',L(`Hai lời nhắn · ${a[2]}`,`Two notes · ${a[2]}`),L('Ghé hai bảng tin trong tuần, mang một câu chuyện nhỏ về bàn. Không cần đủ bảy ngày.','Visit two boards this week and bring a small story back. No seven-day attendance required.'),a[1],[step('first','goto',target(a[0]),'Đọc lời nhắn ở điểm đầu.','Read the first note.'),step('second','photo',target(b[0]),'Xem bảng ở điểm thứ hai; có thể đọc thay ảnh.','Observe the second board; reading can replace a photo.'),step('finish','talk',npc(a[1]),'Quay lại kể điều mình thấy dễ dùng hơn.','Return and share what seemed more useful.')],{rewards:{money:6000}});})});

const startAt=Date.parse('2026-10-25T00:00:00+07:00');
const event={id:'autumn_windows',title:L('Phố Cảng · Cửa sổ mùa thu','Pho Cang · Autumn windows'),startAt,durationDays:14,milestones:[1,3,6],rewards:['d4_frame_leaf','d4_frame_window','d4_title_lamplighter']};
const season={event,quests:Array.from({length:6},(_,i)=>{const p=places[i];return quest(`season.autumn.${i+1}`,'season',L(`Ô cửa ${i+1} · ${p[2]}`,`Window ${i+1} · ${p[2]}`),L('Đọc một lời nhắn, giữ một chỗ trống cho người tới sau. Sáu ô cửa đều mở từ ngày đầu.','Read a note and leave room for the next visitor. All six windows open on day one.'),p[1],[step('look','photo',target(p[0]),'Xem mẫu đèn cửa sổ trên bảng; đọc bảng cũng được tính.','Observe the window lamp sample; reading the board counts too.'),step('return','talk',npc(p[1]),'Ghé bàn tin, để lại lời nhắn: lúc nào tiện lại ghé nhé.','Leave a note at the desk: drop by whenever you can.')],{calendar:{startAt,durationDays:14},rewards:i===0?{entitlements:[event.rewards[0]]}:i===2?{entitlements:[event.rewards[1]]}:i===5?{entitlements:[event.rewards[2]]}:{money:2000}});})};
// Later milestones require the earlier windows; no calendar-day gates.
for(let i=1;i<6;i++)season.quests[i].requires={questDone:`season.autumn.${i}`};
write('season',season);
const collection=read('collections');collection.quests=collection.quests.filter(q=>!q.id.startsWith('achievement.d4.')&&!q.id.startsWith('checkin.d4.'));
const sources=[...main.quests,...side.quests];
for(let i=0;i<30;i++){const q=sources[i];collection.quests.push(quest(`achievement.d4.${i+1}`,'achievement',L(`Người giữ chuyện · ${q.title.vi}`,`Story keeper · ${q.title.en}`),L('Hoàn thành câu chuyện rồi ghé bàn tin nhận danh hiệu.','Finish the story, then visit its desk to claim a title.'),q.giver.npcId,[step('title','talk',npc(q.giver.npcId),'Cảm ơn bạn đã cùng giữ chuyện của phố.','Thank you for keeping a neighborhood story.')],{requires:{questDone:q.id},rewards:{entitlements:[`d4_title_${i+1}`]}}));}
for(let i=0;i<7;i++)collection.quests.push(quest(`checkin.d4.${i+1}`,'collection',L(`Ghé phố · ngày ${i+1}`,`Drop by · day ${i+1}`),L('Vòng bảy ngày theo lịch Việt Nam. Bỏ một ngày không mất quà đã nhận.','A seven-day Vietnam calendar loop. Missing a day keeps earlier gifts.'),'man_ga',[step('hello','talk',npc('man_ga'),'Ghé bàn tin ga chào một câu, nhận quà nhỏ.','Say hello at the station desk for a small gift.')],{repeat:{mode:'daily'},calendar:{startAt,dayIndex:i},rewards:i===6?{entitlements:['d4_frame_notebook']}:{money:1000+i*250}}));
write('collections',collection);
write('d4',{version:1,neighborhoods:places.map(([landmarkId,npcId,name])=>({name,landmarkId,npcId})),event,cosmetics:[...event.rewards,'d4_frame_notebook',...Array.from({length:30},(_,i)=>`d4_title_${i+1}`)]});

let doc='# Truyện chương 4–6 — Cuốn sổ và đèn cửa sổ\n\nBản tự sáng tác, 12+, trạng thái reviewed. Thời lượng 5–10 phút là mục tiêu thiết kế, phải đối chiếu đo trình duyệt; không phải số đo. Tên phường là bối cảnh truyện, không phải bộ ranh giới hành chính hiện hành. Không khóa theo số ngày đăng nhập.\n\n';
for(const s of scenes){const [ch,sc,ward,who,lm,title,,hook,,setup,,action,,turn,,warm]=s;const actual=main.quests.find(q=>q.id===`story.${ch}.${sc}`).steps.find(s=>s.id==='search');doc+=`## ${ch}.${sc} — ${title}\n\nPhường: ${ward}. Kỷ vật chương: ${ch===4?'cúc áo và chỉ vàng':ch===5?'chiếc cốc mẻ dùng cắm bút':'dây buộc thiệp'}. Bàn tin: ${who}; điểm xem bản sao: ${actual.target.landmarkId}. Kỷ vật giữ tại bàn tin; bản sao gửi sang bảng công cộng cho người ghé qua.\n\n**Móc mở.** ${hook}\n\n${setup}\n\n**Hành động.** ${actual.text.vi}\n\n**Đổi ý.** ${turn}\n\n**Kết ấm.** ${warm}\n\nLựa chọn: giữ dấu cũ hoặc thêm ghi chú; hai lựa chọn cùng giữ kỷ vật, không phạt người chọn. Có hỏi gợi ý, quay lại, đọc bảng thay ảnh và lời nhắn ngoài ca.\n\n`;}
for(const s of scenes){const [ch,sc]=s,d=dialogues.dialogues.find(d=>d.id===`dialogue.${ch}_${sc}`);doc+=`## Bản đọc đầy đủ ${ch}.${sc}\n\n`;for(const n of d.nodes){const name=read('npcs').npcs.find(p=>p.id===n.speakerId)?.name.vi;doc+=`**${n.narration?'Trang sổ':name}**\n\n${n.text.vi}\n\n`;for(const o of n.options)doc+=`- Người chơi: ${o.text.vi}\n`;doc+='\n';}}
fs.writeFileSync(new URL('../docs/D4_TRUYEN_CHUONG_4_6.md',import.meta.url),doc);
console.log('D4 generated: 18 main, 18 side, 30 daily, 8 weekly, 6 event windows, 30 titles, 7 check-ins');
