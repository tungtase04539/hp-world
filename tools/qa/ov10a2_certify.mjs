// Independent evidence checks for A2 only. Full automated gates belong to C.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const out=path.resolve('C:/Users/Admin/hp-world-work/phaseD/qa/ov10a2');
const read=f=>JSON.parse(fs.readFileSync(path.join(out,f),'utf8').replace(/^\uFEFF/,''));
const expectPass=f=>{const r=read(f);assert.equal(r.status,'PASS',f);return r;};
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim();
const build=read('build/build-ov10a2.json'),snapshot=read('product-equivalence.json');
assert.deepEqual(build.map(x=>x.project),['phocang','haiphong3d']);
assert.equal(build[0].sha,build[1].sha);
assert.deepEqual(snapshot.mismatches,[]);assert.deepEqual(snapshot.changedProductFilesSincePagesBuild,[]);
for(const b of build)assert.deepEqual(b.errors,[]);
const tour=read('phone-final/real-online-phone.json'),browser=read('phone-final/browser.json');
const compose=expectPass('phone-final/compose-result.json'),progress=read('phone-final/progress-after-restart.json');
assert.equal(progress.complete,true);assert.equal(progress.readOnly,true);
assert.equal(tour.fixture,false);assert.equal(tour.online,true);assert.equal(tour.mobile,true);assert.equal(tour.input,'touch');
assert.equal(tour.complete,true);assert.equal(tour.postcardSaved,true);assert.deepEqual(tour.errors,[]);
assert.ok(Number.isFinite(tour.seconds)&&tour.seconds>=0&&tour.seconds<=33*60);
const scenes=Array.from({length:18},(_,i)=>`story.${Math.floor(i/3)+1}.${i%3+1}`);
assert.deepEqual(tour.chapters.map(c=>c.id),scenes);
assert.deepEqual(progress.quests.filter(q=>q.status==='claimed').map(q=>q.quest_id).sort(),[...scenes].sort());
assert.deepEqual([...progress.stamps].sort(),['stamp.breakfast','stamp.chosat','stamp.lechan','stamp.opera','stamp.port','stamp.quanhoa','stamp.tambac'].sort());assert.equal(progress.finalRestartPreserved,true);
assert.equal(compose.cleaned,true);assert.equal(compose.capacity,100);assert.equal(compose.checks.person101Admitted,true);
const phone=browser.find(x=>x.mobile);assert.ok(phone);
assert.equal(phone.bareUrl.defaultServer,'wss://play.phocang.app');assert.equal(phone.bareUrl.online,true);
assert.equal(phone.reconnected,true);assert.equal(phone.reloadOnline,true);assert.equal(phone.midTourNotebookAndStampsPreserved,true);
assert.equal(phone.rotatedResponseDropped,true);
assert.deepEqual(phone.midTourAfter,phone.midTourBefore);assert.deepEqual(phone.errors,[]);
assert.equal(phone.postTourReload.status,'claimed');
for(const f of ['mid-tour-stamps-reloaded.png','seven-stamps-reloaded.png','postcard.png','real-postcard.png'])assert.ok(fs.statSync(path.join(out,'phone-final',f)).size>0,f);
const optional=expectPass('optional-strict/optional-real.json'),catalog=expectPass('optional-strict/optional-catalog.json');
assert.equal(catalog.rows.length,63);assert.ok(catalog.geometry.every(t=>t.reachable));
for(const [family,count] of Object.entries({side:19,daily:30,weekly:8,season:6}))assert.equal(catalog.rows.filter(r=>r.family===family).length,count);
for(const q of optional.quests)assert.equal(q.status,'PASS',q.id);
assert.deepEqual(optional.quests.map(q=>q.id),['side.opera','side.d4.3','daily.d4.3','weekly.d4.3']);
const objectives=[...new Set(optional.quests.flatMap(q=>q.objectives.map(o=>o.kind)))].sort();
assert.deepEqual(objectives,['collect','deliver','goto','photo','talk']);
assert.equal(optional.reloadPreservesClaims,true);assert.deepEqual(optional.errors,[]);
for(const q of optional.quests)assert.ok(optional.finalDurable.claims.some(c=>c.quest_id===q.id&&c.status==='claimed'));
assert.ok(optional.http.every(h=>h.status===200));assert.ok(optional.movement.every(m=>m.input==='touch'&&Math.hypot(m.after.x-m.target.x,m.after.z-m.target.z)<3.8));
assert.equal(optional.finalDurable.rewards.reduce((n,r)=>n+Number(r.amount),0),7500);
assert.equal(expectPass('optional-strict/compose-result.json').cleaned,true);
const talents=expectPass('talents-final/talents.json');
assert.equal(talents.clients.length,4);assert.equal(talents.clients.filter(c=>c.mobile&&c.input==='touch').length,2);
assert.ok(talents.clients.every(c=>c.immediatePreview&&c.previewRemoved&&c.charges===1));
const wallet=expectPass('places-final/world-wallet.json');assert.equal(wallet.mobile,true);assert.equal(wallet.input,'touch');
for(const action of ['buy','equip','rent','upgrade','spin'])assert.ok(wallet.transactions.some(t=>t.request.action===action));
assert.equal(wallet.replayedExactlyOnce,true);assert.equal(wallet.peerReceivedOutfit32,true);
const apps=expectPass('places-final/phone-apps.json');assert.ok(apps.clients.every(c=>c.status==='PASS'&&c.apps.length>=20));assert.equal(apps.pwa.offlineHeavyAsset,true);
const places=expectPass('places-final/browser.json');assert.deepEqual(places.errors,[]);
assert.equal(places.positionFixtureAbsent,true);assert.equal(expectPass('talents-final/browser.json').positionFixtureAbsent,true);
assert.deepEqual([...new Set(places.flows.map(f=>f.kind))].sort(),['checkin','fish','mall','shop']);
assert.ok(places.clients.every(c=>c.mobile&&c.input==='touch'));
for(const mode of ['places-final','talents-final']){
 assert.equal(expectPass(mode+'/compose-result.json').cleaned,true);
 const walks=fs.readFileSync(path.join(out,mode,'real-feature-walks.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 assert.ok(walks.length>=4&&walks.every(w=>w.input==='touch'&&w.distance<3.8));
}
const cleanup=read('cleanup-final.json');assert.equal(cleanup.verified,true);assert.deepEqual(cleanup.listeners,[]);assert.deepEqual(cleanup.containers,[]);
const checks=[
 {id:1,name:'TOUR cảm ứng 390×844 đủ 7 điểm / 18 cảnh / story.6.3 và bưu thiếp',seconds:tour.seconds,evidence:'phone-final/real-online-phone.json'},
 {id:2,name:'Tem + sổ tay bền qua mất mạng, tải lại và restart máy chủ',evidence:'phone-final/browser.json'},
 {id:3,name:'Thiên phú chọn/học/đổi áp ngay, phí đúng một lần',evidence:'talents-final/talents.json'},
 {id:4,name:'Bốn cách tiêu tiền + vòng quay',evidence:'places-final/world-wallet.json'},
 {id:5,name:'63 catalog + chơi thật đủ 5 loại mục tiêu, ngày và tuần',objectives,evidence:'optional-strict/optional-real.json'},
 {id:6,name:'20 ứng dụng điện thoại mỗi client + PWA offline',evidence:'places-final/phone-apps.json'},
 {id:7,name:'4 Trải nghiệm: TTTM, quán ăn, check-in, câu cá',evidence:'places-final/browser.json'}
].map(c=>({...c,status:'PASS'}));
const result={at:new Date().toISOString(),head:sha,productBuildSha:build[0].sha,imageId:snapshot.imageId,scope:'A2 only',checks,status:'GO-ONLINE'};
fs.writeFileSync(path.join(out,'certification.json'),JSON.stringify(result,null,2));
const files=fs.readdirSync(out,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.join(e.parentPath,e.name)).filter(f=>!['EVIDENCE_INDEX.json','certification.log'].includes(path.basename(f)));
const index=files.map(file=>({file:path.relative(out,file).replaceAll('\\','/'),bytes:fs.statSync(file).size,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
fs.writeFileSync(path.join(out,'EVIDENCE_INDEX.json'),JSON.stringify({at:result.at,files:index},null,2));
const evidence=(file,label=file)=>`[${label}](ov10a2/${file})`;
const report=`# OV10-A2 — điện thoại online 390×844 cảm ứng

Ngày kiểm: 28/10/2026. **ĐẠT toàn bộ 7 mục A2.** Phán quyết chỉ xét A2 theo phân công lượt 10; phần A/B/C có báo cáo riêng. Không push/deploy, không ghi production, không tác tử con.

Mã sản phẩm dựng hai site: \`${build[0].sha}\`; HEAD đối soát: \`${sha}\`. Image \`${snapshot.imageId}\`, đối chiếu đủ 329 tệp nguồn, không sai khác. Các commit sau build chỉ sửa QA/tài liệu. ${evidence('product-equivalence.json','Đối chiếu mã')}, ${evidence('build/build-ov10a2.json','hai bản buildPages')}.

## Hành trình và bằng chứng

| Mục A2 | Kết quả | JSON + ảnh |
|---|---|---|
| 1. TOUR đủ 7 điểm, 18 cảnh tới story.6.3, bưu thiếp | ĐẠT; ${(tour.seconds/60).toFixed(2)} phút, ≤33 phút; một lượt liền mạch, không ghép lượt | ${evidence('phone-final/real-online-phone.json','hành trình')}; ${evidence('phone-final/real-postcard.png','bưu thiếp')} |
| 2. Tem + sổ tay qua mất mạng/vào lại, reload giữa chuyến và restart máy chủ | ĐẠT; nội dung sổ tay, progress và tem trước/sau bằng nhau; cuối chuyến đủ 18 claim + đúng 7 tem, còn sau restart cuối | ${evidence('phone-final/browser.json','đối chiếu trình duyệt')}; ${evidence('phone-final/progress-after-restart.json','PG chỉ đọc')}; ${evidence('phone-final/mid-tour-stamps-reloaded.png','tem giữa chuyến')}; ${evidence('phone-final/seven-stamps-reloaded.png','7 tem')} |
| 3. Thiên phú chọn/học/đổi áp ngay | ĐẠT; craft.t1 có preview, đổi trade.t1 bỏ preview ngay; phí30.000 đúng1lần; hai client tap | ${evidence('talents-final/talents.json','receipt/preview')}; ${evidence('talents-final/talent-learn-3.png','học')}; ${evidence('talents-final/talent-respec-3.png','đổi')} |
| 4. Bốn cách tiêu tiền + vòng quay | ĐẠT; mua/mặc, mua/thuê xe, gara nâng3tầng, vòng quay; peer nhận outfit32; replay không trừ lại | ${evidence('places-final/world-wallet.json','giao dịch')}; ${evidence('places-final/world-wallet-wheel.png','vòng quay')}; ${evidence('places-final/world-wallet-garage.png','gara')} |
| 5. 63 nhiệm vụ tùy chọn + chơi thật mỗi loại, ngày/tuần | ĐẠT;19phụ+30ngày+8tuần+6sự kiện; người giao/đích/reward hợp lệ, toàn bộ geometry có route; bốn nhiệm vụ thật đủ goto/talk/collect/deliver/photo, thưởng7.500 giữ qua reload | ${evidence('optional-strict/optional-catalog.json','63 catalog/route')}; ${evidence('catalog-authority.log','authority63/63')}; ${evidence('optional-strict/optional-real.json','chơi thật')}; ${evidence('optional-strict/optional-reloaded.png','sau reload')} |
| 6. Ứng dụng điện thoại | ĐẠT;≥20app/client, VI/EN; service worker cache GLB991.468byte vẫn đọc khi offline | ${evidence('places-final/phone-apps.json','app/PWA')}; ${evidence('places-final/app-3-wallet.png','Ví trên điện thoại')} |
| 7. ≥4 Trải nghiệm | ĐẠT; TTTM/arcade, quán ăn, check-in, câu cá đủ mua cần/mồi→cá cắn→giật/kéo→bán; đi đường bằng joystick thật | ${evidence('places-final/browser.json','4 loại/receipt')}; ${evidence('places-final/real-feature-walks.jsonl','đi đường')}; ${evidence('places-final/mall-complete.png','TTTM')}; ${evidence('places-final/fish-sale.png','bán cá')} |

TOUR: máy quay giới thiệu, thẻ Bạn có biết?, sổ tem và tải bưu thiếp đều chạy trong lượt trên; ảnh từng cảnh/hoạt động cùng thư mục. Không teleport, thay đồng hồ, bơm quest/tem/thưởng hoặc chèn ACK để vượt hành trình. 

Compose production image, PG17 disposable/schema game, CAPACITY=100, hàng chờ bật; người101 vào queue rồi vào khi có chỗ. Auth/JWKS/Google và Turnstile khóa thử; transport URL trần được proxy về loopback, không gọi game production. Voice bật với credential chỉ mount read-only, live SFU bị chặn theo phạm vi kiểm lúc mở. Cổng13020–13039 chỉ bind127.0.0.1.

Riêng kiểm Thiên phú/Ví/Trải nghiệm dùng tài khoản cư dân thử có vốn (Ví20triệu), level/unlock và quán làm tiền điều kiện. Đây là dữ liệu kiểm tính năng, không là bằng chứng nhịp kiếm tiền hoặc mở khóa tự nhiên. Việc đi đường của các lượt mới vẫn dùng touch liên tục từ spawn; không dùng fixture vị trí. TOUR và nhiệm vụ phụ dùng tiến độ/thưởng thật độc lập, không dùng các dữ liệu tiền điều kiện này.

Metadata scope của world-wallet.json kế thừa chuỗi “2PC/2emulated phones” từ helper cũ; contexts thực tế của lượt places-final là bốn điện thoại390×844 theo browser.json, các viewport và dữ liệu đi đường. Giao dịch Ví thực hiện trên client3 bằng tap. Không dùng chuỗi metadata cũ để khẳng định có PC trong lượt A2 này.

## 16 quyết định demo

Đối chiếu \`phaseD/DEMO_DECISIONS.md\`; chỉ chốt phần A2, không suy kết quả A2 thành chứng nhận cả A/B/C.

| # | Quyết định | Đối chiếu |
|---|---|---|
|1|Từ16tuổi|Contract local có trong cổng C; Auth/tuổi thật kiểm lúc mở.|
|2|Link vào, anonymous, không trần account, queue/chống bot|URL trần phocang online mặc định; CAPACITY100/queue101 đạt local; Turnstile/Google thật kiểm mở.|
|3|PC + điện thoại|A2 cảm ứng390×844 đạt; PC thuộc A. Máy vật lý kiểm mở.|
|4|Hai tuần24/7|Vận hành sau mở theo quyết định chủ dự án, không chặn A2.|
|5|Máy nhà/restart/backup/alert/status|Restart local giữ dữ liệu; watchdog/status/backup ngoài máy kiểm mở.|
|6|Đủ4cách tiêu, chỉ tiền game|Đạt A2 qua UI/HTTP/PG; không có nạp tiền thật.|
|7|Kinh tế nhịp Vừa|Bộ mô phỏng/cổng C phụ trách; vốn thử không chứng nhận nhịp kiếm tiền.|
|8|Odds/pity≤50/free/ngày/trùng đổi tiền|UI odds98%/2%, pity50 và free/trả phí đạt A2; tính toán/reset thuộc C.|
|9|Giữ tiến độ|Sổ tay/7tem/18claim giữ qua reload/mất mạng/restart; migration/backup production kiểm mở.|
|10|Mở hết ngày đầu,6chương/phụ/ngày/tuần/sự kiện|TOUR18cảnh và63catalog đạt; chơi thật5loại+ngày/tuần; không suy TOUR thành3giờ đọc truyện.|
|11|Mic gần/gọi, theo tuổi, ẩnIP, Cloudflare|Compose bật; TURN/SFU hai mạng thật kiểm mở, không chặn A2.|
|12|Góp ý/ảnh/vị trí/cộng đồng/khảo sát|App mở được trong A2; link cộng đồng/đích gửi thật kiểm mở, chức năng sâu thuộc C.|
|13|Analytics có đồng ý, không giữ chat/voice thường|Cổng bảo mật C phụ trách; collector/retention thật kiểm mở.|
|14|Tự kiểm duyệt + admin10phút/ngày|Admin/alert thuộc C; lịch vận hành sau mở.|
|15|VI/EN + giọng Việt/phụ đềAnh|App VI/EN đạt; âm thanh toàn bản thuộc C. V13/V14 đang làm lại/tạm phụ đề theo chỉ thị.|
|16|Mọi cổng + owner chơi thử|A2 đạt; toàn bộ cổng chỉ C chịu trách nhiệm. Owner chơi1–2h là việc sau mở, không chặn A2.|

## Sửa và kiểm lại

- Đã merge tonghop/FX-NOTE trước bản dựng cuối; không sửa trùng game.
- Lỗi runner: overlay xoay màn hình chặn touch; đã dùng nút bỏ qua thật. Đích4,18m bị trusted adapter từ chối vì giới hạn4m; sửa offset/tolerance của bộ điều khiển, kiểm arrival<3,8m, không nới authority. Lượt optional cuối hoàn tất với mọi HTTP200.
- TOUR dở tại6.1 do hook thẻ lưu tài khoản cố bấm dưới lớp chuyến xe. Đã hoãn hook khi ride/dialog/camera đang chiếm lớp tương tác; hồi quy Chrome HTML/CSS cảm ứng đạt, rồi chạy lại TOUR từ đầu. Lượt dở giữ tại phone-ride-handler-failed, không ghép vào lượt đạt.
- Lượt feature đầu dừng chủ động khi phát hiện replay receipt dùng token gốc15phút sau đi đường dài. Sửa sang API của phiên trình duyệt đang refresh bình thường, không kéo dài TTL; chạy mới toàn bộ. Lượt dừng giữ tại places-token-preflight-aborted, không tính PASS.
- Bộ feature cũ dùng relocation: lượt cuối thay bằng đi bộ touch; giữ nguyên kết quả/receipt từ game. Không ghép hành trình TOUR hoặc dùng ảnh của lượt lỗi để nhận đạt.
- Lượt optional có browser exit0/JSON PASS/Compose cleaned=true; Bash báo EOF ở phần cuối vì launcher bị sửa lúc đang chạy. Đã kiểm lại bash -n đạt và giữ launcher ổn định ở các lượt sau. Không chạy lại hành trình đã đạt trên cùng mã; ${evidence('optional-wrapper-note.json','ghi nhận lỗi wrapper')} giữ nguyên sự cố để truy vết.
- npm ci gốc đã thử và lưu log: repo không có manifest/lock gốc; npm ci server/ và tools/qa đạt, audit0. Không bỏ kiểm vì thiếu phụ thuộc.
- Hồi quy liên quan: navigation/runner/resume/arrival16/16; patch feature2/2; thứ tự lớp ride/dialog/camera1/1; authority catalog2/2 (thực thi63quest và30nhánhngày thay thế). Không chạy cổng toàn bộ của phần C. ${evidence('harness-regression.log','hồi quy')}, ${evidence('ride-reminder-regression.log','lớp tương tác')}, ${evidence('catalog-authority.log','catalog')}.

Không còn lỗi chặn A2 sau lượt kiểm cuối. Các lượt cũ/thất bại giữ trong thư mục bằng chứng để truy vết, không tính PASS. ${evidence('certification.json','Kiểm chứng độc lập7/7')}, ${evidence('EVIDENCE_INDEX.json','hash bằng chứng')}.

## Danh sách kiểm5phút lúc mở — Claude phụ trách

1. Phút0–1: đúng version/SHA, HTTPS/WSS/tunnel; URL trần vào online; anonymous/Turnstile thật và chặn<16.
2. Phút1–2: Google link giữ account; hai thiết bị thật cùng phố; reload giữ tem/tiền.
3. Phút2–3: mic gần/gọi hai mạng qua SFU/TURN TLS443, mute/block và quyền theo tuổi; từ chối mic vẫn chơi.
4. Phút3–4: Storage ảnh/consent, VAPID cho phép/từ chối, feedback tới admin; kiểm link cộng đồng.
5. Phút4–5: watchdog/status/alert, pool/WS/queue, backup ngoài máy và kết quả restore cách ly gần nhất; nếu kiểm thật hỏng thì lùi mở.

Tài nguyên thử đã dọn: Chrome của lượt, HTTP/server, Compose và volume riêng; không còn listener/container thuộc lượt. ${evidence('cleanup-final.json','Kiểm dọn cuối')}.

STATUS: GO-ONLINE
`;
const cleanReport=report.replace(/[ \t]+$/gm,'');
fs.writeFileSync('C:/Users/Admin/hp-world-work/phaseD/qa/OV10-A2_REPORT.md',cleanReport);
fs.mkdirSync('phaseD/qa',{recursive:true});fs.writeFileSync('phaseD/qa/OV10-A2_REPORT.md',cleanReport);
console.log(JSON.stringify(result,null,2));
