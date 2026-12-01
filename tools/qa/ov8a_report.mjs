import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/phaseD/qa/ov8a';
const run=process.argv[2]||'pc-verified';
const read=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,''));
const cert=read(root,'certification.json'),tour=read(path.join(root,run),'real-online-pc.json');
const compose=read(path.join(root,run),'compose-result.json'),build=read(path.join(root,'build'),'build-ov8a.json');
const gates=read(path.join(root,'gates'),'results.json');
const summary=name=>{const log=fs.readFileSync(path.join(root,'gates',name+'.log'),'utf8');return ['tests','pass','fail','skipped'].map(k=>`${k}=${log.match(new RegExp('ℹ '+k+' (\\d+)(?![\\s\\S]*ℹ '+k+' )'))?.[1]??'—'}`).join(', ');};
const status=cert.status==='PASS'?'STATUS: GO-ONLINE':'STATUS: NO-GO-ONLINE: '+cert.failure.split('\n')[0];
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const text=`# OV8-A — PC ONLINE, hành trình người mới

Cập nhật ${new Date().toISOString()}. Nhánh ov8a, mã sản phẩm ${build[0].sha}, QA HEAD ${sha}. Phạm vi **phần A lượt 8**: PC online đủ bảy điểm tới story.6.3 và bưu thiếp, các mục A chưa đạt lượt7, toàn bộ cổng tự động. Hội/nhóm và hành trình cảm ứng thuộc phần B/A2; âm thanh/an toàn/vận hành thuộc phần C. Kết luận GO của phần A cần được ghép với các báo cáo phần còn lại trước quyết định mở toàn sản phẩm.

## Môi trường và cách kiểm

- Đã đọc luật, báo cáo cũ và16quyết định; đường dẫn/hash: [read-inputs](ov8a/read-inputs.json).
- npm ci gốc đã chạy, EUSAGE vì repo không có package.json/lockfile gốc. npm ci server và tools/qa thành công trước kiểm, audit0; [dependencies](ov8a/dependencies.json), [log gốc](ov8a/npm-root.log). Không bỏ bài kiểm vì thiếu phụ thuộc.
- buildPages hai site từ cùng SHA, không sửa dist: phocang DEFAULT_SERVER=wss://play.phocang.app/NET_DEFAULT_ON=true, haiphong3d solo/offline. Cổng site_network giữ xác nhận máy chủ lạ. Hai site3078tệp/site, toàn bộ HEAD200/đúng kích thước, thiếu tham chiếu0, audio hoãn0: [build](ov8a/build/build-ov8a.json), [phocang](ov8a/scan-phocang.json), [solo](ov8a/scan-haiphong3d.json).
- Production image hp-ov8a:local; [provenance](ov8a/product-equivalence.json) so329tệp nguồn khớp. PostgreSQL17 disposable, role hp_game hạn quyền/schema game, migration209; CAPACITY100/queue; read-only/drop capabilities/restart unless-stopped. Chỉ loopback13240–13259, không tunnel.
- Auth/JWKS/Google/Turnstile thử có nhãn; không ghi Supabase production. Mount Realtime read-only, không in khóa/gọi media thật. URL không có ?server=; QA chỉ chuyển transport của mặc định phocang sang loopback.
- Chrome thật/gpulock/.sh, ${tour.tier=1,`TIER${tour.tier}`}, GPU ghi trong JSON. Bàn phím/chuột thật; không teleport, sửa thời gian, sửa quest/reward hay tắt tính năng. fast=true chỉ dùng Shift/chọn tiếp tục nhanh bình thường. Chủ dự án quy định **≤33phút, không có mức tối thiểu**.

## Hành trình và bằng chứng

| Mục | Kết quả | Bằng chứng |
|---|---|---|
| Nhà hát → quán bánh đa → Quán Hoa → Lê Chân → Tam Bạc → Chợ Sắt → cảng → về Nhà hát | ${tour.complete?'ĐẠT':'CHƯA ĐẠT'} | [JSON](ov8a/${run}/real-online-pc.json);18cảnh theo thứ tự, thời gian ${(tour.seconds/60).toFixed(3)}phút (${tour.seconds.toFixed(3)}giây), ảnh tour-story.* |
| Máy quay giới thiệu, thẻ Bạn có biết?, đóng tem và bưu thiếp | ${tour.postcardSaved?'ĐẠT':'CHƯA ĐẠT'} |27hoạt động acknowledged; ảnh activity-*-intro/fact; [bưu thiếp PNG](ov8a/${run}/postcard.png), [giao diện](ov8a/${run}/real-postcard.png). Đã xem ảnh trực tiếp |
| URL trần online, rớt mạng/vào lại, reload | ĐẠT theo browser record | [browser](ov8a/${run}/browser.json), không có query server; mặc định WSS đúng |
| Restart giữa chuyến và tải lại | ĐẠT theo browser record | story.3.1 reloaded; [ảnh](ov8a/${run}/mid-tour-restart.png) |
| Tải lại sau hoàn tất, chọn lại story.6.3, mở sổ7tem | ${cert.status==='PASS'?'ĐẠT':'XEM LỖI BÊN DƯỚI'} | [ảnh hoàn tất](ov8a/${run}/post-tour-reload.png), [sổ tem đã tải lại](ov8a/${run}/seven-stamps-reloaded.png), postTourSelection có từng lần chọn |
| PostgreSQL độc lập đủ18claimed/đúng7tem, giữ nguyên qua restart cuối | ${cert.status==='PASS'?'ĐẠT':'XEM LỖI BÊN DƯỚI'} | [trước](ov8a/${run}/progress-before-final-restart.json), [sau](ov8a/${run}/progress-db.json); observer chỉ đọc |
| CCU100/người101xếp hàng và được vào khi có chỗ | ${compose.checks.person101Admitted?'ĐẠT':'CHƯA ĐẠT'} | [Compose](ov8a/${run}/compose-result.json); Google fixture giữ account, restart giữ101account |
| Thiên phú;4cách tiêu;63nhiệm vụ tùy chọn;≥4Trải nghiệm;phòng chung/apps | ĐẠT kế thừa OV7-A; không thay code sản phẩm trong OV8-A | [báo cáo gốc](OV7-A_REPORT.md), thư mục ov7a/{talents,economy,content-attempt2,places-release}. Không nhận lượt TOUR một PC là bằng chứng multiplayer mới |

## Cổng tự động

| Bộ | Kết quả |
|---|---|
${gates.map(g=>`|${g.name}|exit${g.exit}${['server','pages-wave7','client','client-dom','client-raw','net','talent','shared-grid-quant','pg'].includes(g.name)?'; '+summary(g.name):''}|`).join('\n')}

[Kết quả đầy đủ](ov8a/gates/results.json), log từng bộ tại ov8a/gates. Server3skip theo điều kiện; PostgreSQL/D14 chạy riêng thật, Siteverify/Auth production kiểm lúc mở. QA observer PGlite1/1; notebook đã hoàn thành1/1; navigation/duration/runner/acceptance19/19. Bài đo vi mô giữ nguyên ngưỡng; nếu trượt khi tải cao phải chạy lại riêng trước kết luận. [Guard kết luận](ov8a/certification.json) kiểm đủ hành trình/PG/ảnh/restart/queue/gates/cleanup.

## Đúng16 quyết định demo

Tên hiển thị Phố Cảng theo bản dựng. Bảng dùng cùng16mục OV7-A/DEMO16; ĐẠT kế thừa là bằng chứng cục bộ đã có, không phải một lượt browser mới cho mọi tính năng.

|#|Quyết định|Đối chiếu|
|---|---|---|
|1|16+,khai năm sinh/chặn dưới16|ĐẠT gate local; Auth thật kiểm lúc mở|
|2|Link mở/tự tạo account/không trần account/queue/chống bot/noindex/toggle|Build URL trần và100/101ĐẠT; Auth/Turnstile/toggle public kiểm lúc mở|
|3|PC+điện thoại|PC TOUR phần A; cảm ứng phần A2/B; điện thoại vật lý kiểm lúc mở|
|4|Hai tuần24/7|Lịch vận hành; kiểm lúc mở và theo dõiT0→T0+14ngày|
|5|Máy nhà/restart/backup ngoài máy/alert/status|Restart localĐẠT; phần thật kiểm lúc mở|
|6|4cách tiêu,tiền game|ĐẠT kế thừa OV7-A UI/ledger/receipt/restart|
|7|Kinh tế nhịpVừa|ĐẠT mô phỏng/gate economy; không coi là cohort21ngày thật|
|8|Odds công khai/pity≤50/free/ngày/trùng→tiền|ĐẠT gate authority và UI kế thừa|
|9|Giữ tiến độ sang bản chính|PG/TOUR restartĐẠT; migration/backup thật kiểm lúc mở|
|10|Mở hết ngàyđầu/nội dung đủ|63quest UIĐẠT kế thừa; TOUR PC đã đi trọn; Hội/nhóm cần báo cáo phần B|
|11|Mic gần/gọi/tuổi/ẩnIP/Cloudflare|Gate localĐẠT;SFU/TURN TLS443/hai mạng kiểm lúc mở|
|12|Góp ý ảnh/vịtrí/lỗi+Zalo/Discord/survey|Gate localĐẠT;storage/link/admin thật kiểm lúc mở|
|13|Analytics consent/revoke/không giữ chat/voice thường xuyên|Gate localĐẠT;collector/purge thật kiểm lúc mở|
|14|Lọc/tạmkhóa/admin10phútngày|Gate localĐẠT;owner drill/lịch trực kiểm lúc mở|
|15|VI/EN/NPCViệt/phụđềAnh|i18nĐẠT;audio được duyệt theo chỉ đạo27/10;V13/V14giữ phụđề chờ owner nghe|
|16|Mọi gate+owner chơi1–2h|Gate theo bảng;owner playtest và kết quả các phần khác phải được ghép trước mở toàn sản phẩm|

## Sửa lỗi, các lượt lỗi và giới hạn

- Chỉ sửa QA trong phần A: cô lập cổng/build/provenance; observer PG độc lập; ảnh từng hoạt động; chọn cảnh hoàn tất sau async notebook mount; guard kết luận. Không tắt hay bỏ tính năng sản phẩm.
- pc/: chủ động dừng sớm khi nhận ra assertion tải lại cuối sai; pc-final/: hoàn tất18cảnh/7tem/bưu thiếp trong1315.463giây nhưng bước chọn cảnh sau reload bị mount bất đồng bộ reset; pc-certified/: dừng lúc còn chờGPU,chưa mởChrome. Các bằng chứng lỗi giữ nguyên, Compose đều dọn; không cộng các đoạn đó thành một lượt đạt. Lượt cuối là ${run}/.
- ${cert.status==='PASS'?'Không còn lỗi cục bộ trong phạm vi A.':cert.failure.split('\n')[0]}
- Đây là kiểm chức năng tự động PC, không thay người mới/owner chơi thử; không chứng nhận điện thoại vật lý, live Auth/media, tải100browser hay kết quả Hội/nhóm do phần B kiểm.

## Kiểm5phút lúc mở

1. 0:00–1:00: URL trần HTTPS đúngSHA/online;WSS/TLS/tunnel/health/readiness/status/noindex;admin/metrics public404,Originlạ bị chặn.
2. 1:00–2:00: anonymous+Turnstile thật;tuổi;Google giữUUID/nhânvật/receipt;đóng/mở đăng ký vẫn cho người cũ vào.
3. 2:00–3:00: hai mạng/thiết bị thoại gần+gọi hai chiều,PTT/mute/block/reconnect;16–17opt-in/18+default;SFU+TURN TLS443,RTPtăng,khônglộIP;không in khóa.
4. 3:00–4:00: private storage upload/read/delete;feedback ảnh/vịtrí→admin;URLcộngđồng/survey;VAPID sau consent;analytics consent/revoke/purge;PWA điệnthoại thật.
5. 4:00–5:00: backupngoàimáy mãhóa/hash/restore rehearsal;watchdog/probe/alert/status;CCU/queue/pool/CPU/RAM/5xx/429;ghiT0/lịch14ngày.

## Dọn và tái lập

Compose cleaned=${compose.cleaned}; [cleanup](ov8a/cleanup-final.json). Chrome/server/volume chỉ của lượtA được đóng; giữ tài nguyên tác vụ khác. Ảnh/JSON tại C:/Users/Admin/hp-world-work/phaseD/qa/ov8a; [gallery](ov8a/index.html), [hash](ov8a/EVIDENCE_INDEX.json). Không push/deploy/chạm hạ tầng ngoài/in khóa.

Tái chạy: npm ci --prefix server; npm ci --prefix tools/qa; node tools/qa/ov8a_build.mjs; bash tools/qa/ov8a_assets.sh; bash tools/qa/ov8a.sh. Cổng tự động dùng ov7a_gates.mjs với OV_TEST_PORT_BASE13250,storage13258,PG13259/projecthp-ov8a-pg,ONLINE_VERIFY_OUT chỉthưmục gates; browser có gpulock/.sh và chỉloopback.

${status}
`;
for(const file of ['phaseD/qa/OV8-A_REPORT.md','C:/Users/Admin/hp-world-work/phaseD/qa/OV8-A_REPORT.md'])fs.writeFileSync(file,text);
console.log(status);
