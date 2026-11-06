# KF1b — mười kỳ tích diều bằng replay quyền uy

BASE: `c6010885b7a83b60e1afd400fdf58acd378a8d07` (`noibo` tại dispatch).
Ngày thực hiện: 2026-11-06. Bằng chứng ngoài repo: `/work/evidence/kf1b/`.

## Phạm vi và nguồn chính sách

Gói đầu vào `/work/attach/KF1b-in` đã kiểm SHA256 trước sửa mã; 31 REQUIRES đạt.
Migration241 chưa có tại dispatch, migration cũ mới nhất240. Policy được chép nguyên
byte từ `KITE_POLICY.json` vào `content/v2/collectibles/kite_policy.json`, giữ toàn bộ
số và provenance: APPROACH_KF1 mục6–8, chủ dự án duyệt “Đồng ý hết” ngày06/11/2026,
khoảng22:55 Asia/Bangkok. Không sửa KF1a/c, G0c, G16, physics, camera, renderer,
spots, asset, registry, hợp đồng hay kiểm thử cũ.

Các module mới cung cấp tracker/replay/partner, lifecycle client, adapter solo,
producer server, API xác thực, feature G0c và migration241. Hai tệp legacy chỉ thêm
observer scalar và ghép một slot diều luyện tập. Tất cả14 model Sổ được giữ nguyên;
chỉ ba inventory kite cũ bay được và ánh xạ theo catalog.rows[].legacy:
`life2_kite_song -> so.dieu.dk01`, `life2_kite_phuong -> so.dieu.dk02`,
`life2_kite_sao -> so.dieu.dk03`.

## Quyền hạn và replay

Server đóng dấu UUID flight/request, account/session, anchor, model, policy và
môi trường từ lịch v2 dùng chung với G16. Begin chỉ đọc inventory/điều kiện,
không tiêu vật phẩm hoặc chiếm lease legacy. Body client không có trường weather,
pose, peer, verdict hay earned ID hợp lệ. Replay gọi trực tiếp physics cũ từng50ms,
không sao chép hoặc chỉnh physics. Mỗi khoảng phải đủ50ms và giữ S ở cả hai đầu.
S là mode flying và altitude>=10m. Các cửa sổ liên tục được reset đúng predicate;
chỉ model đã đạt dt01 được tích lũy giữa các chuyến cho dt08.

Weather đóng băng từ snapshot server tại begin, giờ dựng lại từ hour0 với ngày
7175s; preview dùng đúng snapshot trả về. Tay cố định lấy left contact ban đầu
[.37,1.55,.42], xoay theo atan2(wind.dx,wind.dz). Golden square/t0=0/hour10/wind.1:
(-5.443880335933925,1.55,91.06348952070252). Ground phẳng tại anchor.y, không obstacle.
Tangle ở client cắt trace; không suy diễn từ mesh đuôi hoặc experience event.

Recorder preallocate Int8Array24000B, tích phân input thực của session.update,
quantize theo1/100 một lần mỗi sample20Hz; subframe không tăng thời gian hai lần.
Cap12000 sample đóng feature, chuyến legacy tiếp tục. Gap>2s abort; frame dài khác
chỉ đóng góp tối đa50ms như legacy. Base64 encode một lần cuối; cap32000 ký tự,
JSON<40960B, không wrap mất prefix.

Diều luyện tập vô danh chỉ có ở square/Cấm1..4, 08<=h<18, kiteSkyOk; anchor cách
centre10m vuông góc gió nền. Một slot renderer cũ mỗi TIER, giữ backing list peer
thật và khôi phục khi bỏ partner. Cùng row được làm mới3.5s để không hết hạn12s
trong solo. Peer online lấy từ flight khác account cùng spot, giao thời gian
flight với lịch accepted STATE được feature quan sát; không dùng lịch di chuyển
AFK vì người thả diều đứng yên. Observer1s chỉ bật cùng feature, freshness2500ms,
lưu đuôi tối đa10min theo session, giữ lịch trước disconnect nhưng cắt tại ended_at.
Thiếu lịch sau restart loại peer thận trọng, không nối khoảng trống.

Input có thể được lập trình và không thể phân biệt với kỹ năng người chơi. Tangle
bị giấu phía client không phát hiện được. Đây là các giới hạn của replay được duyệt,
không phải cam kết chống gian lận tuyệt đối. KF1 không cấp tiền/XP/inventory,
photo/frame/cabinet hay model bay mới; G16 duy nhất xác nhận Sổ và tính reward cũ.

## Bằng chứng từng kỳ tích

Trace tự tạo nằm trong `tests/v2/fixtures/kf1b_traces.json`; bản raw canonical,
hand, verdict và prefix ở `per-feat-traces.json` ngoài repo. Số sample dưới đây là
khoảng50ms hoàn thành tính từ launch, không phải thời gian S đã cộng.

| ID | Trace dương / ngưỡng | Âm / reset đã thử |
|---|---|---|
| dt01 | steady, sample367: S8s |366; stable_reset; launch mới |
| dt02 | steady, sample1161: heading10deg trong cùng S |1160; heading_reset; launch mới |
| dt03 | turn, sample546: một dấu steer, delta>=.35rad/<=4s, S thêm3s |545; launch mới |
| dt04 | recovery/wind.03, sample493: disturbance sau S rồi S5s |492; launch mới |
| dt05 | steady, sample407: S10s cùng partner/peer4..40m |406; partner giờ18/mưa/spot khác/range; peer gap/lifetime; launch mới |
| dt06 | steady, sample607: S20s, base4.2<=4.5 |606; light_reset không cộng các đoạn rời; launch mới |
| dt07 | steady, sample507: S15s, abs rate<=.3 và không warning |506; launch mới |
| dt08 | ba trace dt01 đủ367 sample với dk01/02/03 |model lặp/không sở hữu không tính; chuyến366 sample không thêm model |
| dt09 | stop,1117 sample: line=8m, flying5s cuối, đã có S |1116: line>8; landed/tangled/cap/abort; launch mới |
| dt10 | dt01 đủ367 sample, inset đúng10m |inset9.999m;366 sample; launch mới |

Cùng các trace đầy đủ và prefix đúng/ngắn một sample chạy qua producer server +
G16 thật và solo + G20 + startSo/G16 thật, cùng IDs; hợp các case có đủdt01–dt10.
14 catalog identity và ba legacy model đều được kiểm. Experience event giả đơn
lẻ không tạo bằng chứng. Tất cả năm tệp test mới đều đỏ trên BASE sạch chỉ chồng
final tests/fixtures (missing production modules), không gọi từng test case là đỏ.
Manifest xác minh toàn bộ hash tracked BASE và phục hồi byte sau phép thử.

## Giao dịch, bền vững và bảo mật

Migration241 có ba bảng account-scoped: flight receipt, feat và qualifying model;
UUID PK, unique attempt/open flight, FK cascade, RLS public/game, cleanup tombstone.
Authority/session/environment/result immutable, JSON verdict<=2KB, chỉ giữ SHA256,
không lưu input trace. Writer khóa accounts FOR UPDATE trước mọi dòng producer/G16.
Confirm bằng collectibleProof lane server và cùng q trong transaction. Commit xong
chạy toàn bộ G16 afterCommit trước các fact v2.kite.feat. Rollback không có callback,
event hoặc reward; replay không thay earnedAt và không phát lại fact.

Sổ chưa được provide thì lưu so_pending=true. GET xác nhận và clear pending nguyên
tử qua G16, giữ earnedAt, không phát lại KF1 fact. API dùng auth/eligibility/rate G16
(3/s, burst12), body40960B; không có raw-confirm endpoint. End kiểm account/session,
size/count/ownership trước decode/replay; canonical base64 và int8 trong[-100,100].
Retry cùng trace/reason trả receipt; xung đột409. Receipt lỗi/abort/expired đóng vĩnh
viễn. Disconnect/shutdown hủy flight mở; stop dọn timer/listener và chờ pending.

Solo dùng backend của active startSo và CÙNG G20 store/account. Trong outer tx đồng
bộ, gọi async G16.confirm không await/return promise, kiểm staged entry confirmed
ở hp3d.v2.so.v1/accounts/<account>/entries trước producer receipt/model. Lỗi assertion
rollback cả hai. Chỉ await kết quả sau tx, kiểm persistent cả trước và sau persistence;
G20 disk denial không công bố thành công. Sổ thiếu/chưa ready để pending rồi reconcile.
Q7 chỉ import IDs seen_unconfirmed, không chuyển confirmed/items/money online.

Ảnh Album JPEG/metadata có sẵn được upload qua G16 thật trước test và giữ nguyên byte
sau flight/replay/reconcile; frame ca_ky_luc kiếm bằng proof bắt cá hợp lệ và inventory
cũng giữ nguyên. Solo kiểm cả record Album qua G16 và frame đã kiếm với G20 thật.

Các test thật bao phủ auth HTTP, rate/body/malformed/reordered input, quyền sở hữu,
pose/session cũ hoặc ngoại lai, begin/end retry/conflict, concurrent end, rollback,
restart, pending/reconcile, callback ordering, deletion/tombstone race, G20 nested tx
và disk denial, identity/mode switch, late response, flag-off, slot mọi TIER. PGlite
kiểm được transaction/migration/interleaving ở box; không phải đo PostgreSQL row-lock
trên nhiều tiến trình.

## Kiểm thử và hồi quy

| Nhóm | BASE | Final | Bằng chứng |
|---|---:|---:|---|
| KF1b client mới |3 tệp đỏ khi chỉ overlay tests |30/30,0 skip |client-current.tap; red-final-client.tap |
| KF1b server mới |2 tệp đỏ khi chỉ overlay tests |14/14,0 skip |server-current.tap; red-final-server.tap |
| Client regression bắt buộc |92/92 |92/92 |base-client.tap; final-client-regressions.tap |
| Server regression bắt buộc |38/38 |38/38 |base-server.tap; final-server-regressions.tap |

`regression-comparison.json`: so sánh đúng từng tên/status, không có bài thêm/bớt
hoặc đổi kết quả trong hai nhóm hồi quy. Không sửa hoặc làm yếu kiểm thử cũ.

Lệnh đã dùng (mọi log và exit được lưu ngoài repo):

```sh
timeout 30s sha256sum -c SHA256SUMS
timeout 30s node /work/attach/KF1b-in/check.mjs contracts --phase requires --root /work/repo
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/kf1b_*.test.mjs
(cd server && timeout 1800s node --test --test-concurrency=1 test/kf1b_*.test.js)
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j12b_kite_sim.test.mjs tests/j12b_kite_session.test.mjs tests/j12b_kite_camera.test.mjs tests/j12a_kite_hook.test.mjs tests/act1_kite_camera.test.mjs tests/v2/g16d_core.test.mjs tests/v2/g16d_view.test.mjs
(cd server && timeout 1800s node --test --test-concurrency=1 test/life2.test.js test/life2_http.test.js test/so_v2.test.js test/v2_features.test.js)
```

## Browser, diag và kiểm ảnh

Lệnh đã chạy một lần, timeout1800s:

```sh
timeout 1800s node tools/qa/kf1b_shots.mjs --runner /opt/box/game-shot.mjs --out /work/evidence/kf1b
```

Chỉ một Chromium156/SwiftShader được launch qua /opt/box/game-shot.mjs. BASE dùng
hai hook nguyên byte BASE được route read-only; sau đó final solo390x844 và online
1366x768 nối tiếp, service worker bị chặn. Không có suite PGlite chạy cùng Chromium.
Online cục bộ dùng server thật/migrations/auth guest/WS/G16; credential chỉ ở bộ nhớ
của broker, không đưa vào trang hoặc bằng chứng. QA seed inventory/accepted pose,
clock, environment và injected authenticated port được ghi tại qa-seeds.json.
Đây là test injection, không claim production I1 đã nối.

Lần thử đầu bị hộp xoay màn hình dọc chặn nút UI; đã lưu browser-attempt-1.json và
browser.log. Sửa chờ hộp rồi đóng qua UI, nối lại trên CHÍNH Chromium đang mở bằng
qa-resume.mjs. Chưa tạo PNG trước lỗi. Context solo và online sau đó đều launch qua
Activities UI, feed input thực vào session.update, dừng bằng nút HUD. Có18/18 kiểm
chức năng, dt01/dt09 cùng năm feat khác xác nhận qua G16 thật. Frame có sẵn
phim/polaroid/vien_kem/vien_trang không đổi; Album giữ0/100. Partner một remote
slot lúc bay, null sau stop. Không có pageerror, console error, request failure,
HTTP error hoặc GLB lỗi trong cả hai context; browser.exit=0 ở lượt đã chạy.

Sáu ảnh đã mở và kiểm trực tiếp:

| PNG trong session/ | Kiểm trực quan |
|---|---|
| solo-flight.png |390x844; HUD gió/cao20m/dây35m và controls rõ; **không thấy nhân vật/diều**, khung bay mobile chưa đạt |
| solo-so.png |Sổ Diều, tile Thu dây gọn nhẹ/Chọn khoảng trời thoáng đã mở; đúng14 model/10 feat, không thêm model bay |
| solo-album.png |Album local0/100, trống như trước |
| online-flight.png |1366x768; nhân vật cầm dây, diều người chơi và diều luyện tập cùng hiện; controls rõ |
| online-so.png |Sổ server, trạng thái trực tuyến, các tile feat mở, pending0; toast legacy có sẵn |
| online-album.png |Album server0/100, trống như trước |

Exact predicates của tools/diag.mjs được chạy trong CÙNG phiên, không gọi CLI mở
browser thứ hai. diag-base.json/diag-solo.json/diag-online.json giữ raw hp.diag,
traffic check/stats, npc4, boat và herokit; diag-comparison.json giữ so sánh gốc.
BASE chỉ báo thiếu committed audit/herokit_keep_v1.json; herokit721/721 khớp,
hash a101a2dc. Cả hai final còn báo **thiếu người đi bộ**: bikes12,cars1,walkers0,
npc4 active0. BASE ở quảng trường lúc khởi đầu, final ở bãi Cấm, nên phép đo vị
trí chưa tương đương: đây là predicate lỗi mới quan sát, chưa đủ chứng cứ quy
nguyên nhân cho KF1 hoặc gọi là lỗi kế thừa. Không sửa world/traffic/NPC/camera
ngoài scope và không dựng lại audit thiếu.

Manual review vì thế đánh **B5 FAIL/PARTIAL**, bất chấp mã thoát ban đầu0. Sau review,
shooter được bổ sung gate từ chối new diag problems; tính gate đã kiểm bằng raw
của chính phiên qua browser-review.mjs, exit1, lưu browser-review.json/log. Không
chạy lại toàn lệnh trên một Chromium khác; bản gate cuối chưa có lượt browser
đầy đủ. Cần lượt QA tiếp theo đo BASE/final cùng vị trí và chờ khung render sau
control batch để xem lại composition mobile; đây là công việc còn lại, không
claim đã sửa camera. waterbfs N/A vì không thay terrain/water. Timing phần mềm
không dùng làm số đo hiệu năng; không claim GPU thật, FPS hoặc Safari.

## Bàn giao I1 chính xác

`docs/v2/KF1_KITE.md` là hợp đồng port/startup/auth đầy đủ. Server: bật G0c hiện có,
để discovery tải kite_feats; provide G16 bằng registerSo(app,{enabled:true,
bus:app.get('v2bus')}) trước nhận người chơi. Client: init v2 registry, tạo một G20
store theo identity, đưa cùng store/identity vào game.soOptions, startSo(game),
await ready; gán game.kiteFeatPorts với policy/catalog/store/so/current/signal/clock,
position/environment/owned cho solo và request có xác thực cho online. Request
kiểm expectedIdentity trước và sau response, giữ credential trong host port, hỗ
trợ AbortSignal, trả {ok:true,data}/{ok:false,error,status}. Không có credential
lookup mới, bus/flag thứ hai hoặc đường online-reject sang solo.

Install/session hook import lazy sau flag và ghi từ begin được chấp nhận đúng attempt.
Gọi reconcile sau ready/reconnect để nạp model/pending. Khi logout/đổi account/mode:
abort signal, await dispose/whenIdle và dừng Sổ cũ, rồi cấp store/service/ports mới.
I1 chưa nối production là bàn giao tích hợp được task cho phép, không phải gate
xin duyệt mới. Game legacy vẫn chơi được khi port vắng hoặc begin bị từ chối.

## Tự kiểm và phạm vi cuối

B1 đạt: hash packet,31 REQUIRES trước sửa, policy cmp nguyên byte, migration241 free
và final38/38 REQUIRES+Provides (contracts-final.log). Fixture1181B, dưới128KiB.
B2/B3/B4 đạt các kiểm thử nêu trên. B5 chưa đạt đầy đủ theo manual review.

B6: brand CLI final exit1 giống BASE, log byte-identical, một hit kế thừa tại
js/gfx/profile.js:4 (tên hit giữ nguyên trong base-brand.log/final-brand.log).
Changed-file scan không có hit mới. Có5916 tệp gốc được bảo vệ với SHA256 không đổi,
ngoại trừ hai hook được phép và KNOWLEDGE append. Prefix KNOWLEDGE bằng byte BASE,
chỉ một heading KF1b (2026-11-06), append tự quét không có hit. Không có symlink,
asset/dependency mới hoặc đường dẫn bị cấm. git diff --check đạt.

Lệnh scope đầy đủ **exit1** do packet scanner ném
`KNOWLEDGE.md: Unterminated string at 2050572` ngay khi đọc old BASE, trước append.
Đã gọi trực tiếp scanBrandText với git show BASE:KNOWLEDGE.md và tái hiện cùng lỗi;
không sửa checker hoặc phần cũ. Kiểm soát phụ tạm dùng nguyên KNOWLEDGE BASE, chạy
checker đính kèm nguyên vẹn cho mọi đường dẫn còn lại rồi phục hồi exact append:
scope-with-base-knowledge.log exit0, failures[]. Đây không thay thế lệnh scope toàn
bộ. final-integrity.json ghi hash/protected/prefix/one-heading/brand và phục hồi.
Vì vậy B6 có giới hạn inherited lexer và không được ghi toàn bộ là PASS.

```sh
timeout 30s node /work/attach/KF1b-in/check.mjs contracts --phase all --root /work/repo
timeout 60s node tools/ci_brand_grep.mjs
timeout 60s node /work/attach/KF1b-in/check.mjs scope --root /work/repo --base c6010885b7a83b60e1afd400fdf58acd378a8d07
git diff --check
```

Self-review từng B1–B6 và từng Provides ở /work/evidence/kf1b/self_review.md.
Các phần còn lại là QA khung mobile/diag cùng vị trí, audit herokit thiếu trong
input và lỗi lexer BASE của checker. Không thêm gate I1 hoặc yêu cầu duyệt mới.

STATUS: PARTIAL: B5 còn khung bay mobile/diag khác vị trí; B6 checker lỗi lexer KNOWLEDGE BASE

## KF1bF — vòng sửa F1/F2/F3 (2026-11-06)

Phần này là kiểm chứng tiếp theo, không xoá kết quả PARTIAL của lượt KF1b ở trên.
Base sửa lỗi: `d0ddc141dafdb78fae52c5e1ad9079f8b093b593` (snapshot nhập từ
rv/KF1b = box/KF1b). Bằng chứng lượt này: `/work/evidence/kf1bf/`.
`jobs/KF1b.md` và `APPROACH_KF1.md` không có riêng trong hộp; README của packet
xác nhận JOB.md chép đủ job và các phần approach ràng buộc. SHA256 packet đạt,
38/38 REQUIRES/Provides đạt trước và sau sửa.

F1 chỉ sửa bridge `kite_install.js`: getter observer.setRemote trả handler khi
feature còn current hoặc có practice; session còn lại dùng io.setRemote như base.
Cleanup bỏ tham chiếu world trước dispose, provider.destroy bỏ tham chiếu sau
world.destroy, composeRemote bỏ qua provider đã dispose. End loại practice (khôi
phục hàng peer thật theo hợp đồng cũ) rồi xoá backing remote của chuyến vừa kết
thúc. Mở lại không lấy hàng cũ trước lần poll mới.

F2: open khởi tạo feature không await; feature() trả service ngay, begin() của
service tự chờ ready như trước. Epoch của observer ngăn import về muộn mở lại
một attempt đã kết thúc. Test dùng so.ready không bao giờ resolve vẫn mở/dừng
được chuyến legacy. Không sửa service, physics, lease, camera, hold, kite_world,
Activities hoặc Board host API v1.

Bốn ca mới trong `tests/v2/kf1b_followup.test.mjs` đều FAIL trên base chưa sửa:
lease đi qua world thay vì io; destroy gọi world.setRemote hai lần; mở lại có
hàng cũ; open bị treo bởi ready. Cả bốn PASS sau sửa. Test sử dụng session thật
và world/io port có bộ ghi, không chỉ kiểm chuỗi source.

| Kiểm thử | Base sửa lỗi | Sau sửa | Bằng chứng |
|---|---:|---:|---|
| Bốn ca F1/F2 mới |0 pass /4 fail |4/4 pass |red-followup.tap; client-final.tap |
| KF1b client cũ + mới |lượt cũ30/30 |34/34,0 skip |client-final.tap |
| KF1b server cũ |lượt cũ14/14 |14/14,0 skip |server-final.tap |
| Hồi quy client theo job |92/92 |92/92 |base-client-regressions.tap; final-client-regressions.tap |
| Hồi quy server theo job |38/38 |38/38 |base-server-regressions.tap; final-server-regressions.tap |

`regression-comparison.json` so đúng từng tên/status/order: không đổi kết quả,
không thêm/bớt ca hồi quy. Các tệp test cũ không sửa. Các lệnh giống mục kiểm thử
KF1b, thêm `--test-reporter=tap`; các tệp `.command` ghi đầy đủ argv/cwd.

Đối chứng ảnh dùng hai hook noibo qua route read-only như shooter trước. Hộp
không có Git ancestor noibo: bỏ đúng phần hook KF1b trong bản sao NGOÀI repo rồi
kiểm digest độc lập từ SOURCE_HASHES.json. Chỉ dùng khi CẢ HAI khớp nguyên byte:

- kite_install.js: `17a8abaa279b64f38446ee198c2394399f35b55af1d920e2519eb1f0ff8b7a10`.
- kite_session.js: `32c947b851e1fc13cd4f362b3d49e35dc4b420a6ce3b12f22b049238f2eaade8`.

`noibo-hooks.json`, `noibo-hook-hashes.json`, `browser-base-source.json` giữ source
và provenance; năm module hobby được packet ghim và bảo vệ đều khớp digest.
Đây là đối chứng hook noibo trên cùng cây world/renderer của snapshot được giao,
không nhận là đã checkout được toàn bộ ancestor Git không có trong hộp.
Shooter không còn âm thầm lấy HEAD làm BASE: buộc ref noibo hoặc JSON kèm digest.

Lệnh lượt B5 đầu:

```sh
timeout 1800s node tools/qa/kf1b_shots.mjs --runner /opt/box/game-shot.mjs \
  --out /work/evidence/kf1bf --base-hooks /work/evidence/kf1bf/noibo-hooks.json \
  --base-hashes /work/attach/KF1b-in/SOURCE_HASHES.json
```

Bốn context tuần tự BASE-solo/solo/BASE-online/online trong một Chromium. Mỗi
cặp cùng viewport, toạ độ/giờ/gió và input; cùng bãi Cấm cho diag. Sau setup và
control batch, chờ >=2 requestAnimationFrame và một tick. Riêng ảnh flight còn
chờ tâm nhân vật và diều nằm trong view liên tiếp3 frame (giới hạn90); frame
counter trước/sau chỉ chứng minh thứ tự render, không là số đo hiệu năng.
Ảnh baseline chỉ flight; nhánh có flight/Sổ/Album: tổng tối đa8 PNG.

Lần chụp hai-frame đầu tái hiện thiếu nhân vật/diều ở CẢ hai ảnh mobile.
`browser-attempt-1.json` và `attempt-1-*.png.gz` giữ nguyên bằng chứng. Projection
của tâm nhân vật/diều nằm ngoài view dù mesh visible/attached. Sau khi đợi camera
hội tụ, hai ảnh solo đều cần13 callback rAF; nhân vật, dây, diều rõ trong cả hai,
nhánh có thêm đúng partner. Không sửa observer composition để chữa hiện tượng
này: đây là lỗi thời điểm chụp QA sau control batch, không phải thiếu mesh.

Một lần tiếp tục online bị lease kết thúc; broker cũ trả401 (`online-auth-diagnostic.json`)
sau lượt QA dài. Đã giữ `browser-attempt-2.json`, nén PNG trước khi chạy lại phần
online trên CHÍNH Chromium đó, giữ nguyên cặp solo đã đạt. Shooter bổ sung refresh
qua `/v1/auth/refresh`, cùng account, tuần tự hoá refresh đang chạy và retry401 một
lần. Credential chỉ ở bộ nhớ Node broker, không chuyển ra browser/log/evidence.
`qa-auth-refresh.json` ghi một lần refresh thật thành công, không chứa token.
Helper resume giữ các mode đã đạt để không cần chụp lại chúng. Cây runtime auth
và mọi API production không đổi. Summary giữ lỗi dừng/tiếp tục lịch sử; xem
browser-review.json để phân biệt kết quả kiểm cuối với các lần trước.

Diag vẫn chạy đúng predicate của tools/diag.mjs. Riêng thông báo thiếu thực thể
chứa cả dump stats (có CPU ms biến thiên), nên so riêng ba điều kiện thiếu bike,
car, hoặc đồng thời walkers/npc4; không coi đổi CPU ms là predicate mới. Cả chuỗi
lỗi nguyên gốc, stats/npc4 đầy đủ, các key và lỗi mới đều nằm trong diag-comparison.json.
Vị trí/giờ/state/gió/precipitation của từng cặp được kiểm bằng số, sai số tối đa1e-9.

Hậu kiểm lượt đầu: đủ8 ảnh rõ và34/34 assertion, nhưng summary cuối FAIL. Launcher
còn `--shots6`, và script resume đóng authority trước phần thống kê ảnh làm một
request qua port thất bại (`online: fetch failed`). Process ngoài trả143; không
đổi kết quả raw này thành PASS. `attempt1-final-notes.json` ghi riêng hai nguyên
nhân QA. Đã sửa launcher thành8 ảnh và chạy lại TRỌN BỘ bằng entrypoint chuẩn;
authority của entrypoint chỉ dừng sau khi browser child kết thúc. Không cần sửa
runtime để xử lý cleanup riêng của script resume.

Lệnh kiểm cuối (một Chromium mới cho lượt kiểm đầy đủ, sau khi lượt trước đã
đóng hết; không có browser chạy đồng thời, không gọi CLI diag hoặc boot khảo sát):

```sh
timeout 1800s node tools/qa/kf1b_shots.mjs --runner /opt/box/game-shot.mjs \
  --out /work/evidence/kf1bf/final --base-hooks /work/evidence/kf1bf/noibo-hooks.json \
  --base-hashes /work/attach/KF1b-in/SOURCE_HASHES.json
```

Phạm vi cuối chỉ5 tệp: installer, một tệp test mới, shooter, báo cáo này và append
ngắn tại phần KF1b của KNOWLEDGE. Giữ nguyên mọi test cũ, policy/migration và các
đường dẫn được bảo vệ. Quét cục bộ `secscan.py` kiểm path/file thường/append và
các mẫu secret trên phần thêm:0 phát hiện. Hộp không cung cấp binary secscan của
máy chủ nhập patch; không nhận quét cục bộ là đã chạy binary đó. Script/rule/result
được giữ nguyên tại `secscan.py` và `secscan.json` để kiểm lại.

Brand CLI base/final cùng exit1, cùng một hit kế thừa ở js/gfx/profile.js:4;
so multiset dòng vì hai cách gom stdout/stderr khác thứ tự. Changed-file scan và
raw append KNOWLEDGE không có hit mới. Lần đầu helper changed-brand vượt buffer
stdout mặc định khi đọc KNOWLEDGE; đã tăng buffer và kiểm tồn tại Git riêng, lưu
kết quả sai của helper tại changed-brand-buffer-attempt.json, rồi quét lại đạt.
Không sửa lexer/brand checker của repo để né lỗi.

Checker packet nguyên bản vẫn báo lỗi lexer KNOWLEDGE tại2050572; chạy trên
KNOWLEDGE BASE tái hiện đúng lỗi (`knowledge-base-lexer.json`). Trước append,
checker còn báo CREATE path existed cho shooter/report vì đây là vòng SỬA trên
KF1b, trong khi packet viết cho tạo mới trên noibo. Yêu cầu KF1bF cho phép sửa
đúng các tệp đó; kiểm phạm vi theo5 đường dẫn và prefix append được ghi riêng.
Không báo checker cũ là xanh. `git diff --check` đạt.

Kết quả lượt cuối: **B5 PASS**, browser exit0, summary.pass=true,34/34 assertion,
0 pageerror/console error/request JS-GLB hỏng/GLB lỗi cuối. Không dùng script
resume ở lượt cuối. Shooter SHA256 đúng với source đã chạy được giữ tại
`final/shooter.sha256`. `browser-review.json` ghi PASS, hash/kích thước/nhận xét
của đủ8 ảnh đã xem trực tiếp; ảnh cuối nằm trong `final/session/`.

| PNG cuối | Kiểm trực quan |
|---|---|
| base-solo-flight.png |390×844: đầy đủ nhân vật, dây và diều |
| solo-flight.png |390×844: đầy đủ nhân vật, dây, diều và một partner |
| solo-so.png |Sổ solo7/18; Thu dây gọn nhẹ/Chọn khoảng trời thoáng đã mở |
| solo-album.png |Album solo0/100 giữ nguyên |
| base-online-flight.png |1366×768: đầy đủ nhân vật, dây và diều |
| online-flight.png |1366×768: đầy đủ nhân vật, dây, diều và một partner |
| online-so.png |Sổ online10/18, pending0, các tile feat mở; toast legacy còn hiện |
| online-album.png |Album online0/100 giữ nguyên |

Hai cặp ảnh có chênh toạ độ/giờ/gió đo được **0**. Solo cần13 callback rAF ở cả
BASE và nhánh; online cần3 ở cả hai, đều thêm tick trước ảnh. Không dùng số này
để kết luận hiệu năng. Player-stop dt09 và dt01 xác nhận qua G16 thật, partner
được bỏ sau stop; Album/frames không đổi.

Diag cuối đều tại `(498,2,-1440)`, giờ9.014634146341466, trời clear/gió0.1:

| Context | bikes | cars | walkers | npc4.active |
|---|---:|---:|---:|---:|
| BASE solo |12 |1 |0 |0 |
| Nhánh solo |12 |1 |0 |0 |
| BASE online |12 |0 |0 |0 |
| Nhánh online |12 |1 |0 |0 |

Cả hai cặp có `newProblems:[]`. Predicate thiếu walkers/npc4 tồn tại ngay trong
đối chứng noibo tại bãi này; không suy nguyên nhân từ BASE ở quảng trường như
lượt cũ. Audit herokit thiếu vẫn được ghi nguyên, không dựng lại. Không sửa
traffic/NPC/world, không claim GPU thật, FPS hay Safari; waterbfs N/A.

F1/F2 xanh với bốn ca đỏ→xanh; F3 đóng lỗi ảnh B5 bằng sửa đồng bộ QA. B1/B2/B3/B4
đạt như số liệu trên. B6 kiểm phạm vi/quét cục bộ đạt, giữ nguyên các giới hạn
checker kế thừa và secscan máy chủ không có trong hộp đã nêu rõ.


Manifest bảo vệ:5.924 tệp khớp blob nguyên byte;8 tệp CMD khớp sau chuyển EOL
theo thuộc tính CRLF có sẵn. Không sửa thuộc tính hoặc các tệp này. Prefix
KNOWLEDGE giữ nguyên2.528.470 byte, chỉ một heading KF1b; policy khớp packet.
Chi tiết: final-integrity.json và protected-manifest.json.gz.

STATUS: GO
