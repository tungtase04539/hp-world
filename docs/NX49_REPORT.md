# NX49 / NXKa — nguồn hiện diện cửa hàng trực tuyến chỉ đọc

BASE: `22a74fba36635e4b597780d5b2760e51939d703d` (snapshot noibo khi dispatch). Producer độc lập; phạm vi chỉ ba tệp production được giao cùng test/fixture NX49 và báo cáo này.

## DTO và quyền đọc

`SHOP_OCCUPANCY_SCHEMA = 'shop-occupancy/1'`; authority trả `occupancy(area)` và HTTP GET `/v1/shop4/occupancy` trả `{ok:true,schema,area,revision,rows}`. Mỗi row có đúng `{id,lotId,kind,area,open,shopType,position}`. Chỉ holder đã lưu được chiếu ra. Front/stall lấy vùng từ tiền tố lot, Chợ Sắt là K3; vị trí từ lotDoor, thiếu/không hữu hạn thì null. Cart chỉ hiện khi có tọa độ hữu hạn trong vùng chơi K1–K8, kể cả cart đã đặt nhưng đóng. Ring và cart chưa đặt nằm ngoài feed.

ID cart là `cart_` cộng 16 hex đầu của HMAC-SHA256 trên lot_id, với khóa randomUUID riêng mỗi authority. ID ổn định trong instance, đổi khi tạo authority mới; không công bố lot/account cart. shopType chỉ nhận own-key của SHOP_TYPE_META. Không trả wallet/till/stock/prices/device/account/receipt/queue hay JSON riêng tư.

Revision là SHA256 của JSON canonical (khóa object sắp từ điển bằng shopFingerprint hiện có, rows sắp theo id), gồm schema/area/rows. Đây là token so sánh bằng nhau, không phải bộ đếm. MAX_ROWS=1000, MAX_BYTES=262144 byte UTF-8 của toàn response; vượt trả occupancy_overflow/503, không cắt bớt dữ liệu.

## Authority/API và geometry

Occupancy có đúng một db.query SELECT trên holders JOIN lots USING(lot_id), chỉ lấy lot_id/kind/open/position/shopType; không transaction/lock/seed/state/flush/accrue/tick/command/bus. loadShop4Tables vẫn chỉ năm bảng và bảng đóng băng không bị thêm geo. Authority đọc transit_geo.json lần occupancy đầu và cache riêng instance; injected transitGeo không cần đọc tệp. HTTP resolver cũng đọc geometry lười, từ đúng shipped file hoặc cùng injected object.

Route chỉ đăng ký khi v2 enabled. account()/safe()/limiter giữ nguyên; EdDSA access, account active, age 16–17/18+, canPlay, daily limit và rate gate đều được kiểm. Success giữ private, no-store. Vùng mặc định suy từ sessions.byAccount, CAPS.V2, acceptedActor tại floor(app.nowMs()) và zoneOf, bỏ qua session.area/query/body. Sau await phải còn cùng session object và vùng; đầu vào không hợp lệ: area_unavailable/409; thay đổi trong lúc đọc: area_changed/409. Trusted override occupancyArea(accountId) trả {session,area} hoặc null và cũng được kiểm lại sau await.

## Reader client

`createShopOccupancyReader({request,current,signal})` dùng request I1 (method/path/signal → ok/data/error/status) cùng current() boolean của phiên. Constructor/import không fetch/timer; không token/storage/auth riêng. Trả refresh, invalidate, setConnected, snapshot, subscribe, dispose. Các thao tác đọc trả promise; snapshot và DTO sâu đều đóng băng, copy trường công khai sau kiểm schema, shape, own fields, unique IDs, area, finite positions và giới hạn payload.

Giữ một snapshot, một request còn hiệu lực và một cờ invalidation coalesce. Burst trước khi request bắt đầu hợp thành một read; burst trong lúc đọc bỏ completion cũ theo generation và chạy một read kế. Disconnect abort và xóa snapshot; reconnect đọc lại. Dispose/abort/account change xóa dữ liệu, gỡ subscriptions, bỏ completion trễ. Lỗi chỉ giữ dữ liệu cùng phiên với stale=true; DTO hỏng/version sai/truncated không thay snapshot tốt. Caller tương lai tự nối cadence/invalidation; lot.changed hiện chưa phải delta đầy đủ.

## Bằng chứng và kiểm thử

Red trước sửa production: command `timeout 600s node --test --test-reporter=tap --test-concurrency=1 server/test/nx49_shop_occupancy.test.js`, exit 1, 0 pass/1 fail đúng enabled GET 404 != 200; `/work/evidence/nxka/red.tap`, `red.exit`, `production-red.sha256`, `production-red.diff` rỗng. Không import reader trước assertion route. Các lần green và sửa lỗi fixture tuổi được lưu riêng, không xóa lịch sử.

Kiểm thử dùng PGlite thật, fixture front G8 được tác giả cung cấp, hai account thật, createAuth EdDSA thật, register shop API/router thật và một GET qua socket HTTP. Session movement/play-policy là port fixture, không phải chứng nhận gateway/world.

Read-only: năm GET = năm occupancy SELECT; dump holders/lots/till/settlements/passive_days/passive_credit/ledger/queue/offers trước/sau nguyên byte, với passive income chưa cộng được chứng minh bằng tick sau phép so sánh. Bằng chứng thô nén `read-only-before.json.gz`, `read-only-after.json.gz`, SQL/hashes trong `read-only.json`; dữ liệu toàn bộ là fixture sinh trong test.

REQUIRES/Provides: `/work/evidence/nxka/contracts-base.json`, `contracts-candidate.json`. REQUIRES_LOG đối chiếu hai mergeMarkers trong facts.json đính kèm; snapshot Git trong hộp chỉ có root base, không tái tạo lịch sử nguồn. Mốc nguồn: `NOIBO_MERGED G8c d7e8405b 14:36`; `NOIBO_MERGED I1a 3e9a0261 05:17`.

Review phát hiện ba lỗi reader và có red riêng trước khi sửa: account đổi trước microtask gửi request (`guard-red.tap`), regex hậu tố lot chặt hơn tiền tố producer (`prefix-red.tap`), và reply có error nhưng kèm ok:true/DTO vẫn thay dữ liệu tốt (`reply-error-red.tap`). Guard giờ kiểm current() ngay trước request; front/stall dùng đúng `/^lot\.(k[1-8])\./`; mọi error I1 khác null khiến read thất bại/stale. Green cuối `green-complete.tap`/`green-complete.exit`: 20 pass/0 fail/0 skip/0 todo, exit 0 (41,07 s). Ca UTF-8 riêng chứng minh số ký tự dưới 262144 nhưng số byte vượt trần bị cả reader/authority từ chối. Feature freeze đã ghi tại 17:52:59 UTC; sau đó chỉ sửa các lỗi có regression.

Regression G8 hiện có (`shop4.test.js`, `shop4_boot.test.js`, `shop4_reclaim.test.js`): `g8-direct.tap`/`g8-direct.exit`, 19 pass/0 fail/0 skip, exit 0, gồm full FEATURES flag-off snapshot giữ nguyên và quyền sở hữu/kinh tế/reclaim. Contracts candidate: 19/19; 15/15 hash nguồn BASE khớp facts, 2/2 mergeMarkers khớp REQUIRES_LOG; limiter/account/safe nguyên byte (source-audit.json).

Lệnh selector nguyên văn: `timeout 1800s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`. Exit 124 tại 1800 s (`test-select.log`, `test-select.exit`); bốn nhóm root/v2/pages/other đã hoàn tất, nhóm server còn dở. Dòng thực tế đầu log:

```text
TEST_SELECT_INFO base=22a74fba36635e4b597780d5b2760e51939d703d changed=6 selected=350/1261 full=no graph_ms=1521 parsed=3935 reparsed=4
```

Không có dòng TEST_SELECT tổng kết từ lượt bị ngắt. Đã hoàn tất đúng 179 tệp server trong inventory đã chọn bằng bốn phần tuần tự 45/45/45/44, dùng nguyên runTests/concurrency của primer, mỗi phần timeout 1800 s. Lệnh mỗi phần: `timeout 1800s node /work/evidence/nxka/selected-part.mjs <0|1|2|3>`. Exit lần lượt 0/0/0/1; evidence `selected-part-0.log`…`selected-part-3.log` và `.exit`. Các dòng tổng kết thực tế:

```text
TEST_SELECT pass=222 fail=0 files=45 ms=907567 skip=2
TEST_SELECT pass=211 fail=0 files=45 ms=989247
TEST_SELECT pass=405 fail=0 files=45 ms=1000718 skip=4
TEST_SELECT pass=316 fail=1 files=44 ms=1772845 skip=6
```

Ghép các nhóm đã hoàn tất (bỏ prefix server dở để tránh đếm đôi): 350/350 tệp, 2860 pass/20 fail/27 skip/0 cancelled/0 todo; đây là số tổng hợp, không phải dòng TEST_SELECT của một lượt. Selector trên source cuối vẫn chọn đúng inventory cũ, full=no (`selected-inventory-audit.json`, `selected-coverage.json`). Bộ NX49 cuối 20/20 cũng đạt trong part 2. Không chạy full suite, không đổi test/baseline hiện có.

18 tên lỗi trong 20 kết quả fail đều tái hiện trên pinned BASE (`inherited-audit.json`, missingOnBase=[]): XB2a static isolation và SENS1 source hash (`base-failures-root.tap`); G3a/G3c/NX21 geometry/isolation và NX34b thiếu Git revision lịch sử (`base-failures-nx21-nx34b-full.tap`, có loader net đúng); I1d QueueCard thiếu (`base-failures-i1d-registered.tap`); G15b connected-client end event đếm 2 thay vì 1 đúng dòng 118 (`base-failures-world-v2.tap`). Các lượt BASE đều exit 1 theo assertion, không dùng lỗi setup để kết luận kế thừa. Một số tên G3 lặp/parent summaries được Node đếm riêng. Không phát hiện lỗi mới trong các test đã chọn.

Cổng cuối: contracts candidate exit 0 (14 REQUIRES + 5 Provides), scope exit 0 (6 tệp/0 denied), brand exit 0 (0 added hit), git diff --check BASE exit 0. Log/exit lưu ở `contracts-candidate`, `scope`, `brands`, `diff-check` dưới evidence. Diff/status theo WRITE_SET trong `diff-final.json`; chỉ ba production, một test, một fixture và báo cáo. Không diag/world/browser/GPU; diag không áp dụng cho producer này.

## Handoff và ghi chú KNOWLEDGE có thể nối thêm

- NX49 cung cấp feed occupancy/1 và reader I1 độc lập; NXKb/NXKc/NXKd và chủ integration tự nối consumer/cadence. Không có world/cart render được chứng nhận.
- Cổng nghiệm thu còn mở: lệnh selector nguyên vẹn timeout 1800 s/exit 124; owner CI chạy lại nguyên selector trên máy đủ nhanh hoặc thống nhất ngân sách lớn hơn. Các phần bổ sung đã phủ đủ inventory nhưng không thay thế kết quả lệnh bắt buộc.
- Các owner XB2a/SENS1/G3/NX21/NX34b/I1d/G15b xử lý lỗi BASE đã nêu; job NX49 không sửa các tệp ngoài WRITE_SET để che lỗi.
- Không dựa riêng lot.changed cho open/close/menu/cart placement; dùng snapshot đầy đủ. Revision không monotonic, ID cart không tồn tại qua restart.
- Feed không chứng minh geometry provider của host đã có; front/stall có thể position=null. accepted session phải còn mới và có CAPS.V2 để route hoạt động.
- Giới hạn 1000 row/262144 byte là vận chuyển; vượt fail toàn bộ 503. Kinh tế, ownership, Activities, Board API v1 và fishing/kite giữ nguyên owner.
- KNOWLEDGE.md và mọi integration/shared data/migration ngoài phạm vi được giữ nguyên; đây là ghi chú append-ready cho owner, không tự sửa sổ tay.

STATUS: PARTIAL: selector bắt buộc hết giờ 1800 s (exit 124); độ phủ bổ sung đủ 350 tệp, không có lỗi mới so với BASE.
