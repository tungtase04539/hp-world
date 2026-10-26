# REL-PREP — 26/10/2026

**Chuẩn bị xong hồ sơ/lệnh cho solo; online chưa sẵn sàng phát hành. Không push/deploy, không đăng nhập, không mở listener ra internet.**

## Snapshot và bản dựng

Mốc bắt đầu: HEAD worktree = tonghop `efb633de4e7e4df3cd3efeebdf63db8a42b2b205`. Dựng bằng `buildPages` mà deploy_pages dùng, lấy object git và ASSETS_SHA ghim, không lấy mã game chưa commit. Trong lúc làm tonghop tiến tới `af14bcd6` (gộp C2-B/C2-C): một lần dựng dự phòng lấy nhầm mốc mới đã được nhận diện và dựng lại theo SHA cố định. Không coi lượt trung gian là chứng nhận bản cuối; giữ logs trong smoke/attempts và build-fallback.log. Trước phát hành thật cần dựng lại SHA cuối đã qua C2-P.

Thư mục: `C:/Users/Admin/hp-world-work/rel/dry-2026-10-26T01-57-08-563Z/`. Hai dist và wrangler.jsonc nằm riêng từng site, ngoài repo. Metadata đầy đủ: [smoke/build.json](smoke/build.json).

| Bản | Tệp | Byte | MiB | Lớn nhất |
|---|---:|---:|---:|---|
| haiphong3d solo | 2621 | 1354677131 | 1291,9 | assets/lechan.glb.part0, 24 MiB |
| phocang.app solo dự phòng | 2621 | 1354676957 | 1291,9 | assets/lechan.glb.part0, 24 MiB |

Canonical/og:url/og:image đã đọc trực tiếp ở index dựng: haiphong3d dùng `https://haiphong3d.legendarytvst-d1d.workers.dev/`, phocang dùng `https://phocang.app/`; OG ảnh cùng origin `/assets/brand/og.jpg`. Cả hai `PUBLIC_SOLO_SITE=true`, resolver bỏ qua máy chủ và không nối mạng game. Bản phocang này là dự phòng solo, không phải bản online tối nay.

`node tools/check_assets.mjs`: exit0, đủ full/lite/horizon/audio ở SHA ghim `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`. origin/assets-storage đã tiến tới `8b8e42cf`; không tự đổi SHA. Build guard kiểm giới hạn tệp và nội dung; không chứng nhận giấy phép bằng việc guard đạt.

## Vướng phát hành online

1. Build online bị chặn ở `js/demo_content_online.js`: 10 chữ Google chưa trong danh sách provenanceAcknowledged của snapshot. Giữ nguyên guard, không sửa mã game/manifest để vượt. Bằng chứng [online-build-blocked.log](smoke/online-build-blocked.log). C2-C có thay đổi sau snapshot, cần kiểm lại trên commit cuối chứ không suy đoán đã hết lỗi.
2. Manifest chỉ có Worker haiphong3d; chưa xác nhận Worker/Custom Domain thật cho phocang.app. Cấu hình chuẩn bị dùng tên đề xuất `phocang`; chủ dự án phải xác nhận trong Dashboard. `deploy_pages --project` không chọn site rewrite: không dùng riêng tham số đó để dựng site thứ hai.
3. `DEFAULT_SERVER=''`; cần hostname game/tunnel đã xác minh để tạo link `?server=...`, hoặc thay đổi cấu hình riêng được kiểm lại. Chưa có hostname thật nên không bịa link online cuối.
4. C2-A/B/C đọc từ thư mục chung đều not-ready: A còn gates chức năng/nhập môn/traffic; B chưa chứng nhận Auth production, restore PostgreSQL/VPS và các vấn đề server; C còn tuổi/EN/nội dung/quyền tài sản. Chưa có kết luận C2-P cuối. Chi tiết trong các C2*_REPORT.md và PLAYTEST_GUIDE.

## Smoke cục bộ

Lệnh: `node tools/qa/gpulock.mjs run --gpu igpu -- bash phaseD/rel/smoke.sh`. Chỉ port10620–10622, HTTP bind127.0.0.1, game fixture PGlite/HTTP/WS thật tại máy; không dùng Supabase production. Harness rút từ story2 hiện có, chỉ chương1, bỏ thời gian đọc/chuyến xe giới thiệu; có chọn cảnh qua QA UI và tài khoản được helper tạo sẵn. Không chứng nhận luồng Supabase/Google, toàn bộ nhập môn60phút, thời lượng truyện hay hiệu năng.

Solo phục vụ nguyên dist haiphong3d. Do bản online bị guard chặn, online dùng payload dist phocang solo và **HTTP QA overlay hai module** `site_mode.js`, `demo_content_online.js` đọc từ object git efb633de; không sửa byte trong dist. Đây là kiểm hành vi mạng cục bộ, **không phải smoke của bản online phát hành hợp lệ**. Các trang pháp lý trong payload vẫn solo, không lấy QA overlay làm bằng chứng pháp lý online.

Lượt đầu solo qua C1, điện thoại và lớp Trải nghiệm; 0JS/0HTTP,3cảnh claimed. Wrapper đầu bị lỗi vì online dist chưa dựng xong; giữ attempt, không báo wrapper đạt. Lượt online trung gian cũng qua3cảnh/0JS/0HTTP nhưng dùng payload dự phòng khác SHA; đã loại khỏi bằng chứng cuối và chạy lại sau khi ghim dist. Kết quả cuối/ảnh/exit nằm trong [smoke/](smoke/); đọc solo-smoke.json, online-smoke.json và *.exit. Tier/GPU ghi trong JSON, không dùng thời gian smoke làm benchmark.

**Kết quả cuối: solo và online giả lập đều đạt 3/3 cảnh, Linh nhắn → điện thoại → bản đồ lớp experience; errors=[], failedResponses=[], exit0 cả hai, wrapper.exit0.** TIER1, Radeon890M/D3D11. Đã mở xem ảnh solo-chapter1, solo-linh-phone, solo-experience-map và online-experience-map. Đây là ảnh desktop1280×720; chưa có lượt thiết bị điện thoại thật. [final-verification.json](smoke/final-verification.json) đối chiếu SHA/version của cả hai dist, metadata, kết quả và ảnh. [cleanup.json](smoke/cleanup.json): không listener10620–10639, g.close được await trong finally và fixture server stop; không giết tiến trình của lượt QA khác.

## Bàn giao và quyết định cần chủ dự án

- [PLAYTEST_GUIDE.md](PLAYTEST_GUIDE.md): link dự kiến, tính năng đã gộp,20việc/60phút, góp ý online/solo và lỗi đã biết.
- [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md): thứ tự backup, Auth/pool/RLS, game/tunnel, kiểm5phút, giám sát và rollback. Mục tiêu rollback2phút chưa diễn tập đạt; cần ID Worker version thật, image ổn định và kiểm tương thích schema trước mở.
- [DEPLOY_COMMANDS.ps1](DEPLOY_COMMANDS.ps1): lệnh Wrangler cụ thể cho hai dist **solo**, mặc định chỉ in lệnh. Không chạy deploy. Không có lệnh online đủ điều kiện để tuyên bố “chỉ còn chạy lệnh”.

Chủ dự án cần quyết định quyền/pháp lý còn thiếu trong C2-C, cho mở solo hay chờ online, xác nhận Worker/domain/tunnel, bật Anonymous/manual linking và kiểm Google/Turnstile, duyệt SHA cuối sau C2-P. Đây là các quyết định/thao tác chưa có bằng chứng, không phải yêu cầu dừng công việc chuẩn bị để chờ duyệt. Không đăng nhập/tạo tài khoản thay chủ dự án.

STATUS: PREPARED-SOLO / BLOCKED-ONLINE-RELEASE. Không sửa mã game. Báo cáo này không cấp phép phát hành.
