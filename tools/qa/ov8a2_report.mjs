import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const out='C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2';
const read=(f,fallback={})=>{try{return JSON.parse(fs.readFileSync(path.join(out,f),'utf8'));}catch{return fallback;}};
const cert=read('certification.json',{status:'NO-GO-ONLINE',results:[{name:'certification',status:'FAIL',error:'Missing final evidence'}]});
const tour=read('phone/real-online-phone.json'),progress=read('phone/progress-db.json'),compose=read('phone/compose-result.json');
const wallet=read('places/world-wallet.json'),talents=read('talents/talents.json'),content=read('content/optional-ui.json'),apps=read('places/phone-apps.json'),places=read('places/browser.json');
const builds=read('build/build-ov8a2.json',[]),source=read('product-equivalence.json'),jobs=read('gates/results.json',[]);
const failures=cert.results.filter(r=>r.status!=='PASS');
const pass=name=>cert.results.some(r=>r.name.startsWith(name)&&r.status==='PASS')?'ĐẠT':'CHƯA ĐẠT';
const tableRow=(a,b,c)=>`| ${a} | ${b} | ${c} |`;
const gates=jobs.map(j=>{
 let log='';try{log=fs.readFileSync(path.join(out,'gates',j.name+'.log'),'utf8');}catch{}
 const n=k=>[...log.matchAll(new RegExp('(?:ℹ |# )'+k+' (\\d+)','g'))].at(-1)?.[1];
 const counts=n('tests')?`${n('pass')||0}/${n('tests')}; fail ${n('fail')||0}; skip ${n('skipped')||0}`:`exit ${j.exit}`;
 return tableRow(j.name,j.exit===0?'ĐẠT':'KHÔNG ĐẠT',`[log](ov8a2/gates/${j.name}.log): ${counts}`);
}).join('\n');
const sceneRows=(tour.chapters||[]).map(c=>tableRow(c.id,progress.quests?.find(q=>q.quest_id===c.id)?.status==='claimed'?'ĐẠT':'CHƯA ĐẠT',`[ảnh](ov8a2/phone/tour-${c.id}.png), mốc ${c.seconds.toFixed(1)} giây`)).join('\n');
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim();
const text=`# OV8-A2 — chứng nhận cục bộ điện thoại và nội dung

Cập nhật ${new Date().toISOString()}. Nhánh \`ov8a2\`, worktree \`C:/Users/Admin/hp-world-work/phaseD/ov8a2\`. Phạm vi lượt 8 A2: TOUR cảm ứng 390×844 đủ 7 điểm; thiên phú; bốn cách tiêu tiền/vòng quay; nhiệm vụ phụ/ngày/tuần; app điện thoại; Trải nghiệm và toàn bộ cổng tự động. Phần PC/Hội/nhóm và phát hành có báo cáo phân công riêng; kết luận A2 không thay thế các phần đó. Không push/deploy, không ghi production, không tạo tác tử con, không tắt tính năng để lấy PASS.

## Đầu vào, bản dựng và môi trường

- Không tìm thấy OV7-A2_REPORT.md hay OV*-A2_REPORT.md tiền nhiệm tại vùng phaseD; dùng OV7-A_REPORT.md gần nhất cùng OV2, DEMO16, GATE/G2, FIX/C2, QA, kế hoạch mở và TOUR_SCRIPT. [Danh sách và SHA256](ov8a2/read-inputs.json). Theo chỉ đạo mới, thời lượng chỉ có trần 33 phút; quyền thương mại âm thanh đã được chủ duyệt, V13/V14 tạm phụ đề; media internet kiểm lúc mở.
- Đã chạy \`npm ci\` ở gốc: EUSAGE vì repo không có package.json/package-lock.json gốc; không tạo manifest giả. \`npm ci --prefix server\` và \`npm ci --prefix tools/qa\` thành công trước lượt kiểm sạch, audit0. [server](ov8a2/npm-server.log), [tools/qa](ov8a2/npm-tools-qa.log), [gốc](ov8a2/npm-root.log).
- BuildPages hai site từ ${builds[0]?.sha||'CHƯA CÓ'}, không sửa dist: phocang DEFAULT_SERVER=wss://play.phocang.app, NET_DEFAULT_ON=true; haiphong3d solo. Kiểm máy chủ lạ theo bộ site/network hiện có. [Build](ov8a2/build/build-ov8a2.json), [phocang assets](ov8a2/scan-phocang.json), [solo assets](ov8a2/scan-haiphong3d.json).
- Production image \`hp-ov8a2:local\`, ID ${source.imageId||'CHƯA CÓ'}, ${Object.keys(source.sourceFiles||{}).length} tệp đối chiếu nguồn, mismatch ${(source.mismatches||[]).length}. [Đối chiếu](ov8a2/product-equivalence.json). HEAD QA khi lập báo cáo: ${head}; công cụ đối chiếu từ SHA Pages tới HEAD để phát hiện mọi delta sản phẩm.
- PostgreSQL17 dùng tạm, role game hạn quyền/schema game, production-image Compose CAPACITY100/hàng chờ, read-only filesystem/drop caps/restart unless-stopped; chỉ loopback trong13260–13279. Không tunnel. Realtime secret chỉ mount read-only, không in/chép khóa; fixture chặn yêu cầu provider thật.
- Auth/JWKS, nối Google giả lập và Turnstile test có nhãn. Kiểm tính năng dùng fixture vốn/onboarding/unlock/vị trí hợp lệ để cô lập authority; không gán kết quả/receipt/phần thưởng. TOUR dùng CDP touch qua joystick/throttle thật, không teleport/chỉnh đồng hồ/tiến độ hoặc tắt traffic; fast chỉ chạy/đọc nhanh hợp lệ. Emulation không chứng nhận điện thoại vật lý hay FPS.

## Bảng hành trình A2

| Mục | Kết quả | JSON và ảnh |
|---|---|---|
${tableRow('URL online không cần ?server=, hàng chờ100/101, nối lại/tải lại/restart',pass('phone full TOUR'),'[Compose](ov8a2/phone/compose-result.json), [bốn client](ov8a2/phone/browser.json); kiểm queue riêng trong compose-interim.json')}
${tableRow('TOUR cảm ứng:18cảnh,7điểm,tới story.6.3,≤33phút',pass('phone full TOUR'),`[TOUR](ov8a2/phone/real-online-phone.json): ${(tour.seconds/60).toFixed(2)} phút; ${progress.quests?.filter(q=>q.status==='claimed').length||0}/18 claimed; ${progress.stamps?.length||0}/7 tem; input=${tour.input||'chưa có'}`)}
${tableRow('Máy quay, sổ tem, Bạn có biết?, bưu thiếp và tiến độ giữ sau restart cuối',pass('phone full TOUR'),'[PG độc lập](ov8a2/phone/progress-db.json), [PG sau restart](ov8a2/phone/progress-after-restart.json), [bưu thiếp](ov8a2/phone/postcard.png), [ảnh bưu thiếp](ov8a2/phone/real-postcard.png)')}
${tableRow('Thiên phú chọn/học/đổi áp ngay',pass('talent immediate'),`[talents.json](ov8a2/talents/talents.json); ${talents.clients?.length||0} client; [học cảm ứng](ov8a2/talents/talent-learn-3.png), [đổi cảm ứng](ov8a2/talents/talent-respec-3.png)`)}
${tableRow('Bốn cách tiêu tiền và vòng quay bằng touch',pass('four money'),`[wallet](ov8a2/places/world-wallet.json): ${wallet.transactions?.length||0} giao dịch; [tủ đồ](ov8a2/places/world-wallet-wardrobe.png), [gara](ov8a2/places/world-wallet-garage.png), [vòng quay](ov8a2/places/world-wallet-wheel.png)`)}
${tableRow('19phụ+30ngày+8tuần+6mùa,thưởng/nhánh lựa chọn và restart',pass('63 live'),`[optional-ui](ov8a2/content/optional-ui.json): ${content.clients?.reduce((n,c)=>n+c.quests.length,0)||0}/63; 4client VI/EN,2PC/2touch; ảnh từngquest cùng thư mục`)}
${tableRow('App điện thoại và PWA',pass('20 phone'),`[phone-apps](ov8a2/places/phone-apps.json): ${apps.clients?.map(c=>c.apps.length).join('/')||'chưa có'} app/client; ảnh app-3-*.png; manifest standalone, SW/cache/ngắt mạng`)}
${tableRow('Ít nhất4loại Trải nghiệm, nội thất chung',pass('five experiences'),`[browser](ov8a2/places/browser.json): ${places.flows?.map(f=>f.kind).join(', ')||'chưa có'}; [nội thất điện thoại](ov8a2/places/interior-four-3.png)`)}

7điểm: Nhà hát lớn → quán bánh đa trong nhà → Quán Hoa → tượng Nữ tướng Lê Chân → hồ/phố Tam Bạc → Chợ Sắt → ngoài cảng, rồi về Nhà hát. Mốc từngcảnh dưới đây là lúc mở cảnh; trạng thái claimed được đối chiếu độc lập từ PG, không suy từ ảnh.

| Cảnh | Trạng thái bền | Ảnh/mốc thực |
|---|---|---|
${sceneRows||'| Chưa có cảnh | CHƯA ĐẠT | Xem lỗi bên dưới |'}

## Cổng tự động

| Bộ | Kết quả | Bằng chứng |
|---|---|---|
${gates||'| Chưa hoàn tất | CHƯA ĐẠT | gates/results.json |'}

Các conditional skip cần hạ tầng thật không biến thành đạt giả: PostgreSQL17/D14 có lượt riêng; Auth/Turnstile thật thuộc checklist. Không hạ ngưỡng roadprobe/nametags; mọi lần nhiễu được giữ lại và phép đo được chạy lại riêng sau khi đóng workload A2 trước kết luận. Kết quả tổng hợp: [certification.json](ov8a2/certification.json).

## Đúng16 quyết định demo

|#|Quyết định|Trạng thái|Đối chiếu|
|---|---|---|---|
|1|16+, khai năm sinh/chặn dưới16|${pass('all automated')} cục bộ; kiểm lúc mở|Policy/Auth local; Auth thật kiểm lúc mở|
|2|Link mở, account tự tạo, queue/chống bot/noindex/toggle đăng ký|${compose.checks?.person101Admitted?'ĐẠT cục bộ':'CHƯA ĐẠT'}; kiểm lúc mở|Build theo site và queue100/101; Turnstile/toggle public kiểm lúc mở|
|3|PC và điện thoại|${pass('phone full TOUR')} phần A2|2PC/2touch390×844; TOUR PC thuộcA; thiết bị vật lý lúc mở|
|4|Hai tuần24/7|KIỂM LÚC MỞ/theo dõi|Lịch vận hành T0→T0+14ngày|
|5|Máy nhà, restart, backup ngoài máy, alert/status|${pass('phone full TOUR')} restart; kiểm lúc mở|Restart local; offsite/alert/status thật kiểm lúc mở|
|6|Đủ4cách tiêu, chỉ tiền game|${pass('four money')}|Wallet touch/PG receipt; vốn fixture có nhãn|
|7|Kinh tế nhịp Vừa|${jobs.find(j=>j.name==='economy')?.exit===0?'ĐẠT mô phỏng':'CHƯA ĐẠT'}|economy_sim và authority; không nhận mô phỏng là cohort nhiều ngày thật|
|8|Odds công khai, pity≤50, free/ngày, trùng→tiền|${pass('four money')} UI; cổng economy|UI vòng quay và economy/receipt/reset VN; RNG thật của lượt UI|
|9|Giữ tiến độ sang bản chính|${pass('phone full TOUR')} cục bộ; kiểm lúc mở|PG/migrations/restart; backup/di trú thật kiểm lúc mở|
|10|Mở hết ngày đầu, nội dung đủ|${cert.status==='GO-ONLINE'?'ĐẠT A2':'CHƯA ĐẠT A2'}; phần khác kiểm riêng|TOUR,63quest,thiên phú,Trải nghiệm; Hội/nhóm theo báo cáoB|
|11|Mic gần/gọi,16–17opt-in,18+default,ẩnIP,Cloudflare|${pass('all automated')} policy; kiểm lúc mở|Voice gateway; mount read-only; SFU/TURN TLS443/hai mạng thật lúc mở|
|12|Góp ý ảnh/vị trí/lỗi,Zalo/Discord,survey|${pass('all automated')} cổng local; kiểm lúc mở|URL/private storage/admin thật kiểm lúc mở|
|13|Analytics đồng ý/revoke, không giữ chat/voice thường xuyên|${pass('all automated')} cổng local; kiểm lúc mở|Contract/security; collector/purge thật kiểm lúc mở|
|14|Lọc/tạm khóa/admin10phút/ngày|${pass('all automated')} cổng local; kiểm lúc mở|Server safety/admin/security; owner trực/diễn tập lúc mở|
|15|VI/EN,NPC Việt/phụ đề Anh|${pass('20 phone')} app; cổng i18n/audio|Apps/content hai ngôn ngữ;422audio/build; quyền đã duyệt,V13/V14tạm phụ đề|
|16|Mọi cổng và owner chơi1–2h|${pass('all automated')} cổng A2; kiểm lúc mở|A/B/C phải chốt đủ; owner playtest/kiểm5phút lúc mở|

Tên bản dựng: Phố Cảng. Bảng trên phân biệt bằng chứng A2, cổng tự động và phần kiểm lúc mở; không suy chứng nhận A2 thành đã mở production.

## Sửa, lần chạy không đạt và lỗi còn lại

- \`45375536\`: cô lập cổng/project, điều khiển UI touch và ghi PG/restart độc lập, thêm verdict tổng hợp. Regression navigation/duration/acceptance18/18; E2E thật mới là điều kiện chốt.
- Lượt cài đầu thành công; lần chạy lại npm để lưu log khi DLL đang dùng bịEPERM. Đã dừng riêng tiến trình A2, cài sạch và chạy lại từ đầu. Log lỗi giữ trong npm-*-locked-attempt.log và gates-install-interrupted/; không dùng các kết quả đó để chứng nhận.
- Lượt TOUR chờ GPU trước khi mở browser được thay bằng launcher giữ gpulock trước khi dựng Compose, để thời gian xếp hàng không dùng timeout của hành trình. Compose đầu đã down/volumes sạch; bằng chứng queue100/101 lưu ở phone-before-gpu/. Một lệnh dọn gộp bị automatic approval review từ chối (blocked by policy); chỉ dừng riêng waiter và down Compose bằng lệnh hẹp, không thử xóa lại thư mục TEMP đó. Thư mục fixture TEMP đầu giữ nguyên, không phải bí mật production.
- Các sửa phát sinh tiếp theo được ghi trong git log nhánhov8a2 và bằng chứng lần chạy; không sửa dist, không nới guard máy chủ.
${failures.length?failures.map(f=>'- CÒN LẠI: '+f.name+': '+f.error.replaceAll('\n',' ')).join('\n'):'- Không còn mục cục bộ chưa đạt trong phạm vi A2.'}

## Danh sách kiểm5phút lúc mở

1. **0:00–1:00:** URLtrần HTTPS đúngSHA,vào online;WSS/TLS/tunnel/health/readiness/status;noindex/canonical;admin/metrics public404,Originlạ bịchặn.
2. **1:00–2:00:** Anonymous+Turnstile thật;dưới16bịchặn,16–17/18+đúngpolicy;nốiGoogle giữaccount/receipt;đóng/mở đăngký khôngđuổi người cũ.
3. **2:00–3:00:** Hai thiếtbị/hai mạng:mic gần+gọi2chiều,PTT/mute/block/reconnect;SFU+TURN TLS443,RTP tăng,ẩnIP. Khôngin khóa.
4. **3:00–4:00:** Private storage upload/read/delete;feedbackảnh/vịtrí→admin;Zalo/Discord/survey;VAPID khi consent;analytics consent/revoke/purge;càiPWA trênđiệnthoại thật.
5. **4:00–5:00:** Backupngoàimáy mãhóa,timestamp/hash và restore rehearsal;watchdog/alert/status;CCU100/queue/pool/CPU/RAM/5xx/429;ghiT0/T0+14ngày. Chốt đủA/B/C và owner playtest1–2h theo quyếtđịnhdemo.

## Dọn tài nguyên

[cleanup-final.json](ov8a2/cleanup-final.json) kiểm listener13260–13279,container thuộcproject A2 và tiếntrìnhChrome/server doA2 tạo. Giữ tácvụ của lượt khác. [Gallery](ov8a2/index.html), [SHA256](ov8a2/EVIDENCE_INDEX.json). Ảnh/JSON gốc tại C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2/.

STATUS: ${cert.status==='GO-ONLINE'?'GO-ONLINE':'NO-GO-ONLINE: '+failures.map(f=>f.name).join('; ')}
`;
fs.writeFileSync(path.join(out,'../OV8-A2_REPORT.md'),text);
fs.writeFileSync('phaseD/qa/OV8-A2_REPORT.md',text);
console.log(JSON.stringify({status:cert.status,report:path.join(out,'../OV8-A2_REPORT.md')}));
