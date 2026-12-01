# LD-INVITE — lời mời trước demo

## Nội dung và hành vi

Front door dùng tranh, logo và ảnh OG đã có của Phố Cảng. Lời mời tự viết cho hai chế độ do `PUBLIC_SOLO` quyết định: public solo mời một người dạo phố và nghe người trong phố kể chuyện; online mời gặp bạn, nghe chuyện nghề và nói rõ cần đăng nhập. CTA đi qua luồng hiện hành. Người dùng thấy thiết bị hỗ trợ, mốc 16+ và thông báo rằng thành phố chỉ tải sau khi vào; chất lượng có thể đổi trong Cài đặt. Không gắn số tải từ một phép đo local thành lời hứa trên mạng di động.

Metadata tĩnh dùng mô tả chung đúng với cả hai chế độ. `build_pages.mjs` đổi canonical, OG URL và ảnh OG sang URL site ở manifest khi dựng public solo. `noindex,nofollow` vẫn ở HTML; Pages còn có `X-Robots-Tag`. Không thêm nút chia sẻ ảnh, URL cộng đồng, ảnh/âm, import game lúc trang đầu, hay lời hứa về voice/nhà/quán/giao thông.

## Nguồn hình

Ảnh OG `assets/brand/og.jpg`, logo và ảnh game có byte/hash trong `docs/brand/provenance.json`. Sáu ảnh `fullbleed-*` là dẫn xuất D7b của key art dự án, được ghi tại `docs/brand/D7b.md`. Quyền nguồn và attribution giữ theo các tệp đó. LD-INVITE không tạo hoặc sửa asset.

## Kiểm thử

`tests/ld_invite.test.mjs` kiểm metadata, URL rewrite/noindex, ảnh, hook và chênh lệch gzip trang đầu so BASE. `tools/qa/ld_invite.sh` giữ cổng 9950, tạo HTTP server và dừng đúng PID trong trap; Chrome/diag chạy qua `gpulock.mjs`. Ảnh và log nằm ngoài Git tại `phaseD/ld/evidence-invite`.

`tools/qa/ld_invite_build.mjs` lập kế hoạch build online với URL dành riêng `invite.invalid` để kiểm metadata mà không sửa manifest hoặc phát hành. Manifest hiện chỉ có site Cloudflare public solo đang bật; origin online thật còn thiếu cấu hình.
Kế hoạch online hiện bị bộ lọc nội dung phát hành chặn vì `js/demo_content_online.js` còn 10 lần chữ “Google” trong nội dung giữ lại. Tệp và allowlist đó thuộc phạm vi tích hợp/phát hành, không sửa trong INVITE.

## Tích hợp

Người gộp chép mảnh `docs/knowledge/10/LD_INVITE.md` vào `KNOWLEDGE.md` §10 trong commit tích hợp. Bản gộp cần chạy lại browser/diag và kiểm URL site thật; kết quả nhánh này không chứng nhận demo sẵn sàng. C2 và chủ dự án quyết điều kiện mở.
