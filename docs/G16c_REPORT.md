# G16c — Authority Sổ, album và chuyển dữ liệu cũ

Dispatch `20d785e75f23108a4b7df837a2ef72400f77d1b3`, ngày 06/11/2026. Phạm vi chỉ c; G16 tổng hợp vẫn cần a+b+c+d đã merge. Không tạo phụ thuộc nối tiếp mới với d.

## Nguồn và cổng đầu vào

- Đọc primer trước mọi thao tác khác: nguồn primer `65db57b33b75530bcdcc99b025c5d8d422e62c26`.
- Đọc README, CONTRACT revision3, APPROACH §§3,5–8 và cross-check cuối, quyết định chủ dự án, GDD §§11,16,19.3, CLAUDE và các mục KNOWLEDGE liên quan.
- Mốc host trong BASELINE đính kèm: `5c52f6cc29cff6f8cf96bfaa4c4f88c8c0e6accc`; đây là nguồn tham chiếu, không thay SHA dispatch.
- Kiểm SHA256SUMS đầu vào trước sửa: toàn bộ đạt. Hash manifest `936ddf8d9622b5acf5cec8d656bfa5935da882b5cb4f9e85d4bb62d43feace53`. Giá trị từng input hash nằm ở `/work/evidence/g16c/input_SHA256SUMS.txt`; log kiểm ở `input_hashes.log`.
- REQUIRES đạt37/37 trước sửa; REQUIRES+Provides đạt41/41. Xem `contracts_requires.log`, `contracts_all.log`.
- Đối chiếu anchor theo symbol ở dispatch, không dùng số dòng lịch sử: `dispatch_anchors.log`; hash G0/a/b và dữ liệu thực dùng: `provider_hashes.txt`.
- Bản hộp có lịch sử root-only `base`: `git log -1` cho các provider G0/a/b đều trỏ về SHA dispatch trên; không suy diễn SHA từng lượt upstream chưa có. Provider được ghim bằng hash nội dung và đã kiểm lại nguyên byte sau test.

## Thay đổi

Migration228 tạo bảy bảng `v2_so_entry`, `v2_so_evidence`, `v2_so_reward`, `v2_so_receipt`, `v2_so_told_story`, `v2_so_album`, `v2_so_claim`. Mỗi bảng có FK account CASCADE, giới hạn trường và RLS. Runner hiện hữu áp dụng cả public/game và lần chạy lại không làm gì. Trigger hẹp trong228 dọn đúng các bảng này khi đường erase hiện hữu chuyển account sang deleted; không sửa migration cũ, erase hoặc nguồn dữ liệu cũ.

Mỗi mutation/reconcile khóa hàng accounts trước, từ chối deleted, rồi lấy advisory lock `hashtext('v2so:'||account)`. HTTP kiểm active/age lần nữa dưới khóa. Service công khai có đúng sáu phương thức CONTRACT. G0 `importSeen`, `confirmEntry`, `soProgress` và G16a catalog/scorer/rewards là nguồn luật; không có phần trăm hoặc store Sổ thứ hai. Cân cá lưu maximum trong evidence riêng, không bị G0 chuẩn hóa mất.

`confirm(...,q)` chỉ dùng transaction của caller và trả `{state,changed,afterCommit}`; callback một lần, gọi sau outer commit và bỏ khi rollback. Đường tự mở transaction chỉ phát sau khi `db.tx` resolve. Payload bus đúng accountId/entryId. Chuyển entry/stamp phát một lần; replay, rollback hoặc chỉ tăng cân không phát.

`importLegacySo(q,accountId,{now})` giữ đúng chữ ký G21: now là hàm, được lấy mẫu một lần. Năm nguồn passport/tour/life2/entitlements/economy_titles đi qua LEGACY_MAPS, xác nhận legacy, báo unmapped, không sửa nguồn, không mở transaction, không emit, không cấp tiền/vật phẩm. Lần hai không có write. Entitlement không thuộc title được bỏ qua; title chưa biết nhận diện theo các namespace title cũ và hậu tố title được báo. GET state cùng transaction reconcile thêm holdings quantity>0 cho ba diều/bốn cá cũ, không suy ra cân. So chuyển entry/stamp trước/sau toàn reconcile rồi phát sau commit.

Ánh xạ holdings lấy từ `catalog.rows[].legacy` do G16a ghép từ authored metadata; không suy theo thứ tự GEAR. Mẫu chỉ có life2_kite_song quantity dương ghim dk01, còn phuong là dk02. Fixture all-positive ban đầu chỉ kiểm số lượng nên được bổ sung kiểm ID riêng trước lượt cuối.

Visit chỉ nhận điểm có nguồn của landmark/building, flower đã đo và checkin_/spot_. CHECKINS ban đêm vẫn cấm nhận vào ban ngày. Mission, món ăn, cá, diều, feat, đồ hiếm thường và chuyện cũ không có lối tắt proximity, kể cả khi caller tiêm point. Waiting không nhận xác nhận mới qua visit/mission. Q7 tối đa400 ID catalog chỉ tạo seen, không hạ confirmed; tell chỉ chọn chuyện đã confirmed. Collector dùng thẳng overall.pct và số confirmed của rare page từ G0, đã de-duplicate/cap, bao gồm hoa.

Album tối đa100 ảnh, image JPEG<=512px cạnh dài/60000B, tile160×160/8000B. Dùng validator chung kiểm exact keys, membership, metadata, base64 chuẩn và SOF/marker/EOI trước lưu. Kiểm account/owner trước decode. Route nhận JSON tối đa107052B =16384+4×ceil(60000/3)+4×ceil(8000/3); metadata có giới hạn riêng. Bytes, shot và authority snapshot lưu nguyên tử; receipt chỉ giữ fingerprint/hash và DTO. ID upload được giữ trong receipt sau xóa để tránh tái sử dụng. Binary GET kiểm owner trước `albumImage`, kiểm lại trước trả bytes, dùng `res.send`, `image/jpeg`, `private, no-store`.

Upload kiểm cửa sổ capture[-90s,+2s], accepted session0..2500ms và cameraXZ<=8m; lưu pose/hour/weather của authority cùng shot. Mission phải có ảnh đã lưu của đúng chủ và shot khớp, kiểm capture age ở claim đầu, chấm bằng shared scorer với snapshot đã lưu. Di chuyển sau đó hoặc đổi giờ/thời tiết không đổi verdict. Cả verdict fail cũng giữ ảnh và ràng buộc intent mission; photo chỉ gắn một mission. Xóa giải phóng bytes/slot, giữ entry/evidence/reward/receipt. Replay upload không dựng lại ảnh đã xóa; replay mission trả verdict cũ. Không tuyên bố xác thực độc lập yaw hoặc pixel từ client.

Register kiểm đúng opts/config/env, chỉ boolean true mới chạy. Tắt: không app call, đọc content, subscribe hoặc timer. Bật: provide so, sáu route, một check-in subscription đọc lại durable stamp, bắt lỗi async và dọn/đợi công việc khi stop; không timer. Giữ bearer/active/age16–17 hoặc18+/quest3 daily policy của life2; rate3/s burst12 và upload6/phút đọc từ policy chung. Hour dùng `gameHourFloat`, ngày7175s. Dispatch life2 đã có G1: weather dùng schedule pho khi có v2bus, còn nhánh override không registry theo fallback life2. Không dùng giờ dự phòng9.

Hoa là dữ liệu tùy chọn đọc khi service được tạo, ghép vào rows16.places trước build. Chấp nhận spot id/x/y/z/radius6 và nguồn `measured:` (src chuỗi hoặc src.center). Không có file/spot đã đo thì catalog vẫn giữ các hàng hoa, chưa có point để visit. C/d không chờ nhau. Radius chủ thể của hoa lấy envelope visit và ghi rõ ước tính, chỉ phục vụ cấu trúc Place; hoa không là chủ thể mission.

## Kiểm chứng và bằng chứng

Bằng chứng gốc ở `/work/evidence/g16c/`. `commands.md` ghi đầy đủ lệnh và từng lần thử; `self_review.md` đối chiếu từng acceptance. Không đưa attachment/checker, ảnh art, bytes album thật hoặc dữ liệu người chơi vào commit.

Đối chứng base dùng bản sao5195 tệp theo dõi chưa sửa, khớp SHA256 từng tệp với dispatch, không có bốn tệp production mới. `base_source_comparison.json` ghi kết quả. Dependencies chỉ tham chiếu ngoài repo. Lượt `base_server.tap` khởi chạy sớm trên checkout đang sửa đã bị loại và dừng; không dùng làm bằng chứng baseline. Chạy lại là `base_clean_server.tap`/`base_clean_v2.tap`.

Red ban đầu24/24 tên test fail thật trên base trước khi tạo production; lỗi import `ERR_MODULE_NOT_FOUND` tại `server/src/game/so.js`, không phải lệnh thiếu test. Red cuối overlay đúng toàn bộ test mới lên base:31/31 fail,0 skip; dòng45 của `red_final_overlay.tap` ghi `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/g16c-base/server/src/game/so.js' imported from /work/g16c-base/server/test/so_v2.test.js`. Các lỗi fixture trong lượt đầu và log HTTP thiếu connected session vẫn giữ nguyên; không hạ assertion. JPEG cuối là bộ mã baseline grayscale tự viết trong test; decoder có sẵn giải mã thành đúng pixel128, cả ảnh/tile và mẫu chạm byte cap (`jpeg_fixture_validation.json`), không lấy ảnh ngoài.

Lượt xanh cuối `green_final.tap`:31/31 PASS,0 fail/skip/cancelled/TODO; cùng31 tên với red, gồm sáu ca mission sai và HTTP thật qua FEATURES. `focused_comparison.json` xác nhận same_names/all_red_fail/all_green_pass đều true. Hồi quy đầy đủ chạy tuần tự; kết quả từng tên nằm trong `test_name_comparison.json`.

| Bộ kiểm | Base sạch | Final | Đối chiếu từng tên |
|---|---|---|---|
| Server |1515:1498 PASS,1 FAIL,16 SKIP |1546:1528 PASS,2 FAIL,16 SKIP |+31 G16c đều PASS;0 mất;1 tên cũ PASS→FAIL |
| V2 |645:632 PASS,3 FAIL,10 SKIP |645:632 PASS,4 FAIL,9 SKIP |0 thêm/mất;1 PASS→FAIL và1 SKIP→PASS |
| G16c đỏ/xanh |31 FAIL,0 SKIP |31 PASS,0 SKIP |Cùng31 tên; không có cancelled/TODO |

`test_name_comparison.json` chứa toàn bộ từng tên/trạng thái/occurrence, không chỉ tổng số. Số named result khớp summary TAP cho cả bốn lượt full; không mất test hoặc giảm assertion. `base_clean_server.tap`, `final_server.tap`, `base_clean_v2.tap`, `final_v2.tap` đều exit1; FOCUS exit0, RED exit1.

Server: /probe kế thừa có cùng assertion `1 !== 0` tại ops_netprobe.test.js:62 trên cả base/final. Ca `LD-LIFE2 HTTP with two connected clients: authenticated market, nearby kite and private stamps` đổi PASS→FAIL, `409 !== 200` khi thả diều tại `server/test/life2_http.test.js:26:150`. Không gọi lỗi này kế thừa hoặc đã sửa. Bốn lượt đối chứng ngắn chạy nguyên test theo thứ tự base/final/final/base đều PASS (`life2_control_base.tap`, `life2_control_final.tap`, `life2_control_final2.tap`, `life2_control_base2.tap`; tổng hợp `life2_controls.json`); kết quả full-run FAIL vẫn giữ. Nguyên nhân chưa xác định, cần owner life2/I1 đối chứng dưới tải/thời điểm thực; không sửa life2/test/provider ngoài phạm vi.

V2: hai assertion danh sách bảng migration220 và layout G3c portrait-controls cùng FAIL trên base/final. Một lỗi mới là assertion import graph G16a được mô tả dưới đây. Tên `G3c leaves dormant G3a files byte-identical to the delivered baseline` đổi SKIP→PASS: source export base không có tệp `.git`, dù subprocess Git dùng GIT_DIR/GIT_WORK_TREE; final có `.git`, nên test kiểm hash chạy thật. Đây là khác biệt môi trường được ghi riêng, không coi là sửa sản phẩm. Bản source base đã được đối chiếu hash toàn5195 tệp;8 .cmd chỉ khác Git blob bởi checkout CRLF,0 mismatch ngoài EOL.

- Migration public/game: apply/rerun/RLS/CASCADE/tombstone và mọi bảng có dữ liệu trước xóa.
- G21: năm nguồn,38 title giữ nguyên, callback now, unmapped, lần hai0 write, inactive admin và rollback.
- Authority: q/afterCommit/rollback, mọi stamp của30 món ăn, cân max, Q7, radius trong/ngoài/biên, stale/pending, flower tùy chọn/đo, night, waiting, chặn shortcut, story và collector.
- Rewards: mốc8/16/24 địa danh,12 địa danh,10 công trình,10 hoa,30 mission,3 mission đêm, ảnh alias không mở thưởng mission, bản in và cân cá.
- Album/mission:100/101,60001/8001B, base64/magic/SOF/dimensions/EOI/metadata, pose/camera/capture, fail yaw/distance/roll/hour/weather/stale, wrong owner/shot/unsaved/reused mission, snapshot qua boundary, replay sau delete và rollback mọi bảng.
- Tám request đồng thời: một receipt/entry, race slot không quá100; hai thứ tự tombstone/in-flight writer và writer xếp sau tombstone, không có phục hồi dữ liệu sau xóa.
- Flag off trap và startServer dùng FEATURES tuple thật: route/subscriber/timer như base,404. Bật: provide/eligibility/auth/owner/binary/no-store/rate/body limits/async subscription/stop.

PGlite tuần tự hóa transaction. Test interleaving chứng minh hành vi adapter trong PGlite, không phải chứng nhận scheduler/row lock nhiều connection của PostgreSQL thật. Hộp không có postgres/initdb/psql; I1/host cần chạy kiểm đồng thời thật khi tích hợp. Không có thay đổi world/render; GPU, tools/diag.mjs và tools/waterbfs.mjs N/A. Không viết/chạy browser smoke G16c. Tuy nhiên lệnh full v2 bắt buộc tự gọi Chromium từ test G3c hiện hữu; base đã ghi lỗi `portrait-controls corner-1 clipped outside stage` tại g3c_shots.mjs:50. Đây là hành vi của suite đã yêu cầu, phải ghi nhận thay vì tuyên bố toàn phiên không mở browser; không dùng kết quả đó nghiệm thu G16c hoặc hiệu năng.

Brand CLI hiện exit1 ở `js/gfx/profile.js:4`; log base/final giống từng byte, là lỗi kế thừa ngoài allowlist. Changed-file brand scan, contract và diff gate ghi riêng; không sửa tooling hoặc allowlist để che lỗi.

Blocker đã tái hiện: `tests/v2/g16a_ingestion.test.mjs:19` lấy mọi JS từ `git ls-files` rồi cấm mọi import so16 ngoài chính thư mục shared. Khi stage các consumer mới, test từ PASS trên base thành FAIL với `server/src/game/so.js`, dù các import này bắt buộc theo CONTRACT. `g16a_import_boundary_base.log`/`g16a_import_boundary_final.log` là đối chứng cùng tên. Owner G16a/I1 cần giới hạn assertion “existing import graph” về các tệp/boot graph hiện hữu. C không sửa test/provider, không che import bằng indirection để né regex. Vì vậy acceptance hồi quy v2 chưa đạt và không thể GO trong allowlist này.

Cổng giao nộp cuối: REQUIRES+Provides41/41; changed checker7 đường dẫn/0 lỗi (bao gồm brand scan tệp thay đổi); `git diff --check` và `git diff --cached --check` sạch. Diff so dispatch là sáu tệp mới và một KNOWLEDGE append; `diff_stat.txt`, `diff_name_status.txt` ghi chính xác phạm vi.

Checker đính kèm ban đầu gặp ENOBUFS khi đọc KNOWLEDGE cũ quá giới hạn capture1MiB. QA preload ngoài repo chỉ nâng execFileSync maxBuffer lên32MiB; cùng checker đạt7/7 path,0 lỗi brand/scope. Giữ `changed_check_initial_enobufs.log` và preload `large-output.mjs`; không sửa checker hoặc nội dung kiểm tra.

## Mặc định kỹ thuật và bàn giao

Các mốc frame/title, band ảnh nhỏ/lớn, khoảng cách/roll, freshness/capture/camera, byte caps và rate là policy đề xuất đã có ở a/APPROACH, không ghi nhận như số chủ dự án mới. Service đọc `catalog.pages.layout.rules.api` và `.rewards`; migration giữ giới hạn vật lý theo contract hiện tại.100×(60000+8000)=6800000B/account, chưa tính metadata; chưa có storage bucket/API mới. Giới hạn JSONB/ID trong228 là ràng buộc kỹ thuật có thể xem xét bằng migration mới, không sửa migration đã chạy.

- I1: thêm tuple `['api/so',module]` sau registry v2 đã bind; không sửa FEATURES trong c. Nối G4 find/taste/cook và G6 catch+weightG qua confirm của Sổ. Dùng q ngoài đúng thứ tự accounts→advisory; sau outer commit gọi callback, bỏ callback khi rollback và loại provisional emit của G4/G6. Không gọi state mở transaction từ bên trong q. I1 còn sở hữu boot/token port, Pages, retirement UI cũ và tích hợp DTO với solo d.
- G17a: `app.get('so').collector(q)` trả `{accountId,confirmedPct,rareItems}`; không truy vấn ledger, tiền, talent hoặc inventory.
- G21: importLegacySo đúng callback-shaped now; primitive chấp nhận account inactive không deleted, dùng q của dry-run, không session/emit. Migration228/Provides đã có. Chỉ coi aggregate G16 đạt khi đủ cả bốn phần; G21/I1 không chỉ dựa c.
- G7/G8: `albumImage(photoId,size)` là port nội bộ, caller phải xác minh owner/room access; frame chọn phải thuộc so.rewards. Không có endpoint cập nhật frame hoặc giả thành công treo ảnh.
- Design/G0:13 rare glyph còn thiếu và metadata27 địa danh24 active/3 waiting đối với hằng G0 cũ23/4 vẫn thuộc owner tương ứng. Không sửa art/G0 ở c. Dữ liệu đo hoa và solo do d; không lấy point từ HTTP.
- Evidence rare item/kite feat chưa có owner/bus kind: I1/Activities phải gán producer tin cậy; c chỉ cung cấp confirm, không tự cấp khi đi gần. Không mở sea-fish gameplay.
- Owner life2/I1: điều tra full-run kite HTTP409 tại life2_http.test.js:26; base full PASS, final full FAIL, đối chứng riêng nguyên test PASS không xóa lỗi đã ghi.
- Owner graphics/profile: xử lý lỗi brand scan kế thừa ở `js/gfx/profile.js:4` trong phạm vi riêng.
- G16a/I1: sửa phạm vi assertion import graph tại `tests/v2/g16a_ingestion.test.mjs:19` để hỗ trợ consumer server/client mới được contract cho phép; đây là blocker mới đã tái hiện, không phải lỗi kế thừa.

## Tệp giao

Chỉ thêm228_so.sql, game/so.js, game/so_album.js, api/so.js, test/so_v2.test.js và báo cáo này; KNOWLEDGE chỉ append một mục G16c cuối tệp. Không sửa package/lockfiles, old migration/test, provider a/b/G0, main/FEATURES, gateway/protocol, erasure hay nguồn legacy. Không push hoặc deploy.

STATUS: PARTIAL: G16a import-graph assertion chặn consumer mới; full-server life2 FAIL chưa xác định nguyên nhân; lỗi nền/brand kế thừa
