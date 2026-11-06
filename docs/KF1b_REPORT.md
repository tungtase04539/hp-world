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
