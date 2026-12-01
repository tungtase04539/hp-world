# OV9-C — chứng nhận bản dựng và vận hành cục bộ

Ngày 28/10/2026, nhánh `ov9c`. **Phần C đạt 5/5 mục.** Phạm vi chứng nhận gồm toàn bộ cổng tự động, hai bản dựng Pages, âm thanh, quản trị/nhật ký và cẩm nang/pháp lý VI/EN. A/A2/B có báo cáo chứng nhận riêng.

Bằng chứng: [summary.json](ov9c/summary.json), [chỉ mục ảnh/JSON](ov9c/index.html), [băm SHA256](ov9c/EVIDENCE_INDEX.json). Báo cáo chính ở `C:/Users/Admin/hp-world-work/phaseD/qa/OV9-C_REPORT.md`; bản trong worktree là bản sao để commit.

## Kết quả phần C

| Mục | Kết quả | Bằng chứng cuối và ảnh |
|---|---|---|
| C1. Toàn bộ cổng tự động, net và PG full sau SO-1 | Đạt — 16/16 nhóm, 0 fail | [gates/results.json](ov9c/gates/results.json), [net](ov9c/gates/net.log), [PG full](ov9c/gates/pg.log) |
| C2. Phocang + haiphong3d, PC + cảm ứng, khu/app/nội thất | Đạt — 0 JS/404 | [solo JSON](ov9c/browser/browser-solo.json), [online JSON](ov9c/browser/browser-online.json); ảnh [phố](ov9c/browser/haiphong3d-solo-pc-district-tambac.png), [nội thất PC](ov9c/browser/phocang-solo-pc-interior.png), [mall online cảm ứng](ov9c/browser/phocang-online-phone-mall.png) |
| C3. Âm thanh phát thực | Đạt — full-PC, lite-PC, lite-mobile | [full](ov9c/browser/audio/full-pc/results.json), [lite](ov9c/browser/audio/lite-pc/results.json), [cảm ứng](ov9c/browser/audio/lite-mobile/results.json); mỗi chế độ có bản ghi WebM/Opus hợp lệ |
| C4. Nhật ký cảnh báo + trang quản trị | Đạt — 82 kiểm tra, 29 loại cảnh báo, giữ dữ liệu qua restart | [result.json](ov9c/browser/admin/result.json); ảnh [PC](ov9c/browser/admin/desktop.png), [điện thoại](ov9c/browser/admin/mobile.png), [kiểm duyệt sau restart](ov9c/browser/admin/moderation-restart.png) |
| C5. Cẩm nang + pháp lý VI/EN | Đạt — 18 ca/site, 36 ca tổng, 0 lỗi | [phocang](ov9c/browser/guide/results.json), [haiphong3d](ov9c/browser/guide-haiphong3d/results.json); ảnh [app cẩm nang](ov9c/browser/phocang-solo-phone-app-guide.png) |

## Toàn bộ cổng tự động

| Cổng | Đạt | Fail | Điều kiện có sẵn |
|---|---:|---:|---|
| Server full | 883/886 | 0 | 3 ca có điều kiện, giải thích dưới bảng |
| PostgreSQL 17 full, D14 bật | 65/65 | 0 | 0 skip; gồm SO-1 và RLS/quyền D14 |
| Pages + wave7 | 88/88 | 0 | 0 skip |
| Client | 362/362 | 0 | 0 skip |
| Client DOM | 9/9 | 0 | 0 skip |
| Client raw | 2/2 | 0 | 0 skip |
| Net full | 487/487 | 0 | 0 skip; gồm các ca timing/allocation |
| Talent | 143/143 | 0 | 0 skip |
| Shared grid/quant | 44/44 | 0 | 0 skip |
| Character | 36/36 | 0 | 0 skip |
| AI | 115/115 | 0 | 0 skip |
| i18n | exit 0 | 0 | Kiểm toàn bộ |
| Nội dung | exit 0 | 0 | Kiểm toàn bộ |
| Assets | exit 0 | 0 | Đủ asset ở SHA ghim |
| Water BFS | exit 0 | 0 | Ngưỡng giữ nguyên |
| Economy simulation | exit 0 | 0 | Kết quả sinh lưu trong `gates/generated-economy/` |

Ba điều kiện trong server full: boot với `TEST_DB_URL`, D14 PostgreSQL, và Cloudflare Siteverify qua HTTPS thật. Hai ca DB được chạy trong PG full 65/65; Siteverify thật thuộc danh sách kiểm lúc mở. Không sửa predicate skip, không bỏ test vì thiếu phụ thuộc, không nới ngưỡng. Khôi phục 33 blob fixture đúng từ Git để các ca Pages/net chạy đầy đủ.

`npm ci` đã chạy ở gốc, `server/` và `tools/qa/` trước test. Gốc không có `package.json`/npm lockfile; hai thư mục có manifest cài sạch thành công. Log: `npm-root.log`, `npm-server.log`, `npm-qa.log` trong thư mục bằng chứng.

## Bản mã và bản dựng được kiểm

- Mã sản phẩm/Pages: `a1b3ccb64dcff0dca92340fafba85f98e505cb2c`. Hai site đều có 3.078 tệp và 422 tệp âm thanh; build theo manifest/site, không sửa dist tay.
- Phocang: `DEFAULT_SERVER=wss://play.phocang.app`, `NET_DEFAULT_ON=true`. Hai lượt PC/cảm ứng mở URL không có `server` query và nối online thành công. Chỉ transport của bộ thử chuyển sang loopback.
- Haiphong3d giữ mặc định chơi một mình; guide/legal phản ánh đúng chế độ solo cả khi có query server.
- Image production: `sha256:83cedabc74f65c7ccc9a9929061d5909ed3f767648d02cffc04ff10d414e8ad9`. [Đối chiếu nguồn](ov9c/product-equivalence.json): 329/329 tệp khớp, 0 thay đổi sản phẩm từ Pages build.
- Server full chạy trọn vẹn ở `622e4225`; chứng nhận Git xác nhận mọi input của image, toàn bộ `server/`, loader và bộ chạy gate không đổi so với mã sản phẩm cuối. `summary.json/gateEquivalence` lưu phép đối chiếu này. UI/client/Pages/net đã chạy lại đầy đủ sau sửa nút Tiếp.
- Merge `tonghop` sau đó chỉ nhận QA A2; commit QA `7d539724` bổ sung scanner native/dọn build có kiểm marker. Chúng không đổi mã sản phẩm đã kiểm.
- Production Compose dùng PostgreSQL 17.11, schema `game`, role hạn quyền `hp_game`, migration tới 209, `NODE_ENV=production`, `CAPACITY=100`. [compose-result.json](ov9c/browser/compose-result.json) ghi PASS và cleaned=true. Hàng chờ người 101 thuộc phần B.

Quét HTTP toàn bộ artifact: phocang 3.078 đường dẫn/2.456 tham chiếu; haiphong3d 3.078 đường dẫn/2.455 tham chiếu; 0 missing, 0 failed. Bốn lượt render hai site × PC/cảm ứng đều duyệt 8 khu, 14 app, 65 nội thất. Hai lượt online đều duyệt 20 app và mall. PC dùng TIER 3, cảm ứng TIER 1, GPU AMD Radeon 890M; có sự kiện touch CDP thật trong Chrome emulation.

Bộ kiểm asset dùng vị trí QA để phủ khu/cửa/nội thất và identity/spawn thử cho online. Đây là chứng nhận render/asset; hành trình TOUR bằng điều khiển thật, thời lượng, 4 client và điện thoại vật lý thuộc A/A2/B. [visual-review.json](ov9c/visual-review.json) ghi ảnh đã mở xem trực tiếp.

Âm thanh đo được peak lần lượt **0,3481 / 0,1943 / 0,1308**; bản ghi hợp lệ **303.044 / 186.541 / 107.003 byte**. Nhạc, SFX, NPC, subtitle/duck, volume/mute/lưu cài đặt và phục hồi trong nhà đều đạt. V05–V08 phát; V13/V14 giữ phụ đề theo quyết định làm lại đã duyệt, bộ thử xác nhận không tải audio đang giữ. Mic dùng thiết bị giả của Chrome cho kiểm điều khiển/duck/recovery; SFU/TURN thật kiểm lúc mở.

## Lỗi đã sửa và kiểm lại

1. **Nút Tiếp trong sổ tay:** `requestedId` giữ cảnh cũ sau FX-NOTE, khiến render ghi đè lựa chọn mới. Sửa cập nhật đồng thời `selectedId` và `requestedId` tại `js/ui/story3.js`, commit `a1b3ccb6`. Tái hiện 16 fail ở net trước sửa; hồi quy mục tiêu 19/19 và net full sau sửa 487/487.
2. **Bộ thử guide/admin:** allowlist thiếu cặp cổng 13786/13787; legal runner đòi copy online trên site public solo. Commit `622e4225`; lượt cuối guide 36/36, admin 82/82.
3. **Node24/PGlite crash native:** điều chỉnh vòng đời biên dịch Wasm chỉ trong loader QA, giữ nguyên runtime production/assertion. Hai tệp từng crash đạt 36/36; server full sau đó đạt 883 pass/0 fail.
4. **MSYS scan thứ hai exit 127:** chạy nguyên scanner bằng native Node child. Cả hai lượt cuối exit 0 với đủ 3.078 đường dẫn riêng biệt; commit `7d539724`.
5. **Dựng thất bại do ENOSPC:** dọn đúng build tạm OV9-C có marker, sau khi host đóng, rồi dựng lại trọn hai site thành công. [environment-recovery.json](ov9c/environment-recovery.json) lưu nguyên nhân và cách khôi phục.

Đã nhận FX-MALL/FX-NET/FX-NOTE và `tonghop`; kiểm cuối mall online, net và sổ tay đều đạt. Các lần thất bại trước được giữ ở `attempt-*`; bằng chứng chấp nhận nằm trong `browser/`, `gates/` và `summary.json`.

## Lỗi còn lại trong phần C

**Không còn lỗi cục bộ chặn phần C.** Kết luận này dựa trên một lượt đầy đủ cho mỗi bộ kiểm trên cùng mã sản phẩm cuối, cùng đối chiếu nguồn/image. Không push, deploy, mở cổng internet hoặc ghi dữ liệu production.

[cleanup.json](ov9c/cleanup.json): cổng 13780–13799 không còn listener; container của image OV9-C, PG gate và Compose render đều đã dọn. Chrome do các bộ thử mở đã đóng trong finally, GPU lock được nhả; hai HTTP journal đều ghi closed=true. Build phát hành giữ trong TEMP để đối chiếu.

## Kiểm 5 phút lúc mở — hạ tầng thật

| Phút | Người mở kiểm trên hạ tầng thật |
|---|---|
| 0–1 | URL trần phocang/TLS/version đúng, WSS `/play`; Supabase anonymous + Turnstile, 16+, nối Google và `INVITE_REQUIRED=false`; haiphong3d vẫn solo. |
| 1–2 | Hai thiết bị/hai mạng: mic gần + gọi qua Cloudflare SFU và TURN TLS/443, mute/reconnect, kiểm ẩn IP. Chỉ mount khóa, không in khóa. |
| 2–3 | Storage private/RLS/quota, tải ảnh có quyền, VAPID/push khi đồng ý; health và log không có 5xx bất thường. |
| 3–4 | Backup ngoài máy có bản mới và bằng chứng restore; watchdog, cảnh báo, status thật, quyền truy cập admin và nhật ký. |
| 4–5 | Đối chiếu CAPACITY=100/hàng chờ bật; mở PC + điện thoại, reconnect giữ dữ liệu, kiểm nhanh guide/legal/feedback và một checkpoint. |

Nếu hạ tầng thật không đạt, người mở lùi thời điểm mở theo quyết định chủ dự án. Chủ dự án chơi thử 1–2 giờ và vận hành 14 ngày/24x7 là công việc sau mở; các mục này không đổi trạng thái phần C theo luật lượt 9.

STATUS: GO-ONLINE
